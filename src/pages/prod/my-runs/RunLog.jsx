// The run log: every area of a run as a linked pair, with the Soul Link rules. Used by the dashboard's run page.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { displayName, formatDexNumber, spriteUrl, TYPE_COLORS } from '../../../api/pokeapi.js'
import { rosterTypesInGeneration } from '../../../api/pokeapiGraphql.js'
import { deleteEncounter, moveEncounter, saveEncounter, updateRun } from '../../../api/soullink.js'
import { gameLabel } from '../../../api/games.js'
import DeathDialog from '../../../components/DeathDialog.jsx'
import TypeLink from '../../../components/TypeLink.jsx'
import {
  PLAYERS,
  STATUSES,
  TEAM_SIZE,
  areaRows,
  emptyEncounter,
  findDupes,
  isOpen,
  statusAfterCatch,
  teamClash,
  typeConflicts,
} from '../../../soullink/rules.js'
import { CatchLevel, useRunMoves } from './CaughtMoves.jsx'
import { caughtAs, caughtMoves, logEncounters, logLearnset, nickname } from './data.js'

const OTHER = 'Other…'

/**
 * A Pokémon field with its own scrollable dropdown (styled like the field, unlike a browser datalist).
 * Lists `choices` filtered by what's typed, then "Other…" when withOther. Arrow keys + Enter pick, Escape closes.
 */
function MonPicker({ label, placeholder, value, choices, withOther, onFocus, onType, onPick, onBlur }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false) // filter only once something is typed, so a filled field still shows all
  const [at, setAt] = useState(0)
  const listRef = useRef(null)
  const text = typed ? value.trim().toLowerCase() : ''
  // An area's own list is shown whole; the full Pokédex is cut to 80 to stay quick.
  const found = choices.filter((e) => !text || e.label.toLowerCase().includes(text))
  const items = withOther ? found : found.slice(0, 80)
  const all = withOther ? [...items, OTHER] : items
  useEffect(() => { listRef.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [at])
  const pick = (item) => { setOpen(false); setTyped(false); onPick(item) }
  return (
    <div className="mon-picker">
      <input
        role="combobox" aria-expanded={open} aria-label={label} placeholder={placeholder} value={value}
        onFocus={() => { setOpen(true); setTyped(false); setAt(0); onFocus() }}
        onChange={(e) => { setTyped(true); setOpen(true); setAt(0); onType(e.target.value) }}
        onBlur={(e) => { setOpen(false); setTyped(false); onBlur(typed ? e.target.value : null) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt((i) => Math.min(i + 1, all.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)) }
          else if (e.key === 'Enter' && open && all[at]) { e.preventDefault(); pick(all[at]) }
          else if (e.key === 'Escape') setOpen(false)
        }}
      />
      {open && all.length > 0 && (
        <ul className="mon-picker-list" role="listbox" ref={listRef}>
          {all.map((e, i) => (
            <li key={e === OTHER ? 'other' : e.id} role="option" aria-selected={i === at}
              className={e === OTHER ? 'other' : ''} onMouseEnter={() => setAt(i)}
              onMouseDown={(ev) => { ev.preventDefault(); pick(e) }}>
              {e === OTHER ? OTHER : <><img src={spriteUrl(e.id)} alt="" width="28" height="28" loading="lazy" />{e.label}{e.where && <span className="status small-print"> {e.where}</span>}</>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
export const RUN_STATUS = { active: 'In progress', paused: 'On pause', won: 'Beaten', lost: 'Lost' }

/** "Skip route" on the open area; says so when what you caught shares a primary type with the team. */
function SkipRoute({ row, encounters, rosterById, gen, onSkip }) {
  if (row.status !== 'pending') return null
  const caught = PLAYERS.some((p) => row[`${p}_pokemon_id`])
  const clash = caught ? teamClash(encounters, { ...row, status: 'team' }, rosterById, gen) : null
  return (
    <div className={clash ? 'skip-route clash' : 'skip-route'}>
      {clash && <span className="slot-warning">Shares {clash.type} with {clash.area} on the team: you may skip this route.</span>}
      <button type="button" className="chip-button" onClick={onSkip}>Skip route</button>
    </div>
  )
}

// "Alive" = on the team or in the PC.
const ENCOUNTER_FILTERS = {
  all: { label: 'All' },
  alive: { label: 'Alive', statuses: ['team', 'box'] },
  box: { label: 'In box', statuses: ['box'] },
  dead: { label: 'Dead', statuses: ['dead'] },
}

/**
 * compact: rows fold to one line, only the next area (or the one clicked) is open,
 * with renderNext(row, save, player) under it once that player's Pokémon field is being filled in (until then,
 * what can appear there stays secret). Used by the dashboard run page.
 */
export function Run({ run, encounters, setEncounters, roster, families, onError, onRunChange, compact, renderNext, logAreas, layout, logs, settings, me, onRefresh }) {
  // Typing follows the run's Pokémon generation; which Pokémon exist follows the game.
  const gen = settings?.monGen ?? run.generation
  const names = { p1: run.player1_name, p2: run.player2_name }
  // You fill in your own catches; the partner's are read-only unless you switch this on.
  const [editBoth, setEditBoth] = useState(false)
  const partner = me && PLAYERS.find((p) => p !== me)
  const canEdit = (p) => !me || editBoth || p === me

  // Only Pokémon that existed in this game's generation (no Fairy types in Gen 3/5, etc.).
  const options = useMemo(() => (roster ?? []).filter((e) => e.generation <= run.generation), [roster, run.generation])
  const rosterById = useMemo(() => Object.fromEntries((roster ?? []).map((e) => [e.id, e])), [roster])
  const conflicts = useMemo(() => typeConflicts(encounters, rosterById, gen), [encounters, rosterById, gen])
  const rows = useMemo(() => areaRows(run.base_game, encounters, logAreas), [run.base_game, encounters, logAreas])
  const moveList = useRunMoves(settings?.movesGen ?? run.generation)

  async function save(row, changes) {
    const next = { ...changes }
    // Another Pokémon on this spot: the level and moves of the one before it don't count anymore.
    for (const p of PLAYERS) {
      const [was, now] = [row, changes].map((x) => rosterById[x[`${p}_pokemon_id`]]?.dex)
      const build = row[`${p}_build`]
      if (now && build && (!was || (families[now] ?? now) !== (families[was] ?? was))) next[`${p}_build`] = { ...build, level: undefined, moves: undefined }
    }
    const merged = { ...row, ...next }
    if (!('status' in changes)) {
      const status = statusAfterCatch(encounters, merged)
      if (status !== row.status || !row.id) next.status = status
    }
    // No shared primary types is a hard rule: a clashing pair can't be on the team.
    let notice = ''
    const clash = teamClash(encounters, { ...merged, status: next.status ?? merged.status }, rosterById, gen)
    if (clash) {
      if (changes.status === 'team') return onError(`${row.area} can’t join the team: it shares ${clash.type} with ${clash.area}. Take that pair off the team first.`)
      next.status = 'box'
      notice = `${row.area} went to the PC: it shares ${clash.type} with ${clash.area} on the team.`
    }
    try {
      const saved = await saveEncounter(run.id, row.area, row.sort_order, next)
      setEncounters((list) => [...list.filter((e) => e.area !== saved.area), saved])
      onError(notice)
      // Both filled in at the same moment: only the saved row shows that the pair is complete.
      if (!('status' in changes) && statusAfterCatch(encounters, saved) !== saved.status) await save(saved, {})
    } catch (e) {
      onError(`Couldn’t save ${row.area}: ${e.message}`)
    }
  }

  async function remove(row) {
    try {
      await deleteEncounter(row.id)
      setEncounters((list) => list.filter((e) => e.id !== row.id))
    } catch (e) {
      onError(`Couldn’t remove ${row.area}: ${e.message}`)
    }
  }

  /** The catch turns out to belong to another route: give it that route's (still empty) spot. */
  async function move(row, target) {
    try {
      const saved = await moveEncounter(row.id, target)
      setEncounters((list) => [...list.filter((e) => e.id !== row.id && e.id !== target.id), saved])
      setOpenArea(target.area)
      onError('')
    } catch (e) {
      onError(`Couldn’t move ${row.area}: ${e.message}`)
    }
  }

  async function setRunStatus(value) {
    try {
      onRunChange(await updateRun(run.id, { status: value }))
    } catch (e) {
      onError(e.message)
    }
  }

  const [filter, setFilter] = useState('all')
  const shown = rows.filter((r) => ENCOUNTER_FILTERS[filter].statuses?.includes(r.status) ?? true)
  const team = rows.filter((r) => r.status === 'team')
  const count = (s) => rows.filter((r) => r.status === s).length
  const conflictCount = Object.keys(conflicts).length
  // The open area stays open until you move on yourself: also when your partner completes the pair while you type its name.
  const [openArea, setOpenArea] = useState(null)
  const nextArea = rows.find(isOpen)?.area
  if (openArea === null && nextArea) setOpenArea(nextArea)
  const current = rows.some((r) => r.area === openArea) ? openArea : nextArea
  // It also stays at the same place on screen: the team planner above it grows when a pair joins the team.
  const openRef = useRef(null)
  const before = openRef.current?.getBoundingClientRect() // while rendering, the page still shows the old state
  useLayoutEffect(() => {
    const now = openRef.current?.getBoundingClientRect()
    if (before && now && before.bottom > 0 && before.top < window.innerHeight) window.scrollBy({ top: now.top - before.top, behavior: 'instant' })
  }, [encounters]) // eslint-disable-line react-hooks/exhaustive-deps
  const [entering, setEntering] = useState(null) // { area, player }: the Pokémon field being filled in
  const openRoute = (area) => { setOpenArea(area); setEntering(null) }
  const hasCatch = (r) => PLAYERS.some((p) => r[`${p}_pokemon_id`])
  // Layouts: a: routes unlock one by one; b: only the next route, done ones behind a button.
  const [showDone, setShowDone] = useState(false)
  const nextAt = rows.findIndex(isOpen)
  const upTo = nextAt < 0 ? rows.length : nextAt + 1
  // Everything filled in, also routes further on (you can pick any route).
  const done = rows.filter((r) => r.area !== current && (r.status !== 'pending' || hasCatch(r)))
  const locked = rows.length - upTo
  const listed = !compact || !layout || layout === 'now' || layout === 'c' ? shown
    : layout === 'a' ? rows.slice(0, upTo).concat(rows.filter((r, i) => i >= upTo && r.area === current))
    : rows.filter((r) => r.area === current || (showDone && done.includes(r)))
  const lean = compact && (layout === 'a' || layout === 'b')
  const areaRow = (row) => (
    <AreaRow
      key={row.area}
      row={row}
      names={names}
      gen={gen}
      options={options}
      logs={logs}
      moveList={moveList}
      possible={Object.fromEntries(PLAYERS.map((p) => [p, logs?.[p] ? logEncounters(row.area, logs[p].sets, options) : []]))}
      rosterById={rosterById}
      families={families}
      encounters={encounters}
      clash={conflicts[row.id]}
      onSave={save}
      onRemove={remove}
      canEdit={canEdit}
      onEnter={(player) => setEntering({ area: row.area, player })}
    />
  )

  return (
    <>
      <div className="run-head">
        <div>
          <h3>{run.title}</h3>
          <p className="status">
            Based on {gameLabel(run.base_game)} · Gen {gen} types{run.randomized && ' · Randomized'} ·{' '}
            {names.p1} &amp; {names.p2}
          </p>
        </div>
        <label className="run-status">
          Run
          <select value={run.status} onChange={(e) => setRunStatus(e.target.value)}>
            {Object.entries(RUN_STATUS).map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
      </div>

      <ul className="run-stats">
        <li><strong>{team.length}</strong>/{TEAM_SIZE} on the team</li>
        <li><strong>{count('box')}</strong> in the PC</li>
        <li><strong>{count('dead')}</strong> dead</li>
        <li><strong>{count('failed')}</strong> failed</li>
      </ul>

      <h4 className="section-title">Team</h4>
      {conflictCount > 0 && (
        <p className="rule-warning">
          No shared types: {conflictCount} team pairs share a primary type. Swap one of them into the PC.
        </p>
      )}
      {team.length > TEAM_SIZE && (
        <p className="rule-warning">More than {TEAM_SIZE} pairs are on the team.</p>
      )}
      {compact ? null : team.length === 0 ? (
        <p className="status">Nobody on the team yet. Pairs join once both of you caught something.</p>
      ) : (
        <ul className="team-grid">
          {team.map((r) => (
            <li key={r.area} className={conflicts[r.id] ? 'team-pair clash' : 'team-pair'}>
              <span className="pair-area">{r.area}</span>
              {PLAYERS.map((p) => (
                <MonSummary key={p} id={r[`${p}_pokemon_id`]} nickname={r[`${p}_nickname`]} owner={names[p]} entry={rosterById[r[`${p}_pokemon_id`]]} gen={gen} />
              ))}
              {conflicts[r.id] && <span className="clash-note">Shares {conflicts[r.id].join(', ')}</span>}
            </li>
          ))}
        </ul>
      )}

      <h4 className="section-title">Encounters{lean && <span className="status small-print"> · {rows.filter((r) => !isOpen(r)).length} of {rows.length} done</span>}</h4>
      {partner && (
        <div className="toolbar own-catches">
          <span className="status small-print">You fill in {names[me]}’s catches. {names[partner]}’s appear when they save theirs.</span>
          {onRefresh && <button type="button" className="chip-button" onClick={onRefresh}>↻ Refresh {names[partner]}’s catches</button>}
          <label className="small-print"><input type="checkbox" checked={editBoth} onChange={(e) => setEditBoth(e.target.checked)} /> Also fill in {names[partner]}’s</label>
        </div>
      )}
      {!lean && <div className="tabs encounter-filter" role="group" aria-label="Show encounters">
        {Object.entries(ENCOUNTER_FILTERS).map(([id, f]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {f.label}
          </button>
        ))}
      </div>}
      <datalist id={`mons-gen-${gen}`}>
        {options.map((e) => <option key={e.id} value={e.label} />)}
      </datalist>
      <div className="encounter-list">
        <div className="encounter-row encounter-head" aria-hidden="true">
          <span>Area</span>
          <span>{names.p1}</span>
          <span>Nickname</span>
          <span>{names.p2}</span>
          <span>Status</span>
          <span />
        </div>
        {layout === 'b' && compact && done.length > 0 && (
          <button type="button" className="chip-button fold-back" onClick={() => setShowDone((s) => !s)}>
            {showDone ? 'Hide done routes' : `Show ${done.length} done route${done.length === 1 ? '' : 's'}`}
          </button>
        )}
        {listed.map((row) => compact && row.area !== current ? (
          <button key={row.area} type="button" className={`encounter-row folded status-${row.status}${conflicts[row.id] ? ' clash' : ''}`} onClick={() => setOpenArea(row.area)}>
            <span className="area-name">{row.area}</span>
            {linked((p) => (
              <span key={p} className="folded-mon">
                {row[`${p}_pokemon_id`] && <img src={spriteUrl(row[`${p}_pokemon_id`])} alt="" width="32" height="32" loading="lazy" />}
                <span>{rosterById[row[`${p}_pokemon_id`]]?.label ?? '—'}</span>
              </span>
            ), <strong key="name" className="folded-name">{[...new Set(PLAYERS.map((p) => nickname(row, p)))].join(' & ')}</strong>)}
            <span className="status small-print">{STATUSES.find((s) => s.id === row.status)?.label}{row.status === 'dead' && row.fault && ` · ${names[row.fault]}’s fault`}</span>
            <span />
          </button>
        ) : compact ? (
          <div key={row.area} className="encounter-open" ref={openRef}>
            <div className="toolbar route-pick">
              <label>Encounter on <select value={row.area} onChange={(e) => openRoute(e.target.value)}>
                {rows.map((r) => <option key={r.area} value={r.area}>{r.area}{r.status !== 'pending' ? ` (${STATUSES.find((s) => s.id === r.status).label.toLowerCase()})` : hasCatch(r) ? ' (waiting)' : ''}</option>)}
              </select></label>
              {isOpen(row) && nextArea !== row.area && <button type="button" className="chip-button" onClick={() => openRoute(nextArea)}>Back to next: {nextArea}</button>}
              {row.id && hasCatch(row) && (
                <label>Wrong route? <select value="" onChange={(e) => move(row, rows.find((r) => r.area === e.target.value))}>
                  <option value="">Move this catch to…</option>
                  {rows.filter((r) => r.area !== row.area && !hasCatch(r)).map((r) => <option key={r.area}>{r.area}</option>)}
                </select></label>
              )}
            </div>
            {areaRow(row)}
            <SkipRoute row={row} encounters={encounters} rosterById={rosterById} gen={gen} onSkip={() => save(row, { status: 'skipped' }).then(() => setOpenArea(null))} />
            {!isOpen(row) && nextArea && <div className="skip-route"><button type="button" className="primary-button" onClick={() => openRoute(nextArea)}>Next route: {nextArea} →</button></div>}
            {renderNext && (entering?.area === row.area ? renderNext(row, (changes) => save(row, changes), entering.player)
              : row.status === 'pending' && <p className="status small-print">What can appear here stays secret until you click a Pokémon field to fill in your catch.</p>)}
          </div>
        ) : areaRow(row))}
        {layout === 'a' && compact && locked > 0 && <p className="status small-print locked-note">🔒 {locked} more routes, unlocked one by one as you fill or skip the next.</p>}
      </div>
      <AddArea
        existing={rows}
        onAdd={(area) =>
          save({ ...emptyEncounter(area), sort_order: Math.max(0, ...rows.map((r) => r.sort_order)) + 10 }, {}).then(() => openRoute(area))
        }
      />
    </>
  )
}

function MonSummary({ id, nickname, owner, entry, gen }) {
  if (!id) return null
  const types = entry ? rosterTypesInGeneration(entry, gen) : []
  return (
    <div className="mon-summary">
      <img src={spriteUrl(id)} alt="" width="64" height="64" loading="lazy" />
      <div>
        <span className="mon-owner">{owner}</span>
        <strong>{nickname || entry?.label || `#${id}`}</strong>
        {nickname && entry && <span className="status small-print">{entry.label}</span>}
        <span className="types">{types.map((t) => <TypeLink key={t} type={t} small />)}</span>
      </div>
    </div>
  )
}

/** A pair as it's linked: player 1's Pokémon, what joins them (the nickname), player 2's Pokémon. */
const linked = (render, between) => [render('p1'), between, render('p2')]

/** A nickname field. Shows your partner's changes live, unless you're typing. */
function NameInput({ value, onSave, ...input }) {
  const [draft, setDraft] = useState(null) // null = nothing typed
  return (
    <input
      {...input}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={async () => {
        if (draft === null) return
        if (draft.trim() !== value) await onSave(draft.trim())
        setDraft((d) => (d === draft ? null : d))
      }}
    />
  )
}

/** The pair's nickname, between its two Pokémon. It's saved on both sides, so a second nickname is a different one on either side. */
function PairName({ row, names, onSave, canEdit }) {
  const [two, setTwo] = useState(false)
  const saved = { p1: row.p1_nickname ?? '', p2: row.p2_nickname ?? '' }
  const different = saved.p1 && saved.p2 && saved.p1 !== saved.p2
  const share = (name) => onSave(row, { p1_nickname: name, p2_nickname: name })
  if (!two && !different) return (
    <div className="slot pair-name">
      <NameInput aria-label={`Nickname on ${row.area}`} placeholder="Nickname" value={saved.p1 || saved.p2} onSave={share} />
      <button type="button" className="link-button" onClick={() => setTwo(true)}>+ Second nickname</button>
    </div>
  )
  return (
    <div className="slot pair-name">
      {PLAYERS.map((p) => (
        <NameInput key={p} aria-label={`${names[p]}’s nickname on ${row.area}`} placeholder={`${names[p]}’s`} disabled={!canEdit(p)}
          value={saved[p]} onSave={(name) => onSave(row, { [`${p}_nickname`]: name })} />
      ))}
      <button type="button" className="link-button" onClick={() => { setTwo(false); if (different) share(saved.p1) }}>{different ? `Use “${saved.p1}” for both` : 'One nickname'}</button>
    </div>
  )
}

/** One area = one linked pair: both players' catches and their shared status. */
function AreaRow({ row, names, gen, options, possible, logs, moveList, rosterById, families, encounters, clash, onSave, onRemove, canEdit = () => true, onEnter }) {
  const status = STATUSES.find((s) => s.id === row.status)
  const [dying, setDying] = useState(false)
  return (
    <div className={`encounter-row status-${row.status}${clash ? ' clash' : ''}`}>
      {dying && (
        <DeathDialog
          row={row}
          names={names}
          rosterById={rosterById}
          options={options}
          onClose={() => setDying(false)}
          onSave={(how) => {
            setDying(false)
            onSave(row, { status: 'dead', ...how })
          }}
        />
      )}
      <span className="area-name">
        {row.area}
        {!row.template && <span className="hidden-tag"> custom</span>}
      </span>
      {linked((p) => (
        <Slot
          key={p}
          player={p}
          names={names}
          row={row}
          gen={gen}
          options={options}
          possible={possible[p]}
          log={logs?.[p]}
          moveList={moveList}
          rosterById={rosterById}
          families={families}
          encounters={encounters}
          onSave={onSave}
          editable={canEdit(p)}
          onEnter={() => onEnter?.(p)}
        />
      ), <PairName key="name" row={row} names={names} onSave={onSave} canEdit={canEdit} />)}
      <select
        className="status-select"
        aria-label={`${row.area} status`}
        value={row.status}
        onChange={(e) => (e.target.value === 'dead' ? setDying(true) : onSave(row, { status: e.target.value }))}
        title={status?.label}
      >
        {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      {row.id ? (
        <button className="chip-button" onClick={() => onRemove(row)} title={row.template ? 'Clear this area' : 'Remove this area'}>
          {row.template ? 'Clear' : 'Remove'}
        </button>
      ) : (
        <span />
      )}
    </div>
  )
}

/** One player's catch in an area: a Pokémon, typed with suggestions. */
function Slot({ player, names, row, gen, options, possible = [], log, moveList, rosterById, families, encounters, onSave, editable = true, onEnter }) {
  const name = names[player]
  const idKey = `${player}_pokemon_id`
  const id = row[idKey]
  const entry = rosterById[id]
  const savedLabel = entry?.label ?? ''

  const [label, setLabel] = useState(savedLabel)
  const [problem, setProblem] = useState('')
  const editing = useRef(false)
  // With this player's log: the dropdown lists only this area's Pokémon in their game, then "Other…" for the full list.
  const [other, setOther] = useState(false)
  const short = possible.length > 0 && !other

  // Take over changes from the other player, unless this field is being typed in.
  useEffect(() => {
    if (!editing.current) setLabel(savedLabel)
  }, [savedLabel, row])

  const byLabel = useMemo(
    () => Object.fromEntries(options.map((e) => [e.label.toLowerCase(), e.id])),
    [options],
  )

  function commitPokemon(text) {
    const value = text.trim()
    if (!value) {
      setProblem('')
      if (id) onSave(row, { [idKey]: null })
      return
    }
    const found = byLabel[value.toLowerCase()]
    if (!found) {
      setProblem(`“${value}” isn’t a Gen ${gen} Pokémon`)
      return
    }
    setProblem('')
    setLabel(rosterById[found].label)
    if (found !== id) onSave(row, { [idKey]: found })
  }

  const dupes = id ? findDupes(encounters, id, rosterById, families, { area: row.area, player }) : []
  const types = entry ? rosterTypesInGeneration(entry, gen) : []
  // What it knew when it was caught: from this player's log, at its level.
  const build = row[`${player}_build`]
  const caught = caughtAs(row.area, entry, log, rosterById, families)
  const moves = entry ? caughtMoves(build, caught, log, moveList) : []
  const moveChips = moves.length > 0 && (
    <span className="caught-moves">{moves.map((m) => <span key={m.id} style={{ '--type-color': TYPE_COLORS[m.type] }} title={`${displayName(m.type)} · ${m.power ? `${m.power} power` : 'status'}`}>{displayName(m.name)}</span>)}</span>
  )

  // The partner's catch, when you only fill in your own: shown, not editable.
  if (!editable) return (
    <div className="slot read-only">
      <div className="slot-mon">
        {id ? <img src={spriteUrl(id)} alt="" width="48" height="48" loading="lazy" /> : <span className="slot-empty" />}
        <div className="slot-fields">
          <strong>{entry?.label ?? `Waiting for ${name}`}</strong>
        </div>
      </div>
      {entry && <span className="types">{types.map((t) => <TypeLink key={t} type={t} small />)}</span>}
      {moveChips}
    </div>
  )

  return (
    <div className="slot">
      <div className="slot-mon">
        {id ? <img src={spriteUrl(id)} alt="" width="48" height="48" loading="lazy" /> : <span className="slot-empty" />}
        <div className="slot-fields">
          <MonPicker
            label={`${name}’s Pokémon on ${row.area}`}
            placeholder={`${name}’s Pokémon`}
            value={label}
            choices={short ? possible.filter((m) => rosterById[m.id]).map((m) => ({ ...rosterById[m.id], where: /Table/.test(m.where) ? '' : m.where })) : options}
            withOther={short}
            onFocus={() => { editing.current = true; onEnter?.() }}
            onType={setLabel}
            onPick={(e) => {
              if (e === OTHER) { setOther(true); setLabel(''); return }
              setLabel(e.label)
              commitPokemon(e.label)
            }}
            onBlur={(text) => {
              editing.current = false
              // Nothing typed: keep what's saved. It may just have been picked from the list below the field.
              if (text === null) setLabel(savedLabel)
              else commitPokemon(text)
            }}
          />
        </div>
      </div>
      {entry && (
        <span className="types">
          <span className="dex-number">{formatDexNumber(entry.dex)}</span>
          {types.map((t) => <TypeLink key={t} type={t} small />)}
        </span>
      )}
      {logLearnset(log, entry) && !build?.moves && <CatchLevel area={row.area} entry={entry} caught={caught} value={build?.level} onPick={(level) => onSave(row, { [`${player}_build`]: { ...build, level } })} />}
      {moveChips}
      {problem && <span className="slot-warning">{problem}</span>}
      {dupes.length > 0 && (
        <span className="slot-warning">
          Dupe: same evolution line as {dupes.map((d) => `${names[d.player]}’s ${d.area}`).join(', ')}
        </span>
      )}
    </div>
  )
}

function AddArea({ existing, onAdd }) {
  const [name, setName] = useState('')
  const taken = existing.some((r) => r.area.toLowerCase() === name.trim().toLowerCase())
  return (
    <form
      className="toolbar add-area"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || taken) return
        onAdd(name.trim())
        setName('')
      }}
    >
      <input placeholder="Add an area (post-game spot, gift, hack-only route…)" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="chip-button" type="submit" disabled={!name.trim() || taken}>
        Add area
      </button>
      {taken && <span className="status">That area is already in the list.</span>}
    </form>
  )
}

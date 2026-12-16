// "My box", styled like the in-game PC. Only one player's Pokémon, as small box icons in 6×5 boxes.
// Pointing at one shows it and its linked partner in the side panel; clicking it opens both full cards.
import { useMemo, useState } from 'react'
import { spriteUrl } from '../../../api/pokeapi.js'
import { rosterTypesInGeneration } from '../../../api/pokeapiGraphql.js'
import { PLAYERS } from '../../../soullink/rules.js'
import { nickname } from './data.js'
import MonCard from './MonCard.jsx'
import RunDex from './RunDex.jsx'
import TypeBadge from './TypeBadge.jsx'

const VERSIONS = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions'
const BOX_SIZE = 30
const STATUS_TEXT = { team: 'In the party', box: 'In the PC', dead: 'Fainted', failed: 'Failed', pending: 'Waiting for partner' }

/** Small Gen 7 box icon (40×30, up to #809 and Alolan forms); falls back to the normal sprite. */
function BoxIcon({ id }) {
  return <img className="box-icon" src={`${VERSIONS}/generation-vii/icons/${id}.png`} alt="" width="40" height="30" loading="lazy"
    onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = spriteUrl(id); e.currentTarget.className = 'box-icon fallback' }} />
}
/** Black/White pixel sprite for the side panel; falls back to the normal sprite. */
function PanelSprite({ id, small }) {
  return <img className={small ? 'panel-sprite small' : 'panel-sprite'} src={`${VERSIONS}/generation-v/black-white/${id}.png`} alt="" width="96" height="96"
    onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = spriteUrl(id) }} />
}

/** 30 per box: "Box 1, Box 2…" (or "Graveyard 1, 2…"), always at least one. */
const pages = (list, name, extra) => {
  const out = []
  for (let i = 0; i === 0 || i < list.length; i += BOX_SIZE) out.push({ name: list.length > BOX_SIZE || name === 'Box' ? `${name} ${i / BOX_SIZE + 1}` : name, slots: BOX_SIZE, rows: list.slice(i, i + BOX_SIZE), ...extra })
  return out
}
/** The three views: the PC boxes (PC and waiting), the party (team) and the graveyard (dead and failed). */
function makeViews(rows, me) {
  const mine = rows.filter((r) => r[`${me}_pokemon_id`])
  return {
    box: pages(mine.filter((r) => r.status === 'box' || r.status === 'pending'), 'Box'),
    party: [{ name: 'Party', slots: 6, rows: mine.filter((r) => r.status === 'team') }],
    grave: pages(mine.filter((r) => r.status === 'dead' || r.status === 'failed'), 'Graveyard', { grave: true }),
  }
}

// Pixel icons (Diamond/Pearl Pokémon Center PC, Hisuian Poké Ball, Odd Keystone, a drawn flip Pokédex) and Gen 3-5 PC wallpapers, see public/pc/CREDITS.txt.
// ?v=7 makes browsers drop cached older versions of the PC icon.
const ICONS = { pc: '/pc/icons/pc.png?v=7', party: '/pc/icons/team.png', grave: '/pc/icons/grave.png', dex: '/pc/icons/pokedex.svg?v=3' }
const WALLPAPERS = {
  box: ['forest_e', 'savanna_e', 'river_e', 'sky_e', 'beach_e', 'seafloor_e', 'desert_e', 'snow_e', 'forest_dppt', 'river_dppt', 'sky_dppt', 'dp_backyard'],
  party: ['pokecenter_rs', 'pokecenter_e', 'pokecenter_frlg', 'pokecenter_dppt', 'pokecenter_bw', 'monochrome_bw1', 'polka_dot_e'],
  grave: ['cave_e', 'cave_frlg', 'cave_dppt', 'dp_space', 'pt_legends_distortion', 'zoroark_bw1'],
}
const WALL_DIR = { box: 'box', party: 'team', grave: 'grave' }
const randomWall = (view) => { const list = WALLPAPERS[view]; return `/pc/wallpapers/${WALL_DIR[view]}/${list[Math.floor(Math.random() * list.length)]}.png` }

export default function PcBox({ run, rows, rosterById, names, chart, onSave, encounters, families, settings, logs, me: you }) {
  const [dexOpen, setDexOpen] = useState(false)
  // Opens on your own box when the run knows who you are (⚙ Settings).
  const [me, setMeState] = useState(you ?? 'p1')
  const setMe = (p) => { setMeState(p); setPicked(null) }
  const partner = me === 'p1' ? 'p2' : 'p1'
  const [view, setView] = useState('box') // box | party | grave
  const [boxAt, setBoxAt] = useState(0)
  // A new random wallpaper (from that view's mood) every time a box is opened or switched.
  const wall = useMemo(() => randomWall(view), [view, boxAt, me]) // eslint-disable-line react-hooks/exhaustive-deps
  const [hover, setHover] = useState(null) // area
  const [picked, setPicked] = useState(null) // area: clicked, its two cards are open below

  const boxes = makeViews(rows, me)[view]
  const box = boxes[Math.min(boxAt, boxes.length - 1)]
  const go = (step) => { setBoxAt((boxAt + step + boxes.length) % boxes.length); setHover(null) }
  // PC, Pokéball and grave buttons switch view; pressing Pokéball or grave again goes back to the boxes.
  // Any other button closes the Pokédex.
  const show = (v) => { setView(view === v ? 'box' : v); setBoxAt(0); setHover(null); setDexOpen(false) }
  const shown = rows.find((r) => r.area === (hover ?? picked))
  const sel = rows.find((r) => r.area === picked)
  const nameOf = (r, p) => nickname(r, p, settings) || rosterById[r[`${p}_pokemon_id`]]?.label || '—'
  const speciesOf = (r, p) => rosterById[r[`${p}_pokemon_id`]]?.label ?? ''
  const typesOf = (r, p) => { const e = rosterById[r[`${p}_pokemon_id`]]; return e ? rosterTypesInGeneration(e, settings.monGen) : [] }

  return (
    <div className="my-box">
      <div className="tabs" role="group" aria-label="Whose box">
        {PLAYERS.map((p) => <button key={p} type="button" aria-pressed={me === p} onClick={() => setMe(p)}>{names[p]}’s box</button>)}
      </div>

      <div className="pc">
        <aside className="pc-panel" aria-live="polite">
          {!shown ? <p className="pc-hint">Point at a Pokémon to see it and its partner. Click it for both full cards.</p> : (
            <>
              <PanelSprite id={shown[`${me}_pokemon_id`]} />
              <strong className="pc-name">{nameOf(shown, me)}</strong>
              {nickname(shown, me, settings) && <span className="pc-species">{speciesOf(shown, me)}</span>}
              <span className="types">{typesOf(shown, me).map((t) => <TypeBadge key={t} type={t} small />)}</span>
              <span className="pc-meta">{shown.area} · {STATUS_TEXT[shown.status] ?? shown.status}</span>
              {(
                <div className="pc-link">
                  <span className="pc-link-label">Soul linked with {names[partner]}’s</span>
                  {shown[`${partner}_pokemon_id`] ? (
                    <div className="pc-partner">
                      <PanelSprite id={shown[`${partner}_pokemon_id`]} small />
                      <div>
                        <strong>{nameOf(shown, partner)}</strong>
                        <span className="types">{typesOf(shown, partner).map((t) => <TypeBadge key={t} type={t} small />)}</span>
                      </div>
                    </div>
                  ) : <span className="pc-hint">Nothing caught yet.</span>}
                </div>
              )}
            </>
          )}
        </aside>

        <div className={`pc-box-game v-${view}`} style={{ backgroundImage: `url(${wall})` }}>
          <div className="pc-top">
            <div className="pc-head">
              <button type="button" onClick={() => go(-1)} disabled={boxes.length < 2} aria-label="Previous box">◀</button>
              <strong>{box.name}</strong>
              <span className="pc-count">{box.rows.length}/{box.slots}</span>
              <button type="button" onClick={() => go(1)} disabled={boxes.length < 2} aria-label="Next box">▶</button>
            </div>
            <button type="button" className="pc-view" aria-pressed={view === 'box'} onClick={() => show('box')} title="PC boxes">
              <img src={ICONS.pc} alt="" width="48" height="48" />
            </button>
            <button type="button" className="pc-view" aria-pressed={view === 'party'} onClick={() => show('party')} title="Current team">
              <img src={ICONS.party} alt="" width="48" height="48" />
            </button>
            <button type="button" className="pc-view" aria-pressed={view === 'grave'} onClick={() => show('grave')} title="Graveyard: dead and failed">
              <img src={ICONS.grave} alt="" width="48" height="48" />
            </button>
            <button type="button" className="pc-view pc-dex" aria-pressed={dexOpen} onClick={() => setDexOpen((o) => !o)} title="Run Pokédex: everything caught, whole evolution lines count">
              <img src={ICONS.dex} alt="" width="48" height="48" />
            </button>
          </div>
          <ul className={box.slots === 6 ? 'pc-grid party' : 'pc-grid'}>{/* every box has the same size */}
            {Array.from({ length: box.slots }, (_, i) => {
              const r = box.rows[i]
              if (!r) return <li key={`empty-${i}`} className="pc-slot empty" />
              return (
                <li key={r.area} className={`pc-slot s-${r.status}${picked === r.area ? ' picked' : ''}`}>
                  <button type="button" onMouseEnter={() => setHover(r.area)} onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(r.area)} onBlur={() => setHover(null)}
                    onClick={() => setPicked(picked === r.area ? null : r.area)}
                    aria-pressed={picked === r.area} title={`${nameOf(r, me)} · ${r.area}`}>
                    <BoxIcon id={r[`${me}_pokemon_id`]} />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {sel && (
        <div className="pair-cards">
          {[me, partner].map((p) => (
            <MonCard key={p} run={run} chart={chart} row={sel} player={p} names={names} rosterById={rosterById} onSave={onSave} picked={p === me} settings={settings} logs={logs} />
          ))}
        </div>
      )}

      {/* Under the box, or under the two cards when a Pokémon is open. */}
      {dexOpen && (
        <div className="dash-card pc-dex-panel">
          <h3>Run Pokédex</h3>
          <RunDex encounters={encounters ?? []} rosterById={rosterById} families={families ?? {}} />
        </div>
      )}
    </div>
  )
}

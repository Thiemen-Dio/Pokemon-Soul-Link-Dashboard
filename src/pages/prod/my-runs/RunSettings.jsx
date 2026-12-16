// Settings for one run: who you are on this device, which generation the Pokémon and moves follow,
// nicknames, boss info, and the randomizer log. Shared settings are saved on the run (runs.rules).
import { useEffect, useRef, useState } from 'react'
import { updateRun } from '../../../api/soullink.js'
import { PLAYERS } from '../../../soullink/rules.js'
import { logSetsFor, parseLogEvolutions, parseLogMons, parseRandomizerLog, runSettings } from './data.js'

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
const GENS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

/** Generation selects shared with "New run": Pokémon data and move data. */
export function GenFields({ monGen, movesGen, onChange }) {
  return (
    <>
      <label title="Typing, learnsets and abilities">Pokémon follow<select value={monGen} onChange={(e) => onChange({ monGen: Number(e.target.value) })}>
        {GENS.map((g) => <option key={g} value={g}>Gen {ROMAN[g]}</option>)}
      </select></label>
      <label title="Power, type and accuracy">Moves follow<select value={movesGen} onChange={(e) => onChange({ movesGen: Number(e.target.value) })}>
        {GENS.map((g) => <option key={g} value={g}>Gen {ROMAN[g]}</option>)}
      </select></label>
    </>
  )
}

/** Read a randomizer log file into { file, sets, evos, mons }, or throw with a readable reason. */
export async function readLogFile(file) {
  const text = await file.text()
  const sets = parseRandomizerLog(text)
  if (sets.length === 0) throw new Error('No “--Wild Pokemon--” section in this file. Is it a Universal Pokémon Randomizer ZX log, with wild Pokémon randomized?')
  return { file: file.name, sets, evos: parseLogEvolutions(text), mons: parseLogMons(text) }
}

export default function RunSettings({ run, rows, logs, setLog, onRunChange, onClose, me, setMe }) {
  const ref = useRef(null)
  const [copied, setCopied] = useState(false)
  const invite = `${window.location.origin}/join/${run.invite_code}`
  const s = runSettings(run)
  const [f, setF] = useState({ ...s, p1: run.player1_name, p2: run.player2_name })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (changes) => setF((x) => ({ ...x, ...changes }))
  useEffect(() => { ref.current?.showModal() }, [])

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const rules = { ...(run.rules ?? {}), pokemon_gen: f.monGen, moves_gen: f.movesGen, separate_nicknames: !f.sharedNames, hide_bosses: !f.bosses }
    try {
      onRunChange(await updateRun(run.id, { rules, player1_name: f.p1.trim() || 'Player 1', player2_name: f.p2.trim() || 'Player 2' }))
      onClose()
    } catch (err) {
      setBusy(false)
      setError(`Couldn’t save the settings: ${err.message}`)
    }
  }

  // Upload or remove my log online, with the error shown here when it fails.
  async function run_(task) {
    setBusy(true)
    try { await task(); setError('') } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const loadLog = (file) => run_(async () => setLog(await readLogFile(file)))
  const names = { p1: run.player1_name, p2: run.player2_name }
  const log = me ? logs[me] : null
  const partner = me && PLAYERS.find((p) => p !== me)
  const missing = log ? rows.filter((r) => logSetsFor(r.area, log.sets).length === 0).map((r) => r.area) : []

  return (
    <dialog ref={ref} className="setup-dialog" onCancel={onClose} onClose={onClose}>
      <form onSubmit={save}>
        <header className="setup-head">
          <h3>Settings · {run.title}</h3>
          <button type="button" className="close" onClick={onClose} aria-label="Close">×</button>
        </header>

        <section className="setup-step">
          <h4>You</h4>
          <div className="form-grid">
            <label>On this device I am<select value={me ?? ''} onChange={(e) => setMe(e.target.value || null)}>
              <option value="">Not set (edit both players)</option>
              {PLAYERS.map((p) => <option key={p} value={p}>{run[p === 'p1' ? 'player1_name' : 'player2_name']}</option>)}
            </select></label>
          </div>
          <p className="status small-print">You fill in your own catches; your partner’s show up when they save theirs. Remembered on this device only, saved straight away.</p>
        </section>

        <section className="setup-step">
          <h4>Players</h4>
          <div className="form-grid">
            <label>Player 1<input value={f.p1} maxLength={30} placeholder="Player 1" onChange={(e) => set({ p1: e.target.value })} /></label>
            <label>Player 2<input value={f.p2} maxLength={30} placeholder="Player 2" onChange={(e) => set({ p2: e.target.value })} /></label>
          </div>
          {run.partner_id ? <p className="status small-print">Your partner has joined: you both see and edit this run.</p> : (
            <>
              <div className="form-grid">
                <label className="wide">Invite link<input readOnly value={invite} onFocus={(e) => e.target.select()} /></label>
              </div>
              <div className="toolbar">
                <button type="button" className="chip-button" onClick={() => navigator.clipboard.writeText(invite).then(() => setCopied(true), () => setError('Couldn’t copy. Select the link and copy it yourself.'))}>{copied ? 'Copied' : 'Copy invite link'}</button>
              </div>
              <p className="status small-print">Send this to your partner only. The first person who joins with it can edit this run; after that it stops working.</p>
            </>
          )}
        </section>

        <section className="setup-step">
          <h4>Generations</h4>
          <div className="form-grid">
            <label>Game played (type chart)<input value={`Gen ${ROMAN[run.generation]}`} disabled /></label>
            <GenFields monGen={f.monGen} movesGen={f.movesGen} onChange={set} />
          </div>
          <p className="status small-print">Pokémon: typing, learnsets, abilities. Moves: power, type, accuracy. A randomizer can update either to a newer generation (Leech Life: 20 power before Gen VII, 80 after). Match what you picked there.</p>
        </section>

        <section className="setup-step">
          <h4>Names and surprises</h4>
          <fieldset className="toggles">
            <label><input type="checkbox" checked={!f.sharedNames} onChange={(e) => set({ sharedNames: !e.target.checked })} /> Give each Pokémon its own nickname (off: one name per linked pair)</label>
            <label><input type="checkbox" checked={f.bosses} onChange={(e) => set({ bosses: e.target.checked })} /> Show the bosses ahead (names, types, Boss prep). Off for surprise runs.</label>
          </fieldset>
        </section>

        <section className="setup-step">
          <h4>Randomizer logs</h4>
          {me ? (
            <div className="toolbar">
              <label>{log ? `Replace ${names[me]}’s log` : `Upload ${names[me]}’s log`}<input type="file" accept=".log,.txt" disabled={busy} onChange={(e) => e.target.files[0] && loadLog(e.target.files[0])} /></label>
              {log && <button type="button" className="chip-button" disabled={busy} onClick={() => run_(() => setLog(null))}>Remove my log</button>}
            </div>
          ) : <p className="rule-warning">Pick who you are on this device first: each player uploads their own log.</p>}
          {log && (
            <p className="status small-print">
              {log.file}: {log.sets.length} encounter sets, {rows.length - missing.length} of {rows.length} areas matched
              {log.evos?.length ? `, ${log.evos.length} changed evolutions` : ''}.
              {missing.length > 0 && ` No match (gifts, starters or different names): ${missing.join(', ')}.`}
            </p>
          )}
          {log && !log.mons && <p className="rule-warning">This log was uploaded before the site could read base stats and abilities. Upload the same file again to see them on the Pokémon cards.</p>}
          {partner && <p className="status small-print">{names[partner]}: {logs[partner] ? logs[partner].file : 'no log uploaded yet'}.</p>}
          <p className="status small-print">The .log from Universal Pokémon Randomizer ZX. Saved online (applies straight away): each of you sees the Pokémon of your own game, on any device.</p>
        </section>

        {error && <p className="status error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="link-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        </div>
      </form>
    </dialog>
  )
}

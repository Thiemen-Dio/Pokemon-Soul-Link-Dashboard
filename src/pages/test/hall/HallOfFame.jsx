// Hall of Fame (test project): every beaten run with the team that beat it, like the games' Hall of Fame.
// A beaten run enters with a button press, which saves its team as it is then (hall_of_fame), so later edits don't change it.
import { useEffect, useState } from 'react'
import { spriteUrl } from '../../../api/pokeapi.js'
import { getTypeRoster } from '../../../api/pokeapiGraphql.js'
import { enterHallOfFame, getEncounters, getHallOfFame, getRuns } from '../../../api/soullink.js'
import { gameLabel } from '../../../api/games.js'
import { PLAYERS } from '../../../soullink/rules.js'
import './hall.css'

// Copied from the run page data (test copy removed after release): shared nicknames come from the run settings.
const nickname = (row, player, settings) => (settings?.sharedNames ? row.p1_nickname || row.p2_nickname : row[`${player}_nickname`]) || ''
const runSettings = (run) => ({ sharedNames: run.rules?.separate_nicknames !== true })

const dateText = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
const days = (from, to) => Math.max(1, Math.round((new Date(to) - new Date(from)) / 86400000))

/** The snapshot saved for a beaten run: its team pairs and a few numbers. */
export function hallEntry(run, encounters) {
  const team = encounters.filter((e) => e.status === 'team').sort((a, b) => a.sort_order - b.sort_order)
    .map(({ area, p1_pokemon_id, p2_pokemon_id, p1_nickname, p2_nickname, p1_build, p2_build }) => ({ area, p1_pokemon_id, p2_pokemon_id, p1_nickname, p2_nickname, p1_build, p2_build }))
  const caught = encounters.filter((e) => e.p1_pokemon_id || e.p2_pokemon_id)
  return {
    run_id: run.id,
    team,
    stats: {
      won_at: run.updated_at, // when the run was last changed, i.e. marked beaten
      pairs: caught.length,
      fallen: encounters.filter((e) => e.status === 'dead').length,
      areas: encounters.filter((e) => e.status !== 'pending').length,
    },
  }
}

export default function HallOfFame() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    Promise.all([getRuns(), getHallOfFame(), getTypeRoster()])
      .then(([runs, hall, roster]) => setData({ runs: runs.filter((r) => r.mine), hall, rosterById: Object.fromEntries(roster.map((e) => [e.id, e])) }))
      .catch((e) => setError(e.message))
  }, [])

  async function enter(run) {
    setBusy(run.id)
    try {
      const saved = await enterHallOfFame(hallEntry(run, await getEncounters(run.id)))
      setData((d) => ({ ...d, hall: [...d.hall, saved] }))
      setError('')
    } catch (e) {
      setError(`Couldn’t enter ${run.name}: ${e.message}`)
    }
    setBusy(null)
  }

  if (error && !data) return <p className="status error">{error}</p>
  if (!data) return <p className="status">Opening the Hall of Fame…</p>
  const { runs, hall, rosterById } = data
  const byId = Object.fromEntries(runs.map((r) => [r.id, r]))
  const waiting = runs.filter((r) => r.status === 'won' && !hall.some((h) => h.run_id === r.id))
  const entries = hall.filter((h) => byId[h.run_id]).sort((a, b) => (b.stats.won_at ?? b.entered_at).localeCompare(a.stats.won_at ?? a.entered_at))

  return (
    <section className="dash-page hall">
      <div className="page-head"><h2>Test · Hall of Fame</h2></div>
      <p className="status small-print">Every beaten run with the team that did it. Saved online when a run enters, so it stays as it was.</p>
      {error && <p className="status error">{error}</p>}

      {waiting.map((run) => (
        <div key={run.id} className="hall-waiting">
          <span><strong>{run.name}</strong> is beaten and waiting to enter.</span>
          <button type="button" className="primary-button" disabled={busy === run.id} onClick={() => enter(run)}>{busy === run.id ? 'Entering…' : 'Enter the Hall of Fame'}</button>
        </div>
      ))}

      {entries.length === 0 && waiting.length === 0 && <p className="status">No beaten runs yet. Mark a run as beaten and it can enter here.</p>}

      <ol className="hall-list">
        {entries.map((h, i) => {
          const run = byId[h.run_id]
          const names = { p1: run.player1_name, p2: run.player2_name }
          const settings = runSettings(run)
          const label = (pair, p) => nickname(pair, p, settings) || rosterById[pair[`${p}_pokemon_id`]]?.label || '—'
          const wonAt = h.stats.won_at ?? h.entered_at
          return (
            <li key={h.run_id} className="hall-entry">
              <header>
                <span className="hall-number">#{entries.length - i}</span>
                <div>
                  <h3>{run.name}</h3>
                  <p className="status small-print">{gameLabel(run.base_game)}{run.randomized ? ' · Randomized' : ''} · {names.p1} & {names.p2}</p>
                </div>
                <p className="hall-date">Beaten {dateText(wonAt)}</p>
              </header>
              <ul className="hall-team">
                {h.team.map((pair) => (
                  <li key={pair.area}>
                    <div className="hall-pair">
                      {PLAYERS.map((p) => (
                        <figure key={p}>
                          {pair[`${p}_pokemon_id`] ? <img className="pixel" src={spriteUrl(pair[`${p}_pokemon_id`])} alt="" width="72" height="72" loading="lazy" /> : <span className="hall-empty">?</span>}
                          <figcaption>{label(pair, p)}<span className="small-print"> · {names[p]}</span></figcaption>
                        </figure>
                      ))}
                    </div>
                    <span className="small-print status">{pair.area}</span>
                  </li>
                ))}
              </ul>
              {h.team.length === 0 && <p className="status small-print">No team was saved for this run.</p>}
              <p className="hall-stats small-print">
                <span><strong>{h.stats.pairs}</strong> pairs caught</span>
                <span><strong>{h.stats.fallen}</strong> fallen</span>
                <span><strong>{h.stats.areas}</strong> areas used</span>
                <span><strong>{days(run.created_at, wonAt)}</strong> days</span>
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

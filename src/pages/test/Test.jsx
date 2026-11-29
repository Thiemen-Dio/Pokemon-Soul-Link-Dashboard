// Test playground: try new ideas here before they go to prod (src/pages/prod).
// Same database as prod: anything that saves here (a card's moves, item, evolving) changes the real runs.
// Each project is its own tab and is released to prod on its own:
//   PC box (PcBox.jsx + MonCard.jsx) · Pokédex (pokedex/) · Run page (run/) · Achievements (achievements/) · Hall of Fame (hall/).
import { useEffect, useMemo, useState } from 'react'
import { NavLink, Navigate, useParams } from 'react-router-dom'
import PokedexProject from './pokedex/PokemonTab.jsx'
import { TestRunPage } from './run/MyRuns.jsx'
import AchievementsProject from './achievements/AchievementsProject.jsx'
import HallOfFame from './hall/HallOfFame.jsx'
import RandomizerProject from './randomizer/RandomizerProject.jsx'
import { chartForGeneration, getTypeData } from '../../api/pokeapi.js'
import { getEvolutionFamilies, getTypeRoster } from '../../api/pokeapiGraphql.js'
import { getEncounters, getRuns, saveEncounter } from '../../api/soullink.js'
import { gameLabel } from '../../api/games.js'
import { areaRows, teamClash } from '../../soullink/rules.js'
import PcBox from './PcBox.jsx'
import './test.css'

const PROJECTS = [
  { id: 'pc', label: 'PC box' },
  { id: 'pokedex', label: 'Pokédex' },
  { id: 'run', label: 'Run page' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'hall', label: 'Hall of Fame' },
  { id: 'randomizer', label: 'Randomizer' },
  { id: 'ideas', label: 'Ideas' },
]

/** /test/:project — one tab per test project. */
export default function Test() {
  const { project = 'pc' } = useParams()
  if (!PROJECTS.some((p) => p.id === project)) return <Navigate to="/test" replace />
  return (
    <>
      <nav className="tabs test-projects" aria-label="Test projects">
        {PROJECTS.map((p) => <NavLink key={p.id} to={`/test/${p.id}`} className={p.id === project ? 'active' : undefined}>{p.label}</NavLink>)}
      </nav>
      {project === 'pc' && <PcBoxProject />}
      {project === 'pokedex' && (
        <section className="test-dex">
          <div className="page-head"><h2>Test · Pokédex</h2></div>
          <PokedexProject />
        </section>
      )}
      {project === 'run' && <TestRunPage />}
      {project === 'achievements' && <AchievementsProject />}
      {project === 'hall' && <HallOfFame />}
      {project === 'randomizer' && <RandomizerProject />}
      {project === 'ideas' && <Ideas />}
    </>
  )
}

function PcBoxProject() {
  const [runs, setRuns] = useState(null)
  const [runId, setRunId] = useState(null)
  const [encounters, setEncounters] = useState(null)
  const [roster, setRoster] = useState([])
  const [chart, setChart] = useState(null)
  const [families, setFamilies] = useState({})
  const [error, setError] = useState('')

  // Runs, newest first; start on the run in progress.
  useEffect(() => {
    getRuns().then((list) => {
      const sorted = [...list].reverse()
      setRuns(sorted)
      setRunId((sorted.find((r) => r.status === 'active') ?? sorted[0])?.id ?? null)
    }).catch((e) => setError(e.message))
    getTypeRoster().then(setRoster).catch(() => setError('Couldn’t load Pokémon data from PokeAPI.'))
    getEvolutionFamilies().then(setFamilies).catch(() => setFamilies({}))
  }, [])
  const run = runs?.find((r) => r.id === runId)
  const gen = run?.generation

  useEffect(() => {
    if (!runId) return
    setEncounters(null)
    getEncounters(runId).then(setEncounters).catch((e) => setError(e.message))
  }, [runId])
  useEffect(() => {
    if (gen) getTypeData().then((t) => setChart(chartForGeneration(t, gen))).catch(() => setChart({}))
  }, [gen])

  const rosterById = useMemo(() => Object.fromEntries(roster.map((e) => [e.id, e])), [roster])

  // Save fields on one area (a Pokémon's build, an evolution). Same team rule as prod: a type clash goes to the PC.
  async function saveRow(r, changes) {
    const clash = teamClash(encounters, { ...r, ...changes }, rosterById, gen)
    if (clash) changes = { ...changes, status: 'box' }
    try {
      const saved = await saveEncounter(run.id, r.area, r.sort_order, changes)
      setEncounters((list) => [...list.filter((e) => e.area !== saved.area), saved])
      setError(clash ? `${r.area} went to the PC: it now shares ${clash.type} with ${clash.area} on the team.` : '')
    } catch (e) {
      setError(`Couldn’t save ${r.area}: ${e.message}`)
    }
  }

  return (
    <section className="dash-page test-box">
      <div className="page-head">
        <h2>Test · PC box</h2>
        {runs && (
          <label className="run-status">
            Run
            <select value={runId ?? ''} onChange={(e) => setRunId(e.target.value)}>
              {runs.map((r) => <option key={r.id} value={r.id}>{r.name} · {gameLabel(r.base_game)}</option>)}
            </select>
          </label>
        )}
      </div>
      <p className="status small-print">A copy of the PC box to change freely. Saving here changes the real run.</p>
      {error && <p className="status error">{error}</p>}
      {!run || !encounters ? <p className="status">Loading…</p> : (
        <div className="dash-card">
          <PcBox run={run} rows={areaRows(run.base_game, encounters)} encounters={encounters} families={families} rosterById={rosterById}
            names={{ p1: run.player1_name, p2: run.player2_name }} chart={chart} onSave={saveRow} />
        </div>
      )}
    </section>
  )
}


// Ideas for later, written down so they don't get lost. Not built yet.
const IDEAS = [
  { title: 'Team planner + PC box side by side', note: 'On the run page: the PC box and the team planner next to each other, so you can build the team straight from the box. Exact layout still to decide.', added: '2026-11-29' },
]

function Ideas() {
  return (
    <section className="dash-page">
      <div className="page-head"><h2>Test · Ideas</h2></div>
      <p className="status small-print">Ideas for later. Nothing here is built yet.</p>
      <ul className="run-cards">
        {IDEAS.map((i) => (
          <li key={i.title} className="run-card">
            <strong>{i.title}</strong>
            <span>{i.note}</span>
            <span className="status small-print">Added {i.added}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

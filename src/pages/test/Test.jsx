// Test playground: try new ideas here before they go to prod (src/pages/prod).
// Same database as prod: anything that saves here (a card's moves, item, evolving) changes the real runs.
// Each project is its own tab and is released to prod on its own:
//   Run page (run/) · Achievements (achievements/) · Hall of Fame (hall/) · Randomizer (randomizer/).
// Projects already live with no test changes are removed; ask to copy one back from prod to change it.
import { NavLink, Navigate, useParams } from 'react-router-dom'
import { TestRunPage } from './run/MyRuns.jsx'
import AchievementsProject from './achievements/AchievementsProject.jsx'
import HallOfFame from './hall/HallOfFame.jsx'
import RandomizerProject from './randomizer/RandomizerProject.jsx'
import './test.css'

const PROJECTS = [
  { id: 'run', label: 'Run page' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'hall', label: 'Hall of Fame' },
  { id: 'randomizer', label: 'Randomizer' },
  { id: 'ideas', label: 'Ideas' },
]

/** /test/:project — one tab per test project. */
export default function Test() {
  const { project = 'run' } = useParams()
  if (!PROJECTS.some((p) => p.id === project)) return <Navigate to="/test" replace />
  return (
    <>
      <nav className="tabs test-projects" aria-label="Test projects">
        {PROJECTS.map((p) => <NavLink key={p.id} to={`/test/${p.id}`} className={p.id === project ? 'active' : undefined}>{p.label}</NavLink>)}
      </nav>
      {project === 'run' && <TestRunPage />}
      {project === 'achievements' && <AchievementsProject />}
      {project === 'hall' && <HallOfFame />}
      {project === 'randomizer' && <RandomizerProject />}
      {project === 'ideas' && <Ideas />}
    </>
  )
}

// Ideas for later, written down so they don't get lost. Not built yet.
const IDEAS = [
  { title: 'Separate test dashboard', note: 'Move the whole test part out of the site into its own dashboard on a separate localhost. Until then: a project released to prod disappears from test.', added: '2026-12-12' },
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

// Whose fault was it? The pick for one death, and the score over many.
import { spriteUrl } from '../api/pokeapi.js'
import { PLAYERS, sabotage } from '../soullink/rules.js'

const KINDS = {
  sabotage: ['🗡️', 'Saboteur', 'threw away the other’s better Pokémon'],
  self: ['🤡', 'Self-saboteur', 'threw away their own better Pokémon'],
}

/** One button per player; clicking the picked one again clears it. With `row`: shows that player's Pokémon too. */
export function FaultPick({ value, names, row, onPick }) {
  return (
    <div className="fault-pick" role="group" aria-label="Whose fault?">
      {PLAYERS.map((p) => (
        <button key={p} type="button" className="chip-button" aria-pressed={value === p} onClick={() => onPick(value === p ? null : p)}>
          {row?.[`${p}_pokemon_id`] && <img className="pixel" src={spriteUrl(row[`${p}_pokemon_id`])} alt="" width="40" height="40" />}
          {names[p]}
        </button>
      ))}
    </div>
  )
}

/** Under a grave: was the better Pokémon the other's or their own? */
export function SabotageTag({ row, stats }) {
  const kind = KINDS[sabotage(row, stats)]
  return kind ? <span className="small-print" title={kind[2]}>{kind[0]} {kind === KINDS.self ? 'Self-sabotage' : 'Sabotage'}</span> : null
}

/** deaths: rows with a fault ('p1' | 'p2' | null). stats: see sabotage(). */
export function FaultScore({ deaths, stats, names, note }) {
  const [a, b] = PLAYERS.map((p) => deaths.filter((e) => e.fault === p).length)
  const open = deaths.length - a - b
  const verdict = a + b === 0 ? 'No blame yet.' : a === b ? 'Equally hopeless.' : `${names[a > b ? 'p1' : 'p2']} is the official failure.`
  // The two titles go to whoever did it most.
  const titles = Object.entries(KINDS).map(([kind, [icon, title, why]]) => {
    const [x, y] = PLAYERS.map((p) => deaths.filter((e) => e.fault === p && sabotage(e, stats) === kind).length)
    const who = x === y ? (x ? `${names.p1} & ${names.p2}` : 'nobody yet') : names[x > y ? 'p1' : 'p2']
    return <li key={kind}>{icon} {title}: <strong>{who}</strong>{x + y > 0 && <span className="status small-print"> {why} {Math.max(x, y)}×</span>}</li>
  })
  return (
    <div className="fault-score">
      <p><span>{names.p1} <strong>{a}</strong></span><span className="vs" aria-label="against">💀</span><span><strong>{b}</strong> {names.p2}</span></p>
      <p className="status small-print"><strong>{verdict}</strong> {note}{open > 0 && ` ${open} ${open === 1 ? 'death has' : 'deaths have'} nobody to blame yet.`}</p>
      <ul>{titles}</ul>
    </div>
  )
}

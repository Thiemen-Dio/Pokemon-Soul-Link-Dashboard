// Randomizer project (test): step 1, measuring. Reads the ROM export from soullink-randomizer (public/test/randomizer)
// and shows the game's own boss curve and where every evolution lands on it, against the Soul Link design rules.
import { useEffect, useMemo, useState } from 'react'
import { spriteUrl } from '../../../api/pokeapi.js'
import { bossCurve, evolutionCheck } from './curve.js'

const title = (s) => s.toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase())

function Mon({ id, name, note }) {
  return (
    <li className="rando-mon" title={note ? `${name} · ${note}` : name}>
      <img className="pixel" src={spriteUrl(id)} alt="" width="40" height="40" loading="lazy" />
      <span>{name}{note && <span className="small-print status"> {note}</span>}</span>
    </li>
  )
}

export default function RandomizerProject() {
  const game = 'heartgold' // shortcut: one export so far, add a game picker when there's a second
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    fetch(`/test/randomizer/${game}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`No export for ${game}`)))).then(setData).catch((e) => setError(e.message))
  }, [game])

  const view = useMemo(() => {
    if (!data) return null
    const curve = bossCurve(data)
    const evos = evolutionCheck(data, curve)
    const names = Object.fromEntries(data.pokemon.map((p) => [p.id, title(p.name)]))
    return { curve, evos, names }
  }, [data])

  if (error) return <p className="status error">{error}</p>
  if (!view) return <p className="status">Reading the ROM export…</p>
  const { curve, evos, names } = view
  const late = evos.filter((e) => e.late)
  const windows = curve.filter((b) => evos.some((e) => e.before?.tag === b.tag))
  const arrow = (e) => `${names[e.from]} → ${names[e.to]}`

  return (
    <section className="dash-page rando">
      <div className="page-head"><h2>Test · Randomizer</h2></div>
      <p className="status small-print">
        Step 1, measuring: {data.rom} as it is, read from your own ROM by our randomizer (nothing changed). {data.pokemon.length} Pokémon, {data.areas.length} wild tables, {data.trainers.length} trainers.
      </p>

      <section className="dash-card">
        <h3>Boss curve</h3>
        <p className="status small-print">The ace level of each boss on the first fight (rematches left out). This is the strength curve the wild Pokémon and evolutions should follow.</p>
        <ol className="rando-curve">
          {curve.map((b, i) => (
            <li key={b.tag}>
              <strong>{b.label}</strong>
              <span className="rando-ace">Lv {b.ace}{i > 0 && <span className="small-print status"> ({b.ace - curve[i - 1].ace >= 0 ? '+' : ''}{b.ace - curve[i - 1].ace})</span>}</span>
              <span className="rando-team">{b.team.map((m, j) => <img key={j} className="pixel" src={spriteUrl(m.id)} alt={names[m.id]} title={`${names[m.id]} Lv ${m.level}`} width="40" height="40" loading="lazy" />)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="dash-card">
        <h3>Evolutions that break the rules</h3>
        <h4>Only after the Champion ({late.length})</h4>
        <p className="status small-print">Final forms you can’t reach before the Elite Four cap (Lv {curve.find((b) => b.tag === 'CHAMPION')?.ace}). Design rule: these get an earlier level.</p>
        <ul className="rando-mons">{late.map((e) => <Mon key={`${e.from}-${e.to}`} id={e.to} name={arrow(e)} note={`Lv ${e.level}`} />)}</ul>
        <h4>Trade evolutions ({evos.filter((e) => e.group === 'trade').length})</h4>
        <p className="status small-print">Design rule: trade becomes a level-up; trade with an item becomes level-up while holding it.</p>
        <ul className="rando-mons">{evos.filter((e) => e.group === 'trade').map((e) => <Mon key={`${e.from}-${e.to}`} id={e.to} name={arrow(e)} note={e.method === 'TRADE_ITEM' ? '+ item' : ''} />)}</ul>
        <h4>Item evolutions ({evos.filter((e) => e.group === 'item').length})</h4>
        <p className="status small-print">These keep their item: the difficulty comes from where the item can be found (step 3).</p>
        <ul className="rando-mons">{evos.filter((e) => e.group === 'item').map((e) => <Mon key={`${e.from}-${e.to}`} id={e.to} name={arrow(e)} />)}</ul>
      </section>

      <section className="dash-card">
        <h3>When level evolutions happen</h3>
        <p className="status small-print">Each level evolution under the first boss whose ace is at or above that level.</p>
        {windows.map((b) => (
          <details key={b.tag} className="rando-window">
            <summary><strong>Before {b.label}</strong> <span className="status small-print">Lv {b.ace} · {evos.filter((e) => e.before?.tag === b.tag).length} evolutions</span></summary>
            <ul className="rando-mons">{evos.filter((e) => e.before?.tag === b.tag).sort((x, y) => x.level - y.level).map((e) => <Mon key={`${e.from}-${e.to}`} id={e.to} name={arrow(e)} note={`Lv ${e.level}`} />)}</ul>
          </details>
        ))}
      </section>
    </section>
  )
}

// /overlay?key=… — the team strip for OBS (Browser Source), no login needed. See-through background,
// checks for changes every 5 seconds. Read-only. The link is on the run page, under Share & stream.
import { useEffect, useState } from 'react'
import { spriteUrl } from '../../../api/pokeapi.js'
import { getOverlay } from '../../../api/soullink.js'
import './my-runs.css'

export default function OverlayPage() {
  const [run, setRun] = useState(null)
  const [error, setError] = useState('')

  // See-through page while the overlay is open.
  useEffect(() => {
    const root = document.documentElement
    const before = root.style.background
    root.style.background = 'transparent'
    return () => { root.style.background = before }
  }, [])

  useEffect(() => {
    const oldLink = 'This overlay link no longer works. Copy the new one from the run page, under Share & stream.'
    const key = new URLSearchParams(location.search).get('key')
    if (!key) return setError(oldLink)
    const load = () => getOverlay(key)
      .then((r) => { setRun(r); setError(r ? '' : oldLink) })
      .catch((e) => setError(e.message))
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [])

  // Options in the link: ?size=small|large  &names=off  &theme=light
  const params = new URLSearchParams(location.search)
  const px = { small: 48, large: 96 }[params.get('size')] ?? 64
  const showNames = params.get('names') !== 'off'
  const light = params.get('theme') === 'light'

  if (error) return <p className="overlay-error">{error}</p>
  if (!run) return null
  const { team, dead } = run
  return (
    <div className="overlay-only">
      <div className={light ? 'overlay-strip light' : 'overlay-strip'}>
        <span className="overlay-run">{run.name}</span>
        {team.length === 0 && <span className="overlay-empty">No team yet</span>}
        {team.map((r) => (
          <span key={r.id} className="overlay-pair" title={r.area}>
            {r.p1_pokemon_id && <img className="pixel" src={spriteUrl(r.p1_pokemon_id)} alt="" width={px} height={px} />}
            <span className="overlay-link" />
            {r.p2_pokemon_id && <img className="pixel" src={spriteUrl(r.p2_pokemon_id)} alt="" width={px} height={px} />}
          </span>
        ))}
        {showNames && <span className="overlay-names">{run.player1_name} ↔ {run.player2_name} · {dead} fallen</span>}
      </div>
    </div>
  )
}

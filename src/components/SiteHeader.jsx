import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { supabase } from '../api/supabase.js'

/**
 * Hide when scrolling down, show again as soon as the user scrolls up.
 * Small jitters (< 8px) are ignored so the bar doesn't flicker.
 */
function useHideOnScrollDown() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y < 80) {
        setHidden(false)
        lastY = y
      } else if (y > lastY + 8) {
        setHidden(true)
        lastY = y
      } else if (y < lastY - 8) {
        setHidden(false)
        lastY = y
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return hidden
}

/** Light/dark switch, remembered on this device (index.html reads it back). CSS shows the right icon. */
function ThemeButton() {
  function toggle() {
    const root = document.documentElement
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    root.dataset.theme = next
    try { localStorage.setItem('dash-theme', next) } catch { /* not remembered */ }
  }
  return (
    <button type="button" className="logout theme-button" title="Light or dark mode" aria-label="Switch between light and dark mode" onClick={toggle}>
      <svg className="moon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></svg>
      <svg className="sun" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    </button>
  )
}

export default function SiteHeader({ email }) {
  const hidden = useHideOnScrollDown()
  const { pathname } = useLocation()
  const onPokedex = pathname.startsWith('/pokedex')

  return (
    <header className={hidden ? 'site-header hidden' : 'site-header'}>
      <nav className="nav">
        <span className="brand">Soul Link</span>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/my-runs">My runs</NavLink>
        <NavLink to="/pokedex">Pokédex</NavLink>
        <NavLink to="/release-notes">Release notes</NavLink>
        {import.meta.env.DEV && <NavLink to="/test">Test</NavLink>}
        <ThemeButton />
        <button type="button" className="logout" title={email ? `Logged in as ${email}` : undefined} onClick={() => supabase?.auth.signOut()}>
          Log out
        </button>
      </nav>
      {onPokedex && (
        <nav className="tabs-bar" aria-label="Pokédex sections">
          <div className="tabs">
            <NavLink to="/pokedex" end>Pokémon</NavLink>
            <NavLink to="/pokedex/types">Types</NavLink>
            <NavLink to="/pokedex/abilities">Abilities</NavLink>
            <NavLink to="/pokedex/moves">Moves</NavLink>
          </div>
        </nav>
      )}
    </header>
  )
}

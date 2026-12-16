// "+ New version": the next try of a run. Same settings and partner, an empty run log and new randomizer logs.
import { useEffect, useRef, useState } from 'react'
import { getStarterNames, newVersion, saveRandomizerLog } from '../../../api/soullink.js'
import { readLogFile } from './RunSettings.jsx'

export default function NewVersion({ run, versions, me, names, onClose, onStarted }) {
  const ref = useRef(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { ref.current?.showModal() }, [])
  const [starters, setStarters] = useState(null)
  useEffect(() => { getStarterNames(versions).then(setStarters).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function start(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const log = file && await readLogFile(file) // a wrong file stops here, before anything is made
      const id = await newVersion(run.id, starters)
      if (!id) throw new Error('this run isn’t yours')
      const logError = log ? await saveRandomizerLog(id, me, log).then(() => '', (err) => `v${run.version + 1} is ready, but your log wasn’t saved: ${err.message}. Upload it in ⚙ Settings.`) : ''
      await onStarted(id, logError)
    } catch (err) {
      setBusy(false)
      setError(`Couldn’t start a new version: ${err.message}`)
    }
  }

  return (
    <dialog ref={ref} className="setup-dialog" onCancel={onClose} onClose={onClose}>
      <form onSubmit={start}>
        <header className="setup-head">
          <h3>Start {run.name} v{run.version + 1}</h3>
          <button type="button" className="close" onClick={onClose} aria-label="Close">×</button>
        </header>
        <section className="setup-step">
          <p>You start again with an empty run log. The names, rules, partner and overlay link stay the same.</p>
          {starters && <p>Your starters are called <strong>{[...new Set(Object.values(starters))].join(' & ')}</strong> again. You can change that in the run log.</p>}
          <p className="status small-print">v{run.version} is kept with everything in it{run.status === 'active' && ' and is marked as lost'}.</p>
        </section>
        <section className="setup-step">
          <h4>New randomizer log</h4>
          {me ? (
            <div className="toolbar"><label>{names[me]}’s new log (optional)<input type="file" accept=".log,.txt" disabled={busy} onChange={(e) => setFile(e.target.files[0] ?? null)} /></label></div>
          ) : <p className="status small-print">Upload the new logs in ⚙ Settings once v{run.version + 1} has started.</p>}
          {me && <p className="status small-print">Your partner uploads their own in ⚙ Settings.</p>}
        </section>
        {error && <p className="status error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="link-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Starting…' : `Start v${run.version + 1}`}</button>
        </div>
      </form>
    </dialog>
  )
}

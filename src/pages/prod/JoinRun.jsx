// /join/:code: the invite link a run's owner sends to their partner. Opens the run once joined.
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { joinRun } from '../../api/soullink.js'

export default function JoinRun() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => setError(''), [code])

  async function join() {
    setBusy(true)
    try {
      const id = await joinRun(code)
      if (id) return navigate(`/my-runs/${id}`, { replace: true })
      setError('This invite link doesn’t work: it’s incomplete, or someone already joined this run.')
    } catch (e) {
      // A code that isn't a code at all is refused by the database as "invalid input syntax".
      setError(/invalid input/.test(e.message) ? 'This invite link is incomplete. Ask for it again.' : `Couldn’t join: ${e.message}`)
    }
    setBusy(false)
  }

  return (
    <section className="dash-page">
      <h2>Join a Soul Link run</h2>
      <p className="status">You’ve been invited as a partner. You’ll both see and edit this run.</p>
      {error && <p className="status error" role="alert">{error}</p>}
      <div className="toolbar">
        <button type="button" className="primary-button" disabled={busy} onClick={join}>{busy ? 'Joining…' : 'Join this run'}</button>
        <Link to="/my-runs" className="link-button">Not now</Link>
      </div>
    </section>
  )
}

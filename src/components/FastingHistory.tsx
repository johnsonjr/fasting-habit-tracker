import { useState, type FormEvent } from 'react'
import type { FastingSession } from '../types'
import { buildSession, toLocalInput, validateTimes } from '../utils/sessions'
import { formatDate } from '../utils/dates'
import { formatDuration } from '../utils/duration'

interface Props {
  sessions: FastingSession[]
  targetMinutes: number
  onChange: (id: string, next: FastingSession | null) => void
}

function SessionForm({ session, onSave, onCancel }: { session: FastingSession; onSave: (next: FastingSession) => void; onCancel: () => void }) {
  const [start, setStart] = useState(toLocalInput(session.startAt))
  const [end, setEnd] = useState(toLocalInput(session.endAt))
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const from = new Date(start)
    const to = new Date(end)
    const problem = validateTimes(from, to)
    if (problem) return setError(problem)
    onSave(buildSession(session.id, from, to, session.targetMinutes))
  }

  return (
    <form className="session-form" onSubmit={submit}>
      <label>Started<input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required /></label>
      <label>Ended<input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} required /></label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="panel-actions">
        <button className="button compact" type="submit">Save fast</button>
        <button className="text-button" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function FastingHistory({ sessions, targetMinutes, onChange }: Props) {
  const [editing, setEditing] = useState<FastingSession | null>(null)
  const [showAll, setShowAll] = useState(false)
  const sorted = [...sessions].sort((a, b) => b.endAt.localeCompare(a.endAt))

  function addMissed() {
    const end = new Date(Date.now() - 60000)
    const start = new Date(end.getTime() - targetMinutes * 60000)
    setEditing(buildSession(`manual-${Date.now()}`, start, end, targetMinutes))
  }

  const isNew = editing !== null && !sessions.some((session) => session.id === editing.id)
  const form = (session: FastingSession) => (
    <SessionForm session={session} onCancel={() => setEditing(null)} onSave={(next) => { onChange(next.id, next); setEditing(null) }} />
  )

  return (
    <section className="card" aria-labelledby="sessions-heading">
      <div className="section-heading">
        <div><p className="eyebrow">Fasting</p><h2 id="sessions-heading">Past fasts</h2></div>
        <button className="text-button" onClick={addMissed}>Add a missed fast</button>
      </div>
      {isNew && form(editing)}
      {sorted.length === 0 && !isNew && <div className="empty-chart">Finished fasts appear here.</div>}
      <ul className="session-list">
        {sorted.slice(0, showAll ? undefined : 5).map((session) => {
          const label = formatDate(session.endDate, { weekday: 'short', month: 'short', day: 'numeric' })
          return (
            <li key={session.id}>
              {editing?.id === session.id ? form(session) : (
                <div className="session-row">
                  <span><strong>{label}</strong> {formatDuration(new Date(session.endAt).getTime() - new Date(session.startAt).getTime())} · {session.completed ? 'Target reached' : 'Ended early'}</span>
                  <span>
                    <button className="text-button" aria-label={`Edit fast ending ${label}`} onClick={() => setEditing(session)}>Edit</button>
                    <button className="text-button danger" aria-label={`Delete fast ending ${label}`} onClick={() => { if (window.confirm('Delete this fast?')) onChange(session.id, null) }}>Delete</button>
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {sorted.length > 5 && <button className="text-button" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${sorted.length}`}</button>}
    </section>
  )
}

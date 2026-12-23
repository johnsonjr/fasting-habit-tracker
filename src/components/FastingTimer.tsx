import type { FastingPlan, FastingSession } from '../types'
import { useEffect, useMemo, useState } from 'react'
import { getTargetMinutes } from '../utils/streaks'

interface Props {
  plan: FastingPlan
  activeFast: { startAt: string } | null
  sessions: FastingSession[]
  onPlanChange: (plan: FastingPlan) => void
  onStart: () => void
  onStop: () => void
}

function formatDuration(milliseconds: number) {
  const totalMinutes = Math.max(0, Math.floor(milliseconds / 60000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${hours}h ${String(minutes).padStart(2, '0')}m`
}

export default function FastingTimer({ plan, activeFast, sessions, onPlanChange, onStart, onStop }: Props) {
  const [now, setNow] = useState(Date.now())
  const targetMinutes = useMemo(() => getTargetMinutes(plan), [plan])

  useEffect(() => {
    if (!activeFast) return undefined
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [activeFast])

  const elapsed = activeFast ? Math.max(0, now - new Date(activeFast.startAt).getTime()) : 0
  const progress = Math.min(100, Math.round(elapsed / (targetMinutes * 600)))
  const lastSession = sessions.at(-1)

  return (
    <section className="card fasting-card" aria-labelledby="fasting-heading">
      <div className="section-heading">
        <div><p className="eyebrow">Fasting window</p><h2 id="fasting-heading">{Math.floor(targetMinutes / 60)}-hour target</h2></div>
        <span className={`status-dot ${activeFast ? 'active' : ''}`}>{activeFast ? 'Active' : 'Ready'}</span>
      </div>

      <div className="time-inputs">
        <label>Start<input type="time" value={plan.start} onChange={(event) => onPlanChange({ ...plan, start: event.target.value })} disabled={Boolean(activeFast)} /></label>
        <span aria-hidden="true">→</span>
        <label>End<input type="time" value={plan.end} onChange={(event) => onPlanChange({ ...plan, end: event.target.value })} disabled={Boolean(activeFast)} /></label>
      </div>

      <div className="timer-display">
        <strong>{activeFast ? formatDuration(elapsed) : `${Math.floor(targetMinutes / 60)}h ${String(targetMinutes % 60).padStart(2, '0')}m`}</strong>
        <span>{activeFast ? `${progress}% of target` : 'planned duration'}</span>
      </div>
      <div className="progress-track"><span style={{ width: `${activeFast ? progress : 0}%` }} /></div>
      <button className={`button full ${activeFast ? 'stop' : ''}`} onClick={activeFast ? onStop : onStart}>{activeFast ? 'End fast' : 'Start fasting'}</button>
      {lastSession && !activeFast && <p className="muted small">Last fast: {formatDuration(new Date(lastSession.endAt).getTime() - new Date(lastSession.startAt).getTime())} · {lastSession.completed ? 'Target reached' : 'Ended early'}</p>}
    </section>
  )
}

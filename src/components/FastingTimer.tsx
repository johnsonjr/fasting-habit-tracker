import type { FastingPlan } from '../types'
import { useEffect, useMemo, useState } from 'react'
import { getTargetMinutes } from '../utils/streaks'
import { formatDuration } from '../utils/duration'
import { toLocalInput } from '../utils/sessions'

const PRESETS = [16, 18, 20]
const MAX_FAST_MS = 14 * 24 * 60 * 60 * 1000

function addHours(time: string, hours: number) {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return `${String((hour + hours) % 24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

interface Props {
  plan: FastingPlan
  activeFast: { startAt: string } | null
  onPlanChange: (plan: FastingPlan) => void
  onStart: () => void
  onStop: () => void
  onAdjustStart: (startAt: string) => void
  notify: boolean
  // The last fast was too short to save.
  discarded: boolean
  onNotifyChange: (enabled: boolean) => void
}

export default function FastingTimer({ plan, activeFast, onPlanChange, onStart, onStop, onAdjustStart, notify, onNotifyChange, discarded }: Props) {
  const [blocked, setBlocked] = useState(false)
  const supportsNotifications = typeof Notification !== 'undefined'

  async function changeNotify(enabled: boolean) {
    if (!enabled) return onNotifyChange(false)
    const permission = await Notification.requestPermission()
    setBlocked(permission !== 'granted')
    onNotifyChange(permission === 'granted')
  }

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

  return (
    <section className="card fasting-card" aria-labelledby="fasting-heading">
      <div className="section-heading">
        <div><p className="eyebrow">Fasting window</p><h2 id="fasting-heading">{Math.floor(targetMinutes / 60)}-hour target</h2></div>
        <span className={`status-dot ${activeFast ? 'active' : ''}`}>{activeFast ? 'Active' : 'Ready'}</span>
      </div>

      <div className="preset-row" role="group" aria-label="Fasting presets">
        {PRESETS.map((hours) => (
          <button key={hours} className="preset" aria-pressed={targetMinutes === hours * 60} disabled={Boolean(activeFast)} onClick={() => onPlanChange({ ...plan, end: addHours(plan.start, hours) })}>{hours}:{24 - hours}</button>
        ))}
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
      <p className="muted small" role="status">{discarded && !activeFast && 'That fast lasted under a minute, so it was not saved.'}</p>
      {activeFast && (
        // Uncontrolled and saved on blur: a half-typed year must not be stored or reset the field.
        <label className="adjust-start">Started at<input key={activeFast.startAt} type="datetime-local" defaultValue={toLocalInput(activeFast.startAt)} onBlur={(event) => {
          const start = new Date(event.target.value).getTime()
          const age = Date.now() - start
          if (event.target.value !== toLocalInput(activeFast.startAt) && age >= 0 && age <= MAX_FAST_MS) onAdjustStart(new Date(start).toISOString())
          else event.target.value = toLocalInput(activeFast.startAt)
        }} /></label>
      )}
      {supportsNotifications && (
        <label className="notify-toggle"><input type="checkbox" checked={notify} onChange={(event) => changeNotify(event.target.checked)} />Notify me at the target (only while Daymark is open)</label>
      )}
      {blocked && <p className="field-error" role="alert">Notifications are blocked in your browser settings.</p>}
    </section>
  )
}

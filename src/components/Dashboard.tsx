import type { AppState, Checkin, WeightUnit } from '../types'
import { formatDate, lastDateKeys } from '../utils/dates'
import { getCheckinStreak, getWeeklyCompletion } from '../utils/streaks'

function WeightTrend({ checkins, unit }: { checkins: AppState['checkins']; unit: WeightUnit }) {
  const points = Object.values(checkins).filter((item): item is Checkin & { weight: number } => Number.isFinite(item.weight)).sort((a, b) => a.date.localeCompare(b.date)).slice(-10)
  if (points.length < 2) return <div className="empty-chart">Add two weight check-ins to see your trend.</div>
  const values = points.map((point) => point.weight)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const coords = points.map((point, index) => `${(index / (points.length - 1)) * 100},${45 - ((point.weight - min) / range) * 35}`).join(' ')
  return (
    <div className="weight-chart">
      <svg viewBox="0 0 100 50" role="img" aria-label={`Weight changed from ${values[0]} to ${values.at(-1)} ${unit}`} preserveAspectRatio="none">
        <polyline points={coords} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div><span>{formatDate(points[0]!.date)}</span><strong>{values.at(-1)} {unit}</strong><span>{formatDate(points.at(-1)!.date)}</span></div>
    </div>
  )
}

function BloodPressureTrend({ checkins }: { checkins: AppState['checkins'] }) {
  const points = Object.values(checkins)
    .filter((item): item is Checkin & { systolic: number; diastolic: number } => item.systolic !== null && item.diastolic !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-10)
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last || points.length < 2) return null
  const values = points.flatMap((point) => [point.systolic, point.diastolic])
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const line = (key: 'systolic' | 'diastolic') => points.map((point, index) => `${(index / (points.length - 1)) * 100},${45 - ((point[key] - min) / range) * 40}`).join(' ')

  return (
    <article className="card chart-card">
      <div className="section-heading"><div><p className="eyebrow">Blood pressure</p><h2>Recent readings</h2></div></div>
      <div className="weight-chart">
        <svg viewBox="0 0 100 50" role="img" aria-label={`Blood pressure from ${first.systolic}/${first.diastolic} to ${last.systolic}/${last.diastolic} mmHg`} preserveAspectRatio="none">
          <polyline points={line('systolic')} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <polyline points={line('diastolic')} fill="none" stroke="#315d4c" strokeWidth="2" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        </svg>
        <div><span>{formatDate(first.date)}</span><strong>{last.systolic}/{last.diastolic} mmHg</strong><span>{formatDate(last.date)}</span></div>
      </div>
      <p className="muted small">Solid: systolic. Dashed: diastolic.</p>
    </article>
  )
}

export default function Dashboard({ state, today }: { state: AppState; today: string }) {
  const activeHabits = state.habits.filter((habit) => !habit.archivedAt)
  const todayCount = (state.completions[today] || []).filter((id) => activeHabits.some((habit) => habit.id === id)).length
  const streak = getCheckinStreak(state.checkins, today)
  const weekly = getWeeklyCompletion(state.habits, state.completions, today)
  const recentDates = new Set(lastDateKeys(7, today))
  const successfulFasts = new Set(state.fastingSessions.filter((session) => session.completed && recentDates.has(session.endDate)).map((session) => session.endDate)).size

  return (
    <section aria-labelledby="dashboard-heading">
      <div className="dashboard-title"><div><p className="eyebrow">Your progress</p><h2 id="dashboard-heading">This week</h2></div><p>{formatDate(today, { weekday: 'long', month: 'short', day: 'numeric' })}</p></div>
      <div className="stats-grid">
        <article className="stat-card accent"><span>Today</span><strong>{todayCount}<small>/{activeHabits.length}</small></strong><p>habits complete</p></article>
        <article className="stat-card"><span>Check-in streak</span><strong>{streak}<small> days</small></strong><p>{streak ? 'Keep showing up' : 'Start with today'}</p></article>
        <article className="stat-card"><span>Weekly completion</span><strong>{weekly}<small>%</small></strong><p>rolling 7 days</p></article>
        <article className="stat-card"><span>Successful fasts</span><strong>{successfulFasts}<small> / 7</small></strong><p>days on target</p></article>
      </div>
      <article className="card chart-card"><div className="section-heading"><div><p className="eyebrow">Weight</p><h2>Recent trend</h2></div></div><WeightTrend checkins={state.checkins} unit={state.settings.weightUnit} /></article>
      <BloodPressureTrend checkins={state.checkins} />
    </section>
  )
}

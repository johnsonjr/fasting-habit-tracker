import type { AppState } from '../types'
import { addDays, lastDateKeys } from './dates'
import { isHabitActiveOn } from './streaks'

export interface Insight {
  id: 'habits' | 'weight' | 'fasting-mood' | 'habit-mood'
  text: string
  sample: string
}

export const MIN_DAYS = 5
const MIN_WEIGH_INS = 3
const WINDOW = 28
// Smaller gaps than these are reported as "about the same".
const MOOD_GAP = 0.3
const HABIT_GAP = 5

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

// Share of that day's active habits that were completed, or null if none were active.
function habitShare(state: AppState, date: string): number | null {
  const active = state.habits.filter((habit) => isHabitActiveOn(habit, date))
  if (!active.length) return null
  const done = new Set(state.completions[date] ?? [])
  return active.filter((habit) => done.has(habit.id)).length / active.length
}

const dayCount = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`

function compareMood(id: Insight['id'], a: { label: string; moods: number[] }, b: { label: string; moods: number[] }): Insight[] {
  if (a.moods.length < MIN_DAYS || b.moods.length < MIN_DAYS) return []
  const first = mean(a.moods)
  const second = mean(b.moods)
  const text = Math.abs(first - second) < MOOD_GAP
    ? `Your mood was about the same ${a.label} and ${b.label} (${first.toFixed(1)} and ${second.toFixed(1)} out of 5).`
    : `Your mood averaged ${first.toFixed(1)} out of 5 ${a.label} and ${second.toFixed(1)} ${b.label}.`
  return [{ id, text, sample: `${dayCount(a.moods.length)} and ${dayCount(b.moods.length)}, last 4 weeks` }]
}

function habitsByWeek(state: AppState, today: string): Insight[] {
  // Full days only: today is unfinished and would drag the current week down.
  const shares = (end: string) => lastDateKeys(7, end).map((date) => habitShare(state, date)).filter((share) => share !== null)
  const recent = shares(addDays(today, -1))
  const earlier = shares(addDays(today, -8))
  if (recent.length < MIN_DAYS || earlier.length < MIN_DAYS) return []
  const now = Math.round(mean(recent) * 100)
  const before = Math.round(mean(earlier) * 100)
  const text = Math.abs(now - before) < HABIT_GAP
    ? `You completed about as many habits as the week before (${now}% and ${before}%).`
    : `You completed ${now}% of your habits, ${now > before ? 'up' : 'down'} from ${before}% the week before.`
  return [{ id: 'habits', text, sample: `${dayCount(recent.length)} against ${dayCount(earlier.length)}, not counting today` }]
}

function weightByWeek(state: AppState, today: string): Insight[] {
  const weights = (end: string) => lastDateKeys(7, end).flatMap((date) => {
    const weight = state.checkins[date]?.weight
    return weight === null || weight === undefined ? [] : [weight]
  })
  const recent = weights(today)
  const earlier = weights(addDays(today, -7))
  if (recent.length < MIN_WEIGH_INS || earlier.length < MIN_WEIGH_INS) return []
  const unit = state.settings.weightUnit
  return [{
    id: 'weight',
    text: `Your weigh-ins averaged ${mean(recent).toFixed(1)} ${unit} this week and ${mean(earlier).toFixed(1)} ${unit} the week before.`,
    sample: `${recent.length} and ${earlier.length} weigh-ins`,
  }]
}

// Both mood comparisons use check-in days only, so an untracked day is never read as a missed one.
function moodInsights(state: AppState, today: string): Insight[] {
  const days = lastDateKeys(WINDOW, today).flatMap((date) => {
    const checkin = state.checkins[date]
    return checkin ? [{ date, mood: Number(checkin.mood) }] : []
  }).filter((day) => day.mood >= 1 && day.mood <= 5)

  const fastDays = new Set(state.fastingSessions.filter((session) => session.completed).map((session) => session.endDate))
  const firstFast = state.fastingSessions.map((session) => session.endDate).sort((a, b) => a.localeCompare(b))[0]
  const tracked = firstFast ? days.filter((day) => day.date >= firstFast) : []

  // Today's habits are still in progress.
  const withShare = days.filter((day) => day.date < today).flatMap((day) => {
    const share = habitShare(state, day.date)
    return share === null ? [] : [{ ...day, share }]
  })

  return [
    ...compareMood('fasting-mood',
      { label: 'on days you reached your fasting target', moods: tracked.filter((day) => fastDays.has(day.date)).map((day) => day.mood) },
      { label: 'on other days', moods: tracked.filter((day) => !fastDays.has(day.date)).map((day) => day.mood) }),
    ...compareMood('habit-mood',
      { label: 'on days with most habits done', moods: withShare.filter((day) => day.share > 0.5).map((day) => day.mood) },
      { label: 'on days with half or fewer', moods: withShare.filter((day) => day.share <= 0.5).map((day) => day.mood) }),
  ]
}

export function getInsights(state: AppState, today: string): Insight[] {
  return [...habitsByWeek(state, today), ...weightByWeek(state, today), ...moodInsights(state, today)]
}

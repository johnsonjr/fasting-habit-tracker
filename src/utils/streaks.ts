import type { AppState, FastingPlan, Habit } from '../types'
import { addDays, lastDateKeys, toDateKey } from './dates'

export function getCheckinStreak(checkins: Record<string, unknown>, today = toDateKey()): number {
  let cursor = checkins[today] ? today : addDays(today, -1)
  let streak = 0
  while (checkins[cursor]) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function isHabitActiveOn(habit: Pick<Habit, 'createdAt' | 'archivedAt'>, date: string): boolean {
  return habit.createdAt <= date && (!habit.archivedAt || habit.archivedAt > date)
}

export function getWeeklyCompletion(
  habits: Pick<Habit, 'id' | 'createdAt' | 'archivedAt'>[],
  completions: AppState['completions'],
  today = toDateKey(),
): number {
  let complete = 0
  let opportunities = 0
  for (const date of lastDateKeys(7, today)) {
    const done = new Set(Array.isArray(completions[date]) ? completions[date] : [])
    for (const habit of habits) {
      if (!isHabitActiveOn(habit, date)) continue
      opportunities += 1
      if (done.has(habit.id)) complete += 1
    }
  }
  return opportunities ? Math.round((complete / opportunities) * 100) : 0
}

export function getTargetMinutes(plan: FastingPlan): number {
  const [startHour = 0, startMinute = 0] = plan.start.split(':').map(Number)
  const [endHour = 0, endMinute = 0] = plan.end.split(':').map(Number)
  const start = startHour * 60 + startMinute
  let end = endHour * 60 + endMinute
  if (end <= start) end += 24 * 60
  return end - start
}

export function getFastResult(startAt: string | Date, endAt: string | Date, plan: FastingPlan) {
  const targetMinutes = getTargetMinutes(plan)
  const actualMinutes = Math.max(0, (new Date(endAt).getTime() - new Date(startAt).getTime()) / 60000)
  return { targetMinutes, actualMinutes, completed: actualMinutes >= targetMinutes }
}

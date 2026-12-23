import type { AppState } from '../types'
import { addDays } from './dates'

// Week columns ending with the week that contains `today`, Sunday first.
export function historyWeeks(today: string, weeks = 12): string[][] {
  const [year = 0, month = 1, day = 1] = today.split('-').map(Number)
  const start = addDays(today, -new Date(year, month - 1, day).getDay() - (weeks - 1) * 7)
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => addDays(start, week * 7 + weekday)))
}

// Toggles one day. Backfilling before the habit existed moves its start date back.
export function toggleCompletion(state: AppState, habitId: string, date: string): AppState {
  const ids = new Set(state.completions[date] ?? [])
  const adding = !ids.has(habitId)
  if (adding) ids.add(habitId)
  else ids.delete(habitId)
  return {
    ...state,
    completions: { ...state.completions, [date]: [...ids] },
    habits: adding
      ? state.habits.map((habit) => habit.id === habitId && habit.createdAt > date ? { ...habit, createdAt: date } : habit)
      : state.habits,
  }
}

import type { AppState, FastingSession } from '../types'
import { toDateKey } from './dates'

const fastingHabitId = (state: AppState) => state.habits.find((habit) => habit.isFasting && !habit.archivedAt)?.id

function tick(completions: AppState['completions'], date: string, id: string) {
  return { ...completions, [date]: [...new Set([...(completions[date] ?? []), id])] }
}

// Removes the automatic tick only when no other successful fast still justifies it.
function untick(completions: AppState['completions'], date: string, id: string, sessions: FastingSession[]) {
  if (sessions.some((session) => session.completed && session.endDate === date)) return completions
  return { ...completions, [date]: (completions[date] ?? []).filter((done) => done !== id) }
}

// Adds, replaces (`next`) or deletes (`next` is null) a session and keeps the fasting habit in step.
export function changeSession(state: AppState, id: string, next: FastingSession | null): AppState {
  const previous = state.fastingSessions.find((session) => session.id === id)
  const others = state.fastingSessions.filter((session) => session.id !== id)
  const fastingSessions = previous
    ? state.fastingSessions.flatMap((session) => session.id === id ? (next ? [next] : []) : [session])
    : next ? [...others, next] : others
  const habit = fastingHabitId(state)
  let completions = state.completions
  if (habit) {
    if (previous?.completed) completions = untick(completions, previous.endDate, habit, fastingSessions)
    if (next?.completed) completions = tick(completions, next.endDate, habit)
  }
  return { ...state, fastingSessions, completions }
}

export function buildSession(id: string, start: Date, end: Date, targetMinutes: number): FastingSession {
  return {
    id,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    endDate: toDateKey(end),
    targetMinutes,
    completed: end.getTime() - start.getTime() >= targetMinutes * 60000,
  }
}

export function validateTimes(start: Date, end: Date, now = new Date()): string | null {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Enter both a start and an end.'
  if (end <= start) return 'The end must be after the start.'
  if (end > now) return 'The end cannot be in the future.'
  return null
}

// Value for a datetime-local input, in local time.
export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${toDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

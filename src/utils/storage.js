import { createDefaultHabits } from '../data/defaultHabits'
import { toDateKey } from './dates'

export const STORAGE_KEY = 'fasting-habit-tracker:v1'
export const SCHEMA_VERSION = 1

export function createInitialState(today = toDateKey()) {
  return {
    version: SCHEMA_VERSION,
    settings: { weightUnit: 'lb' },
    fastingPlan: { start: '20:00', end: '12:00' },
    habits: createDefaultHabits(today),
    completions: {},
    checkins: {},
    fastingSessions: [],
    activeFast: null,
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isTime(value) {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return false
  const [hour, minute] = value.split(':').map(Number)
  return hour < 24 && minute < 60
}

function completionRecord(value) {
  if (!isObject(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([date, ids]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Array.isArray(ids)).map(([date, ids]) => [date, ids.filter((id) => typeof id === 'string')]))
}

function checkinRecord(value) {
  if (!isObject(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([date, checkin]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && isObject(checkin)).map(([date, checkin]) => [date, { date, weight: Number.isFinite(checkin.weight) ? checkin.weight : null, mood: String(checkin.mood || '3'), notes: typeof checkin.notes === 'string' ? checkin.notes : '' }]))
}

export function normalizeState(value, today = toDateKey()) {
  const fallback = createInitialState(today)
  if (!isObject(value) || value.version !== SCHEMA_VERSION) return fallback

  return {
    ...fallback,
    settings: isObject(value.settings) && ['lb', 'kg'].includes(value.settings.weightUnit)
      ? { weightUnit: value.settings.weightUnit }
      : fallback.settings,
    fastingPlan: isObject(value.fastingPlan)
      && isTime(value.fastingPlan.start)
      && isTime(value.fastingPlan.end)
      ? value.fastingPlan
      : fallback.fastingPlan,
    habits: Array.isArray(value.habits)
      ? value.habits.filter((habit) => isObject(habit) && typeof habit.id === 'string' && typeof habit.name === 'string')
      : fallback.habits,
    completions: completionRecord(value.completions),
    checkins: checkinRecord(value.checkins),
    fastingSessions: Array.isArray(value.fastingSessions)
      ? value.fastingSessions.filter((session) => isObject(session) && typeof session.startAt === 'string' && typeof session.endAt === 'string')
      : [],
    activeFast: isObject(value.activeFast) && typeof value.activeFast.startAt === 'string'
      ? value.activeFast
      : null,
  }
}

export function loadState(storage = window.localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return raw ? normalizeState(JSON.parse(raw)) : createInitialState()
  } catch {
    return createInitialState()
  }
}

export function saveState(state, storage = window.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function exportState(state) {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2)
}

import type { AppState, Checkin, FastingSession, Habit, Recovery, WeightUnit } from '../types'
import { createDefaultHabits } from '../data/defaultHabits'
import { toDateKey } from './dates'

export const STORAGE_KEY = 'fasting-habit-tracker:v1'
export const SCHEMA_VERSION = 1
export const BACKUP_KEY = `${STORAGE_KEY}:backup`
const ACK_KEY = `${BACKUP_KEY}:dismissed`

export function createInitialState(today = toDateKey()): AppState {
  return {
    version: SCHEMA_VERSION,
    settings: { weightUnit: 'lb', notifyOnTarget: false },
    fastingPlan: { start: '20:00', end: '12:00' },
    habits: createDefaultHabits(today),
    completions: {},
    checkins: {},
    fastingSessions: [],
    activeFast: null,
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isTime(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return false
  const [hour = 99, minute = 99] = value.split(':').map(Number)
  return hour < 24 && minute < 60
}

function completionRecord(value: unknown): AppState['completions'] {
  if (!isObject(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([date, ids]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Array.isArray(ids)).map(([date, ids]) => [date, (ids as unknown[]).filter((id): id is string => typeof id === 'string')]))
}

const isInstant = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value))

// Fills fields that can be derived; a record without two real timestamps is dropped.
function sessionRecord(value: unknown): FastingSession[] {
  if (!isObject(value) || !isInstant(value.startAt) || !isInstant(value.endAt)) return []
  return [{
    id: typeof value.id === 'string' ? value.id : `${value.startAt}/${value.endAt}`,
    startAt: value.startAt,
    endAt: value.endAt,
    endDate: typeof value.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.endDate) ? value.endDate : toDateKey(value.endAt),
    targetMinutes: finiteOrNull(value.targetMinutes) ?? 0,
    completed: value.completed === true,
  }]
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function checkinRecord(value: unknown): AppState['checkins'] {
  if (!isObject(value)) return {}
  const records: AppState['checkins'] = {}
  for (const [date, checkin] of Object.entries(value)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isObject(checkin)) continue
    const record: Checkin = {
      date,
      weight: finiteOrNull(checkin.weight),
      mood: String(checkin.mood || '3'),
      notes: typeof checkin.notes === 'string' ? checkin.notes : '',
      // Added after v1 shipped, so older documents simply have no reading.
      systolic: finiteOrNull(checkin.systolic),
      diastolic: finiteOrNull(checkin.diastolic),
    }
    records[date] = record
  }
  return records
}

function isWeightUnit(value: unknown): value is WeightUnit {
  return value === 'lb' || value === 'kg'
}

export function normalizeState(value: unknown, today = toDateKey()): AppState {
  const fallback = createInitialState(today)
  if (!isObject(value) || value.version !== SCHEMA_VERSION) return fallback
  const { settings, fastingPlan, habits, fastingSessions, activeFast } = value

  return {
    ...fallback,
    settings: isObject(settings) && isWeightUnit(settings.weightUnit)
      ? { weightUnit: settings.weightUnit, notifyOnTarget: settings.notifyOnTarget === true }
      : fallback.settings,
    fastingPlan: isObject(fastingPlan) && isTime(fastingPlan.start) && isTime(fastingPlan.end)
      ? { start: fastingPlan.start, end: fastingPlan.end }
      : fallback.fastingPlan,
    // Checks the fields the app cannot do without; other fields are passed through as stored.
    habits: Array.isArray(habits)
      ? habits.filter((habit): habit is Habit => isObject(habit) && typeof habit.id === 'string' && typeof habit.name === 'string')
      : fallback.habits,
    completions: completionRecord(value.completions),
    checkins: checkinRecord(value.checkins),
    fastingSessions: Array.isArray(fastingSessions) ? fastingSessions.flatMap(sessionRecord) : [],
    activeFast: isObject(activeFast) && isInstant(activeFast.startAt)
      ? { startAt: activeFast.startAt }
      : null,
  }
}

type ReadableStorage = Pick<Storage, 'getItem' | 'setItem'>

// Copies unreadable data aside without ever replacing an earlier, different backup.
function backUp(raw: string, storage: ReadableStorage): boolean {
  try {
    const existing = storage.getItem(BACKUP_KEY)
    if (existing === raw) return true
    const key = existing === null ? BACKUP_KEY : `${BACKUP_KEY}:${Date.now()}`
    storage.setItem(key, raw)
    storage.setItem(BACKUP_KEY + ':latest', key)
    storage.setItem(ACK_KEY, '')
    return true
  } catch {
    return false
  }
}

function pendingBackup(storage: ReadableStorage): Recovery | null {
  if (storage.getItem(ACK_KEY) === 'yes') return null
  const key = storage.getItem(BACKUP_KEY + ':latest') ?? BACKUP_KEY
  const raw = storage.getItem(key)
  return raw === null ? null : { raw, backedUp: true }
}

// `recovery` is set when stored data could not be used. When `backedUp` is false,
// the caller must not save, because that would destroy the only copy.
export function readState(storage: ReadableStorage = window.localStorage): { state: AppState; recovery: Recovery | null } {
  let raw: string | null = null
  try {
    raw = storage.getItem(STORAGE_KEY)
    if (raw) {
      const value = JSON.parse(raw)
      if (isObject(value) && value.version === SCHEMA_VERSION) {
        return { state: normalizeState(value), recovery: pendingBackup(storage) }
      }
    } else {
      return { state: createInitialState(), recovery: pendingBackup(storage) }
    }
  } catch {
    if (raw === null) return { state: createInitialState(), recovery: { raw: null, backedUp: false } }
  }
  // Only reachable with a non-empty string that could not be used.
  return { state: createInitialState(), recovery: { raw, backedUp: backUp(raw!, storage) } }
}

export function loadState(storage: ReadableStorage = window.localStorage): AppState {
  return readState(storage).state
}

export function dismissRecovery(storage: ReadableStorage = window.localStorage): void {
  try {
    storage.setItem(ACK_KEY, 'yes')
  } catch {
    // The notice simply returns on the next load.
  }
}

export function saveState(state: AppState, storage: ReadableStorage = window.localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function exportState(state: AppState): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2)
}

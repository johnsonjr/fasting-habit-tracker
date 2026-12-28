import type { AppState } from '../types'
import { normalizeState, SCHEMA_VERSION } from './storage'

export interface ImportSummary {
  habits: number
  checkins: number
  fasts: number
  firstDay: string | null
  lastDay: string | null
  skipped: number
}

export type ImportResult =
  | { ok: true; state: AppState; summary: ImportSummary }
  | { ok: false; error: string }

const count = (value: unknown) => typeof value === 'object' && value !== null ? Object.keys(value).length : 0

export function parseImport(text: string): ImportResult {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (typeof value !== 'object' || value === null || !('version' in value)) {
    return { ok: false, error: 'This is not a Daymark export.' }
  }
  if (value.version !== SCHEMA_VERSION) {
    return { ok: false, error: `This export uses version ${String(value.version)}, which this app cannot read.` }
  }
  const raw = value as Record<string, unknown>
  if (!Array.isArray(raw.habits)) return { ok: false, error: 'This is not a Daymark export: it has no habit list.' }

  const state = normalizeState(raw)
  const days = [...Object.keys(state.checkins), ...Object.keys(state.completions)].sort((a, b) => a.localeCompare(b))
  const kept = state.habits.length + Object.keys(state.checkins).length + state.fastingSessions.length
  const found = count(raw.habits) + count(raw.checkins) + count(raw.fastingSessions)

  return {
    ok: true,
    state,
    summary: {
      habits: state.habits.length,
      checkins: Object.keys(state.checkins).length,
      fasts: state.fastingSessions.length,
      firstDay: days[0] ?? null,
      lastDay: days.at(-1) ?? null,
      skipped: found - kept,
    },
  }
}

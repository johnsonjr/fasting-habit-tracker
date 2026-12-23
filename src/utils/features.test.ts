import { describe, expect, it } from 'vitest'
import { historyWeeks, toggleCompletion } from './history'
import { parseImport } from './importData'
import { buildSession, changeSession, validateTimes } from './sessions'
import { createInitialState, exportState } from './storage'

describe('parseImport', () => {
  it('round-trips an export, including blood pressure', () => {
    const state = createInitialState('2026-06-27')
    state.checkins['2026-06-27'] = { date: '2026-06-27', weight: 180, mood: '4', notes: '', systolic: 120, diastolic: 80 }
    const result = parseImport(exportState(state))
    expect(result.ok && result.state).toEqual(state)
    expect(result.ok && result.summary).toMatchObject({ habits: 5, checkins: 1, skipped: 0 })
  })

  it.each(['nope', '{}', '{"version":2,"habits":[]}', '{"version":1}'])('rejects %s', (text) => {
    expect(parseImport(text).ok).toBe(false)
  })

  it('drops sessions without real timestamps and fills derivable fields', () => {
    const result = parseImport(JSON.stringify({
      version: 1,
      habits: [],
      fastingSessions: [{ startAt: 'x', endAt: 'y' }, { startAt: '2026-06-26T20:00:00', endAt: '2026-06-27T12:00:00' }],
      activeFast: { startAt: 'soon' },
    }))
    expect(result.ok && result.state.fastingSessions).toMatchObject([{ endDate: '2026-06-27', targetMinutes: 0, completed: false }])
    expect(result.ok && result.state.activeFast).toBeNull()
    expect(result.ok && result.summary.skipped).toBe(1)
  })

  it('reports records it will skip', () => {
    const result = parseImport(JSON.stringify({ version: 1, habits: [{ id: 'a', name: 'A' }, { nope: true }] }))
    expect(result.ok && result.summary.skipped).toBe(1)
  })
})

describe('changeSession', () => {
  const day = '2026-06-27'
  const long = (id: string) => buildSession(id, new Date(2026, 5, 26, 20), new Date(2026, 5, 27, 12), 960)
  const short = (id: string) => buildSession(id, new Date(2026, 5, 27, 8), new Date(2026, 5, 27, 12), 960)
  const base = createInitialState(day)

  it('ticks the fasting habit for a successful fast and unticks it on delete', () => {
    const added = changeSession(base, 'a', long('a'))
    expect(added.completions[day]).toEqual(['default-1'])
    expect(changeSession(added, 'a', null).completions[day]).toEqual([])
  })

  it('unticks when an edit drops below the target', () => {
    const added = changeSession(base, 'a', long('a'))
    expect(changeSession(added, 'a', short('a')).completions[day]).toEqual([])
  })

  it('keeps the tick while another successful fast ends that day', () => {
    const two = changeSession(changeSession(base, 'a', long('a')), 'b', long('b'))
    expect(changeSession(two, 'a', null).completions[day]).toEqual(['default-1'])
  })

  it('leaves a manual tick alone when the edited fast never succeeded', () => {
    const manual = { ...changeSession(base, 'a', short('a')), completions: { [day]: ['default-1'] } }
    expect(changeSession(manual, 'a', null).completions[day]).toEqual(['default-1'])
  })

  it('rejects impossible times', () => {
    const now = new Date(2026, 5, 27, 12)
    expect(validateTimes(new Date(2026, 5, 27, 10), new Date(2026, 5, 27, 9), now)).toMatch(/after/)
    expect(validateTimes(new Date(2026, 5, 27, 10), new Date(2026, 5, 27, 13), now)).toMatch(/future/)
  })
})

describe('history', () => {
  it('returns twelve Sunday-first weeks ending with the current one', () => {
    const weeks = historyWeeks('2026-06-27')
    expect(weeks).toHaveLength(12)
    expect(weeks.at(-1)).toContain('2026-06-27')
    expect(weeks[11]![0]).toBe('2026-06-21')
  })

  it('moves the habit start back when an earlier day is backfilled', () => {
    const next = toggleCompletion(createInitialState('2026-06-27'), 'default-2', '2026-06-20')
    expect(next.habits[1]!.createdAt).toBe('2026-06-20')
    expect(next.completions['2026-06-20']).toEqual(['default-2'])
  })
})

import { describe, expect, it } from 'vitest'
import { getCheckinStreak, getFastResult, getTargetMinutes, getWeeklyCompletion } from './streaks'

describe('getTargetMinutes', () => {
  it('handles an overnight fasting window', () => {
    expect(getTargetMinutes({ start: '20:00', end: '12:00' })).toBe(960)
  })

  it('marks a session complete only when it reaches the target', () => {
    const plan = { start: '20:00', end: '12:00' }
    expect(getFastResult('2026-06-26T20:00:00', '2026-06-27T12:00:00', plan).completed).toBe(true)
    expect(getFastResult('2026-06-26T20:00:00', '2026-06-27T11:59:00', plan).completed).toBe(false)
  })
})

describe('getCheckinStreak', () => {
  it('does not let an unfinished current day break the streak', () => {
    const checkins = { '2026-06-24': {}, '2026-06-25': {}, '2026-06-26': {} }
    expect(getCheckinStreak(checkins, '2026-06-27')).toBe(3)
  })

  it('includes today when it has a check-in', () => {
    const checkins = { '2026-06-26': {}, '2026-06-27': {} }
    expect(getCheckinStreak(checkins, '2026-06-27')).toBe(2)
  })
})

describe('getWeeklyCompletion', () => {
  it('only counts dates on which a habit was active', () => {
    const habits = [{ id: 'one', createdAt: '2026-06-26', archivedAt: null }]
    const completions = { '2026-06-26': ['one'] }
    expect(getWeeklyCompletion(habits, completions, '2026-06-27')).toBe(50)
  })
})

import { describe, expect, it } from 'vitest'
import { lastDateKeys } from './dates'
import { getInsights } from './insights'
import { createInitialState } from './storage'
import { buildSession } from './sessions'

const today = '2026-06-27'
const days = lastDateKeys(15, today)
const checkin = (date: string, mood: string, weight: number | null = null) => ({ date, mood, weight, notes: '', systolic: null, diastolic: null })
const find = (state: ReturnType<typeof createInitialState>, id: string) => getInsights(state, today).find((item) => item.id === id)

describe('getInsights', () => {
  it('says nothing without enough data', () => {
    expect(getInsights(createInitialState(today), today)).toEqual([])
  })

  it('compares habit completion between the last two full weeks, ignoring today', () => {
    const state = createInitialState(days[0])
    for (const date of days.slice(7, 14)) state.completions[date] = state.habits.map((habit) => habit.id)
    expect(find(state, 'habits')).toMatchObject({
      text: 'You completed 100% of your habits, up from 0% the week before.',
      sample: '7 days against 7 days, not counting today',
    })
  })

  it('averages weigh-ins by week and needs three in each', () => {
    const state = createInitialState(today)
    days.slice(1, 8).forEach((date, i) => { if (i < 3) state.checkins[date] = checkin(date, '3', 182) })
    days.slice(8, 10).forEach((date) => { state.checkins[date] = checkin(date, '3', 180) })
    expect(find(state, 'weight')).toBeUndefined()
    state.checkins[today] = checkin(today, '3', 180)
    expect(find(state, 'weight')?.text).toBe('Your weigh-ins averaged 180.0 lb this week and 182.0 lb the week before.')
  })

  it('compares mood on fasting days with other days and states both sample sizes', () => {
    const state = createInitialState(days[0])
    days.slice(0, 10).forEach((date, i) => {
      const fasted = i % 2 === 0
      state.checkins[date] = checkin(date, fasted ? '4' : '3')
      if (fasted) state.fastingSessions.push(buildSession(date, new Date(`${date}T00:00:00`), new Date(`${date}T17:00:00`), 960))
    })
    expect(find(state, 'fasting-mood')).toMatchObject({
      text: 'Your mood averaged 4.0 out of 5 on days you reached your fasting target and 3.0 on other days.',
      sample: '5 days and 5 days, last 4 weeks',
    })
    expect(find(state, 'fasting-mood')?.text).not.toMatch(/because|improv|boost|cause/i)
  })

  it('does not treat days before fasting was first tracked as missed targets', () => {
    const state = createInitialState(days[0])
    days.forEach((date) => { state.checkins[date] = checkin(date, '3') })
    for (const date of days.slice(10)) state.fastingSessions.push(buildSession(date, new Date(`${date}T00:00:00`), new Date(`${date}T17:00:00`), 960))
    expect(find(state, 'fasting-mood')).toBeUndefined()
  })

  it('calls small mood gaps about the same', () => {
    const state = createInitialState(days[0])
    days.slice(0, 12).forEach((date, i) => {
      state.checkins[date] = checkin(date, '3')
      if (i % 2 === 0) state.completions[date] = state.habits.map((habit) => habit.id)
    })
    expect(find(state, 'habit-mood')?.text).toMatch(/about the same/)
  })
})

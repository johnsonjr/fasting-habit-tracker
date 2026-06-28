import { describe, expect, it } from 'vitest'
import { createInitialState, loadState, normalizeState, saveState, STORAGE_KEY } from './storage'

function memoryStorage(initial) {
  const data = new Map(initial ? [[STORAGE_KEY, initial]] : [])
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}

describe('storage', () => {
  it('recovers from malformed JSON', () => {
    expect(loadState(memoryStorage('{broken')).version).toBe(1)
  })

  it('rejects unknown schema versions', () => {
    expect(normalizeState({ version: 999 }, '2026-06-27')).toEqual(createInitialState('2026-06-27'))
  })

  it('drops malformed persisted records', () => {
    const state = normalizeState({
      ...createInitialState('2026-06-27'),
      completions: { '2026-06-27': 'not-an-array' },
      fastingPlan: { start: '99:00', end: '12:00' },
    }, '2026-06-27')
    expect(state.completions).toEqual({})
    expect(state.fastingPlan).toEqual({ start: '20:00', end: '12:00' })
  })

  it('saves and reloads state', () => {
    const storage = memoryStorage()
    const state = createInitialState('2026-06-27')
    expect(saveState(state, storage)).toBe(true)
    expect(loadState(storage)).toEqual(state)
  })
})

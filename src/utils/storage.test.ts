import { describe, expect, it } from 'vitest'
import { BACKUP_KEY, createInitialState, dismissRecovery, loadState, normalizeState, readState, saveState, STORAGE_KEY } from './storage'

function memoryStorage(initial?: string) {
  const data = new Map<string, string>(initial ? [[STORAGE_KEY, initial]] : [])
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } }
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

describe('recovery', () => {
  it.each(['{broken', JSON.stringify({ version: 2, habits: [] })])('backs up unusable data: %s', (raw) => {
    const storage = memoryStorage(raw)
    expect(readState(storage).recovery).toEqual({ raw, backedUp: true })
    expect(storage.getItem(BACKUP_KEY)).toBe(raw)
  })

  it('keeps reporting the backup until it is dismissed', () => {
    const storage = memoryStorage('{broken')
    saveState(readState(storage).state, storage)
    expect(readState(storage).recovery?.raw).toBe('{broken')
    dismissRecovery(storage)
    expect(readState(storage).recovery).toBeNull()
    expect(storage.getItem(BACKUP_KEY)).toBe('{broken')
  })

  it('never replaces an earlier backup', () => {
    const storage = memoryStorage('{first')
    readState(storage)
    storage.setItem(STORAGE_KEY, '{second')
    expect(readState(storage).recovery?.raw).toBe('{second')
    expect(storage.getItem(BACKUP_KEY)).toBe('{first')
  })

  it('reports when the backup cannot be written', () => {
    const storage = { getItem: (key: string) => key === STORAGE_KEY ? '{broken' : null, setItem: () => { throw new Error('quota') } }
    expect(readState(storage).recovery).toEqual({ raw: '{broken', backedUp: false })
  })
})

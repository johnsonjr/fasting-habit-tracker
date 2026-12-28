import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_KEY } from './utils/storage'

describe('App', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const stored = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)

  it('warns about unreadable data and offers the copy', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken')
    render(<App />)
    expect(screen.getByRole('alert')).toHaveTextContent('A copy was kept')
    expect(screen.getByRole('button', { name: 'Download saved copy' })).toBeInTheDocument()
  })

  it('leaves unreadable data in place when it cannot be backed up', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken')
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => { throw new Error('quota') })
    render(<App />)
    expect(screen.getByRole('alert')).toHaveTextContent('Nothing will be saved')
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{broken')
  })

  it('does not save a check-in without a date', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('Check-in date'), { target: { value: '' } })
    const button = screen.getByRole('button', { name: 'Save check-in' })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(stored().checkins).toEqual({})
  })

  it('starts a fast at zero progress after the page has been open', () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 27, 12, 0) })
    render(<App />)
    vi.setSystemTime(new Date(2026, 5, 27, 12, 10))
    fireEvent.click(screen.getByRole('button', { name: 'Start fasting' }))
    expect(screen.getByText('0% of target')).toBeInTheDocument()
  })

  it('does not save a fast ended within a minute', () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 27, 12, 0) })
    render(<App />)
    const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
    press('Start fasting')
    vi.setSystemTime(new Date(2026, 5, 27, 12, 0, 59))
    press('End fast')
    expect(stored()).toMatchObject({ activeFast: null, fastingSessions: [] })
    expect(screen.getByText(/was not saved/)).toBeInTheDocument()

    press('Start fasting')
    expect(screen.queryByText(/was not saved/)).not.toBeInTheDocument()
    vi.setSystemTime(new Date(2026, 5, 27, 12, 2))
    press('End fast')
    expect(stored().fastingSessions).toHaveLength(1)
  })

  it('gives new habits distinct ids where randomUUID is unavailable', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    render(<App />)
    for (const name of ['Stretch', 'Journal']) {
      fireEvent.change(screen.getByPlaceholderText('Add a daily habit'), { target: { value: name } })
      fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    }
    const ids = stored().habits.map((habit: { id: string }) => habit.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.at(-1)).toMatch(/^[0-9a-f]{32}$/)
    vi.unstubAllGlobals()
  })

  it('does not count archived habits as complete', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Complete No sugar' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Archive' })[2]!)
    expect(screen.getByText('0/4')).toBeInTheDocument()
  })

  it('rolls over to the new day at midnight', () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 27, 23, 59) })
    render(<App />)
    act(() => vi.advanceTimersByTime(2 * 60 * 1000))
    expect(screen.getByLabelText('Check-in date')).toHaveValue('2026-06-28')
  })

  it('counts successful fasting days, not sessions', () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 27, 12, 0) })
    const session = { startAt: '2026-06-26T20:00:00', endAt: '2026-06-27T12:00:00', endDate: '2026-06-27', completed: true }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, fastingSessions: [session, session] }))
    render(<App />)
    expect(screen.getByText('Successful fasts').parentElement).toHaveTextContent('1 / 7')
  })

  it('adds and completes a habit', () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText('Add a daily habit'), { target: { value: 'Read 10 pages' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('button', { name: 'Complete Read 10 pages' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Complete Read 10 pages' }))
    expect(screen.getByRole('button', { name: 'Uncheck Read 10 pages' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('saves a dated check-in', () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText('Optional'), { target: { value: '180.5' } })
    fireEvent.change(screen.getByPlaceholderText('Energy, cravings, wins…'), { target: { value: 'Felt steady' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save check-in' }))
    expect(screen.getByRole('button', { name: 'Saved ✓' })).toBeInTheDocument()
  })

  it('previews an import and replaces data only after confirmation', async () => {
    render(<App />)
    const file = new File([JSON.stringify({ version: 1, habits: [{ id: 'x', name: 'Imported habit', createdAt: '2026-01-01', archivedAt: null }] })], 'export.json')
    fireEvent.change(screen.getByLabelText('Import file'), { target: { files: [file] } })
    expect(await screen.findByRole('dialog')).toHaveTextContent('1 habits')
    expect(stored().habits).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: 'Replace my data' }))
    expect(stored().habits.map((habit: { name: string }) => habit.name)).toEqual(['Imported habit'])
  })

  it('requires both blood pressure numbers', () => {
    render(<App />)
    fireEvent.change(screen.getByPlaceholderText('BP top'), { target: { value: '120' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save check-in' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter both')
    expect(stored().checkins).toEqual({})
  })

  it('applies a fasting preset from the current start time', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '18:6' }))
    expect(stored().fastingPlan).toEqual({ start: '20:00', end: '14:00' })
  })

  it('notifies once when the target is reached', async () => {
    const shown = vi.fn()
    vi.stubGlobal('Notification', Object.assign(shown, { permission: 'granted', requestPermission: async () => 'granted' }))
    vi.useFakeTimers({ now: new Date(2026, 5, 27, 12, 0) })
    render(<App />)
    await act(async () => { fireEvent.click(screen.getByRole('checkbox', { name: /Notify me/ })) })
    fireEvent.click(screen.getByRole('button', { name: 'Start fasting' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(17 * 60 * 60 * 1000) })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(shown).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('saves an edited start time only once editing is finished and plausible', () => {
    vi.useFakeTimers({ now: new Date(2026, 5, 27, 12, 0) })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start fasting' }))
    const input = screen.getByLabelText('Started at')
    const original = stored().activeFast.startAt

    fireEvent.change(input, { target: { value: '0002-06-27T08:00' } })
    expect(stored().activeFast.startAt).toBe(original)
    fireEvent.blur(input)
    expect(input).toHaveValue('2026-06-27T12:00')

    fireEvent.change(input, { target: { value: '2026-06-27T08:00' } })
    fireEvent.blur(input)
    expect(stored().activeFast.startAt).toBe(new Date(2026, 5, 27, 8, 0).toISOString())
  })
})

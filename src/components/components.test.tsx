import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSession } from '../utils/sessions'
import { createInitialState, exportState } from '../utils/storage'
import Dashboard from './Dashboard'
import FastingHistory from './FastingHistory'
import HabitList from './HabitList'
import ImportData from './ImportData'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const session = (day: number) => buildSession(`s${day}`, new Date(`2026-06-${day - 1}T20:00:00`), new Date(`2026-06-${day}T12:00:00`), 960)
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('FastingHistory', () => {
  const show = (sessions = [session(20)]) => {
    const onChange = vi.fn()
    render(<FastingHistory sessions={sessions} targetMinutes={960} onChange={onChange} />)
    return onChange
  }

  it('saves an edited fast', () => {
    const onChange = show()
    click(/^Edit fast/)
    fireEvent.change(screen.getByLabelText('Ended'), { target: { value: '2026-06-20T08:00' } })
    click('Save fast')
    expect(onChange).toHaveBeenCalledWith('s20', expect.objectContaining({ completed: false }))
  })

  it('refuses an end before the start', () => {
    const onChange = show()
    click(/^Edit fast/)
    fireEvent.change(screen.getByLabelText('Ended'), { target: { value: '2026-06-18T08:00' } })
    click('Save fast')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('adds a missed fast, or drops it on cancel', () => {
    const onChange = show([])
    click('Add a missed fast')
    click('Cancel')
    expect(screen.queryByLabelText('Started')).not.toBeInTheDocument()
    click('Add a missed fast')
    click('Save fast')
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^manual-/), expect.objectContaining({ completed: true }))
  })

  it('deletes only after confirmation', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const onChange = show()
    click(/^Delete fast/)
    expect(onChange).not.toHaveBeenCalled()
    click(/^Delete fast/)
    expect(onChange).toHaveBeenCalledWith('s20', null)
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('shows five fasts until asked for all', () => {
    show([15, 16, 17, 18, 19, 20].map(session))
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    click('Show all 6')
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
  })
})

describe('HabitList', () => {
  const habit = (id: string, archivedAt: string | null = null) => ({ id, name: `Habit ${id}`, createdAt: '2026-06-01', archivedAt, isFasting: false })

  it('renames, archives and restores', () => {
    const [onEdit, onArchive, onRestore] = [vi.fn(), vi.fn(), vi.fn()]
    vi.spyOn(window, 'prompt').mockReturnValueOnce('  ').mockReturnValueOnce(' Walk ')
    render(<HabitList habits={[habit('a'), habit('b', '2026-06-02')]} completedIds={new Set()} onToggle={vi.fn()} onAdd={vi.fn()} onEdit={onEdit} onArchive={onArchive} onRestore={onRestore} />)
    click('Edit')
    expect(onEdit).not.toHaveBeenCalled()
    click('Edit')
    expect(onEdit).toHaveBeenCalledWith('a', 'Walk')
    click('Archive')
    expect(onArchive).toHaveBeenCalledWith('a')
    click('Show archived (1)')
    click('Restore')
    expect(onRestore).toHaveBeenCalledWith('b')
  })

  it('ignores a blank new habit', () => {
    const onAdd = vi.fn()
    render(<HabitList habits={[]} completedIds={new Set()} onToggle={vi.fn()} onAdd={onAdd} onEdit={vi.fn()} onArchive={vi.fn()} onRestore={vi.fn()} />)
    click('Add')
    expect(onAdd).not.toHaveBeenCalled()
  })
})

describe('Dashboard', () => {
  it('draws weight and blood pressure trends once there are two readings', () => {
    const state = createInitialState('2026-06-01')
    for (const [date, weight, systolic] of [['2026-06-20', 182, 124], ['2026-06-27', 180, 118]] as const) {
      state.checkins[date] = { date, weight, systolic, diastolic: 80, mood: '3', notes: '' }
    }
    render(<Dashboard state={state} today="2026-06-27" />)
    expect(screen.getByRole('img', { name: 'Weight changed from 182 to 180 lb' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Blood pressure from 124/80 to 118/80 mmHg' })).toBeInTheDocument()
  })
})

describe('ImportData', () => {
  const choose = (contents: string) => fireEvent.change(screen.getByLabelText('Import file'), { target: { files: [new File([contents], 'data.json')] } })

  it('imports only after confirmation', async () => {
    const onImport = vi.fn()
    render(<ImportData onImport={onImport} onDownloadCurrent={vi.fn()} />)
    choose(exportState(createInitialState('2026-06-27')))
    await screen.findByRole('dialog')
    expect(onImport).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /replace/i }))
    expect(onImport).toHaveBeenCalledOnce()
  })

  it('explains a bad file and changes nothing', async () => {
    const onImport = vi.fn()
    render(<ImportData onImport={onImport} onDownloadCurrent={vi.fn()} />)
    choose('nope')
    expect(await screen.findByRole('dialog')).toHaveTextContent('Nothing was changed.')
    click('Close')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onImport).not.toHaveBeenCalled()
  })
})

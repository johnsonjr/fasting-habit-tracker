import type { Habit } from '../types'
import { useState, type FormEvent } from 'react'

interface Props {
  habits: Habit[]
  completedIds: Set<string>
  onToggle: (id: string) => void
  onAdd: (name: string) => void
  onEdit: (id: string, name: string) => void
  onArchive: (id: string) => void
  onRestore: (id: string) => void
}

export default function HabitList({ habits, completedIds, onToggle, onAdd, onEdit, onArchive, onRestore }: Props) {
  const [name, setName] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const active = habits.filter((habit) => !habit.archivedAt)
  const archived = habits.filter((habit) => habit.archivedAt)
  const doneCount = active.filter((habit) => completedIds.has(habit.id)).length

  function submit(event: FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    onAdd(trimmed)
    setName('')
  }

  return (
    <section className="card" aria-labelledby="habits-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Daily rhythm</p>
          <h2 id="habits-heading">Today’s habits</h2>
        </div>
        <span className="count-pill">{doneCount}/{active.length}</span>
      </div>

      <div className="habit-list">
        {active.map((habit) => {
          const complete = completedIds.has(habit.id)
          return (
            <div className={`habit-row ${complete ? 'is-complete' : ''}`} key={habit.id}>
              <button className="check-button" onClick={() => onToggle(habit.id)} aria-label={`${complete ? 'Uncheck' : 'Complete'} ${habit.name}`} aria-pressed={complete}>
                {complete ? '✓' : ''}
              </button>
              <span>{habit.name}</span>
              <div className="row-actions">
                <button className="text-button" onClick={() => {
                  const next = window.prompt('Rename habit', habit.name)?.trim()
                  if (next) onEdit(habit.id, next)
                }}>Edit</button>
                <button className="text-button danger" onClick={() => onArchive(habit.id)}>Archive</button>
              </div>
            </div>
          )
        })}
      </div>

      <form className="inline-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="new-habit">New habit</label>
        <input id="new-habit" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Add a daily habit" />
        <button className="button secondary" type="submit">Add</button>
      </form>

      {archived.length > 0 && (
        <div className="archive-area">
          <button className="text-button" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'Hide' : 'Show'} archived ({archived.length})</button>
          {showArchived && archived.map((habit) => (
            <div className="archived-row" key={habit.id}><span>{habit.name}</span><button className="text-button" onClick={() => onRestore(habit.id)}>Restore</button></div>
          ))}
        </div>
      )}
    </section>
  )
}

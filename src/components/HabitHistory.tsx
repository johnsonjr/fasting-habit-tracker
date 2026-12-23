import { useState } from 'react'
import type { AppState } from '../types'
import { formatDate } from '../utils/dates'
import { historyWeeks } from '../utils/history'

interface Props {
  habits: AppState['habits']
  completions: AppState['completions']
  today: string
  onToggle: (habitId: string, date: string) => void
}

export default function HabitHistory({ habits, completions, today, onToggle }: Props) {
  const active = habits.filter((habit) => !habit.archivedAt)
  const [selected, setSelected] = useState('')
  const habit = active.find((item) => item.id === selected) ?? active[0]
  if (!habit) return null

  return (
    <section className="card" aria-labelledby="history-heading">
      <div className="section-heading">
        <div><p className="eyebrow">Last 12 weeks</p><h2 id="history-heading">Habit history</h2></div>
        <select className="history-select" aria-label="Habit shown in history" value={habit.id} onChange={(event) => setSelected(event.target.value)}>
          {active.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>
      <p className="muted small">Tap a day to add or remove it.</p>
      <div className="heatmap">
        {historyWeeks(today).map((week) => (
          <div className="heatmap-week" key={week[0]}>
            {week.map((date) => {
              const done = completions[date]?.includes(habit.id) ?? false
              const label = formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' })
              return date > today
                ? <span key={date} className="heatmap-day empty" />
                : <button key={date} className={`heatmap-day ${done ? 'done' : ''}`} aria-pressed={done} aria-label={`${habit.name}, ${label}`} title={label} onClick={() => onToggle(habit.id, date)}>{done ? '✓' : ''}</button>
            })}
          </div>
        ))}
      </div>
    </section>
  )
}

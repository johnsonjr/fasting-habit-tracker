import type { AppState, FastingSession } from './types'
import { useEffect, useMemo, useState } from 'react'
import DailyCheckin from './components/DailyCheckin'
import Dashboard from './components/Dashboard'
import FastingTimer from './components/FastingTimer'
import HabitList from './components/HabitList'
import { toDateKey } from './utils/dates'
import { dismissRecovery, exportState, readState, saveState } from './utils/storage'
import { getFastResult } from './utils/streaks'
import { useToday } from './utils/useToday'

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export default function App() {
  const [loaded] = useState(() => readState())
  const [state, setState] = useState(loaded.state)
  const [recovery, setRecovery] = useState(loaded.recovery)
  const canSave = !loaded.recovery || loaded.recovery.backedUp
  const [storageError, setStorageError] = useState(false)
  const today = useToday()
  const completedIds = useMemo(() => new Set(state.completions[today] || []), [state.completions, today])

  useEffect(() => {
    if (canSave) setStorageError(!saveState(state))
  }, [state, canSave])

  function update(updater: (current: AppState) => AppState) {
    setState(updater)
  }

  function toggleHabit(id: string, date = today) {
    update((current) => {
      const ids = new Set(current.completions[date] || [])
      if (ids.has(id)) ids.delete(id)
      else ids.add(id)
      return { ...current, completions: { ...current.completions, [date]: [...ids] } }
    })
  }

  function stopFast() {
    const end = new Date()
    update((current) => {
      if (!current.activeFast) return current
      // Compare actual timestamps so overnight fasts and page refreshes remain accurate.
      const { targetMinutes, completed } = getFastResult(current.activeFast.startAt, end, current.fastingPlan)
      const endDate = toDateKey(end)
      const session: FastingSession = { id: makeId(), startAt: current.activeFast.startAt, endAt: end.toISOString(), endDate, targetMinutes, completed }
      let completions = current.completions
      if (completed) {
        const fastingHabit = current.habits.find((habit) => habit.isFasting && !habit.archivedAt)
        if (fastingHabit) completions = { ...completions, [endDate]: [...new Set([...(completions[endDate] || []), fastingHabit.id])] }
      }
      return { ...current, activeFast: null, fastingSessions: [...current.fastingSessions, session], completions }
    })
  }

  function download(contents: string, filename: string) {
    const blob = new Blob([contents], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  function downloadExport() {
    download(exportState(state), `fasting-habit-tracker-${today}.json`)
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Daymark home"><span>◐</span> Daymark</a>
        <button className="button secondary compact" onClick={downloadExport}>Export JSON</button>
      </header>
      <main id="top">
        {recovery && (
          <div className="error-banner" role="alert">
            <p>{recovery.backedUp
              ? 'Your saved data could not be read. A copy was kept in this browser.'
              : 'Your saved data could not be read or backed up. Nothing will be saved, so the original stays untouched.'}</p>
            {recovery.raw !== null && <button className="button secondary compact" onClick={() => download(recovery.raw!, `daymark-recovered-${today}.json`)}>Download saved copy</button>}
            {recovery.backedUp && <button className="text-button" onClick={() => { dismissRecovery(); setRecovery(null) }}>Dismiss</button>}
          </div>
        )}
        {storageError && <div className="error-banner" role="alert">Changes could not be saved. Your browser storage may be full or unavailable.</div>}
        <div className="hero"><p className="eyebrow">Small choices, clear progress</p><h1>Build a healthier rhythm.</h1><p>Track the habits that matter without turning your day into a spreadsheet.</p></div>
        <Dashboard state={state} today={today} />
        <div className="main-grid">
          <div className="stack">
            <FastingTimer
              plan={state.fastingPlan}
              activeFast={state.activeFast}
              sessions={state.fastingSessions}
              onPlanChange={(fastingPlan) => update((current) => ({ ...current, fastingPlan }))}
              onStart={() => update((current) => ({ ...current, activeFast: { startAt: new Date().toISOString() } }))}
              onStop={stopFast}
            />
            <HabitList
              habits={state.habits}
              completedIds={completedIds}
              onToggle={toggleHabit}
              onAdd={(name) => update((current) => ({ ...current, habits: [...current.habits, { id: makeId(), name, createdAt: today, archivedAt: null, isFasting: false }] }))}
              onEdit={(id, name) => update((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === id ? { ...habit, name } : habit) }))}
              onArchive={(id) => update((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === id ? { ...habit, archivedAt: today } : habit) }))}
              onRestore={(id) => update((current) => ({ ...current, habits: current.habits.map((habit) => habit.id === id ? { ...habit, archivedAt: null } : habit) }))}
            />
          </div>
          <DailyCheckin
            today={today}
            checkins={state.checkins}
            unit={state.settings.weightUnit}
            onUnitChange={(weightUnit) => update((current) => ({ ...current, settings: { ...current.settings, weightUnit } }))}
            onSave={(date, checkin) => update((current) => ({ ...current, checkins: { ...current.checkins, [date]: { ...checkin, date } } }))}
          />
        </div>
      </main>
      <footer>Private by default. Your data stays in this browser.</footer>
    </div>
  )
}

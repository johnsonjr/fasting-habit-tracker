import type { AppState } from './types'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import DailyCheckin from './components/DailyCheckin'
import Dashboard from './components/Dashboard'
import FastingTimer from './components/FastingTimer'
import HabitList from './components/HabitList'
import FastingHistory from './components/FastingHistory'
import HabitHistory from './components/HabitHistory'
import ImportData from './components/ImportData'
import Insights from './components/Insights'
import { toggleCompletion } from './utils/history'
import { buildSession, changeSession } from './utils/sessions'
import { useTargetNotification } from './utils/useTargetNotification'
import { dismissRecovery, exportState, readState, saveState } from './utils/storage'
import { getTargetMinutes } from './utils/streaks'
import { useToday } from './utils/useToday'

// Written out here so that an unconfigured build drops the import, and the library with it.
const CloudBackup = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  ? lazy(() => import('./components/CloudBackup'))
  : null

function makeId() {
  // randomUUID needs HTTPS; getRandomValues also works on a plain-HTTP address.
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export default function App() {
  const [loaded] = useState(() => readState())
  const [state, setState] = useState(loaded.state)
  const [recovery, setRecovery] = useState(loaded.recovery)
  const canSave = !loaded.recovery || loaded.recovery.backedUp
  const [storageError, setStorageError] = useState(false)
  const [shortFast, setShortFast] = useState(false)
  const today = useToday()
  const completedIds = useMemo(() => new Set(state.completions[today] || []), [state.completions, today])

  useEffect(() => {
    if (canSave) setStorageError(!saveState(state))
  }, [state, canSave])

  const targetMinutes = getTargetMinutes(state.fastingPlan)
  useTargetNotification(state.activeFast?.startAt, targetMinutes, state.settings.notifyOnTarget)

  function update(updater: (current: AppState) => AppState) {
    setState(updater)
  }

  function toggleHabit(id: string, date = today) {
    update((current) => toggleCompletion(current, id, date))
  }

  function stopFast() {
    const end = new Date()
    // Ending within a minute is a mis-tap, not a fast worth keeping.
    if (state.activeFast && end.getTime() - new Date(state.activeFast.startAt).getTime() < 60000) {
      setShortFast(true)
      update((current) => ({ ...current, activeFast: null }))
      return
    }
    update((current) => {
      if (!current.activeFast) return current
      // Compare actual timestamps so overnight fasts and page refreshes remain accurate.
      const session = buildSession(makeId(), new Date(current.activeFast.startAt), end, getTargetMinutes(current.fastingPlan))
      return { ...changeSession(current, session.id, session), activeFast: null }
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
        <div className="header-actions">
          <ImportData onImport={(next) => update(() => next)} onDownloadCurrent={downloadExport} />
          <button className="button secondary compact" onClick={downloadExport}>Export JSON</button>
        </div>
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
        <Insights state={state} today={today} />
        <div className="main-grid">
          <div className="stack">
            <FastingTimer
              plan={state.fastingPlan}
              activeFast={state.activeFast}
              onPlanChange={(fastingPlan) => update((current) => ({ ...current, fastingPlan }))}
              discarded={shortFast}
              onStart={() => { setShortFast(false); update((current) => ({ ...current, activeFast: { startAt: new Date().toISOString() } })) }}
              onStop={stopFast}
              onAdjustStart={(startAt) => update((current) => ({ ...current, activeFast: { startAt } }))}
              notify={state.settings.notifyOnTarget}
              onNotifyChange={(notifyOnTarget) => update((current) => ({ ...current, settings: { ...current.settings, notifyOnTarget } }))}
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
          <div className="stack">
          <DailyCheckin
            today={today}
            checkins={state.checkins}
            unit={state.settings.weightUnit}
            onUnitChange={(weightUnit) => update((current) => ({ ...current, settings: { ...current.settings, weightUnit } }))}
            onSave={(date, checkin) => update((current) => ({ ...current, checkins: { ...current.checkins, [date]: { ...checkin, date } } }))}
          />
          <HabitHistory habits={state.habits} completions={state.completions} today={today} onToggle={toggleHabit} />
          <FastingHistory sessions={state.fastingSessions} targetMinutes={targetMinutes} onChange={(id, next) => update((current) => changeSession(current, id, next))} />
          </div>
        </div>
        {CloudBackup && (
          <Suspense fallback={null}>
            <CloudBackup state={state} blocked={recovery !== null} onRestore={(next) => update(() => next)} onDownloadCurrent={downloadExport} />
          </Suspense>
        )}
      </main>
      <footer>Private by default. Your data stays in this browser{CloudBackup && ' unless you back it up'}.</footer>
    </div>
  )
}

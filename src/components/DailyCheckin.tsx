import type { AppState, Checkin, WeightUnit } from '../types'
import { useEffect, useRef, useState, type FormEvent } from 'react'

interface Form { weight: string; mood: string; notes: string; systolic: string; diastolic: string }

interface Props {
  checkins: AppState['checkins']
  today: string
  unit: WeightUnit
  onSave: (date: string, checkin: Omit<Checkin, 'date'>) => void
  onUnitChange: (unit: WeightUnit) => void
}

const emptyForm: Form = { weight: '', mood: '3', notes: '', systolic: '', diastolic: '' }
const toNumber = (value: string) => value === '' ? null : Number(value)

export default function DailyCheckin({ checkins, today, unit, onSave, onUnitChange }: Props) {
  const [date, setDate] = useState(today)
  const [form, setForm] = useState(emptyForm)
  const [saved, setSaved] = useState(false)
  const dirty = useRef(false)
  const previousToday = useRef(today)
  const validDate = date !== '' && date <= today

  // Follow the calendar to a new day unless the user picked another date or is mid-entry.
  useEffect(() => {
    const previous = previousToday.current
    previousToday.current = today
    if (previous !== today && !dirty.current) setDate((current) => current === previous ? today : current)
  }, [today])

  useEffect(() => {
    dirty.current = false
    const existing = checkins[date]
    setForm(existing ? {
      mood: existing.mood,
      notes: existing.notes,
      weight: String(existing.weight ?? ''),
      systolic: String(existing.systolic ?? ''),
      diastolic: String(existing.diastolic ?? ''),
    } : emptyForm)
  }, [date, checkins])

  function update(field: keyof Form, value: string) {
    dirty.current = true
    setForm((current) => ({ ...current, [field]: value }))
    setSaved(false)
  }

  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!validDate) return
    const systolic = toNumber(form.systolic)
    const diastolic = toNumber(form.diastolic)
    if ((systolic === null) !== (diastolic === null)) return setError('Enter both blood pressure numbers, or neither.')
    if (systolic !== null && diastolic !== null && diastolic >= systolic) return setError('The second blood pressure number must be lower than the first.')
    setError('')
    dirty.current = false
    onSave(date, { ...form, weight: toNumber(form.weight), systolic, diastolic })
    setSaved(true)
  }

  return (
    <section className="card" aria-labelledby="checkin-heading">
      <div className="section-heading">
        <div><p className="eyebrow">How are you?</p><h2 id="checkin-heading">Daily check-in</h2></div>
        <input className="date-input" type="date" value={date} max={today} required onChange={(event) => { setDate(event.target.value); setSaved(false) }} aria-label="Check-in date" />
      </div>
      <form className="checkin-form" onSubmit={submit}>
        <div className="field-row">
          <label>Weight<div className="input-with-addon"><input type="number" min="1" max="1500" step="0.1" value={form.weight} onChange={(event) => update('weight', event.target.value)} placeholder="Optional" /><select value={unit} onChange={(event) => onUnitChange(event.target.value as WeightUnit)} aria-label="Weight unit"><option value="lb">lb</option><option value="kg">kg</option></select></div></label>
          <label>Mood<select value={form.mood} onChange={(event) => update('mood', event.target.value)}><option value="1">😞 Rough</option><option value="2">😕 Low</option><option value="3">😐 Okay</option><option value="4">🙂 Good</option><option value="5">😄 Great</option></select></label>
        </div>
        <div className="field-row">
          <label>Systolic (mmHg)<input type="number" min="50" max="300" step="1" value={form.systolic} onChange={(event) => update('systolic', event.target.value)} placeholder="BP top" /></label>
          <label>Diastolic (mmHg)<input type="number" min="30" max="200" step="1" value={form.diastolic} onChange={(event) => update('diastolic', event.target.value)} placeholder="BP bottom" /></label>
        </div>
        {error && <p className="field-error" role="alert">{error}</p>}
        <label>Notes<textarea rows={3} maxLength={500} value={form.notes} onChange={(event) => update('notes', event.target.value)} placeholder="Energy, cravings, wins…" /></label>
        <button className="button full" type="submit" disabled={!validDate}>{saved ? 'Saved ✓' : checkins[date] ? 'Update check-in' : 'Save check-in'}</button>
      </form>
    </section>
  )
}

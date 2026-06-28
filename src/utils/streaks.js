import { addDays, lastDateKeys, toDateKey } from './dates'

export function getCheckinStreak(checkins, today = toDateKey()) {
  let cursor = checkins[today] ? today : addDays(today, -1)
  let streak = 0
  while (checkins[cursor]) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function isHabitActiveOn(habit, date) {
  return habit.createdAt <= date && (!habit.archivedAt || habit.archivedAt > date)
}

export function getWeeklyCompletion(habits, completions, today = toDateKey()) {
  let complete = 0
  let opportunities = 0
  for (const date of lastDateKeys(7, today)) {
    const done = new Set(Array.isArray(completions[date]) ? completions[date] : [])
    for (const habit of habits) {
      if (!isHabitActiveOn(habit, date)) continue
      opportunities += 1
      if (done.has(habit.id)) complete += 1
    }
  }
  return opportunities ? Math.round((complete / opportunities) * 100) : 0
}

export function getTargetMinutes(plan) {
  const [startHour, startMinute] = plan.start.split(':').map(Number)
  const [endHour, endMinute] = plan.end.split(':').map(Number)
  const start = startHour * 60 + startMinute
  let end = endHour * 60 + endMinute
  if (end <= start) end += 24 * 60
  return end - start
}

export function getFastResult(startAt, endAt, plan) {
  const targetMinutes = getTargetMinutes(plan)
  const actualMinutes = Math.max(0, (new Date(endAt).getTime() - new Date(startAt).getTime()) / 60000)
  return { targetMinutes, actualMinutes, completed: actualMinutes >= targetMinutes }
}

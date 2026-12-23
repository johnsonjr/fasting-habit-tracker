import type { Habit } from '../types'
export const DEFAULT_HABIT_NAMES = [
  'Complete fasting window',
  'Walk 30 minutes',
  'No sugar',
  'Eat high-protein meal',
  'Check BP',
]

export function createDefaultHabits(date: string): Habit[] {
  return DEFAULT_HABIT_NAMES.map((name, index) => ({
    id: `default-${index + 1}`,
    name,
    createdAt: date,
    archivedAt: null,
    isFasting: index === 0,
  }))
}

// The persisted document. Changing a shape here means handling stored v1 data.
export type WeightUnit = 'lb' | 'kg'

export interface Habit {
  id: string
  name: string
  createdAt: string
  archivedAt: string | null
  isFasting: boolean
}

export interface FastingPlan {
  start: string
  end: string
}

export interface FastingSession {
  id: string
  startAt: string
  endAt: string
  endDate: string
  targetMinutes: number
  completed: boolean
}

export interface Checkin {
  date: string
  weight: number | null
  mood: string
  notes: string
  systolic: number | null
  diastolic: number | null
}

export interface AppState {
  version: number
  settings: { weightUnit: WeightUnit; notifyOnTarget: boolean }
  fastingPlan: FastingPlan
  habits: Habit[]
  completions: Record<string, string[]>
  checkins: Record<string, Checkin>
  fastingSessions: FastingSession[]
  activeFast: { startAt: string } | null
}

export interface Recovery {
  raw: string | null
  backedUp: boolean
}

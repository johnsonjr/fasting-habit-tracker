// Test double for the parts of supabase-js that cloud backup uses. Imported by tests only.
import { vi } from 'vitest'
import type { BackupRow } from './backup'

type Row = BackupRow & { user_id: string }
type Session = { user: { id: string; email: string } }

export function fakeSupabase() {
  const rows: Row[] = []
  let revision = 100
  let session: Session | null = null
  const listeners = new Set<(event: string, session: Session | null) => void>()

  function setSession(next: Session | null) {
    session = next
    listeners.forEach((listener) => listener(next ? 'SIGNED_IN' : 'SIGNED_OUT', next))
  }

  function query() {
    let operation: 'select' | 'insert' | 'update' | 'delete' = 'select'
    let values: Partial<Row> = {}
    const filters: [keyof Row, unknown][] = []

    function execute() {
      const matching = rows.filter((row) => filters.every(([column, value]) => row[column] === value))
      if (operation === 'insert') {
        if (rows.some((row) => row.user_id === values.user_id)) return { data: null, error: { code: '23505', message: 'duplicate key' } }
        const row = { ...values, revision: ++revision, updated_at: '2026-06-27T12:00:00Z' } as Row
        rows.push(row)
        return { data: [{ revision: row.revision }], error: null }
      }
      if (operation === 'update') {
        matching.forEach((row) => Object.assign(row, values, { revision: ++revision }))
        return { data: matching.map((row) => ({ revision: row.revision })), error: null }
      }
      if (operation === 'delete') matching.forEach((row) => rows.splice(rows.indexOf(row), 1))
      return { data: matching.map((row) => ({ ...row })), error: null }
    }

    const builder = {
      select: () => builder,
      insert: (next: Partial<Row>) => { operation = 'insert'; values = next; return builder },
      update: (next: Partial<Row>) => { operation = 'update'; values = next; return builder },
      delete: () => { operation = 'delete'; return builder },
      eq: (column: keyof Row, value: unknown) => { filters.push([column, value]); return builder },
      maybeSingle: async () => {
        const { data, error } = execute()
        return { data: data?.[0] ?? null, error }
      },
      then: <T>(resolve: (result: ReturnType<typeof execute>) => T) => Promise.resolve(execute()).then(resolve),
    }
    return builder
  }

  const auth = {
    initialize: vi.fn(async () => ({ error: null as { message: string } | null })),
    getSession: vi.fn(async () => ({ data: { session }, error: null })),
    onAuthStateChange: vi.fn((listener: (event: string, session: Session | null) => void) => {
      listeners.add(listener)
      void Promise.resolve().then(() => listener('INITIAL_SESSION', session))
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } }
    }),
    signInWithOtp: vi.fn(async () => ({ error: null })),
    verifyOtp: vi.fn(async () => {
      setSession({ user: { id: 'user-1', email: 'me@example.com' } })
      return { error: null }
    }),
    signOut: vi.fn(async () => {
      setSession(null)
      return { error: null }
    }),
  }

  return {
    client: { from: vi.fn(query), auth },
    rows,
    signedIn: (id = 'user-1') => setSession({ user: { id, email: 'me@example.com' } }),
  }
}

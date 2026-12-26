import type { SupabaseClient } from '@supabase/supabase-js'
import { createDataKey, decrypt, encrypt, MIN_PASSPHRASE_LENGTH, openDataKey } from './crypto'

export const TABLE = 'daymark_backups'
export const SEEN_KEY = 'fasting-habit-tracker:cloud-seen'

export interface BackupRow {
  revision: number
  wrapped_key: string
  salt: string
  iterations: number
  iv: string
  ciphertext: string
  updated_at: string
}

// `revision` is null when the server copy no longer exists.
export type BackupResult = { status: 'saved' } | { status: 'conflict'; revision: number | null }

function readAllSeen(): Record<string, number> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? '{}')
    return typeof value === 'object' && value !== null ? value as Record<string, number> : {}
  } catch {
    return {}
  }
}

// The server revision this device last uploaded or restored.
export const seenRevision = (userId: string): number | null => readAllSeen()[userId] ?? null

export function rememberRevision(userId: string, revision: number | null): void {
  const all = readAllSeen()
  if (revision === null) delete all[userId]
  else all[userId] = revision
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(all))
  } catch {
    // The next upload then reports a conflict, which is the safe direction.
  }
}

export async function fetchBackup(client: SupabaseClient, userId: string): Promise<BackupRow | null> {
  const { data, error } = await client.from(TABLE).select('revision, wrapped_key, salt, iterations, iv, ciphertext, updated_at').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return data as BackupRow | null
}

export interface BackupRequest {
  userId: string
  document: string
  passphrase: string
  // Only needed when there is no server copy yet.
  confirmation: string
  // Set after a conflict, when the user chose to replace exactly that revision.
  overwrite?: { revision: number | null }
}

// The server sets `revision` on every write. Writing only where it still matches makes
// the check and the write one step, so two devices cannot both win.
export async function backUp(client: SupabaseClient, { userId, document, passphrase, confirmation, overwrite }: BackupRequest): Promise<BackupResult> {
  const remote = await fetchBackup(client, userId)
  const current = remote?.revision ?? null
  const expected = overwrite ? overwrite.revision : seenRevision(userId)
  if (current !== expected) return { status: 'conflict', revision: current }

  if (!remote) {
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) throw new Error(`Use a passphrase of at least ${MIN_PASSPHRASE_LENGTH} characters.`)
    if (passphrase !== confirmation) throw new Error('The two passphrases do not match.')
  }
  // Reusing the existing key also proves the passphrase, so a typo cannot lock the copy.
  const dataKey = remote
    ? await openDataKey(passphrase, { wrappedKey: remote.wrapped_key, salt: remote.salt, iterations: remote.iterations })
    : await createDataKey(passphrase)
  const sealed = await encrypt(document, dataKey, userId)
  const values = { wrapped_key: sealed.wrappedKey, salt: sealed.salt, iterations: sealed.iterations, iv: sealed.iv, ciphertext: sealed.ciphertext }

  const { data, error } = remote
    ? await client.from(TABLE).update(values).eq('user_id', userId).eq('revision', remote.revision).select('revision')
    : await client.from(TABLE).insert({ user_id: userId, ...values }).select('revision')
  // 23505: another device created the row between the read and the insert.
  if (error && error.code !== '23505') throw new Error(error.message)
  const saved = (data as { revision: number }[] | null)?.[0]
  if (!saved) return { status: 'conflict', revision: (await fetchBackup(client, userId))?.revision ?? null }

  rememberRevision(userId, saved.revision)
  return { status: 'saved' }
}

export async function openBackup(client: SupabaseClient, userId: string, passphrase: string): Promise<{ document: string; revision: number } | null> {
  const row = await fetchBackup(client, userId)
  if (!row) return null
  const document = await decrypt(passphrase, { wrappedKey: row.wrapped_key, salt: row.salt, iterations: row.iterations, iv: row.iv, ciphertext: row.ciphertext }, userId)
  return { document, revision: row.revision }
}

export async function deleteBackup(client: SupabaseClient, userId: string): Promise<void> {
  const { error } = await client.from(TABLE).delete().eq('user_id', userId)
  if (error) throw new Error(error.message)
  rememberRevision(userId, null)
}

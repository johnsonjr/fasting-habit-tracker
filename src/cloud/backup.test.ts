import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it } from 'vitest'
import { backUp, deleteBackup, openBackup, rememberRevision, seenRevision } from './backup'
import { fakeSupabase } from './fakeSupabase'

const passphrase = 'correct horse battery'
const request = { userId: 'user-1', document: 'first', passphrase, confirmation: passphrase }

describe('backup revisions', () => {
  let server: ReturnType<typeof fakeSupabase>
  let client: SupabaseClient
  beforeEach(() => {
    window.localStorage.clear()
    server = fakeSupabase()
    client = server.client as unknown as SupabaseClient
  })

  // Another device has not seen any revision.
  const asNewDevice = () => window.localStorage.clear()

  it('saves, then saves again from the same device', async () => {
    expect(await backUp(client, request)).toEqual({ status: 'saved' })
    expect(await backUp(client, { ...request, document: 'second', confirmation: '' })).toEqual({ status: 'saved' })
    expect((await openBackup(client, 'user-1', passphrase))?.document).toBe('second')
  })

  it('refuses to upload over a revision this device has not seen, until told to', async () => {
    await backUp(client, request)
    const revision = server.rows[0]!.revision
    asNewDevice()

    const result = await backUp(client, { ...request, document: 'other device' })
    expect(result).toEqual({ status: 'conflict', revision })
    expect((await openBackup(client, 'user-1', passphrase))?.document).toBe('first')

    expect(await backUp(client, { ...request, document: 'other device', overwrite: { revision } })).toEqual({ status: 'saved' })
    expect((await openBackup(client, 'user-1', passphrase))?.document).toBe('other device')
  })

  it('refuses an overwrite if the copy changed again after the warning', async () => {
    await backUp(client, request)
    const shown = server.rows[0]!.revision
    server.rows[0]!.revision += 1
    expect(await backUp(client, { ...request, overwrite: { revision: shown } })).toEqual({ status: 'conflict', revision: shown + 1 })
  })

  it('refuses when the copy changes between the check and the write', async () => {
    await backUp(client, request)
    const from = server.client.from.getMockImplementation()!
    let calls = 0
    server.client.from.mockImplementation(() => {
      if (++calls === 2) server.rows[0]!.revision += 1
      return from()
    })
    expect((await backUp(client, { ...request, document: 'late' })).status).toBe('conflict')
  })

  it('reports a copy deleted elsewhere', async () => {
    await backUp(client, request)
    server.rows.length = 0
    expect(await backUp(client, request)).toEqual({ status: 'conflict', revision: null })
  })

  it('will not replace a copy using a different passphrase', async () => {
    await backUp(client, request)
    await expect(backUp(client, { ...request, passphrase: 'another passphrase' })).rejects.toThrow('Wrong passphrase')
    expect((await openBackup(client, 'user-1', passphrase))?.document).toBe('first')
  })

  it('requires a long, repeated passphrase for a new copy', async () => {
    await expect(backUp(client, { ...request, passphrase: 'short', confirmation: 'short' })).rejects.toThrow('at least 12')
    await expect(backUp(client, { ...request, confirmation: 'mistyped passphrase' })).rejects.toThrow('do not match')
    expect(server.rows).toHaveLength(0)
  })

  it('forgets the revision when the copy is deleted', async () => {
    await backUp(client, request)
    rememberRevision('user-2', 5)
    await deleteBackup(client, 'user-1')
    expect(server.rows).toHaveLength(0)
    expect(seenRevision('user-1')).toBeNull()
    expect(seenRevision('user-2')).toBe(5)
  })
})

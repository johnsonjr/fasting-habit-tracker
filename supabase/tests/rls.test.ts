// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Runs the real migrations in an in-process Postgres with a minimal stand-in for Supabase's
// roles and auth schema. It tests the SQL, not the settings of a hosted project.
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  -- Supabase grants everything on new public tables by default, so the migration must revoke it.
  alter default privileges in schema public grant all on tables to anon, authenticated;
`

const ALICE = '11111111-1111-1111-1111-111111111111'
const BOB = '22222222-2222-2222-2222-222222222222'
const insert = (userId: string) => `insert into public.daymark_backups (user_id, wrapped_key, salt, iterations, iv, ciphertext)
  values ('${userId}', 'k', 's', 600000, 'i', 'secret')`

const db = new PGlite()

async function as(role: 'anon' | 'authenticated', userId: string, sql: string) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${userId}', false);`)
  try {
    return await db.query(sql)
  } finally {
    await db.exec('reset role')
  }
}

beforeAll(async () => {
  await db.exec(SUPABASE_STUB)
  const folder = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(file, folder), 'utf8'))
  await db.exec(`insert into auth.users values ('${ALICE}'), ('${BOB}')`)
  await as('authenticated', ALICE, insert(ALICE))
}, 30_000)

afterAll(() => db.close())

describe('daymark_backups access rules', () => {
  it('lets the owner read their row', async () => {
    expect((await as('authenticated', ALICE, 'select * from public.daymark_backups')).rows).toHaveLength(1)
  })

  it('hides the row from another user', async () => {
    expect((await as('authenticated', BOB, 'select * from public.daymark_backups')).rows).toHaveLength(0)
  })

  it('stops another user changing or deleting it', async () => {
    await as('authenticated', BOB, `update public.daymark_backups set ciphertext = 'changed'`)
    await as('authenticated', BOB, 'delete from public.daymark_backups')
    expect((await db.query('select ciphertext from public.daymark_backups')).rows).toEqual([{ ciphertext: 'secret' }])
  })

  it('stops a user creating a row for someone else', async () => {
    await expect(as('authenticated', ALICE, insert(BOB))).rejects.toThrow(/row-level security/)
  })

  it('stops the owner handing their row to someone else', async () => {
    await expect(as('authenticated', ALICE, `update public.daymark_backups set user_id = '${BOB}'`)).rejects.toThrow(/row-level security/)
  })

  it.each(['select * from public.daymark_backups', 'delete from public.daymark_backups', insert(BOB)])('denies a signed-out visitor: %s', async (sql) => {
    await expect(as('anon', '', sql)).rejects.toThrow(/permission denied/)
  })

  it('removes the backup with the account', async () => {
    await db.exec(`delete from auth.users where id = '${ALICE}'`)
    expect((await db.query('select * from public.daymark_backups')).rows).toHaveLength(0)
  })
})

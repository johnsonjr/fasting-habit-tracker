import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeSupabase } from '../cloud/fakeSupabase'
import { createInitialState, STORAGE_KEY } from '../utils/storage'

const createClient = vi.hoisted(() => vi.fn())
vi.mock('@supabase/supabase-js', () => ({ createClient }))

let server: ReturnType<typeof fakeSupabase>

// The configuration is read when modules load, so each test loads the app afresh.
async function renderApp(configured = true) {
  vi.stubEnv('VITE_SUPABASE_URL', configured ? 'https://example.supabase.co' : '')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', configured ? 'sb_publishable_test' : '')
  vi.resetModules()
  const { default: App } = await import('../App')
  render(<App />)
}

const stored = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const enabled = (name: string) => waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled())

async function firstBackup() {
  await screen.findByText(/There is no server copy yet/)
  type('Passphrase', 'correct horse battery')
  type('Repeat passphrase', 'correct horse battery')
  press('Back up now')
  await screen.findByText('Backed up.', {}, { timeout: 5000 })
  await screen.findByText(/Server copy from/)
  await enabled('Restore')
}

beforeEach(() => {
  window.localStorage.clear()
  server = fakeSupabase()
  createClient.mockReset().mockReturnValue(server.client)
})

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

describe('without configuration', () => {
  it('shows nothing and never creates a client', async () => {
    await renderApp(false)
    expect(screen.queryByText('Cloud backup')).not.toBeInTheDocument()
    expect(screen.getByText('Private by default. Your data stays in this browser.')).toBeInTheDocument()
    expect(createClient).not.toHaveBeenCalled()
  })
})

describe('cloud backup', () => {
  it('sends a sign-in link back to the current path, and accepts the code instead', async () => {
    window.history.replaceState(null, '', '/fasting-habit-tracker/')
    await renderApp()
    fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'me@example.com' } })
    press('Email me a sign-in link')
    await screen.findByText(/Check your email/)
    expect(server.client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'me@example.com',
      options: { emailRedirectTo: `${window.location.origin}/fasting-habit-tracker/` },
    })
    expect(createClient).toHaveBeenCalledWith('https://example.supabase.co', 'sb_publishable_test', expect.objectContaining({ auth: expect.objectContaining({ flowType: 'pkce' }) }))

    type('Code from the email', '123456')
    press('Sign in with code')
    await screen.findByText(/Signed in as me@example.com/)
    expect(server.client.auth.verifyOtp).toHaveBeenCalledWith({ email: 'me@example.com', token: '123456', type: 'email' })
  })

  it('explains a link that did not sign in, and tidies the address', async () => {
    window.history.replaceState(null, '', '/?code=abc')
    await renderApp()
    expect(await screen.findByRole('alert')).toHaveTextContent('open it in this same browser')
    expect(window.location.search).toBe('')
  })

  it('backs up ciphertext only, then restores after confirmation', async () => {
    server.signedIn()
    await renderApp()
    press('Complete No sugar')
    await firstBackup()
    expect(JSON.stringify(server.rows)).not.toContain('No sugar')

    press('Uncheck No sugar')
    type('Passphrase', 'correct horse battery')
    press('Restore')
    expect(await screen.findByRole('dialog', {}, { timeout: 5000 })).toHaveTextContent('5 habits')
    expect(screen.getByRole('button', { name: 'Complete No sugar' })).toBeInTheDocument()
    // It opens inside the backup card and takes focus, so it is not missed.
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveFocus())
    expect(screen.getByRole('region', { name: 'Cloud backup' })).toContainElement(screen.getByRole('dialog'))
    press('Replace my data')
    expect(screen.getByRole('button', { name: 'Uncheck No sugar' })).toBeInTheDocument()
    expect(stored().habits).toHaveLength(5)
  })

  it('offers a choice when the server copy changed', async () => {
    server.signedIn()
    await renderApp()
    await firstBackup()
    const changed = server.rows[0]!.revision += 1000

    type('Passphrase', 'correct horse battery')
    press('Back up now')
    expect(await screen.findByRole('alert')).toHaveTextContent('changed since this device last saw it')
    expect(server.rows[0]!.revision).toBe(changed)
    expect(screen.getByRole('button', { name: 'Restore first' })).toBeInTheDocument()
    await enabled('Overwrite server copy')
    press('Overwrite server copy')
    await screen.findByText('Backed up.', {}, { timeout: 5000 })
    expect(server.rows[0]!.revision).not.toBe(changed)
  })

  it('reports a wrong passphrase without changing anything', async () => {
    server.signedIn()
    await renderApp()
    await firstBackup()
    type('Passphrase', 'not the passphrase')
    press('Restore')
    expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('Wrong passphrase')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('deletes the server copy only after confirmation, and signs out of this device', async () => {
    server.signedIn()
    await renderApp()
    await firstBackup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    press('Delete server copy')
    expect(server.rows).toHaveLength(1)
    confirm.mockReturnValue(true)
    press('Delete server copy')
    await screen.findByText('Server copy deleted.')
    expect(server.rows).toHaveLength(0)
    expect(stored()).toMatchObject({ habits: createInitialState().habits.map(({ id }) => ({ id })) })

    await enabled('Sign out')
    press('Sign out')
    await screen.findByLabelText('Email')
    expect(server.client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('does not upload defaults over a copy while saved data is unreadable', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken')
    server.signedIn()
    await renderApp()
    await screen.findByText(/There is no server copy yet/)
    expect(screen.getByRole('button', { name: 'Back up now' })).toBeDisabled()
  })
})

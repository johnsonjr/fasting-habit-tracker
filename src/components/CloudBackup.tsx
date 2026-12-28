import { useEffect, useState, type FormEvent } from 'react'
import { backUp, deleteBackup, fetchBackup, openBackup, rememberRevision } from '../cloud/backup'
import { connect, redirectUrl, type Connection } from '../cloud/client'
import { MIN_PASSPHRASE_LENGTH } from '../cloud/crypto'
import type { AppState } from '../types'
import { parseImport, type ImportSummary } from '../utils/importData'
import { exportState } from '../utils/storage'
import ImportPreview from './ImportPreview'

interface Props {
  state: AppState
  // True while stored data could not be read, so defaults never replace a good copy.
  blocked: boolean
  onRestore: (state: AppState) => void
  onDownloadCurrent: () => void
}

interface User {
  id: string
  email?: string
}

interface Preview {
  state: AppState
  summary: ImportSummary
  revision: number
}

// undefined: not known yet. null: there is no server copy.
type Copy = { updatedAt: string } | null | undefined

export default function CloudBackup({ state, blocked, onRestore, onDownloadCurrent }: Props) {
  const [connection, setConnection] = useState<Connection | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [copy, setCopy] = useState<Copy>(undefined)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<{ revision: number | null } | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)

  useEffect(() => {
    let active = true
    let unsubscribe = () => {}
    async function start() {
      const next = connect()
      const failure = await next.ready
      if (!active) return
      // No Supabase calls inside this callback: the client holds a lock while it runs.
      const { data } = next.client.auth.onAuthStateChange((_event, session) => setUser(session ? { id: session.user.id, email: session.user.email } : null))
      unsubscribe = () => data.subscription.unsubscribe()
      setConnection(next)
      if (failure) setError(failure)
    }
    start().catch(() => active && setError('Cloud backup could not start. The rest of the app works as usual.'))
    return () => { active = false; unsubscribe() }
  }, [])

  const userId = user?.id

  async function refresh(current: Connection, id: string) {
    const row = await fetchBackup(current.client, id)
    setCopy(row && { updatedAt: row.updated_at })
  }

  useEffect(() => {
    setCopy(undefined)
    setConflict(null)
    setPreview(null)
    setPassphrase('')
    setConfirmation('')
    setSentTo('')
    setCode('')
    if (connection && userId) refresh(connection, userId).catch((reason: Error) => setError(reason.message))
  }, [connection, userId])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  function sendLink(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const address = email.trim()
      const { error: failure } = await connection!.client.auth.signInWithOtp({ email: address, options: { emailRedirectTo: redirectUrl() } })
      if (failure) throw new Error(failure.message)
      setSentTo(address)
      setMessage('Check your email, and open the link in this same browser.')
    })
  }

  // For when the link opens somewhere else, such as Safari instead of the installed app.
  function verifyCode(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const { error: failure } = await connection!.client.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' })
      if (failure) throw new Error(failure.message)
    })
  }

  const upload = (overwrite?: { revision: number | null }) => run(async () => {
    const result = await backUp(connection!.client, { userId: userId!, document: exportState(state), passphrase, confirmation, overwrite })
    if (result.status === 'conflict') {
      setConflict({ revision: result.revision })
    } else {
      setConflict(null)
      setPassphrase('')
      setConfirmation('')
      setMessage('Backed up.')
    }
    await refresh(connection!, userId!)
  })

  const restore = () => run(async () => {
    if (!passphrase) throw new Error('Enter your passphrase to restore.')
    const opened = await openBackup(connection!.client, userId!, passphrase)
    if (!opened) {
      setCopy(null)
      throw new Error('There is no server copy to restore.')
    }
    const result = parseImport(opened.document)
    if (!result.ok) throw new Error(result.error)
    setPreview({ state: result.state, summary: result.summary, revision: opened.revision })
  })

  function confirmRestore({ state: next, revision }: Preview) {
    onRestore(next)
    rememberRevision(userId!, revision)
    setPreview(null)
    setConflict(null)
    setPassphrase('')
    setConfirmation('')
    setMessage('Restored from the server copy.')
  }

  const remove = () => {
    if (!window.confirm('Delete the server copy? The data in this browser is not touched.')) return
    void run(async () => {
      await deleteBackup(connection!.client, userId!)
      setConflict(null)
      setCopy(null)
      setMessage('Server copy deleted.')
    })
  }

  const signOut = () => run(async () => {
    // Only this device, not every device signed in to the account.
    const { error: failure } = await connection!.client.auth.signOut({ scope: 'local' })
    if (failure) throw new Error(failure.message)
    setUser(null)
  })

  return (
    <section className="card cloud-card" aria-labelledby="cloud-heading">
      <h2 id="cloud-heading">Cloud backup</h2>
      <p>Optional. Your data is encrypted in this browser before upload. The server can see your email, the backup size and when it changed, but not what is in it.</p>
      {!connection && !error && <p>Loading…</p>}
      {connection && !user && (
        <>
          <form className="inline-form" onSubmit={sendLink}>
            <input type="email" required autoComplete="email" aria-label="Email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
            <button type="submit" className="button compact" disabled={busy}>Email me a sign-in link</button>
          </form>
          {sentTo && (
            <form className="inline-form" onSubmit={verifyCode}>
              <input required inputMode="numeric" autoComplete="one-time-code" aria-label="Code from the email" placeholder="Code from the email, if it shows one" value={code} onChange={(event) => setCode(event.target.value)} />
              <button type="submit" className="button secondary compact" disabled={busy}>Sign in with code</button>
            </form>
          )}
        </>
      )}
      {connection && user && (
        <>
          <p>Signed in as {user.email ?? user.id}.{' '}
            {copy === null && 'There is no server copy yet.'}
            {copy && `Server copy from ${new Date(copy.updatedAt).toLocaleString()}.`}</p>
          <form className="cloud-form" onSubmit={(event) => { event.preventDefault(); void upload() }}>
            <label>Passphrase
              <input type="password" required autoComplete={copy === null ? 'new-password' : 'current-password'} value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
            </label>
            {copy === null && (
              <>
                <label>Repeat passphrase
                  <input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
                </label>
                <p><strong>If you lose this passphrase, the server copy cannot be recovered.</strong> Use at least {MIN_PASSPHRASE_LENGTH} characters, not used anywhere else.</p>
              </>
            )}
            {blocked && <p>Backup is off while your saved data cannot be read. See the notice at the top.</p>}
            <div className="panel-actions">
              <button type="submit" className="button compact" disabled={busy || blocked}>Back up now</button>
              <button type="button" className="button secondary compact" disabled={busy || !copy} onClick={restore}>Restore</button>
              <button type="button" className="text-button danger" disabled={busy || !copy} onClick={remove}>Delete server copy</button>
              <button type="button" className="text-button" disabled={busy} onClick={signOut}>Sign out</button>
            </div>
          </form>
          {conflict && (
            <div className="error-banner" role="alert">
              <p>{conflict.revision === null
                ? 'Nothing was uploaded. The server copy was deleted since this device last saw it.'
                : 'Nothing was uploaded. The server copy has changed since this device last saw it.'}</p>
              <div className="panel-actions">
                {conflict.revision !== null && <button type="button" className="button secondary compact" disabled={busy} onClick={restore}>Restore first</button>}
                <button type="button" className="button secondary compact" disabled={busy || blocked} onClick={() => void upload(conflict)}>{conflict.revision === null ? 'Upload a new copy' : 'Overwrite server copy'}</button>
                <button type="button" className="text-button" onClick={() => setConflict(null)}>Cancel</button>
              </div>
            </div>
          )}
        </>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      <p role="status">{message}</p>
      {preview && (
        <ImportPreview inline title="Restore backup" summary={preview.summary} onDownloadCurrent={onDownloadCurrent}
          onConfirm={() => confirmRestore(preview)} onCancel={() => setPreview(null)} />
      )}
    </section>
  )
}

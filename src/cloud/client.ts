import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Where the email link returns to. It includes the path, for the GitHub Pages subpath.
export const redirectUrl = () => window.location.origin + window.location.pathname

export interface Connection {
  client: SupabaseClient
  // Resolves once a returning email link has been handled. Holds a message if it failed.
  ready: Promise<string | null>
}

function open(): Connection {
  const url = new URL(window.location.href)
  const hash = new URLSearchParams(url.hash.slice(1))
  const arrivedWithCode = url.searchParams.has('code')
  const linkError = url.searchParams.get('error_description') ?? hash.get('error_description')

  // PKCE keeps tokens out of the URL: the link carries a one-time code that only
  // the browser which asked for it can exchange.
  const client = createClient(import.meta.env.VITE_SUPABASE_URL!, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
  })

  const ready = client.auth.initialize().then(async ({ error }) => {
    if (!arrivedWithCode && !linkError) return error?.message ?? null
    const { data } = await client.auth.getSession()
    // Drop the used or failed link parameters so a reload does not repeat them.
    window.history.replaceState(window.history.state, '', redirectUrl())
    if (data.session) return null
    const reason = linkError ?? error?.message
    return `Sign-in did not finish${reason ? `: ${reason}` : ''}. Request a new link and open it in this same browser.`
  })
  return { client, ready }
}

let connection: Connection | undefined

// One client per page, so a link is never exchanged twice.
export const connect = () => connection ??= open()

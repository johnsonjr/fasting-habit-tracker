import type { Plugin } from 'vite'

// A secret key in the bundle would let anyone read and change every row.
export function assertPublicKey(key: string): void {
  let role: unknown
  try {
    role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role
  } catch {
    // Not a JWT, so not a legacy service_role key.
  }
  if (key.startsWith('sb_secret_') || role === 'service_role') {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key, and rotate the secret one.')
  }
}

export function policy(supabaseUrl: string | undefined): string {
  return [
    "default-src 'self'",
    `connect-src 'self'${supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : ''}`,
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

// GitHub Pages cannot set headers, so the policy is a meta tag. Only builds get it,
// because the development server relies on inline scripts.
export function contentSecurityPolicy(): Plugin {
  let env: Record<string, string> = {}
  return {
    name: 'daymark-content-security-policy',
    apply: 'build',
    configResolved(config) {
      env = config.env
      assertPublicKey(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '')
    },
    transformIndexHtml: () => [{
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: policy(env.VITE_SUPABASE_URL) },
      injectTo: 'head-prepend',
    }],
  }
}

// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { assertPublicKey, policy } from '../../build/contentSecurityPolicy'
import { serviceWorker } from '../../build/serviceWorker'

describe('service worker', () => {
  it('leaves requests to other origins alone and caches nothing at run time', () => {
    let source = ''
    const generate = serviceWorker().generateBundle as (this: unknown, options: unknown, bundle: unknown) => void
    generate.call({ emitFile: (file: { source: string }) => { source = file.source } }, {}, {})

    const listeners: Record<string, (event: unknown) => void> = {}
    const self = { addEventListener: (name: string, listener: (event: unknown) => void) => { listeners[name] = listener } }
    new Function('self', 'location', 'caches', 'fetch', source)(self, { origin: 'https://app.example' }, {}, vi.fn())

    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      const respondWith = vi.fn()
      listeners.fetch!({ request: { method, url: 'https://ref.supabase.co/rest/v1/daymark_backups', mode: 'cors' }, respondWith })
      expect(respondWith).not.toHaveBeenCalled()
    }
    expect(source).not.toContain('.put(')
  })
})

describe('build safeguards', () => {
  it('allows connections only to the app and the configured project', () => {
    expect(policy(undefined)).toContain("connect-src 'self';")
    expect(policy('https://ref.supabase.co/')).toContain("connect-src 'self' https://ref.supabase.co;")
  })

  it('refuses a secret or service role key', () => {
    const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.x`
    expect(() => assertPublicKey('sb_secret_abc')).toThrow('secret')
    expect(() => assertPublicKey(jwt('service_role'))).toThrow('secret')
    expect(() => assertPublicKey(jwt('anon'))).not.toThrow()
    expect(() => assertPublicKey('sb_publishable_abc')).not.toThrow()
    expect(() => assertPublicKey('')).not.toThrow()
  })
})

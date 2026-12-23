import { describe, expect, it } from 'vitest'
import { createDataKey, decrypt, encrypt, ITERATIONS, openDataKey } from './crypto'

const passphrase = 'correct horse battery'
const document = JSON.stringify({ version: 1, notes: 'café ☕'.repeat(20_000) })

const flip = (base64: string) => {
  const bytes = Buffer.from(base64, 'base64')
  bytes[0]! ^= 1
  return bytes.toString('base64')
}

describe('backup encryption', () => {
  it('round-trips a document with a new IV on every write', async () => {
    const key = await createDataKey(passphrase)
    const first = await encrypt(document, key, 'user-1')
    const second = await encrypt(document, key, 'user-1')

    expect(await decrypt(passphrase, first, 'user-1')).toBe(document)
    expect(first.iv).not.toBe(second.iv)
    expect(first.ciphertext).not.toBe(second.ciphertext)
    expect(first.iterations).toBeGreaterThanOrEqual(600_000)
    expect(Buffer.from(first.ciphertext, 'base64').toString()).not.toContain('café')
    expect(JSON.stringify(first)).not.toContain(passphrase)
  })

  it('rejects a wrong passphrase', async () => {
    const sealed = await encrypt(document, await createDataKey(passphrase), 'user-1')
    await expect(decrypt('correct horse batterz', sealed, 'user-1')).rejects.toThrow('Wrong passphrase')
  })

  it('rejects tampering with any stored part, or a change of owner', async () => {
    const sealed = await encrypt(document, await createDataKey(passphrase), 'user-1')
    for (const part of ['ciphertext', 'iv', 'wrappedKey', 'salt'] as const) {
      await expect(decrypt(passphrase, { ...sealed, [part]: flip(sealed[part]) }, 'user-1'), part).rejects.toThrow()
    }
    await expect(decrypt(passphrase, sealed, 'user-2')).rejects.toThrow('damaged')
  })

  it('refuses weakened or absurd key settings from the server', async () => {
    const key = await createDataKey(passphrase)
    for (const iterations of [1, ITERATIONS - 1, 1e12]) {
      await expect(openDataKey(passphrase, { ...key, iterations })).rejects.toThrow('unsafe')
    }
  })
})

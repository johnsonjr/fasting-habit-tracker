// End-to-end encryption for cloud backup, as described in docs/design/encrypted-sync.md.
// A random data key encrypts the document; a key derived from the passphrase wraps it.
export const ITERATIONS = 600_000
// A row from the server must not be able to stall the browser for minutes.
const MAX_ITERATIONS = 10_000_000
export const MIN_PASSPHRASE_LENGTH = 12

export interface EncryptedBackup {
  wrappedKey: string
  salt: string
  iterations: number
  iv: string
  ciphertext: string
}

export interface DataKey {
  key: CryptoKey
  wrappedKey: string
  salt: string
  iterations: number
}

export class DecryptError extends Error {}

type Bytes = Uint8Array<ArrayBuffer>

const toBase64 = (buffer: ArrayBuffer | Bytes) => {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  return btoa(binary)
}

const fromBase64 = (text: string): Bytes => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))

// Ties a ciphertext to its owner and format, so it cannot be passed off as another.
const context = (userId: string) => new TextEncoder().encode(`daymark-backup:v1:${userId}`)

async function passphraseKey(passphrase: string, salt: Bytes, iterations: number) {
  // Normalised so that the same characters typed on two devices give the same key.
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey'])
}

export async function createDataKey(passphrase: string): Promise<DataKey> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  const wrapped = await crypto.subtle.wrapKey('raw', key, await passphraseKey(passphrase, salt, ITERATIONS), 'AES-KW')
  return { key, wrappedKey: toBase64(wrapped), salt: toBase64(salt), iterations: ITERATIONS }
}

// AES-KW checks integrity, so a wrong passphrase fails here.
export async function openDataKey(passphrase: string, backup: Omit<DataKey, 'key'>): Promise<DataKey> {
  const { wrappedKey, salt, iterations } = backup
  if (!Number.isInteger(iterations) || iterations < ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new DecryptError('The server copy has unsafe key settings and was not opened.')
  }
  try {
    const key = await crypto.subtle.unwrapKey(
      'raw', fromBase64(wrappedKey), await passphraseKey(passphrase, fromBase64(salt), iterations),
      'AES-KW', { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'],
    )
    return { key, wrappedKey, salt, iterations }
  } catch {
    throw new DecryptError('Wrong passphrase, or the server copy is damaged.')
  }
}

export async function encrypt(plaintext: string, dataKey: DataKey, userId: string): Promise<EncryptedBackup> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context(userId) }, dataKey.key, new TextEncoder().encode(plaintext))
  const { wrappedKey, salt, iterations } = dataKey
  return { wrappedKey, salt, iterations, iv: toBase64(iv), ciphertext: toBase64(ciphertext) }
}

export async function decrypt(passphrase: string, backup: EncryptedBackup, userId: string): Promise<string> {
  const { key } = await openDataKey(passphrase, backup)
  try {
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(backup.iv), additionalData: context(userId) }, key, fromBase64(backup.ciphertext))
    return new TextDecoder().decode(plaintext)
  } catch {
    throw new DecryptError('The server copy is damaged or was changed, and cannot be opened.')
  }
}

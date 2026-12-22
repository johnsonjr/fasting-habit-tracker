import '@testing-library/jest-dom/vitest'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) { return this.data.get(key) ?? null }
  setItem(key: string, value: unknown) { this.data.set(key, String(value)) }
  removeItem(key: string) { this.data.delete(key) }
  clear() { this.data.clear() }
}

Object.defineProperty(window, 'localStorage', { value: new MemoryStorage(), configurable: true })

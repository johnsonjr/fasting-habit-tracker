import '@testing-library/jest-dom/vitest'

class MemoryStorage {
  constructor() { this.data = new Map() }
  getItem(key) { return this.data.get(key) ?? null }
  setItem(key, value) { this.data.set(key, String(value)) }
  removeItem(key) { this.data.delete(key) }
  clear() { this.data.clear() }
}

Object.defineProperty(window, 'localStorage', { value: new MemoryStorage(), configurable: true })

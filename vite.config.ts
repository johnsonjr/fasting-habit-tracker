import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { contentSecurityPolicy } from './build/contentSecurityPolicy.ts'
import { serviceWorker } from './build/serviceWorker.ts'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), contentSecurityPolicy(), serviceWorker()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'supabase/tests/**/*.test.ts'],
    coverage: {
      reporter: ['text-summary', 'html', 'lcov'],
      thresholds: { statements: 89, branches: 85, functions: 85, lines: 92 },
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/cloud/fakeSupabase.ts'],
    },
    setupFiles: './src/test/setup.ts',
  },
})

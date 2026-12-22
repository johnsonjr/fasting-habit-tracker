import { useEffect, useState } from 'react'
import { toDateKey } from './dates'

// Keeps the current local date correct in a tab that stays open.
export function useToday() {
  const [today, setToday] = useState(() => toDateKey())

  useEffect(() => {
    const refresh = () => setToday(toDateKey())
    const now = new Date()
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timer = window.setTimeout(refresh, midnight.getTime() - now.getTime() + 1000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [today])

  return today
}

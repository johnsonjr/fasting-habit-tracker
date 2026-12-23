import { useEffect } from 'react'

export const NOTIFIED_KEY = 'fasting-habit-tracker:notified'

async function show(title: string, body: string) {
  // Mobile browsers only allow notifications through a service worker.
  const registration = await navigator.serviceWorker?.getRegistration()
  if (registration) await registration.showNotification(title, { body, tag: 'daymark-fast' })
  else new Notification(title, { body, tag: 'daymark-fast' })
}

// Fires once per fast, when the target is reached while the app is open.
export function useTargetNotification(startAt: string | undefined, targetMinutes: number, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !startAt || typeof Notification === 'undefined') return undefined
    const due = new Date(startAt).getTime() + targetMinutes * 60000
    const notify = () => {
      if (Date.now() < due || Notification.permission !== 'granted') return
      if (window.localStorage.getItem(NOTIFIED_KEY) === startAt) return
      window.localStorage.setItem(NOTIFIED_KEY, startAt)
      show('Fasting target reached', `${Math.floor(targetMinutes / 60)} hours done.`).catch(() => {})
    }
    notify()
    const timer = window.setTimeout(notify, Math.max(0, due - Date.now()))
    // Background tabs throttle timers, so check again on return.
    document.addEventListener('visibilitychange', notify)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', notify)
    }
  }, [startAt, targetMinutes, enabled])
}

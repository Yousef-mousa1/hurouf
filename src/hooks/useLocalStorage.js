import { useCallback, useEffect, useRef, useState } from 'react'

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    if (typeof window === 'undefined') return initialValue
    try {
      const stored = window.localStorage.getItem(key)
      if (!stored) return initialValue
      const parsed = JSON.parse(stored)
      if (Array.isArray(initialValue) || Array.isArray(parsed)) return parsed
      return { ...initialValue, ...parsed }
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* storage can be full or blocked */
    }
  }, [key, value])

  return [value, setValue]
}

export function useIdle(timeoutMs = 20000) {
  const [idle, setIdle] = useState(false)
  const timer = useRef(null)

  const reset = useCallback(() => {
    setIdle(false)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setIdle(true), timeoutMs)
  }, [timeoutMs])

  useEffect(() => {
    const events = ['pointerdown', 'keydown', 'pointermove', 'touchstart']
    const handle = () => reset()
    events.forEach((event) => window.addEventListener(event, handle, { passive: true }))
    reset()
    return () => {
      events.forEach((event) => window.removeEventListener(event, handle))
      if (timer.current) clearTimeout(timer.current)
    }
  }, [reset])

  return { idle, reset }
}

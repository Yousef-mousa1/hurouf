import { useEffect, useRef, useState } from 'react'
import { Leaf, Moon, Pause, Play } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { cn, clamp } from '../../lib/utils'

/**
 * A calm, number-free session timer. The ring fills slowly; children can tap to pause.
 * It is not a countdown and never uses alarming red.
 */
export default function CalmTimer({
  minutes = 6,
  size = 76,
  className,
  onComplete,
  muted = false,
  sessionKey = 'session',
}) {
  const { say } = useApp()
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const startedAt = useRef(Date.now())
  const pausedFor = useRef(0)
  const pausedAt = useRef(null)
  const completed = useRef(false)

  useEffect(() => {
    startedAt.current = Date.now()
    pausedFor.current = 0
    pausedAt.current = null
    completed.current = false
    setProgress(0)
    setPaused(false)
  }, [sessionKey, minutes])

  useEffect(() => {
    if (paused) {
      pausedAt.current = Date.now()
      return undefined
    }
    if (pausedAt.current) {
      pausedFor.current += Date.now() - pausedAt.current
      pausedAt.current = null
    }
    const tick = () => {
      const elapsed = Date.now() - startedAt.current - pausedFor.current
      const next = clamp(elapsed / (minutes * 60000), 0, 1)
      setProgress(next)
      if (next >= 1 && !completed.current) {
        completed.current = true
        onComplete?.()
      }
    }
    tick()
    const id = setInterval(tick, 900)
    return () => clearInterval(id)
  }, [paused, minutes, onComplete])

  const degrees = Math.round(progress * 360)
  const remaining = Math.max(0, Math.ceil(minutes * (1 - progress)))

  return (
    <button
      type="button"
      aria-label={paused ? 'مؤقت الجلسة متوقف مؤقتاً' : `مؤقت الجلسة الهادئ، تقريباً ${remaining} دقائق`}
      onClick={() => {
        setPaused((value) => !value)
        if (!muted) say({ text: paused ? 'أكملنا المؤقت. نتابع بهدوء.' : 'أوقفنا المؤقت. خذ نفساً ثم نكمل.', icons: ['timer', 'wind'] })
      }}
      className={cn(
        'focus-ring group relative flex items-center justify-center rounded-full transition-transform duration-500 ease-calm hover:scale-[1.03]',
        className,
      )}
      style={{ width: size, height: size, minWidth: 72, minHeight: 72 }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-[5px] rounded-full transition-[background] duration-1000 ease-linear"
        style={{
          background: `conic-gradient(#6D9E78 ${degrees}deg, #EFE5D4 ${degrees}deg 360deg)`,
        }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-[13px] flex items-center justify-center rounded-full border border-ink/[0.05] bg-paper shadow-inner"
      >
        {paused ? (
          <Play className="h-5 w-5 text-inkFaint" strokeWidth={2} />
        ) : progress >= 1 ? (
          <Moon className="h-5 w-5 text-lilacDeep" strokeWidth={2} />
        ) : (
          <Leaf className="h-5 w-5 text-mintDeep" strokeWidth={2} />
        )}
      </span>
      <span className="absolute -top-1 left-1/2 sr-only">
        <Pause />
      </span>
    </button>
  )
}

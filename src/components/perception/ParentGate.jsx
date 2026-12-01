import { useEffect, useRef, useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'

/**
 * A light adult gate for the parent/teacher area. It is intentionally a hold gesture rather
 * than a PIN: a demo should be easy to open, but a child tapping around should not fall into it.
 */
export default function ParentGate({ open, onClose, onUnlock }) {
  const [progress, setProgress] = useState(0)
  const timer = useRef(null)
  const holding = useRef(false)
  const unlocked = useRef(false)

  useEffect(() => {
    if (!open) {
      setProgress(0)
      holding.current = false
      unlocked.current = false
      if (timer.current) clearInterval(timer.current)
      timer.current = null
    }
    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [open])

  if (!open) return null

  const start = () => {
    if (holding.current) return
    holding.current = true
    if (timer.current) clearInterval(timer.current)
    timer.current = setInterval(() => {
      setProgress((value) => {
        const next = Math.min(100, value + 5)
        if (next >= 100 && !unlocked.current) {
          unlocked.current = true
          clearInterval(timer.current)
          timer.current = null
          setTimeout(() => onUnlock?.(), 220)
        }
        return next
      })
    }, 40)
  }

  const stop = () => {
    holding.current = false
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    if (!unlocked.current) setProgress(0)
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/30 p-4 backdrop-blur-[4px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="مساحة الأهل والمعلم"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-md rounded-[2.5rem] border border-ink/[0.06] bg-paper p-6 text-center shadow-lift"
      >
        <button
          type="button"
          aria-label="إغلاق"
          onClick={onClose}
          className="focus-ring absolute left-3 top-3 flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkSoft hover:bg-cream"
        >
          <X className="h-6 w-6" />
        </button>

        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.7rem] bg-mint/45 text-mintDeep">
          <ShieldCheck className="h-9 w-9" strokeWidth={1.7} />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">مساحة الأهل والمعلم</h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-inkSoft">
          هنا إعدادات الخصوصية، ملخص تقدّم الطفل، وسجل قرارات الوكلاء. اضغط مع الاستمرار
          لإثبات أنك كبير.
        </p>

        <button
          type="button"
          onPointerDown={start}
          onPointerUp={stop}
          onPointerLeave={stop}
          onPointerCancel={stop}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault()
              start()
            }
          }}
          onKeyUp={stop}
          className="focus-ring relative mx-auto mt-6 flex h-[92px] w-[92px] items-center justify-center rounded-full border border-mintDeep/20 bg-cream text-ink shadow-soft transition-transform duration-300 active:scale-[0.98]"
          aria-label="اضغط مع الاستمرار للدخول"
        >
          <span className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(#6D9E78 ${progress * 3.6}deg, transparent ${progress * 3.6}deg)` }} aria-hidden="true" />
          <span className="absolute inset-[7px] flex items-center justify-center rounded-full bg-paper">
            <ShieldCheck className="h-9 w-9 text-mintDeep" />
          </span>
        </button>
        <p className="mt-3 text-xs font-semibold text-inkFaint" aria-live="polite">
          {progress > 0 ? 'أكمل الضغط...' : 'اضغط مع الاستمرار'}
        </p>
        <p className="mt-1 text-[11px] text-inkFaint">
          مساحة خاصة بالكبار — لا تُعرض للطفل أثناء الدرس
        </p>
      </div>
    </div>
  )
}

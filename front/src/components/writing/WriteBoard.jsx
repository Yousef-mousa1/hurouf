import { useEffect, useRef, useState } from 'react'
import { Check, Eraser, Eye, EyeOff, RotateCcw, Volume2 } from 'lucide-react'
import { cn, tr } from '../../lib/utils'

const MIN_INK = 120

/**
 * Trace-then-write board.
 *
 * Step 1: a dotted guide stays visible and the child traces the letter.
 * Step 2: the board clears, the guide fades, and the child writes it alone.
 * Works with a finger, stylus or mouse and is high-DPI aware.
 */
export default function WriteBoard({ letter, sound, onHear, onStep }) {
  const canvasEl = useRef(null)
  const state = useRef({ drawing: false, last: null, total: 0, traceDone: false, writeDone: false })
  const [mode, setMode] = useState('trace')
  const [guide, setGuide] = useState(true)
  const [hasInk, setHasInk] = useState(false)
  const [justDone, setJustDone] = useState(false)

  const setup = (node) => {
    if (!node || canvasEl.current === node) return
    canvasEl.current = node
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = node.getBoundingClientRect()
    node.width = Math.max(1, rect.width * dpr)
    node.height = Math.max(1, rect.height * dpr)
    const ctx = node.getContext('2d')
    ctx.scale(dpr, dpr)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#65756D'
    ctx.lineWidth = 8
  }

  const wipe = () => {
    const node = canvasEl.current
    if (node) {
      const ctx = node.getContext('2d')
      ctx.clearRect(0, 0, node.width, node.height)
    }
    state.current = { drawing: false, last: null, total: 0, traceDone: state.current.traceDone, writeDone: state.current.writeDone }
    setHasInk(false)
  }

  const restart = () => {
    state.current = { drawing: false, last: null, total: 0, traceDone: false, writeDone: false }
    const node = canvasEl.current
    if (node) {
      const ctx = node.getContext('2d')
      ctx.clearRect(0, 0, node.width, node.height)
    }
    setHasInk(false)
    setJustDone(false)
    setGuide(true)
    setMode('trace')
  }

  // A new letter is a fresh board.
  useEffect(() => {
    restart()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter])

  const position = (event) => {
    const rect = canvasEl.current.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const start = (event) => {
    if (!canvasEl.current) return
    const ctx = canvasEl.current.getContext('2d')
    state.current.drawing = true
    state.current.last = position(event)
    ctx.beginPath()
    ctx.moveTo(state.current.last.x, state.current.last.y)
    try {
      canvasEl.current.setPointerCapture?.(event.pointerId)
    } catch {
      /* synthetic pointer: drawing still works */
    }
  }

  const move = (event) => {
    if (!state.current.drawing || !canvasEl.current) return
    const ctx = canvasEl.current.getContext('2d')
    const point = position(event)
    ctx.lineTo(point.x, point.y)
    ctx.stroke()
    if (state.current.last) {
      state.current.total += Math.hypot(point.x - state.current.last.x, point.y - state.current.last.y)
    }
    state.current.last = point
    setHasInk(true)
  }

  const end = () => {
    if (!state.current.drawing) return
    state.current.drawing = false
    if (state.current.total < MIN_INK) return

    if (mode === 'trace' && !state.current.traceDone) {
      state.current.traceDone = true
      onStep?.('traced')
      // Clear the traced ink so step two is genuinely independent.
      setTimeout(() => {
        wipe()
        setGuide(false)
        setMode('write')
      }, 620)
      return
    }
    if (mode === 'write' && !state.current.writeDone) {
      state.current.writeDone = true
      setJustDone(true)
      onStep?.('written')
    }
  }

  const toggleGuide = () => {
    setGuide((value) => !value)
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex w-full max-w-[420px] items-center justify-between gap-2">
        {[
          { id: 'trace', label: tr('١ تتبّع', '1 Trace') },
          { id: 'write', label: tr('٢ اكتب', '2 Write') },
        ].map((step) => {
          const active = mode === step.id
          const passed = step.id === 'trace' ? state.current.traceDone : justDone
          return (
            <span
              key={step.id}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors duration-500',
                active ? 'bg-mint/60 text-mintDeep ring-2 ring-mintDeep/25' : passed ? 'bg-mint/30 text-mintDeep' : 'bg-cream text-inkFaint',
              )}
            >
              {passed && !active ? <Check className="h-3.5 w-3.5" /> : null}
              {step.label}
            </span>
          )
        })}
      </div>

      <div className="relative aspect-square w-full max-w-[380px] overflow-hidden rounded-[2rem] border border-ink/[0.05] bg-cream/60">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className="select-none font-display text-[12rem] font-medium leading-none text-ink transition-opacity duration-700"
            style={{ opacity: guide ? 0.2 : 0.045 }}
          >
            {letter}
          </span>
          <svg viewBox="0 0 100 100" className="absolute inset-6 h-auto w-auto opacity-25" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="none" stroke="#8D9A93" strokeDasharray="2 4" />
            <line x1="6" y1="50" x2="94" y2="50" stroke="#8D9A93" strokeDasharray="2 4" />
          </svg>
        </div>

        <canvas
          ref={setup}
          className="tracing-surface absolute inset-0 h-full w-full cursor-crosshair"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
          aria-label={tr('مساحة الكتابة بإصبعك', 'Space to write with your finger')}
        />

        {!hasInk && (
          <span className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-xs font-medium text-inkFaint/75">
            {mode === 'trace' ? tr('تتبّع الحرف بإصبعك فوق الدليل', 'Trace the letter with your finger over the guide') : tr('اكتب الحرف بنفسك الآن', 'Now write the letter yourself')}
          </span>
        )}

        {justDone && (
          <span className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            <span className="flex items-center gap-1.5 rounded-full bg-mint/85 px-3 py-1.5 text-[11px] font-bold text-mintDeep shadow-sm">
              <Check className="h-3.5 w-3.5" /> {tr('أحسنت! كتبته بنفسك', 'Well done! You wrote it yourself')}
            </span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          aria-label={tr('امسح الرسم', 'Clear the drawing')}
          onClick={wipe}
          className="focus-ring flex h-[68px] w-[68px] items-center justify-center rounded-[1.4rem] border border-ink/[0.06] bg-paper/80 text-inkSoft hover:bg-cream"
        >
          <Eraser className="h-6 w-6" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          aria-label={tr(`استمع إلى صوت الحرف ${sound || letter}`, `Hear the sound of ${sound || letter}`)}
          onClick={onHear}
          className="focus-ring flex h-[68px] w-[68px] items-center justify-center rounded-[1.4rem] border border-skyDeep/10 bg-sky/60 text-inkSoft hover:bg-sky/80"
        >
          <Volume2 className="h-6 w-6" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={toggleGuide}
          aria-pressed={guide}
          className={cn(
            'focus-ring flex h-[68px] items-center gap-2 rounded-[1.4rem] border px-4 text-xs font-bold',
            guide ? 'border-mintDeep/15 bg-mint/45 text-mintDeep' : 'border-ink/[0.06] bg-paper/80 text-inkSoft',
          )}
        >
          {guide ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
          {guide ? tr('الدليل ظاهر', 'Guide shown') : tr('بلا دليل', 'No guide')}
        </button>
        <button
          type="button"
          onClick={restart}
          className="focus-ring flex h-[68px] items-center gap-2 rounded-[1.4rem] border border-ink/[0.06] bg-paper/80 px-4 text-xs font-bold text-inkSoft hover:bg-cream"
        >
          <RotateCcw className="h-5 w-5" />
          {tr('من البداية', 'From the start')}
        </button>
      </div>
    </div>
  )
}

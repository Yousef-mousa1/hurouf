import { useRef, useState } from 'react'
import { Eraser, Volume2 } from 'lucide-react'
import { tr } from '../../lib/utils'

/**
 * Finger tracing over a large, dotted guide letter. Uses pointer events so it works with
 * a finger, stylus or mouse. The canvas is high-DPI aware and resets when the letter changes.
 */
export default function TracingCanvas({ letter, sound, onTraced, onHear, guideOpacity = 0.16 }) {
  const canvasEl = useRef(null)
  const state = useRef({ drawing: false, last: null, total: 0, done: false })
  const [hasInk, setHasInk] = useState(false)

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
    ctx.lineWidth = 7
  }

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
      /* synthetic or cancelled pointer: drawing still works */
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
    if (state.current.total > 110 && !state.current.done) {
      state.current.done = true
      onTraced?.()
    }
  }

  const clear = () => {
    const node = canvasEl.current
    if (!node) return
    const ctx = node.getContext('2d')
    ctx.clearRect(0, 0, node.width, node.height)
    state.current = { drawing: false, last: null, total: 0, done: false }
    setHasInk(false)
  }

  return (
    <div className="relative flex flex-col items-center gap-2">
      <div className="relative aspect-square w-full max-w-[300px] overflow-hidden rounded-[2rem] border border-ink/[0.05] bg-cream/60">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className="select-none font-display text-[11rem] font-medium leading-none text-ink"
            style={{ opacity: guideOpacity }}
          >
            {letter}
          </span>
          <svg viewBox="0 0 100 100" className="absolute inset-6 h-auto w-auto opacity-30" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="none" stroke="#8D9A93" strokeDasharray="2 4" />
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
          aria-label={tr('مساحة الرسم بإصبعك', 'Space to draw with your finger')}
        />
        {!hasInk && (
          <span className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-xs font-medium text-inkFaint/70">
            {tr('ارسم هنا بإصبعك', 'Draw here with your finger')}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={tr('امسح الرسم', 'Clear the drawing')}
          onClick={clear}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-ink/[0.06] bg-paper/80 text-inkSoft transition-colors hover:bg-cream"
        >
          <Eraser className="h-6 w-6" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          aria-label={tr(`استمع إلى صوت الحرف ${sound || letter}`, `Hear the sound of ${sound || letter}`)}
          onClick={onHear}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-skyDeep/10 bg-sky/60 text-inkSoft transition-colors hover:bg-sky/80"
        >
          <Volume2 className="h-6 w-6" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  )
}

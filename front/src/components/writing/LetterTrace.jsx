import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Eraser, Eye, PlayCircle, RotateCcw, Volume2 } from 'lucide-react'
import { getLetterStrokes, getPathStart } from '../../data/writing'
import { pick } from '../../i18n/useI18n'
import { cn } from '../../lib/utils'

const VIEW = 220
const STEP = 8 // distance between checkpoints along a stroke (viewBox units)
const REACH = { trace: 19, write: 26 } // how close the finger must pass to cover a checkpoint
const DOT_REACH = { trace: 24, write: 32 }
const PASS = { trace: 0.85, write: 0.5 } // share of checkpoints to cover
const MIN_INK = 60 // viewBox units of ink before a check counts

/**
 * Trace the letter on its real pen path, then write it alone.
 *
 * Step 1 (trace): the letter's strokes (data/writing.js) are drawn as a dotted guide with a
 * numbered start point. Checkpoints along each stroke turn green as the finger passes them.
 * When enough are covered the step is done. If the child lifts too early, the missing
 * checkpoints glow softly: no "wrong", only "almost, follow the glowing dots".
 * Step 2 (write): the guide hides and the check is more lenient.
 * "Watch" replays the pen moving along the strokes (instant when motion is frozen).
 * Works with a finger, stylus or mouse.
 */
export default function LetterTrace({ letter, lang = 'ar', moving = true, onHear, onStep, say, startMode = 'trace' }) {
  const strokes = useMemo(() => getLetterStrokes(letter) || [], [letter])
  const canvasEl = useRef(null)
  const pathEls = useRef([])
  const ink = useRef({ drawing: false, last: null, total: 0 })
  const [mode, setMode] = useState(startMode)
  const [points, setPoints] = useState([]) // [{ x, y, stroke, dot }]
  const covered = useRef(new Set())
  const [, setTick] = useState(0)
  const [almost, setAlmost] = useState(false)
  const [peek, setPeek] = useState(false)
  const [replayKey, setReplayKey] = useState(0)
  const [done, setDone] = useState({ trace: false, write: false })
  const L = (ar, en) => pick(lang, ar, en)

  // Checkpoints along each guide stroke, read from the rendered SVG paths.
  useLayoutEffect(() => {
    const list = []
    strokes.forEach((stroke, index) => {
      if (stroke.type === 'dot') {
        list.push({ x: stroke.cx, y: stroke.cy, stroke: index, dot: true })
        return
      }
      const el = pathEls.current[index]
      if (!el?.getTotalLength) return
      const length = el.getTotalLength()
      const count = Math.max(2, Math.round(length / STEP))
      for (let i = 0; i <= count; i++) {
        const p = el.getPointAtLength((length * i) / count)
        list.push({ x: p.x, y: p.y, stroke: index, dot: false })
      }
    })
    setPoints(list)
  }, [strokes])

  const clearInk = useCallback(() => {
    const node = canvasEl.current
    if (node) node.getContext('2d').clearRect(0, 0, node.width, node.height)
    ink.current = { drawing: false, last: null, total: 0 }
    covered.current = new Set()
    setAlmost(false)
    setTick((t) => t + 1)
  }, [])

  const restart = useCallback(() => {
    clearInk()
    setMode(startMode)
    setDone({ trace: startMode === 'write', write: false })
    setPeek(false)
  }, [clearInk, startMode])

  useEffect(() => {
    restart()
  }, [letter, restart])

  // Spoken instruction when the board opens (instructions never depend on reading).
  useEffect(() => {
    if (startMode === 'write') say?.(L('اكتب الحرف بنفسك على اللوح.', 'Write the letter yourself on the board.'))
    else say?.(L('ابدأ من الرقم واحد، وامشِ على النقاط بإصبعك بهدوء.', 'Start at number one and follow the dots slowly with your finger.'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    ctx.lineWidth = 9
  }

  // Pointer position in canvas pixels and in viewBox units.
  const where = (event) => {
    const rect = canvasEl.current.getBoundingClientRect()
    const px = event.clientX - rect.left
    const py = event.clientY - rect.top
    return { px, py, x: (px / rect.width) * VIEW, y: (py / rect.height) * VIEW }
  }

  const cover = (x, y) => {
    let changed = false
    points.forEach((p, i) => {
      if (covered.current.has(i)) return
      const reach = p.dot ? DOT_REACH[mode] : REACH[mode]
      if (Math.hypot(p.x - x, p.y - y) <= reach) {
        covered.current.add(i)
        changed = true
      }
    })
    if (changed) setTick((t) => t + 1)
  }

  const start = (event) => {
    if (!canvasEl.current) return
    const pos = where(event)
    const ctx = canvasEl.current.getContext('2d')
    ink.current.drawing = true
    ink.current.last = pos
    ctx.beginPath()
    ctx.moveTo(pos.px, pos.py)
    ctx.lineTo(pos.px + 0.1, pos.py + 0.1)
    ctx.stroke()
    cover(pos.x, pos.y)
    setAlmost(false)
    try {
      canvasEl.current.setPointerCapture?.(event.pointerId)
    } catch {
      /* synthetic pointer: drawing still works */
    }
  }

  const move = (event) => {
    if (!ink.current.drawing || !canvasEl.current) return
    const pos = where(event)
    const ctx = canvasEl.current.getContext('2d')
    ctx.lineTo(pos.px, pos.py)
    ctx.stroke()
    const last = ink.current.last
    if (last) {
      ink.current.total += Math.hypot(pos.x - last.x, pos.y - last.y)
      // Cover along the segment too, so a fast swipe still counts.
      const steps = Math.ceil(Math.hypot(pos.x - last.x, pos.y - last.y) / 6)
      for (let s = 1; s <= steps; s++) cover(last.x + ((pos.x - last.x) * s) / steps, last.y + ((pos.y - last.y) * s) / steps)
    }
    ink.current.last = pos
  }

  const share = points.length ? covered.current.size / points.length : 0
  const dotsLeft = points.some((p, i) => p.dot && !covered.current.has(i))

  const end = () => {
    if (!ink.current.drawing) return
    ink.current.drawing = false
    const now = points.length ? covered.current.size / points.length : 0
    const allDots = !points.some((p, i) => p.dot && !covered.current.has(i))
    if (now >= PASS[mode] && allDots) {
      if (mode === 'trace' && !done.trace) {
        setDone((d) => ({ ...d, trace: true }))
        onStep?.('traced')
        setTimeout(() => {
          clearInk()
          setMode('write')
        }, 700)
      } else if (mode === 'write' && !done.write) {
        setDone((d) => ({ ...d, write: true }))
        onStep?.('written')
      }
      return
    }
    // Lifted the finger: only judge once there is real ink and the stroke is not still building up.
    if (ink.current.total < MIN_INK) return
    if (mode === 'trace' && now < PASS.trace) {
      // Let the child keep going over several strokes; nudge only when most of the letter is drawn.
      const strokesTouched = new Set([...covered.current].map((i) => points[i]?.stroke)).size
      if (strokesTouched < strokes.filter((s) => s.type === 'path').length && now < 0.6) return
    }
    setAlmost(true)
    onStep?.('almost', mode)
    if (mode === 'write') {
      setPeek(true)
      setTimeout(() => setPeek(false), 1800)
    }
  }

  const showGuide = mode === 'trace' || peek
  const firstStarts = strokes
    .map((s, i) => (s.type === 'path' ? { ...getPathStart(s.d), n: i + 1 } : null))
    .filter(Boolean)

  const replay = () => {
    setReplayKey((k) => k + 1)
    say?.(L('شاهد القلم وهو يرسم الحرف.', 'Watch the pen draw the letter.'))
  }

  const stepDuration = 0.9
  const gap = 0.35

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex w-full max-w-[420px] items-center justify-between gap-2">
        {[
          { id: 'trace', label: L('١ تتبّع', '1 Trace') },
          { id: 'write', label: L('٢ اكتب', '2 Write') },
        ].map((item) => {
          const active = mode === item.id
          const passed = done[item.id]
          return (
            <span
              key={item.id}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors duration-500',
                active ? 'bg-mint/60 text-mintDeep ring-2 ring-mintDeep/25' : passed ? 'bg-mint/30 text-mintDeep' : 'bg-cream text-inkFaint',
              )}
            >
              {passed ? <Check className="h-3.5 w-3.5" /> : null}
              {item.label}
            </span>
          )
        })}
      </div>

      <div className="relative aspect-square w-full max-w-[400px] overflow-hidden rounded-[2rem] border border-ink/[0.05] bg-cream/60">
        <span
          className="pointer-events-none absolute inset-0 flex select-none items-center justify-center font-display text-[12rem] font-medium leading-none text-ink transition-opacity duration-700"
          style={{ opacity: showGuide ? 0.07 : 0.03 }}
          aria-hidden="true"
        >
          {letter}
        </span>

        <svg viewBox={`0 0 ${VIEW} ${VIEW}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <line x1="22" y1="110" x2="198" y2="110" stroke="#8D9A93" strokeOpacity="0.14" strokeDasharray="3 7" />

          {/* Dotted guide; also the source of the checkpoints, so it is always in the DOM. */}
          <g style={{ opacity: showGuide ? 1 : 0, transition: 'opacity 0.5s' }}>
            {strokes.map((s, i) =>
              s.type === 'path' ? (
                <path
                  key={`g${i}`}
                  ref={(el) => (pathEls.current[i] = el)}
                  d={s.d}
                  fill="none"
                  stroke="#8D9A93"
                  strokeOpacity="0.55"
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray="0.1 13"
                />
              ) : (
                <circle key={`g${i}`} cx={s.cx} cy={s.cy} r="9" fill="none" stroke="#8D9A93" strokeOpacity="0.6" strokeWidth="2.5" strokeDasharray="3 3" />
              ),
            )}
            {mode === 'trace' &&
              firstStarts.map((p) => (
                <g key={`n${p.n}`}>
                  <circle cx={p.x} cy={p.y} r="11" fill="#6D9E78" />
                  <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
                    {p.n}
                  </text>
                </g>
              ))}
          </g>

          {/* Progress: covered checkpoints turn green; after "almost", the rest glow. */}
          {mode === 'trace' &&
            points.map((p, i) =>
              covered.current.has(i) ? (
                <circle key={`c${i}`} cx={p.x} cy={p.y} r={p.dot ? 8 : 4.5} fill="#6D9E78" fillOpacity="0.85" />
              ) : almost ? (
                <circle key={`c${i}`} cx={p.x} cy={p.y} r={p.dot ? 9 : 5} fill="#6E9FB8" fillOpacity="0.75" className={moving ? 'animate-pulse' : ''} />
              ) : null,
            )}

          {/* Replay: the pen draws each stroke in order, dots last. */}
          {replayKey > 0 && (
            <g key={`r${replayKey}`}>
              {strokes.map((s, i) => {
                const delay = moving ? i * (stepDuration + gap) : 0
                const duration = moving ? stepDuration : 0
                return s.type === 'path' ? (
                  <motion.path
                    key={`r${i}`}
                    d={s.d}
                    fill="none"
                    stroke="#6E9FB8"
                    strokeWidth="9"
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.9 }}
                    animate={{ pathLength: 1, opacity: [0.9, 0.9, 0] }}
                    transition={{
                      pathLength: { delay, duration, ease: 'easeInOut' },
                      opacity: { delay: delay + 2.4, duration: 0.6, times: [0, 0.5, 1] },
                    }}
                  />
                ) : (
                  <motion.circle
                    key={`r${i}`}
                    cx={s.cx}
                    cy={s.cy}
                    r="8"
                    fill="#6E9FB8"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: [1, 1, 0] }}
                    transition={{ scale: { delay: delay + duration * 0.5, duration: moving ? 0.3 : 0 }, opacity: { delay: delay + 2.4, duration: 0.6 } }}
                  />
                )
              })}
            </g>
          )}
        </svg>

        <canvas
          ref={setup}
          className="tracing-surface absolute inset-0 h-full w-full cursor-crosshair touch-none"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          onPointerCancel={end}
          aria-label={L('مساحة الكتابة بإصبعك', 'Space to write with your finger')}
        />

        {mode === 'trace' && points.length > 0 && (
          <div className="pointer-events-none absolute inset-x-6 bottom-3 h-2 overflow-hidden rounded-full bg-ink/[0.05]" aria-hidden="true">
            <div className="h-full rounded-full bg-mintDeep/60 transition-[width] duration-300" style={{ width: `${Math.round(Math.min(1, share / PASS.trace) * 100)}%` }} />
          </div>
        )}

        {done.write && (
          <span className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            <span className="flex items-center gap-1.5 rounded-full bg-mint/85 px-3 py-1.5 text-[11px] font-bold text-mintDeep shadow-sm">
              <Check className="h-3.5 w-3.5" /> {L('أحسنت! كتبته بنفسك', 'Well done! You wrote it yourself')}
            </span>
          </span>
        )}
        {almost && !done[mode] && dotsLeft && (
          <span className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            <span className="rounded-full bg-sky/85 px-3 py-1.5 text-[11px] font-bold text-skyDeep shadow-sm">{L('لا تنسَ النقاط', "Don't forget the dots")}</span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          aria-label={L('امسح الرسم', 'Clear the drawing')}
          onClick={clearInk}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-ink/[0.06] bg-paper/80 text-inkSoft hover:bg-cream"
        >
          <Eraser className="h-6 w-6" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          aria-label={L('استمع إلى الحرف', 'Hear the letter')}
          onClick={onHear}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-skyDeep/10 bg-sky/60 text-inkSoft hover:bg-sky/80"
        >
          <Volume2 className="h-6 w-6" strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={replay}
          className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.4rem] border border-skyDeep/10 bg-sky/40 px-4 text-xs font-bold text-inkSoft hover:bg-sky/60"
        >
          <PlayCircle className="h-5 w-5" />
          {L('شاهد الرسم', 'Watch')}
        </button>
        {mode === 'write' && (
          <button
            type="button"
            onClick={() => {
              setPeek(true)
              setTimeout(() => setPeek(false), 1800)
            }}
            className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.4rem] border border-mintDeep/15 bg-mint/45 px-4 text-xs font-bold text-mintDeep"
          >
            <Eye className="h-5 w-5" />
            {L('أرني الدليل', 'Show guide')}
          </button>
        )}
        <button
          type="button"
          onClick={restart}
          className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.4rem] border border-ink/[0.06] bg-paper/80 px-4 text-xs font-bold text-inkSoft hover:bg-cream"
        >
          <RotateCcw className="h-5 w-5" />
          {L('من البداية', 'Start over')}
        </button>
      </div>
    </div>
  )
}

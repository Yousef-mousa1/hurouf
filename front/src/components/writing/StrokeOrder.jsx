import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { RotateCcw, Volume2 } from 'lucide-react'
import { getDotInfo } from '../../data/letters'
import { getLetterName, getLetterStrokes, getPathStart } from '../../data/writing'
import { EN_NAMES } from '../../data/letterSongs'
import { tr } from '../../lib/utils'

const INK = '#65756D'

/**
 * Animated stroke-order guide. Bodies are drawn first, then the pen lifts for the dots —
 * the order a child actually writes an Arabic letter. When a letter has no authored path we
 * still animate its outline, so the studio works for the whole alphabet.
 */
export default function StrokeOrder({ letter, onHear }) {
  const [runKey, setRunKey] = useState(0)
  const strokes = useMemo(() => getLetterStrokes(letter), [letter])
  const dotInfo = getDotInfo(letter)
  const name = getLetterName(letter)

  const stepCount = strokes?.length || 1
  const stepDuration = 0.78
  const gap = 0.42
  const totalDuration = stepCount * (stepDuration + gap)

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative aspect-square w-full max-w-[360px] overflow-hidden rounded-[2rem] border border-ink/[0.05] bg-cream/60">
        <span
          className="pointer-events-none absolute inset-0 flex select-none items-center justify-center font-display text-[11rem] font-medium leading-none text-ink"
          style={{ opacity: 0.07 }}
          aria-hidden="true"
        >
          {letter}
        </span>

        <svg viewBox="0 0 220 220" className="relative z-10 h-full w-full" role="img" aria-label={tr(`ترتيب رسم حرف ${name}`, `Stroke order of ${EN_NAMES[letter] || name}`)}>
          <circle cx="110" cy="110" r="96" fill="none" stroke="#8D9A93" strokeOpacity="0.22" strokeDasharray="3 7" />
          <line x1="22" y1="110" x2="198" y2="110" stroke="#8D9A93" strokeOpacity="0.16" strokeDasharray="3 7" />
          <line x1="110" y1="22" x2="110" y2="198" stroke="#8D9A93" strokeOpacity="0.16" strokeDasharray="3 7" />

          {strokes ? (
            <g key={`strokes-${runKey}`}>
              {strokes.map((step, index) => {
                const delay = index * (stepDuration + gap)
                if (step.type === 'dot') {
                  return (
                    <g key={`dot-${index}`}>
                      <motion.circle
                        cx={step.cx}
                        cy={step.cy}
                        r="9"
                        fill={dotInfo.color || '#6E9FB8'}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: delay + stepDuration * 0.6, type: 'spring', stiffness: 260, damping: 16 }}
                      />
                      <motion.circle
                        cx={step.cx}
                        cy={step.cy}
                        r="16"
                        fill="none"
                        stroke={dotInfo.color || '#6E9FB8'}
                        strokeWidth="2"
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1.25, opacity: [0, 0.5, 0] }}
                        transition={{ delay: delay + stepDuration * 0.6, duration: 0.9 }}
                      />
                    </g>
                  )
                }
                const start = getPathStart(step.d)
                return (
                  <g key={`path-${index}`}>
                    <path
                      d={step.d}
                      fill="none"
                      stroke="#34443E"
                      strokeOpacity="0.12"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="5 8"
                    />
                    <motion.path
                      d={step.d}
                      fill="none"
                      stroke={INK}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ delay, duration: stepDuration, ease: 'easeInOut' }}
                    />
                    <g>
                      <circle cx={start.x} cy={start.y} r="13" fill="#FFFBF2" stroke="#6D9E78" strokeWidth="2.5" />
                      <text
                        x={start.x}
                        y={start.y + 4.5}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="700"
                        fill="#4F8C80"
                        fontFamily="Readex Pro, Tajawal, sans-serif"
                      >
                        {index + 1}
                      </text>
                    </g>
                  </g>
                )
              })}
            </g>
          ) : (
            <g key={`outline-${runKey}`}>
              <text
                x="110"
                y="162"
                textAnchor="middle"
                fontSize="138"
                fontWeight="600"
                fontFamily="Readex Pro, Tajawal, sans-serif"
                fill="none"
                stroke={INK}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="1200"
                strokeDashoffset="1200"
              >
                {letter}
                <animate attributeName="stroke-dashoffset" from="1200" to="0" dur="2.4s" begin="0.2s" fill="freeze" />
              </text>
              <circle cx="74" cy="54" r="13" fill="#FFFBF2" stroke="#6D9E78" strokeWidth="2.5" />
              <text
                x="74"
                y="58.5"
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fill="#4F8C80"
                fontFamily="Readex Pro, Tajawal, sans-serif"
              >
                1
              </text>
            </g>
          )}
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <span className="rounded-full bg-paper/90 px-3 py-1 text-[11px] font-semibold text-inkSoft shadow-sm">
            {tr('ابدأ من النقطة المرقّمة · ارفع إصبعك بين الحرف والنقاط', 'Start at the numbered dot · lift your finger between the letter and its dots')}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setRunKey((value) => value + 1)}
          className="focus-ring flex min-h-[64px] items-center gap-2 rounded-[1.3rem] bg-mint/60 px-4 text-sm font-bold text-mintDeep hover:bg-mint/80"
        >
          <RotateCcw className="h-5 w-5" />
          {tr('أعد الرسم', 'Draw again')}
        </button>
        <button
          type="button"
          onClick={onHear}
          className="focus-ring flex min-h-[64px] items-center gap-2 rounded-[1.3rem] bg-sky/55 px-4 text-sm font-bold text-inkSoft hover:bg-sky/75"
        >
          <Volume2 className="h-5 w-5" />
          {tr('اسمع الاسم', 'Hear the name')}
        </button>
      </div>

      <p className="max-w-md text-center text-xs leading-relaxed text-inkSoft">
        {strokes
          ? tr(
              `حرف ${name}: ارسم الجسم أولًا، ثم ارفع إصبعك وضع ${dotInfo.count ? `${dotInfo.count === 1 ? 'النقطة' : dotInfo.count === 2 ? 'النقطتين' : 'النقاط'} ${dotInfo.position === 'below' ? 'تحته' : 'فوقه'}` : 'لمسته الأخيرة'} بالترتيب.`,
              `${EN_NAMES[letter] || name}: draw the body first, then lift your finger and add ${dotInfo.count ? `${dotInfo.count === 1 ? 'the dot' : 'the dots'} ${dotInfo.position === 'below' ? 'below' : 'above'}` : 'the last touch'}, in order.`,
            )
          : tr(`حرف ${name}: شاهده يُرسم مرة، ثم تتبّعه بإصبعك في «تتبّع واكتب».`, `${EN_NAMES[letter] || name}: watch it drawn once, then trace it with your finger in "Trace".`)}
      </p>
    </div>
  )
}

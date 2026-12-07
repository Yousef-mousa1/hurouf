import { useEffect, useRef, useState } from 'react'
import { Ear, Hand, Play } from 'lucide-react'
import { letterName } from '../../../data/letters'
import { EN_NAMES } from '../../../data/letterSongs'
import { createScore } from '../../../data/focusResults'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'

// The target and the letters said around it (lookalikes and soundalikes).
const SETS = [
  { target: 'ب', others: ['ت', 'ن', 'م', 'ث'] },
  { target: 'س', others: ['ش', 'ص', 'ز', 'ث'] },
  { target: 'د', others: ['ذ', 'ض', 'ت', 'ر'] },
]
const ITEMS = 10
const TARGETS = 3
const LISTEN_MS = 2200 // calm pause after each letter; nothing counts down on screen

function makeSequence({ target, others }) {
  // Targets never come first and never twice in a row.
  const seq = Array.from({ length: ITEMS }, (_, i) => others[(i * 3 + Math.floor(Math.random() * 4)) % others.length])
  const slots = []
  while (slots.length < TARGETS) {
    const i = 1 + Math.floor(Math.random() * (ITEMS - 1))
    if (!slots.some((s) => Math.abs(s - i) < 2)) slots.push(i)
  }
  slots.forEach((i) => (seq[i] = target))
  return seq
}

/**
 * Listen and tap: the companion says letters one by one, slowly. Tap the big button only
 * when you hear the target letter. A missed target is named gently; there is no score shown
 * on screen and no countdown, only a calm pace.
 */
export default function ListenTapGame({ lang, speak, sfx, onFinish }) {
  const [set] = useState(() => SETS[Math.floor(Math.random() * SETS.length)])
  const [phase, setPhase] = useState('ready') // ready → playing
  const [index, setIndex] = useState(-1)
  const [flash, setFlash] = useState(null) // 'yes' | 'no'
  const seq = useRef(makeSequence(set))
  const tapped = useRef(false)
  const alive = useRef(true)
  const score = useRef(createScore())

  useEffect(() => {
    alive.current = true
    speak(
      `اضغط الزر الكبير فقط عندما تسمع حرف ${letterName(set.target)}.`,
      `Tap the big button only when you hear ${EN_NAMES[set.target]}.`,
    )
    return () => {
      alive.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = async () => {
    setPhase('playing')
    for (let i = 0; i < seq.current.length; i++) {
      if (!alive.current) return
      const letter = seq.current[i]
      tapped.current = false
      setIndex(i)
      setFlash(null)
      await speak(letterName(letter), letterName(letter))
      await new Promise((r) => setTimeout(r, LISTEN_MS))
      if (!alive.current) return
      if (letter === set.target && !tapped.current) {
        score.current.miss()
        await speak(`كان هذا حرف ${letterName(set.target)}. نكمل بهدوء.`, `That one was ${EN_NAMES[set.target]}. Let's go on.`)
      }
    }
    if (alive.current) onFinish(score.current.result('listen'))
  }

  const tap = () => {
    if (phase !== 'playing' || index < 0 || tapped.current) return
    tapped.current = true
    const letter = seq.current[index]
    if (letter === set.target) {
      score.current.hit()
      sfx('chime')
      setFlash('yes')
    } else {
      score.current.miss()
      sfx('soft')
      setFlash('no')
    }
  }

  const letter = index >= 0 ? seq.current[index] : null

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-3 rounded-[1.6rem] border border-sunDeep/20 bg-sun/45 px-5 py-3">
        <Ear className="h-6 w-6 text-sunDeep" />
        <span className="text-sm font-bold text-ink">{pick(lang, 'الحرف الذي ننتظره', 'The letter we wait for')}</span>
        <span className="font-display text-5xl leading-none text-ink">{set.target}</span>
      </div>

      <div
        className={cn(
          'flex h-40 w-40 items-center justify-center rounded-[2.4rem] border font-display text-8xl leading-none transition-colors duration-300',
          flash === 'yes' ? 'border-mintDeep/30 bg-mint/60 text-mintDeep' : flash === 'no' ? 'border-skyDeep/25 bg-sky/45 text-ink' : 'border-ink/[0.06] bg-paper/85 text-ink',
        )}
        aria-live="polite"
      >
        {letter || '·'}
      </div>

      {phase === 'ready' ? (
        <button
          type="button"
          onClick={run}
          className="focus-ring flex min-h-[88px] min-w-[240px] items-center justify-center gap-3 rounded-[1.8rem] bg-mint/65 px-6 text-base font-bold text-mintDeep"
        >
          <Play className="h-7 w-7" /> {pick(lang, 'ابدأ الاستماع', 'Start listening')}
        </button>
      ) : (
        <button
          type="button"
          onClick={tap}
          className="focus-ring flex min-h-[110px] min-w-[260px] items-center justify-center gap-3 rounded-[2rem] border-2 border-sunDeep/30 bg-sun/70 px-6 text-lg font-bold text-ink active:bg-sun"
        >
          <Hand className="h-8 w-8" /> {pick(lang, 'سمعته!', 'I heard it!')}
        </button>
      )}
      {phase === 'playing' && (
        <p className="text-xs text-inkFaint">
          {index + 1} / {ITEMS}
        </p>
      )}
    </div>
  )
}

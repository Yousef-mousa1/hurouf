import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Ear } from 'lucide-react'
import { letterName } from '../../../data/letters'
import { EN_NAMES } from '../../../data/letterSongs'
import { dotsSentence } from '../../../data/writing'
import { createScore } from '../../../data/focusResults'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'

// Each round: a target letter and its lookalikes. The target appears three times among nine.
const ROUNDS = [
  { target: 'ب', pool: ['ت', 'ث', 'ن', 'ي'] },
  { target: 'ج', pool: ['ح', 'خ'] },
  { target: 'ذ', pool: ['د', 'ر', 'ز'] },
  { target: 'ق', pool: ['ف', 'غ', 'ع'] },
]
const COPIES = 3
const CELLS = 9

function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Find the letter: tap every copy of the target among letters that look alike.
 * A tap on another letter names it and repeats the clue (its dots). No timer, no "wrong".
 */
export default function FindLetterGame({ lang, speak, sfx, onFinish }) {
  const [round, setRound] = useState(0)
  const [found, setFound] = useState([])
  const [nudged, setNudged] = useState(null)
  const score = useRef(createScore())
  const current = ROUNDS[round]

  const cells = useMemo(() => {
    const others = Array.from({ length: CELLS - COPIES }, (_, i) => current.pool[i % current.pool.length])
    return shuffle([...Array(COPIES).fill(current.target), ...others])
  }, [current])

  const announce = () =>
    speak(
      `ابحث عن حرف ${letterName(current.target)}. ${dotsSentence(current.target)}.`,
      `Find every ${EN_NAMES[current.target]}. Look at the dots.`,
    )

  useEffect(() => {
    setFound([])
    announce()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  const tap = (letter, index) => {
    if (found.includes(index)) return
    if (letter === current.target) {
      score.current.hit()
      sfx('tap')
      const next = [...found, index]
      setFound(next)
      if (next.length >= COPIES) {
        sfx('stars')
        speak('وجدتها كلها! عينك دقيقة.', 'You found them all! Sharp eyes.')
        setTimeout(() => {
          if (round + 1 >= ROUNDS.length) onFinish(score.current.result('find'))
          else setRound((r) => r + 1)
        }, 1400)
      }
      return
    }
    score.current.miss()
    sfx('soft')
    setNudged(index)
    setTimeout(() => setNudged(null), 900)
    speak(
      `هذا حرف ${letterName(letter)}. نبحث عن ${letterName(current.target)}: ${dotsSentence(current.target)}.`,
      `That is ${EN_NAMES[letter]}. We are looking for ${EN_NAMES[current.target]}.`,
    )
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <button
        type="button"
        onClick={announce}
        className="focus-ring flex min-h-[88px] items-center gap-4 rounded-[1.8rem] border border-sunDeep/20 bg-sun/50 px-5"
        aria-label={pick(lang, 'استمع إلى الحرف المطلوب', 'Hear the letter to find')}
      >
        <span className="font-display text-6xl leading-none text-ink">{current.target}</span>
        <span className="flex flex-col items-start text-start">
          <span className="text-sm font-bold text-ink">{pick(lang, 'ابحث عن هذا الحرف', 'Find this letter')}</span>
          <span className="text-xs text-inkSoft">
            {found.length} / {COPIES}
          </span>
        </span>
        <Ear className="h-6 w-6 text-sunDeep" />
      </button>

      <div className="grid w-full max-w-[460px] grid-cols-3 gap-3">
        {cells.map((letter, index) => {
          const isFound = found.includes(index)
          return (
            <button
              key={`${round}-${index}`}
              type="button"
              onClick={() => tap(letter, index)}
              aria-label={pick(lang, `حرف ${letterName(letter)}`, EN_NAMES[letter])}
              className={cn(
                'focus-ring relative flex aspect-square min-h-[96px] items-center justify-center rounded-[1.8rem] border font-display text-6xl leading-none transition-colors duration-300',
                isFound ? 'border-mintDeep/30 bg-mint/60 text-mintDeep' : nudged === index ? 'border-skyDeep/30 bg-sky/50 text-ink' : 'border-ink/[0.06] bg-paper/85 text-ink hover:bg-cream',
              )}
            >
              {letter}
              {isFound && <Check className="absolute right-2 top-2 h-5 w-5" />}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-inkFaint">
        {pick(lang, `الجولة ${round + 1} من ${ROUNDS.length}`, `Round ${round + 1} of ${ROUNDS.length}`)}
      </p>
    </div>
  )
}

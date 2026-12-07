import { useEffect, useState } from 'react'
import { Check, Ear, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { getDotInfo } from '../../data/letters'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'
import { EN_NAMES } from '../../data/letterSongs'

const DOTS_EN = (n) => (n ? `${n === 1 ? 'one dot' : n === 2 ? 'two dots' : 'three dots'}` : 'no dots')
import { ProgressDots } from '../ui/Progress'

/**
 * Odd-letter game. Four lookalikes, one is different. Visual search practice for
 * dyslexia-friendly letter discrimination, with a calm "look again" nudge.
 */
export default function OddLetterGame({ stage, slow, replayKey, hint, simplified, onComplete, onMistake, onMood }) {
  const { say, sfx, coachLine } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [round, setRound] = useState(0)
  const [done, setDone] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [tried, setTried] = useState([])
  const current = stage.rounds[round]
  const showHint = hint || simplified || attempts >= 2
  const targetInfo = current ? getDotInfo(current.target) : null

  useEffect(() => {
    onMood?.('happy')
    if (!current) return
    say({ text: L(`ابحث عن الحرف المختلف. ${current.target}.`, `Find the letter that is different: ${EN_NAMES[current.target] || current.target}.`), icons: ['eye', 'lightbulb'], rate: slow ? 0.62 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, replayKey, slow])

  const choose = (letter, index) => {
    if (done) return
    if (letter === current.target) {
      sfx('stars')
      onMood?.('encourage')
      say({ text: L('وجدته! عينك دقيقة ولطيفة.', 'You found it! Your eyes are sharp and gentle.'), icons: ['star', 'eye'], tone: 'encourage' })
      setTimeout(() => {
        if (round + 1 >= stage.rounds.length) {
          setDone(true)
          onComplete?.()
        } else {
          setRound((value) => value + 1)
          setAttempts(0)
          setTried([])
        }
      }, 1400)
      return
    }
    setAttempts((value) => value + 1)
    setTried((list) => [...list, index])
    onMistake?.(current.target, 'odd')
    sfx('soft')
    say({
      text: L(`${coachLine('tryTogether')} خذ نفساً، وانظر إلى النقاط فوق الحروف وتحتها.`, `${coachLine('tryTogether')} Take a breath, and look at the dots above and below the letters.`),
      icons: ['heart', 'eye'],
      tone: 'encourage',
    })
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2 sm:gap-6">
      <ProgressDots count={stage.rounds.length} active={round} done={round} />

      <div className="flex items-center gap-2 rounded-full bg-cream/70 px-4 py-2 text-sm font-medium text-inkSoft">
        <Ear className="h-4 w-4" />
        {L('اسمع الاسم، ثم اضغط على الحرف المختلف', 'Hear the name, then tap the letter that is different')}
      </div>

      <div className="grid w-full max-w-lg grid-cols-2 gap-3 sm:gap-4" dir="rtl">
        {current?.letters.map((letter, index) => {
          const isTarget = letter === current.target
          const isHinted = showHint && isTarget
          const wasTried = tried.includes(index)
          return (
            <motion.button
              key={`${letter}-${index}`}
              type="button"
              aria-label={L(`حرف ${getDotInfo(letter).name}`, `Letter ${EN_NAMES[letter] || getDotInfo(letter).name}`)}
              onClick={() => choose(letter, index)}
              whileTap={{ scale: 0.97 }}
              className={cn(
                'focus-ring relative flex min-h-[140px] items-center justify-center rounded-[2rem] border border-ink/[0.05] bg-paper/80 shadow-sm transition-all duration-500 hover:-translate-y-0.5 hover:shadow-soft sm:min-h-[165px]',
                wasTried && 'opacity-45',
                isHinted && !done && 'ring-4 ring-sunDeep/30',
              )}
            >
              <span className="font-display text-[5.4rem] font-semibold leading-none text-ink">{letter}</span>
              <span className="absolute bottom-3 flex items-center gap-1">
                {isHinted ? (
                  <Sparkles className="h-4 w-4 text-sunDeep" />
                ) : (
                  <span className="h-1.5 w-6 rounded-full bg-ink/10" />
                )}
              </span>
            </motion.button>
          )
        })}
      </div>

      <p className="text-center text-sm text-inkSoft">
        {done ? (
          <span className="inline-flex items-center gap-2 font-semibold text-mintDeep">
            <Check className="h-4 w-4" /> {L('عينك تتعلم كل مرة', 'Your eyes learn every time')}
          </span>
        ) : showHint ? (
          L(`تلميح: الحرف المختلف ${targetInfo?.count ? `له ${targetInfo.count} ${targetInfo.count === 1 ? 'نقطة' : 'نقاط'}` : 'بلا نقاط'}.`, `Hint: the different letter has ${DOTS_EN(targetInfo?.count)}.`)
        ) : (
          L('ثلاثة حروف متشابهة، وواحد فقط مختلف. ابحث بهدوء.', 'Three letters look alike, and only one is different. Search calmly.')
        )}
      </p>
    </div>
  )
}

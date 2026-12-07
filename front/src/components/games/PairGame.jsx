import { useEffect, useState } from 'react'
import { Ear, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import ConfusableDots from '../art/ConfusableDots'
import { getDotInfo } from '../../data/letters'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'
import { EN_NAMES } from '../../data/letterSongs'

const DOTS_EN = (n) => (n ? `${n === 1 ? 'one dot' : n === 2 ? 'two dots' : 'three dots'}` : 'no dots')
import { ProgressDots } from '../ui/Progress'

/**
 * Similar-letter pair game (ج ح خ، د ذ، ر ز، ع غ).
 * The child hears a letter name and taps it. Dots are always the visible key,
 * and a miss becomes "لنجرب معاً" with a highlighted count, never "wrong".
 */
export default function PairGame({ stage, slow, replayKey, hint, simplified, onComplete, onMistake, onMood }) {
  const { say, sfx, coachLine } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [round, setRound] = useState(0)
  const [selected, setSelected] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const [done, setDone] = useState(false)
  const current = stage.rounds[round]
  const targetInfo = current ? getDotInfo(current.target) : null
  const showHint = hint || simplified || attempts >= 2

  useEffect(() => {
    onMood?.('happy')
    if (!current) return
    say({ text: L(`${current.prompt} استمع جيداً إلى الاسم.`, `Where is ${EN_NAMES[current.target] || current.target}? Listen well to the name.`), icons: ['ear', 'eye'], rate: slow ? 0.62 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, replayKey, slow])

  const choose = (letter) => {
    if (done || !current) return
    setSelected(letter)
    if (letter === current.target) {
      sfx('stars')
      onMood?.('encourage')
      say({
        text: L(`نعم، هذا ${targetInfo.name}. ${targetInfo.count ? `له ${targetInfo.count} ${targetInfo.count === 1 ? 'نقطة' : 'نقاط'}.` : 'بلا نقاط.'}`, `Yes, this is ${EN_NAMES[current.target] || current.target}. It has ${DOTS_EN(targetInfo.count)}.`),
        icons: ['star', 'check'],
        tone: 'encourage',
      })
      setTimeout(() => {
        if (round + 1 >= stage.rounds.length) {
          setDone(true)
          onComplete?.()
        } else {
          setRound((value) => value + 1)
          setSelected(null)
          setAttempts(0)
        }
      }, 1400)
      return
    }
    setAttempts((value) => value + 1)
    onMistake?.(current.target, 'pairs')
    sfx('soft')
    say({
      text: L(`${coachLine('tryTogether')} ${current.prompt} انظر إلى النقاط.`, `${coachLine('tryTogether')} Where is ${EN_NAMES[current.target] || current.target}? Look at the dots.`),
      icons: ['heart', 'eye'],
      tone: 'encourage',
    })
  }

  const replay = () => {
    sfx('soft')
    say({ text: current.prompt, icons: ['ear'], rate: slow ? 0.58 : 0.72 })
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2 sm:gap-6">
      <ProgressDots count={stage.rounds.length} active={round} done={round} />

      <button
        type="button"
        aria-label={L('اسمع اسم الحرف مرة أخرى', 'Hear the letter name again')}
        onClick={replay}
        className="focus-ring flex items-center gap-3 rounded-[1.8rem] border border-ink/[0.05] bg-cream/60 px-5 py-3.5 transition-colors hover:bg-cream/90"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky/60">
          <Ear className="h-6 w-6 text-inkSoft" />
        </span>
        <span className="reading-text text-lg font-semibold text-ink sm:text-xl">{current?.prompt}</span>
      </button>

      <div
        className={cn('grid w-full max-w-xl gap-3 sm:gap-4', current?.options.length > 2 ? 'grid-cols-3' : 'grid-cols-2')}
        dir="rtl"
      >
        {current?.options.map((letter) => {
          const isTarget = done && letter === current.target
          const isTried = selected === letter && letter !== current.target
          const hinted = showHint && letter === current.target
          const info = getDotInfo(letter)
          return (
            <motion.button
              key={letter}
              type="button"
              aria-label={L(`حرف ${info.name}`, `Letter ${EN_NAMES[letter] || info.name}`)}
              onClick={() => choose(letter)}
              whileTap={{ scale: 0.97 }}
              className={cn(
                'focus-ring relative flex min-h-[150px] flex-col items-center justify-center rounded-[2rem] border border-ink/[0.05] bg-paper/80 py-4 shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft sm:min-h-[180px]',
                isTried && 'bg-sun/25',
                hinted && !done && 'ring-4 ring-sunDeep/25',
                isTarget && 'bg-mint/35 ring-4 ring-mintDeep/35',
              )}
            >
              <ConfusableDots letter={letter} size="xl" showBadge={false} />
              {isTarget && (
                <span className="absolute -top-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-paper text-mintDeep shadow-soft">
                  <Sparkles className="h-5 w-5" />
                </span>
              )}
            </motion.button>
          )
        })}
      </div>

      <p className="text-center text-sm text-inkSoft">
        {done
          ? L('أحسنت! النقاط صديقتك في كل مرة.', 'Well done! The dots are your friends every time.')
          : showHint
            ? L(`تلميح: ${targetInfo?.count ? `${targetInfo.count} ${targetInfo.count === 1 ? 'نقطة' : 'نقاط'}` : 'بلا نقاط'} ${targetInfo?.position === 'below' ? 'تحت الحرف' : 'فوق الحرف'}.`, `Hint: ${DOTS_EN(targetInfo?.count)}${targetInfo?.count ? (targetInfo?.position === 'below' ? ' below the letter' : ' above the letter') : ''}.`)
            : L('اضغط على الحرف الذي سمعت اسمه. لا يوجد خطأ، فقط تجربة.', 'Tap the letter whose name you heard. No mistakes, just trying.')}
      </p>
    </div>
  )
}

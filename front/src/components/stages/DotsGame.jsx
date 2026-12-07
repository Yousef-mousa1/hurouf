import { useEffect, useRef, useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { getDotInfo } from '../../data/letters'
import { DotCluster } from '../art/ConfusableDots'
import Illustration from '../art/Illustration'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'
import { EN_NAMES } from '../../data/letterSongs'

const COUNT_EN = { 0: 'no dots', 1: 'one dot', 2: 'two dots', 3: 'three dots' }
const dotsHintEn = (r) => `${EN_NAMES[r.target] || r.target} has ${COUNT_EN[r.count] || `${r.count} dots`} ${r.position === 'below' ? 'below' : 'above'}.`
import { ProgressDots } from '../ui/Progress'

const EXAMPLES = {
  ب: { word: 'بَطَّة', illustration: 'duck' },
  ت: { word: 'تُفَّاح', illustration: 'apple' },
  ث: { word: 'ثَلَاثَة', illustration: 'star' },
}
const DOT_COLORS = { 1: '#EFA58E', 2: '#6E9FB8', 3: '#8D77A6' }

export default function DotsGame({ stage, readingMode, slow, replayKey, hint, simplified, onComplete, onMistake, onMood }) {
  const { say, sfx, coachLine } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [round, setRound] = useState(0)
  const [correct, setCorrect] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [hintCount, setHintCount] = useState(null)
  const [done, setDone] = useState(false)
  const targetRef = useRef(null)
  const dragged = useRef(false)
  const current = stage.rounds[round]
  const example = EXAMPLES[current.target] || {}
  const info = getDotInfo(current.target)
  const noText = readingMode === 'none'
  const showHint = hint || simplified || attempts >= 2

  useEffect(() => {
    onMood?.('happy')
    if (!current) return
    say({ text: L(`${current.hint} ضع النقاط على الحرف.`, `${dotsHintEn(current)} Put the dots on the letter.`), icons: ['hand', 'ear'], rate: slow ? 0.6 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, replayKey, slow])

  const tryPlace = (count) => {
    if (correct || done) return
    if (count === current.count) {
      setCorrect(true)
      setAttempts(0)
      setHintCount(null)
      sfx('stars')
      onMood?.('encourage')
      say({
        text: L(`نعم! ${current.hint} ${example.word ? `مثل ${example.word}.` : ''}`, `Yes! ${dotsHintEn(current)}`),
        icons: ['star', 'check', 'smile'],
        tone: 'encourage',
      })
      setTimeout(() => {
        if (round + 1 >= stage.rounds.length) {
          setDone(true)
          onComplete?.()
        } else {
          setRound((value) => value + 1)
          setCorrect(false)
        }
      }, 1400)
      return
    }
    setAttempts((value) => value + 1)
    setHintCount(current.count)
    onMistake?.(current.target, 'dots')
    sfx('soft')
    say({ text: L(`${coachLine('tryTogether')} انظر إلى العدد: ${current.count}.`, `${coachLine('tryTogether')} Look at the number: ${current.count}.`), icons: ['heart', 'eye'], tone: 'encourage' })
  }

  const handleDrop = (count, dragInfo) => {
    const rect = targetRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = dragInfo.point.x - window.scrollX
    const y = dragInfo.point.y - window.scrollY
    if (x >= rect.left - 40 && x <= rect.right + 40 && y >= rect.top - 40 && y <= rect.bottom + 40) {
      tryPlace(count)
    }
    setTimeout(() => {
      dragged.current = false
    }, 250)
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2">
      <div className="flex items-center gap-2">
        <ProgressDots count={stage.rounds.length} active={round} done={round} />
      </div>

      <div className="grid w-full max-w-2xl items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <div
          ref={targetRef}
          className={cn(
            'flex min-h-[220px] flex-col items-center justify-center rounded-[2rem] border-2 border-dashed border-ink/15 bg-cream/55 p-5 transition-all duration-500',
            correct && 'border-solid border-mintDeep/30 bg-mint/25',
          )}
        >
          <span className={cn('font-display font-semibold leading-none text-ink', noText ? 'text-[4rem]' : 'text-[7rem]')}>
            {current.target}
          </span>
          <span className="mt-2 flex min-h-9 items-center justify-center rounded-full bg-paper/90 px-3 py-1.5">
            {correct ? (
              <DotCluster count={current.count} color={current.color} size="md" />
            ) : (
              <span className="flex items-center gap-1.5 text-xs font-medium text-inkFaint">
                {Array.from({ length: 3 }).map((_, index) => (
                  <span key={index} className="h-3.5 w-3.5 rounded-full border-2 border-dashed border-inkFaint/30" />
                ))}
                <span className="mr-1">{L('مكان النقاط', 'Place for the dots')}</span>
              </span>
            )}
          </span>
          {correct && example.word && (
            <span className="mt-2 flex items-center gap-2 text-sm font-semibold text-inkSoft">
              <Sparkles className="h-4 w-4 text-sunDeep" />
              {example.word}
            </span>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 text-center sm:px-1">
          <span className={cn('flex h-14 w-14 items-center justify-center rounded-full bg-paper/90 shadow-sm', correct ? 'text-mintDeep' : 'text-inkFaint')}>
            {correct ? <Check className="h-7 w-7" /> : <Sparkles className="h-6 w-6" />}
          </span>
          <span className="hidden text-xs text-inkFaint sm:block">{L('اسحب أو اضغط', 'Drag or tap')}</span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <Illustration name={example.illustration || 'star'} className="h-28 w-28" />
          {!noText && <span className="reading-text text-xl font-semibold text-ink">{example.word}</span>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3" dir="rtl">
        {[1, 2, 3].map((count) => (
          <motion.button
            key={count}
            type="button"
            aria-label={L(`${count} نقاط`, `${count} dots`)}
            drag
            dragSnapToOrigin
            dragElastic={0.12}
            whileDrag={{ scale: 1.06, zIndex: 40 }}
            onDragStart={() => {
              dragged.current = true
              sfx('tap')
            }}
            onDragEnd={(event, dragInfo) => handleDrop(count, dragInfo)}
            onClick={() => {
              if (dragged.current) {
                dragged.current = false
                return
              }
              sfx('tap')
              tryPlace(count)
            }}
            className={cn(
              'focus-ring flex h-[96px] min-w-[96px] cursor-grab flex-col items-center justify-center gap-1 rounded-[1.5rem] border border-ink/[0.06] shadow-soft transition-colors active:cursor-grabbing',
              hintCount === count && showHint ? 'bg-sun/60 ring-4 ring-sunDeep/25' : 'bg-paper/85 hover:bg-paper',
            )}
          >
            <DotCluster count={count} color={DOT_COLORS[count]} size="md" />
            <span className="text-[10px] text-inkFaint">{count === 1 ? L('واحدة', 'one') : count === 2 ? L('اثنتان', 'two') : L('ثلاث', 'three')}</span>
          </motion.button>
        ))}
      </div>

      <p className="text-center text-sm text-inkSoft">
        {correct ? L('وضّحت النقاط الحرف. أحسنت!', 'The dots made the letter clear. Well done!') : L('انظر إلى الأعلى والأسفل. النقاط هي التيار الذي يغيّر الحرف.', 'Look above and below. The dots are what change the letter.')}
      </p>
    </div>
  )
}

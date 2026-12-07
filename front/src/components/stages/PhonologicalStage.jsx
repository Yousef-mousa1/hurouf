import { useEffect, useMemo, useState } from 'react'
import { Ear, Sparkles, Volume2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { splitSyllables } from '../../services/splitSyllables'
import Illustration from '../art/Illustration'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'
import { ProgressDots } from '../ui/Progress'

const BLOCK_COLORS = ['bg-sky/65', 'bg-mint/65', 'bg-peach/70', 'bg-lilac/60']

export default function PhonologicalStage({
  stage,
  readingMode,
  syllableColors,
  slow,
  replayKey,
  onComplete,
  onMood,
}) {
  const { say, sfx } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const blocks = useMemo(() => splitSyllables(stage.word), [stage.word])
  const [heard, setHeard] = useState([])
  const [done, setDone] = useState(false)
  const hideText = readingMode === 'none'

  useEffect(() => {
    onMood?.('happy')
    say({
      text: stage.voice,
      icons: ['ear', 'hand'],
      rate: slow ? 0.6 : undefined,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey, slow])

  const tapBlock = (block, index) => {
    if (done) return
    sfx('pop')
    say({ text: block.sound, icons: ['ear'], rate: slow ? 0.55 : 0.68 })
    if (heard.includes(index)) return
    const next = [...heard, index]
    setHeard(next)
    if (next.length === blocks.length) {
      setDone(true)
      onMood?.('encourage')
      onComplete?.()
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2 sm:gap-7">
      <button
        type="button"
        aria-label={L('استمع إلى الكلمة', 'Listen to the word')}
        onClick={() => {
          sfx('soft')
          say({ text: stage.word, icons: ['ear'], rate: slow ? 0.58 : 0.68 })
        }}
        className="focus-ring group relative flex items-center gap-4 rounded-[2rem] border border-ink/[0.05] bg-cream/60 p-3 pl-5 transition-all duration-500 hover:bg-cream/90 sm:p-4"
      >
        <Illustration name={stage.illustration} className="h-24 w-24 shrink-0 sm:h-32 sm:w-32" />
        <div className="text-right">
          {!hideText && (
            <p className="reading-text text-3xl font-semibold leading-relaxed text-ink sm:text-4xl">{stage.word}</p>
          )}
          {hideText && (
            <span className="flex items-center gap-2 text-inkSoft">
              <Ear className="h-9 w-9" />
              <Sparkles className="h-5 w-5 text-sunDeep" />
            </span>
          )}
          <span className="mt-1 flex items-center gap-1.5 text-xs font-medium text-inkFaint">
            <Volume2 className="h-4 w-4" />
            {L('اضغط للاستماع', 'Tap to listen')}
          </span>
        </div>
      </button>

      <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4" dir="rtl">
        {blocks.map((block, index) => {
          const pressed = heard.includes(index)
          return (
            <motion.button
              key={`${block.text}-${index}`}
              type="button"
              aria-label={hideText ? L('مقطع صوتي', 'A sound part') : L(`مقطع ${block.text}`, `Syllable ${block.text}`)}
              onClick={() => tapBlock(block, index)}
              whileTap={{ scale: 0.96 }}
              className={cn(
                'focus-ring relative flex min-h-[104px] min-w-[104px] flex-col items-center justify-center gap-1 rounded-[1.7rem] border border-ink/[0.05] px-5 py-4 shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft sm:min-h-[124px] sm:min-w-[124px]',
                syllableColors ? BLOCK_COLORS[index % BLOCK_COLORS.length] : 'bg-cream',
                pressed && 'ring-4 ring-ink/10',
              )}
            >
              {hideText ? (
                <Ear className="h-9 w-9 text-inkSoft" strokeWidth={1.7} />
              ) : (
                <span className="text-3xl font-semibold text-ink sm:text-4xl">{block.text}</span>
              )}
              <span className="flex items-center gap-1" aria-hidden="true">
                {Array.from({ length: blocks.length }).map((_, dot) => (
                  <span
                    key={dot}
                    className={cn('h-1.5 w-1.5 rounded-full', pressed ? 'bg-ink/50' : 'bg-ink/15')}
                  />
                ))}
              </span>
              {pressed && (
                <span className="absolute -top-2 -left-2 flex h-7 w-7 items-center justify-center rounded-full bg-paper text-mintDeep shadow-sm">
                  <Sparkles className="h-4 w-4" />
                </span>
              )}
            </motion.button>
          )
        })}
      </div>

      <div className="flex flex-col items-center gap-2">
        <ProgressDots count={blocks.length} active={heard.length} done={heard.length} />
        <p className="text-center text-sm text-inkSoft">
          {L('المقطع الملوّن يساعد عينك على متابعة الصوت. اضغط كل مقطع مرة.', 'The coloured syllable helps your eyes follow the sound. Tap each syllable once.')}
        </p>
      </div>
    </div>
  )
}

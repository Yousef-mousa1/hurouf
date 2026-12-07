import { useEffect, useState } from 'react'
import { Check, Ear, Lightbulb } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import Illustration from '../art/Illustration'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'

export default function ComprehensionStage({
  stage,
  lesson,
  readingMode,
  slow,
  replayKey,
  hint,
  simplified,
  onComplete,
  onMistake,
  onMood,
}) {
  const { say, sfx, coachLine } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [selected, setSelected] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const [done, setDone] = useState(false)
  const noText = readingMode === 'none'

  useEffect(() => {
    onMood?.('happy')
    say({ text: stage.voice, icons: ['image', 'ear'], rate: slow ? 0.6 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey, slow])

  const choose = (option) => {
    if (done) {
      say({ text: option.label, icons: ['ear'], rate: slow ? 0.6 : undefined })
      return
    }
    if (option.id === stage.correctId) {
      setSelected(option.id)
      setDone(true)
      sfx('stars')
      onMood?.('encourage')
      onComplete?.()
      say({
        text: `${option.label}. ${coachLine('great')}`,
        icons: ['check', 'heart'],
        tone: 'encourage',
      })
      return
    }
    setAttempts((value) => value + 1)
    onMistake?.(lesson?.focus || '', 'comprehension')
    sfx('soft')
    say({
      text: L(`${option.label}. ${coachLine('tryTogether')} استمع للسؤال مرة أخرى، وانظر إلى الصورة.`, `${coachLine('tryTogether')} Listen to the question again and look at the picture.`),
      icons: ['heart', 'image'],
      tone: 'encourage',
    })
  }

  const showHint = (hint || simplified || attempts >= 2) && !done

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2">
      <button
        type="button"
        aria-label={L('استمع إلى السؤال', 'Listen to the question')}
        onClick={() => {
          sfx('soft')
          say({ text: stage.question, icons: ['ear', 'image'], rate: slow ? 0.6 : 0.74 })
        }}
        className="focus-ring flex items-center gap-3 rounded-[1.6rem] border border-ink/[0.05] bg-cream/60 px-5 py-3.5 text-right transition-colors hover:bg-cream/90"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky/60">
          <Ear className="h-6 w-6 text-inkSoft" />
        </span>
        {!noText && <span className="reading-text text-xl font-semibold leading-relaxed text-ink sm:text-2xl">{stage.question}</span>}
        {noText && <span className="text-sm text-inkFaint">{L('اسمع السؤال', 'Hear the question')}</span>}
      </button>

      <div className="grid w-full max-w-2xl grid-cols-3 gap-3">
        {stage.options.map((option) => {
          const isCorrect = done && option.id === stage.correctId
          const isHinted = showHint && option.id === stage.correctId
          const wasTried = attempts > 0 && selected !== option.id && option.id !== stage.correctId && attempts >= 2
          return (
            <button
              key={option.id}
              type="button"
              aria-label={option.label}
              onClick={() => {
                setSelected(option.id)
                choose(option)
              }}
              className={cn(
                'focus-ring group relative flex flex-col items-center gap-2 rounded-[1.7rem] border border-ink/[0.05] bg-paper/75 p-2.5 transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft sm:p-3',
                isCorrect && 'ring-4 ring-mintDeep/35',
                isHinted && !done && 'ring-4 ring-sunDeep/25',
                attempts > 0 && selected === option.id && !isCorrect && 'bg-sun/25',
                wasTried && 'opacity-40',
              )}
            >
              <Illustration name={option.illustration} className="aspect-square w-full" />
              {!noText && (
                <span className="reading-text pb-1 text-lg font-semibold text-ink">{option.label}</span>
              )}
              {isCorrect && (
                <span className="absolute -top-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-paper text-mintDeep shadow-soft">
                  <Check className="h-5 w-5" />
                </span>
              )}
              {isHinted && !done && (
                <span className="pulse-soft absolute -top-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-paper text-sunDeep shadow-soft">
                  <Lightbulb className="h-5 w-5" />
                </span>
              )}
            </button>
          )
        })}
      </div>

      <p className="text-center text-sm text-inkSoft">
        {done ? L('فهم جميل! انتقل عندما تجهز.', 'Lovely understanding! Move on when you are ready.') : L('استمع، ثم اضغط الصورة التي تجيب على السؤال.', 'Listen, then tap the picture that answers the question.')}
      </p>
    </div>
  )
}

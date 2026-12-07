import { useEffect, useState } from 'react'
import { Eye, EyeOff, Sparkles, Volume2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import ConfusableDots from '../art/ConfusableDots'
import Illustration from '../art/Illustration'
import TracingCanvas from './TracingCanvas'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'

export default function PhonicsStage({
  stage,
  readingMode,
  slow,
  replayKey,
  hint,
  simplified,
  onComplete,
  onMood,
}) {
  const { say, sfx, settings } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [revealed, setRevealed] = useState(readingMode !== 'none')
  const [traced, setTraced] = useState(false)
  const noText = readingMode === 'none'
  const hideWord = readingMode === 'none'

  useEffect(() => {
    setRevealed(readingMode !== 'none')
  }, [readingMode])

  useEffect(() => {
    onMood?.('happy')
    say({ text: stage.voice, icons: ['eye', 'ear', 'hand'], rate: slow ? 0.6 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey, slow])

  const hearSound = () => {
    sfx('pop')
    setRevealed(true)
    say({ text: stage.sound, icons: ['ear'], rate: slow ? 0.55 : 0.7 })
  }

  const hearWord = () => {
    sfx('soft')
    say({ text: stage.word, icons: ['ear', 'book'], rate: slow ? 0.58 : 0.7 })
  }

  const handleTraced = () => {
    if (traced) return
    setTraced(true)
    onMood?.('encourage')
    onComplete?.()
  }

  return (
    <div className="grid h-full items-center gap-4 py-2 lg:grid-cols-[0.95fr_1.05fr]">
      <div className="flex flex-col items-center gap-3">
        <div className="relative flex w-full max-w-[340px] flex-col items-center justify-center rounded-[2rem] border border-ink/[0.05] bg-cream/55 px-4 py-4">
          {noText && !revealed ? (
            <button
              type="button"
              aria-label={L('اكشف الحرف عندما تكون جاهزاً', 'Show the letter when you are ready')}
              onClick={hearSound}
              className="focus-ring flex h-[120px] w-[120px] flex-col items-center justify-center gap-1 rounded-[2rem] border border-dashed border-ink/15 bg-paper/70 text-inkSoft transition-colors hover:bg-paper"
            >
              <span className="font-display text-2xl font-medium text-inkFaint">أ</span>
              <span className="flex items-center gap-1 text-[10px] font-medium">
                <Eye className="h-3.5 w-3.5" /> {L('اكشف', 'Show')}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onDoubleClick={() => setRevealed(false)}
              aria-label={L('استمع إلى صوت الحرف', 'Hear the letter sound')}
              onClick={hearSound}
              className="focus-ring flex flex-col items-center rounded-[1.5rem] px-4 py-1 transition-colors hover:bg-paper/50"
            >
              <ConfusableDots letter={stage.letter} size={noText ? 'md' : 'xl'} />
              <span className="mt-1 flex items-center gap-1.5 text-xs font-medium text-inkFaint">
                <Volume2 className="h-4 w-4" />
                {noText ? L('حرف صغير، اختياري', 'A small letter, optional') : L('اضغط لتسمع', 'Tap to hear')}
              </span>
            </button>
          )}
          {noText && (
            <button
              type="button"
              aria-label={revealed ? L('أخفِ الحرف', 'Hide the letter') : L('اكشف الحرف', 'Show the letter')}
              onClick={() => setRevealed((value) => !value)}
              className="absolute left-2 top-2 flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkFaint hover:bg-paper/60"
            >
              {revealed ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          )}
        </div>

        <button
          type="button"
          aria-label={L('استمع إلى كلمة تبدأ بالحرف', 'Hear a word that starts with the letter')}
          onClick={hearWord}
          className="focus-ring flex items-center gap-3 rounded-[1.6rem] border border-ink/[0.05] bg-paper/85 p-2 pl-4 text-right shadow-sm transition-transform duration-500 hover:-translate-y-0.5"
        >
          <Illustration name={stage.illustration} className="h-20 w-20" />
          <span className="flex flex-col items-start">
            {!hideWord && <span className="reading-text text-xl font-semibold text-ink">{stage.word}</span>}
            <span className="flex items-center gap-1.5 text-xs font-medium text-inkFaint">
              <Volume2 className="h-4 w-4" />
              {L('اسمع الكلمة', 'Hear the word')}
            </span>
          </span>
        </button>

        {(hint || simplified) && (
          <div className="flex items-center gap-2 rounded-full bg-sky/40 px-4 py-2 text-xs font-medium text-inkSoft">
            <Sparkles className="h-4 w-4 text-skyDeep" />
            {L('النقاط تساعدك: العدد والموضع هما الفرق.', 'The dots help you: their number and place make the difference.')}
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-2">
        <TracingCanvas
          letter={stage.letter}
          sound={stage.sound}
          onTraced={handleTraced}
          onHear={hearSound}
          guideOpacity={noText ? 0.08 : 0.16}
        />
        <p className="text-center text-sm text-inkSoft">
          {traced ? L('لمسة جميلة! انتقل عندما تكون جاهزاً.', 'Lovely touch! Move on when you are ready.') : L('تتبّع الحرف بإصبعك ببطء. لا يوجد خطأ هنا.', 'Trace the letter slowly with your finger. There is no mistake here.')}
        </p>
        {traced && (
          <span className={cn('flex items-center gap-1.5 rounded-full bg-mint/50 px-4 py-2 text-xs font-semibold text-mintDeep')}>
            <Sparkles className="h-4 w-4" /> {L('تمت اللمسة', 'Traced')}
          </span>
        )}
      </div>
    </div>
  )
}

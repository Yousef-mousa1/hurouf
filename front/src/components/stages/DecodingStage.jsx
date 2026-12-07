import { useEffect, useMemo, useRef, useState } from 'react'
import { Ear, Pause, Play, Volume2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { splitSyllables } from '../../services/splitSyllables'
import Illustration from '../art/Illustration'
import { cn } from '../../lib/utils'
import { delay } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'

const BLOCK_COLORS = ['bg-sky/70', 'bg-mint/70', 'bg-peach/75', 'bg-lilac/65']

export default function DecodingStage({
  stage,
  readingMode,
  syllableColors,
  slow,
  replayKey,
  onComplete,
  onMood,
}) {
  const { say, sfx, stopSpeaking } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const blocks = useMemo(() => splitSyllables(stage.word), [stage.word])
  const [active, setActive] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [heard, setHeard] = useState(false)
  const [done, setDone] = useState(false)
  const runId = useRef(0)
  const noText = readingMode === 'none'
  const hideWord = readingMode === 'none'

  useEffect(() => {
    onMood?.('happy')
    say({ text: stage.voice, icons: ['ear', 'layers'], rate: slow ? 0.6 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey, slow])

  const stop = () => {
    runId.current += 1
    setPlaying(false)
    setActive(-1)
    stopSpeaking()
  }

  const play = async () => {
    if (playing) {
      stop()
      return
    }
    const token = ++runId.current
    setPlaying(true)
    setHeard(true)
    for (let i = 0; i < blocks.length; i++) {
      if (token !== runId.current) return
      setActive(i)
      await say({
        text: blocks[i].text,
        icons: ['ear'],
        rate: slow ? 0.52 : 0.62,
      })
      await delay(slow ? 420 : 280)
    }
    if (token !== runId.current) return
    setActive(-1)
    await delay(300)
    await say({ text: stage.word, icons: ['ear', 'star'], rate: slow ? 0.55 : 0.66 })
    if (token !== runId.current) return
    setPlaying(false)
    if (!done) {
      setDone(true)
      onMood?.('encourage')
      onComplete?.()
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2 sm:gap-6">
      <div className="flex w-full max-w-xl items-center justify-between gap-3 rounded-[1.8rem] border border-ink/[0.05] bg-cream/55 p-3">
        <Illustration name={stage.illustration} className="h-24 w-24 shrink-0 sm:h-28 sm:w-28" />
        <button
          type="button"
          aria-label={playing ? L('أوقف الدمج', 'Stop blending') : L('ادمج الأصوات', 'Blend the sounds')}
          onClick={() => {
            sfx('pop')
            play()
          }}
          className={cn(
            'focus-ring flex h-[92px] w-[92px] items-center justify-center rounded-full border border-ink/[0.06] shadow-soft transition-all duration-500 hover:-translate-y-0.5',
            playing ? 'bg-peach/70 text-ink' : 'bg-mint/60 text-ink',
          )}
        >
          {playing ? <Pause className="h-9 w-9" /> : <Play className="mr-1 h-10 w-10" />}
        </button>
        <div className="min-w-0 flex-1 text-right">
          {!hideWord && (
            <p className={cn('reading-text text-4xl font-semibold text-ink transition-opacity duration-500', heard ? 'opacity-100' : 'opacity-30')}>
              {stage.word}
            </p>
          )}
          <p className="mt-1 text-sm text-inkSoft">
            {heard ? L('الأصوات اندمجت. أعدها كما تحب.', 'The sounds are blended. Replay as you like.') : L('اضغط الاستماع وتابع الضوء.', 'Tap listen and follow the light.')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" dir="rtl">
        {blocks.map((block, index) => {
          const isActive = active === index
          return (
            <div key={`${block.text}-${index}`} className="flex items-center gap-2">
              <button
                type="button"
                aria-label={L(`مقطع ${block.text}`, `Syllable ${block.text}`)}
                onClick={() => {
                  if (playing) return
                  sfx('tap')
                  say({ text: block.text, icons: ['ear'], rate: slow ? 0.55 : 0.68 })
                  setHeard(true)
                }}
                className={cn(
                  'focus-ring touch rounded-[1.5rem] border border-ink/[0.05] px-5 py-4 text-3xl font-semibold shadow-sm transition-all duration-700 ease-calm sm:min-w-[120px] sm:text-4xl',
                  syllableColors ? BLOCK_COLORS[index % BLOCK_COLORS.length] : 'bg-cream',
                  isActive && 'scale-[1.04] ring-4 ring-sunDeep/30',
                )}
              >
                {noText ? <Ear className="h-8 w-8 text-inkSoft" /> : block.text}
              </button>
              {index < blocks.length - 1 && (
                <span className="text-2xl text-inkFaint/40" aria-hidden="true">
                  +
                </span>
              )}
            </div>
          )
        })}
      </div>

      {heard && (
        <div className="flex items-center gap-2 rounded-full bg-sun/40 px-5 py-3 text-sm font-semibold text-ink">
          <Volume2 className="h-5 w-5 text-sunDeep" />
          {hideWord ? L('استمع مرة أخرى عندما تحتاج', 'Listen again when you need to') : L(`الآن اقرأ: ${stage.word}`, `Now read: ${stage.word}`)}
        </div>
      )}
    </div>
  )
}

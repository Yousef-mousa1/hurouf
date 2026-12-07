import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Ear, Feather, Mic, Pause, Play, Zap } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { assessPronunciation, listenForCommand } from '../../services/perception'
import { speechToText } from '../../services/stt'
import { delay, cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'
import Illustration from '../art/Illustration'

export default function FluencyStage({
  stage,
  readingMode,
  slow,
  replayKey,
  onComplete,
  onMood,
  onMistake,
}) {
  const { say, sfx, stopSpeaking, settings, recordPronunciation, recordVoiceCommand, videoPlaying } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [playing, setPlaying] = useState(false)
  const [wordState, setWordState] = useState({ line: 0, word: 0 })
  const [speed, setSpeed] = useState(slow ? 'slow' : 'normal')
  const [done, setDone] = useState(false)
  const [result, setResult] = useState(null)
  const [listening, setListening] = useState(false)
  const runId = useRef(0)
  const noText = readingMode === 'none'

  const lineWords = useMemo(() => stage.lines.map((line) => line.split(/\s+/)), [stage.lines])
  const currentLine = wordState.line
  const currentWord = wordState.word

  useEffect(() => {
    onMood?.('happy')
    say({ text: stage.voice, icons: ['book', 'ear'], rate: slow ? 0.6 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey, slow])

  const halt = () => {
    runId.current += 1
    setPlaying(false)
    stopSpeaking()
  }

  const speakWord = async (lineIndex, wordIndex, token) => {
    const word = lineWords[lineIndex][wordIndex]
    if (token !== runId.current) return
    setWordState({ line: lineIndex, word: wordIndex })
    await say({
      text: word,
      icons: ['book'],
      rate: speed === 'slow' ? 0.52 : 0.74,
    })
  }

  const play = async () => {
    if (playing) {
      halt()
      return
    }
    const token = ++runId.current
    setPlaying(true)
    for (let line = 0; line < lineWords.length; line++) {
      for (let word = 0; word < lineWords[line].length; word++) {
        if (token !== runId.current) return
        await speakWord(line, word, token)
        await delay(speed === 'slow' ? 260 : 120)
      }
      if (token !== runId.current) return
      await delay(260)
    }
    if (token !== runId.current) return
    setPlaying(false)
    if (!done) {
      setDone(true)
      onMood?.('encourage')
      onComplete?.()
    }
  }

  const checkReading = async () => {
    if (listening) return
    if (videoPlaying) {
      say({ text: L('الرفيق يتكلم الآن. انتظر حتى ينتهي ثم اقرأ.', 'Your companion is talking now. Wait until it finishes, then read.'), icons: ['ear', 'mic'] })
      return
    }
    if (!settings.micEnabled) {
      say({ text: L('الميكروفون مغلق الآن. يمكننا المتابعة بالاستماع فقط.', 'The microphone is off now. We can go on by listening only.'), icons: ['mic', 'lock'] })
      return
    }
    halt()
    setListening(true)
    setResult(null)
    onMood?.('think')
    say({ text: L('اقرأ السطر بصوتك. أنا أسمعك بهدوء.', 'Read the line out loud. I am listening calmly.'), icons: ['mic', 'ear'] })
    const words = lineWords[currentLine] || lineWords[0]
    const capture = await speechToText({ expected: words.join(' ') })
    const assessment = assessPronunciation({ words, transcript: capture.text })
    setResult({ ...assessment, line: currentLine })
    recordPronunciation(assessment, words.join(' '))
    setListening(false)
    onMood?.('encourage')
    sfx('chime')
    await say({
      text: L(`سمعتُ صوتك. ${assessment.hint || 'قراءة جميلة.'}`, assessment.flagged?.[0]?.word ? `I heard you. Let us hear ${assessment.flagged[0].word} together again.` : 'I heard you. Lovely, clear reading.'),
      icons: ['heart', 'ear'],
      tone: 'encourage',
      rate: 0.72,
    })
    if (assessment.score < 100) {
      recordVoiceCommand('repeat', 'قراءة')
      onMistake?.(stage?.letter || '', 'pronunciation')
    }
  }

  const flaggedIndexes = new Set(result?.line === currentLine ? result.flagged.map((f) => f.index) : [])
  const showLines = !noText

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 py-2 sm:gap-5">
      <div className="flex w-full max-w-2xl items-center gap-3">
        <Illustration name={stage.illustration} className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            aria-label={playing ? L('أوقف القراءة', 'Stop reading') : L('اقرأ معي', 'Read with me')}
            onClick={play}
            className={cn(
              'focus-ring flex h-[80px] min-w-[140px] items-center justify-center gap-2 rounded-[1.5rem] px-5 text-sm font-semibold shadow-soft transition-all duration-500 hover:-translate-y-0.5',
              playing ? 'bg-peach/70' : 'bg-mint/55',
            )}
          >
            {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
            {playing ? L('توقف', 'Stop') : L('اقرأ معي', 'Read with me')}
          </button>
          <button
            type="button"
            aria-label={L('قراءة أبطأ', 'Read slower')}
            aria-pressed={speed === 'slow'}
            onClick={() => {
              setSpeed('slow')
              halt()
              sfx('tap')
              say({ text: L('سأقرأ أبطأ. تابعني.', 'I will read slower. Follow me.'), icons: ['ear', 'wind'] })
            }}
            className={cn(
              'focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-ink/[0.06]',
              speed === 'slow' ? 'bg-sky/60 text-ink' : 'bg-paper/70 text-inkFaint',
            )}
          >
            <Feather className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label={L('قراءة أسرع قليلاً', 'Read a little faster')}
            aria-pressed={speed === 'normal'}
            onClick={() => {
              setSpeed('normal')
              halt()
              sfx('tap')
              say({ text: L('سأقرأ بإيقاعك المعتاد.', 'I will read at your usual pace.'), icons: ['ear'] })
            }}
            className={cn(
              'focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-ink/[0.06]',
              speed === 'normal' ? 'bg-sky/60 text-ink' : 'bg-paper/70 text-inkFaint',
            )}
          >
            <Zap className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-2xl rounded-[2rem] border border-ink/[0.05] bg-cream/45 px-4 py-5 sm:px-7">
        {noText ? (
          <div className="flex flex-col items-center gap-3">
            <Illustration name={stage.illustration} className="h-48 w-48" />
            <span className="flex items-center gap-2 rounded-full bg-paper/80 px-4 py-2 text-sm text-inkSoft">
              <Ear className="h-5 w-5" />
              {L('استمع وتابع بالصورة', 'Listen and follow the picture')}
            </span>
          </div>
        ) : readingMode === 'word' ? (
          <div className="flex min-h-[140px] items-center justify-center">
            <span className="reading-text rounded-[1.2rem] bg-sun/60 px-6 py-3 text-4xl font-semibold text-ink transition-all duration-300 sm:text-5xl">
              {lineWords[currentLine]?.[currentWord] || lineWords[0]?.[0]}
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {stage.lines.map((line, lineIndex) => {
              const words = lineWords[lineIndex]
              const isActiveLine = lineIndex === currentLine
              const dimLine = readingMode === 'line' && isActiveLine === false
              return (
                <p
                  key={lineIndex}
                  className={cn(
                    'reading-text flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-2xl font-medium transition-opacity duration-500 sm:text-3xl',
                    dimLine ? 'opacity-25' : 'opacity-100',
                  )}
                  dir="rtl"
                >
                  {words.map((word, wordIndex) => {
                    const isActive = lineIndex === currentLine && wordIndex === currentWord
                    const flagged = lineIndex === currentLine && flaggedIndexes.has(wordIndex)
                    return (
                      <button
                        key={`${word}-${wordIndex}`}
                        type="button"
                        aria-label={L(`كلمة ${word}`, `Word ${word}`)}
                        onClick={() => {
                          if (playing) return
                          sfx('tap')
                          setWordState({ line: lineIndex, word: wordIndex })
                          say({ text: word, icons: ['book'], rate: 0.66 })
                        }}
                        className={cn(
                          'karaoke-word relative px-1.5 py-0.5',
                          isActive ? 'bg-sun/60 text-ink' : 'bg-transparent',
                          flagged && 'bg-sun/25 ring-1 ring-sunDeep/30',
                        )}
                      >
                        {flagged && (
                          <Ear className="absolute -top-3 right-1 h-3.5 w-3.5 text-sunDeep" aria-hidden="true" />
                        )}
                        {word}
                      </button>
                    )
                  })}
                </p>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex w-full max-w-2xl flex-col items-center gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={L('اقرأ لي بصوتك', 'Read to me out loud')}
            onClick={checkReading}
            disabled={listening}
            className={cn(
              'focus-ring flex h-[80px] items-center gap-2 rounded-[1.5rem] border border-ink/[0.06] px-5 text-sm font-semibold transition-all duration-500 hover:-translate-y-0.5',
              listening ? 'bg-teal/50' : 'bg-paper/85',
            )}
          >
            <Mic className={cn('h-6 w-6', listening && 'text-tealDeep')} />
            {listening ? L('أسمعك...', 'Listening...') : L('اقرأ لي', 'Read to me')}
          </button>
          {result && (
            <div className="flex items-center gap-2 rounded-[1.4rem] bg-paper/90 px-3 py-2">
              {result.results.slice(0, 8).map((item, index) => (
                <span
                  key={`${item.word}-${index}`}
                  title={item.status === 'clear' ? L('واضحة', 'Clear') : L('نسمعها معاً', 'Let us hear it together')}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full',
                    item.status === 'clear' ? 'bg-mint/60 text-mintDeep' : 'bg-sun/60 text-sunDeep',
                  )}
                >
                  {item.status === 'clear' ? <Check className="h-4 w-4" /> : <Ear className="h-4 w-4" />}
                </span>
              ))}
            </div>
          )}
        </div>
        {result && (
          <p className="text-center text-sm text-inkSoft">
            {result.flagged[0]?.word ? (
              L(`نسمع «${result.flagged[0].word}» معاً مرة أخرى — لا خطأ، فقط مزيد من الضوء.`, `Let us hear «${result.flagged[0].word}» together again: no mistake, just a bit more light.`)
            ) : (
              L('قراءة واضحة وجميلة. أنت تتحسن!', 'Clear, lovely reading. You are getting better!')
            )}
          </p>
        )}
        {!result && !playing && (
          <p className="text-center text-xs text-inkFaint">
            {L('يمكنك الاستماع أولاً، ثم القراءة بصوتك. الأذن الصغيرة تعني «نسمعها معاً».', 'You can listen first, then read out loud. The small ear means "let us hear it together".')}
          </p>
        )}
      </div>
    </div>
  )
}

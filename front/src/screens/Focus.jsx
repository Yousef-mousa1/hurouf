import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowRight as BackIcon, ArrowUp, Brain, Check, Ear, Hand, Layers, RotateCcw, Search, Sparkles, Star } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { cn } from '../lib/utils'
import { ProgressDots } from '../components/ui/Progress'
import FindLetterGame from '../components/games/focus/FindLetterGame'
import MemoryPairsGame from '../components/games/focus/MemoryPairsGame'
import ListenTapGame from '../components/games/focus/ListenTapGame'
import ArrowPathsChallenge from '../components/games/focus/ArrowPathsChallenge'
import { useSession } from '../data/accounts'
import { FOCUS_GAMES, createScore, saveFocusResult } from '../data/focusResults'
import { pick, useI18n } from '../i18n/useI18n'

const DIRECTIONS = {
  up: { label: 'فوق', en: 'Up', Icon: ArrowUp, tone: 'bg-sky/50 text-skyDeep' },
  down: { label: 'تحت', en: 'Down', Icon: ArrowDown, tone: 'bg-mint/50 text-mintDeep' },
  left: { label: 'يسار', en: 'Left', Icon: ArrowLeft, tone: 'bg-peach/55 text-peachDeep' },
  right: { label: 'يمين', en: 'Right', Icon: ArrowRight, tone: 'bg-lilac/50 text-lilacDeep' },
}

const ROUNDS = [
  { id: 1, seq: ['right', 'up'] },
  { id: 2, seq: ['up', 'left', 'down'] },
  { id: 3, seq: ['left', 'up', 'right', 'down'] },
]

/**
 * Calm arrow-ordering game inspired by movement games, with no timer and no penalty.
 * The child sees the order, then repeats it on a big arrow pad. A miss becomes a gentle
 * "let's try together" nudge that highlights the next arrow.
 */
function ArrowGame({ onBack, onFinish }) {
  const { say, sfx, playMoment } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const dirName = (dir) => pick(lang, DIRECTIONS[dir].label, DIRECTIONS[dir].en)
  const score = useRef(createScore())
  const [round, setRound] = useState(0)
  const [cursor, setCursor] = useState(0)
  const [nudge, setNudge] = useState(null)
  const [done, setDone] = useState(false)

  const current = ROUNDS[round]
  const seq = current?.seq || []
  const target = seq[cursor]
  const roundDone = cursor >= seq.length

  useEffect(() => {
    if (!current) return
    say({
      text: L(`الجولة ${round + 1}. رتّب ${seq.length} ${seq.length === 2 ? 'سهمين' : 'أسهم'} بالترتيب الذي تراه.`, `Round ${round + 1}. Put ${seq.length} arrows in the order you see.`),
      icons: ['eye', 'sparkles'],
      tone: 'warm',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  const hearSequence = async () => {
    if (!seq.length) return
    sfx('soft')
    for (const dir of seq) {
      await say({ text: dirName(dir), icons: ['ear'], hold: 250 })
    }
  }

  const press = (dir) => {
    if (done || roundDone) return
    if (dir === target) {
      score.current.hit()
      sfx('tap')
      const nextCursor = cursor + 1
      setCursor(nextCursor)
      if (nextCursor >= seq.length) {
        sfx('stars')
        say({ text: L('أحسنت! رتّبت الأسهم بالترتيب.', 'Well done! You put the arrows in order.'), icons: ['star', 'check'], tone: 'encourage' })
        setTimeout(() => {
          if (round + 1 >= ROUNDS.length) {
            setDone(true)
            onFinish?.(score.current.result('arrows'))
            playMoment('praise', L('أنهيت ألعاب التركيز. عينك ويدك تعملان معًا بجمال.', 'You finished the focus game. Your eyes and hands work beautifully together.'), {
              icons: ['star', 'heart'],
              tone: 'encourage',
            })
          } else {
            setRound((value) => value + 1)
            setCursor(0)
          }
        }, 1450)
      }
      return
    }
    score.current.miss()
    sfx('soft')
    setNudge(dir)
    say({
      text: L(`لنجرب معًا. التالي هو ${DIRECTIONS[target].label}.`, `Let us try together. Next is ${DIRECTIONS[target].en}.`),
      icons: ['heart', 'eye'],
      tone: 'encourage',
    })
    setTimeout(() => setNudge(null), 950)
  }

  const restart = () => {
    score.current = createScore()
    sfx('soft')
    setRound(0)
    setCursor(0)
    setNudge(null)
    setDone(false)
  }

  if (done) {
    return (
      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-3xl flex-col items-center justify-center px-4 pb-10 pt-4 text-center">
        <div className="soft-panel w-full max-w-lg p-6">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-[2rem] bg-mint/40 text-mintDeep">
            <Sparkles className="h-12 w-12" />
          </div>
          <div className="mt-3 flex items-center justify-center gap-2">
            {[1, 2, 3].map((star) => (
              <Star key={star} className="h-10 w-10 text-sunDeep" fill="currentColor" strokeWidth={0} />
            ))}
          </div>
          <h2 className="mt-2 text-2xl font-bold text-ink">{L('أتقنت الترتيب!', 'You got the order!')}</h2>
          <p className="mt-1 text-sm leading-relaxed text-inkSoft">
            {L('تابعت الأسهم واحدًا واحدًا. هذا تمرين لطيف للتركيز، بلا وقت ولا ضغط.', 'You followed the arrows one by one. A gentle focus exercise, no timer, no pressure.')}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={restart}
              className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.5rem] bg-mint/60 text-sm font-bold text-mintDeep hover:bg-mint/80"
            >
              <RotateCcw className="h-5 w-5" /> {L('أعد اللعب', 'Play again')}
            </button>
            <button
              type="button"
              onClick={() => {
                sfx('soft')
                onBack?.()
              }}
              className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.5rem] bg-paper text-sm font-bold text-inkSoft shadow-soft hover:bg-cream"
            >
              {L('رجوع', 'Back')}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-3 pb-10 pt-3 sm:px-6">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={L('رجوع', 'Back')}
          onClick={() => {
            sfx('soft')
            onBack?.()
          }}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-soft hover:bg-paper"
        >
          <BackIcon className="h-6 w-6 rotate-180" />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-ink">{L('ألعاب التركيز', 'Focus games')}</p>
          <p className="text-[11px] font-medium text-inkFaint">{L('رتّب الأسهم · بلا وقت ولا ضغط', 'Order the arrows · no timer, no pressure')}</p>
        </div>
        <button
          type="button"
          aria-label={L('اسمع الترتيب', 'Hear the order')}
          onClick={hearSequence}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-skyDeep/10 bg-sky/55 text-inkSoft shadow-soft hover:bg-sky/75"
        >
          <Ear className="h-6 w-6" />
        </button>
      </header>

      <div className="mt-3 flex justify-center">
        <ProgressDots count={ROUNDS.length} active={round} done={round} />
      </div>

      <main className="mt-4 grid flex-1 gap-4 lg:grid-cols-[1fr_0.9fr]">
        <section className="soft-panel flex flex-col items-center justify-center gap-4 p-5">
          <p className="text-center text-xs font-semibold text-inkSoft">{L('الترتيب المطلوب', 'The order to copy')}</p>
          <div className="flex flex-wrap items-center justify-center gap-2" dir="ltr" aria-label={L('ترتيب الأسهم', 'Arrow order')}>
            {seq.map((dir, index) => {
              const { Icon } = DIRECTIONS[dir]
              const passed = index < cursor
              const active = index === cursor
              return (
                <motion.button
                  key={`${dir}-${index}`}
                  type="button"
                  onClick={() => say({ text: dirName(dir), icons: ['ear'] })}
                  aria-label={L(`${DIRECTIONS[dir].label} — الخطوة ${index + 1}`, `${DIRECTIONS[dir].en}, step ${index + 1}`)}
                  animate={active ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  transition={active ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
                  className={cn(
                    'focus-ring flex h-[76px] w-[76px] flex-col items-center justify-center rounded-[1.4rem] border text-ink transition-colors duration-500',
                    passed
                      ? 'border-mintDeep/25 bg-mint/55'
                      : active
                        ? 'border-peachDeep/30 bg-peach/45 ring-4 ring-peachDeep/20'
                        : 'border-ink/[0.05] bg-paper/80',
                  )}
                >
                  {passed ? <Check className="h-7 w-7 text-mintDeep" /> : <Icon className="h-8 w-8" />}
                  <span className="mt-0.5 text-[9px] font-bold text-inkFaint">{index + 1}</span>
                </motion.button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={hearSequence}
              className="focus-ring flex min-h-[60px] items-center gap-2 rounded-[1.2rem] bg-sky/50 px-4 text-xs font-bold text-inkSoft hover:bg-sky/70"
            >
              <Ear className="h-4 w-4" /> {L('اسمع الترتيب', 'Hear the order')}
            </button>
            <button
              type="button"
              onClick={() => {
                sfx('soft')
                setCursor(0)
              }}
              className="focus-ring flex min-h-[60px] items-center gap-2 rounded-[1.2rem] bg-cream px-4 text-xs font-bold text-inkSoft hover:bg-cream/80"
            >
              <RotateCcw className="h-4 w-4" /> {L('أعد الجولة', 'Redo the round')}
            </button>
          </div>

          <p className="max-w-sm text-center text-xs leading-relaxed text-inkSoft">
            {roundDone
              ? L('أحسنت! الجولة اكتملت.', 'Well done! The round is complete.')
              : L(`الخطوة ${Math.min(cursor + 1, seq.length)} من ${seq.length}. اضغط السهم المطابق.`, `Step ${Math.min(cursor + 1, seq.length)} of ${seq.length}. Tap the matching arrow.`)}
          </p>
        </section>

        <section className="soft-panel flex items-center justify-center p-5">
          <div className="flex flex-col items-center gap-2.5">
            <ArrowButton dir="up" onPress={press} nudge={nudge} />
            <div className="flex items-center gap-2.5">
              <ArrowButton dir="left" onPress={press} nudge={nudge} />
              <span className="flex h-[104px] w-[104px] items-center justify-center rounded-full border border-ink/[0.05] bg-cream/70 text-[11px] font-bold text-inkFaint">
                {L('اضغط', 'Tap')}
              </span>
              <ArrowButton dir="right" onPress={press} nudge={nudge} />
            </div>
            <ArrowButton dir="down" onPress={press} nudge={nudge} />
          </div>
        </section>
      </main>

      <p className="mt-4 text-center text-[11px] font-medium text-inkFaint">
        {L('لا يوجد وقت. إذا أخطأت، سنجرّب معًا من جديد.', 'There is no timer. If something slips, we try again together.')}
      </p>
    </div>
  )
}

function ArrowButton({ dir, onPress, nudge }) {
  const { label, en, Icon, tone } = DIRECTIONS[dir]
  const { lang } = useI18n()
  const isNudge = nudge === dir
  return (
    <motion.button
      type="button"
      aria-label={pick(lang, label, en)}
      onClick={() => onPress(dir)}
      whileTap={{ scale: 0.95 }}
      animate={isNudge ? { x: [0, -6, 6, -4, 0] } : { x: 0 }}
      transition={{ duration: 0.45 }}
      className={cn(
        'focus-ring flex h-[104px] w-[104px] items-center justify-center rounded-[1.8rem] border border-ink/[0.05] shadow-soft transition-colors duration-500',
        tone,
        isNudge && 'ring-4 ring-sunDeep/35',
      )}
    >
      <Icon className="h-12 w-12" strokeWidth={2.1} />
    </motion.button>
  )
}

const HUB = [
  { id: 'find', Icon: Search, tone: 'bg-sun/45 text-sunDeep', hint: { ar: 'ابحث عن الحرف بين أشباهه', en: 'Spot the letter among lookalikes' } },
  { id: 'pairs', Icon: Layers, tone: 'bg-sky/50 text-skyDeep', hint: { ar: 'حرف وكلمة تبدأ به', en: 'A letter and a word that starts with it' } },
  { id: 'listen', Icon: Hand, tone: 'bg-peach/55 text-peachDeep', hint: { ar: 'اضغط عندما تسمع الحرف', en: 'Tap when you hear the letter' } },
  { id: 'arrowPaths', Icon: ArrowUp, tone: 'bg-lilac/50 text-lilacDeep', hint: { ar: 'افتح طريق الأسهم واكتشف كلمة', en: 'Clear the paths to reveal a word' } },
  { id: 'arrows', Icon: ArrowLeft, tone: 'bg-mint/50 text-mintDeep', hint: { ar: 'رتّب الأسهم كما تراها', en: 'Repeat the arrows in order' } },
]

/**
 * Focus games hub: short, calm games (1–3 minutes each), no timers and no "wrong".
 * Each finished game saves counts only (accuracy, time, longest run) for the parent dashboard.
 */
export default function Focus({ onBack }) {
  const session = useSession()
  const { say, sfx, playMoment } = useApp()
  const { lang } = useI18n()
  const [game, setGame] = useState(null)
  const [result, setResult] = useState(null)
  const [round, setRound] = useState(0)

  const speak = (ar, en) => say({ text: pick(lang, ar, en), icons: ['ear', 'eye'], tone: 'warm' })

  useEffect(() => {
    if (!game) speak('اختر لعبة قصيرة وهادئة.', 'Pick a short, calm game.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  const finish = (score) => {
    const saved = saveFocusResult(score)
    setResult(saved)
    sfx('stars')
    playMoment('praise', pick(lang, 'أنهيت اللعبة. ركّزت بهدوء وجمال.', 'You finished the game. Calm and focused!'), {
      icons: ['star', 'heart'],
      tone: 'encourage',
    })
  }

  const close = () => {
    sfx('soft')
    setGame(null)
    setResult(null)
  }

  if (game === 'arrows') return <ArrowGame onBack={close} onFinish={(score) => saveFocusResult(score)} />

  const Game = { find: FindLetterGame, pairs: MemoryPairsGame, listen: ListenTapGame }[game]

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-3 pb-10 pt-3 sm:px-6">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={pick(lang, 'رجوع', 'Back')}
          onClick={() => (game ? close() : onBack?.())}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-soft hover:bg-paper"
        >
          <BackIcon className={cn('h-6 w-6', lang === 'en' && 'rotate-180')} />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-ink">{game ? pick(lang, FOCUS_GAMES[game].ar, FOCUS_GAMES[game].en) : pick(lang, 'ألعاب التركيز', 'Focus games')}</p>
          <p className="text-[11px] font-medium text-inkFaint">{pick(lang, 'بلا وقت ولا ضغط', 'No timer, no pressure')}</p>
        </div>
        <span className="h-[72px] w-[72px]" aria-hidden="true" />
      </header>

      {!game && (
        <main className="mt-6 grid gap-3 sm:grid-cols-2">
          {HUB.map(({ id, Icon, tone, hint }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                sfx('tap')
                setRound((r) => r + 1)
                setGame(id)
              }}
              className="focus-ring flex min-h-[120px] items-center gap-4 rounded-[2rem] border border-ink/[0.05] bg-paper/85 p-4 text-start shadow-soft transition-colors hover:bg-paper"
            >
              <span className={cn('flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.4rem]', tone)}>
                <Icon className="h-8 w-8" strokeWidth={1.8} />
              </span>
              <span className="flex flex-col">
                <span className="text-base font-bold text-ink">{pick(lang, FOCUS_GAMES[id].ar, FOCUS_GAMES[id].en)}</span>
                <span className="mt-0.5 text-xs text-inkSoft">{pick(lang, hint.ar, hint.en)}</span>
              </span>
            </button>
          ))}
        </main>
      )}

      {game === 'arrowPaths' && (
        <main className="soft-panel mt-4 flex flex-1 justify-center p-3 sm:p-6">
          <ArrowPathsChallenge key={session?.id} session={session} lang={lang} speak={speak} sfx={sfx} />
        </main>
      )}

      {Game && !result && (
        <main className="soft-panel mt-4 flex flex-1 flex-col items-center justify-center p-4 sm:p-6">
          <Game key={round} lang={lang} speak={speak} sfx={sfx} onFinish={finish} />
        </main>
      )}

      {Game && result && (
        <main className="mt-6 flex flex-1 items-center justify-center">
          <div className="soft-panel w-full max-w-md p-6 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.8rem] bg-mint/45 text-mintDeep">
              <Brain className="h-10 w-10" />
            </div>
            <h2 className="mt-3 text-2xl font-bold text-ink">{pick(lang, 'أحسنت!', 'Well done!')}</h2>
            <p className="mt-1 text-sm text-inkSoft">
              {pick(
                lang,
                `أطول سلسلة صحيحة: ${result.streak} · الوقت: ${result.seconds} ثانية`,
                `Longest run: ${result.streak} · Time: ${result.seconds} s`,
              )}
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setResult(null)
                  setRound((r) => r + 1)
                }}
                className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.5rem] bg-mint/60 text-sm font-bold text-mintDeep"
              >
                <RotateCcw className="h-5 w-5" /> {pick(lang, 'العب مرة أخرى', 'Play again')}
              </button>
              <button
                type="button"
                onClick={close}
                className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.5rem] bg-paper text-sm font-bold text-inkSoft shadow-soft"
              >
                <Sparkles className="h-5 w-5" /> {pick(lang, 'لعبة أخرى', 'Another game')}
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  )
}

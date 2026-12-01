import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  BookOpen,
  Check,
  Ear,
  Flower2,
  Home as HomeIcon,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Wind,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import TopBar from '../components/ui/TopBar'
import CharacterStage from '../components/ui/CharacterStage'
import Illustration from '../components/art/Illustration'
import { ProgressDots, StarBurst } from '../components/ui/Progress'
import PhonologicalStage from '../components/stages/PhonologicalStage'
import PhonicsStage from '../components/stages/PhonicsStage'
import DecodingStage from '../components/stages/DecodingStage'
import SpellingStage from '../components/stages/SpellingStage'
import FluencyStage from '../components/stages/FluencyStage'
import ComprehensionStage from '../components/stages/ComprehensionStage'
import HelpCard from '../components/stages/HelpCard'
import DotsGame from '../components/stages/DotsGame'
import PairGame from '../components/games/PairGame'
import OddLetterGame from '../components/games/OddLetterGame'
import SimulatePanel from '../components/dashboard/SimulatePanel'
import SettingsSheet from '../components/ui/SettingsSheet'
import CameraMonitor from '../components/perception/CameraMonitor'
import { getSimulatedState } from '../services/perception'
import { cn } from '../lib/utils'

const STAGE_LABELS = {
  phonological: 'الوعي الصوتي',
  phonics: 'الحرف والصوت',
  decoding: 'دمج الأصوات',
  spelling: 'بناء الكلمة',
  fluency: 'قراءة مشتركة',
  comprehension: 'الفهم بالصورة',
  dots: 'لعبة النقاط',
  pairs: 'الحروف المتشابهة',
  odd: 'الحرف المختلف',
}

const STAGE_ICONS = {
  phonological: Ear,
  phonics: Sparkles,
  decoding: BookOpen,
  spelling: LayersIcon,
  fluency: Play,
  comprehension: Check,
  dots: Sparkles,
  pairs: Check,
  odd: Sparkles,
}

function LayersIcon(props) {
  return <BookOpen {...props} />
}

export default function Lesson({ lessonId, onBack, onHome, onBreak, onParent }) {
  const {
    getLessonById,
    completeLesson,
    recordMistake,
    settings,
    say,
    sfx,
    progress,
    simulateChildState,
  } = useApp()
  const lesson = getLessonById(lessonId)
  const [index, setIndex] = useState(0)
  const [stageDone, setStageDone] = useState(false)
  const [hint, setHint] = useState(false)
  const [simplified, setSimplified] = useState(false)
  const [slow, setSlow] = useState(false)
  const [replayKey, setReplayKey] = useState(0)
  const [mood, setMood] = useState('happy')
  const [showHelp, setShowHelp] = useState(false)
  const [showSim, setShowSim] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showFinish, setShowFinish] = useState(false)
  const [showRest, setShowRest] = useState(false)
  const [simActive, setSimActive] = useState(null)
  const [mistakes, setMistakes] = useState(0)
  const [stageMistakes, setStageMistakes] = useState(0)
  const [earnedStars, setEarnedStars] = useState(3)
  const completedRef = useRef(false)

  const stages = lesson?.stages || []
  const stage = stages[index]
  const total = stages.length
  const lessonProgress = progress.completed?.[lesson?.id]

  useEffect(() => {
    if (!lesson) return
    setIndex(0)
    setStageDone(false)
    setHint(false)
    setSimplified(false)
    setSlow(false)
    setMistakes(0)
    setStageMistakes(0)
    setShowFinish(false)
    completedRef.current = false
  }, [lesson])

  useEffect(() => {
    if (!stage) return
    setStageDone(false)
    setHint(false)
    setSimplified(false)
    setStageMistakes(0)
    setReplayKey((value) => value + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  const handleMistake = (letter, detail) => {
    recordMistake(letter, detail)
    setMistakes((value) => value + 1)
    setStageMistakes((value) => {
      const next = value + 1
      if (next === 2) setSimplified(true)
      if (next >= 3) setHint(true)
      return next
    })
  }

  const finish = () => {
    if (completedRef.current || !lesson) return
    completedRef.current = true
    const stars = Math.max(1, 3 - Math.floor(mistakes / 3))
    setEarnedStars(stars)
    const minutes = Math.max(2, Math.round(total * 0.9))
    completeLesson(lesson, stars, minutes)
    setShowFinish(true)
    sfx('stars')
    say({
      text: `أكملت درس ${lesson.title}. ${stars === 3 ? 'ثلاث نجوم! رائع.' : 'نجومك تلمع. أنا فخور بك.'}`,
      icons: ['star', 'heart', 'smile'],
      tone: 'encourage',
    })
  }

  const goNext = () => {
    if (!stageDone) {
      sfx('soft')
      say({ text: 'خذ وقتك. أنا هنا عندما تجهز.', icons: ['heart', 'wind'] })
      return
    }
    if (index + 1 >= total) {
      finish()
      return
    }
    sfx('pop')
    setIndex((value) => value + 1)
    setMood('happy')
  }

  const goPrev = () => {
    if (index === 0) {
      onBack?.()
      return
    }
    sfx('soft')
    setIndex((value) => value - 1)
    setMood('happy')
  }

  const handleComplete = () => {
    if (stageDone) return
    setStageDone(true)
    setMood('encourage')
    sfx('chime')
  }

  const replay = () => {
    setReplayKey((value) => value + 1)
    setSlow(true)
    say({ text: stage?.voice || 'سأعيد بهدوء.', icons: ['ear'], rate: 0.56 })
  }

  const handleVoiceCommand = (commandId) => {
    if (commandId === 'repeat') {
      setReplayKey((value) => value + 1)
      say({ text: stage?.voice || 'أعيد من فضلك.', icons: ['ear'], rate: slow ? 0.58 : 0.72 })
    } else if (commandId === 'slower') {
      setSlow(true)
      setMood('calm')
      say({ text: 'سنتكلم أبطأ. خذ وقتك.', icons: ['wind', 'ear'], rate: 0.54 })
      setReplayKey((value) => value + 1)
    } else if (commandId === 'simpler' || commandId === 'confused') {
      setSimplified(true)
      setShowHelp(true)
      setMood('think')
      say({ text: 'سأشرح بطريقة أخرى: صورة ومقاطع. هل هذا أوضح؟', icons: ['image', 'ear'], tone: 'encourage' })
    }
  }

  const handleSimulate = (stateId) => {
    const sim = simulateChildState(stateId)
    if (!sim) return
    setSimActive(stateId)
    setShowSim(false)
    setMood(sim.action === 'simplify' ? 'think' : sim.action === 'explain' ? 'think' : sim.id === 'focused' ? 'encourage' : 'calm')
    if (sim.action === 'simplify') {
      setSimplified(true)
      setHint(true)
    }
    if (sim.action === 'explain') {
      setSimplified(true)
      setShowHelp(true)
    }
    say({ text: sim.reaction, icons: sim.icons, tone: sim.action === 'challenge' ? 'encourage' : 'warm' })
  }

  const stageBody = useMemo(() => {
    if (!stage) return null
    const shared = {
      stage,
      readingMode: settings.readingMode,
      slow,
      replayKey,
      hint,
      simplified,
      onComplete: handleComplete,
      onMistake: handleMistake,
      onMood: setMood,
    }
    switch (stage.kind) {
      case 'phonological':
        return <PhonologicalStage {...shared} syllableColors={settings.syllables} />
      case 'phonics':
        return <PhonicsStage {...shared} />
      case 'decoding':
        return <DecodingStage {...shared} syllableColors={settings.syllables} />
      case 'spelling':
        return <SpellingStage {...shared} />
      case 'fluency':
        return <FluencyStage {...shared} />
      case 'comprehension':
        return <ComprehensionStage {...shared} lesson={lesson} />
      case 'dots':
        return <DotsGame {...shared} />
      case 'pairs':
        return <PairGame {...shared} />
      case 'odd':
        return <OddLetterGame {...shared} />
      default:
        return null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, settings.readingMode, settings.syllables, slow, replayKey, hint, simplified, stageDone])

  if (!lesson) {
    return (
      <div className="mx-auto flex min-h-[100svh] max-w-3xl flex-col items-center justify-center gap-4 p-6 text-center">
        <Illustration name="book" className="h-32 w-32" />
        <p className="text-lg font-semibold text-ink">لم نجد هذا الدرس.</p>
        <button type="button" onClick={onHome} className="focus-ring min-h-[72px] rounded-[1.4rem] bg-mint/55 px-6 font-semibold text-ink">
          العودة إلى المسار
        </button>
      </div>
    )
  }

  const StageIcon = STAGE_ICONS[stage?.kind] || Sparkles

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-[1400px] flex-col px-3 pb-5 pt-3 sm:px-6">
      <TopBar
        onBack={onBack}
        onHelp={() => setShowHelp(true)}
        onSimulate={() => setShowSim(true)}
        onOpenSettings={() => setShowSettings(true)}
        onTimerComplete={() => {
          setShowRest(true)
          say({ text: 'انتهى وقتنا الهادئ. هيا نتنفس قليلاً قبل أن نكمل.', icons: ['moon', 'wind'] })
        }}
        onVoiceCommand={handleVoiceCommand}
        minutes={6}
        sessionKey={lesson.id}
        compact={false}
      />

      {simActive && (
        <div className="mt-2 flex justify-center">
          <span className="flex items-center gap-1.5 rounded-full border border-lilacDeep/15 bg-lilac/35 px-3 py-1.5 text-[10px] font-semibold text-inkSoft">
            <Sparkles className="h-3 w-3 text-lilacDeep" />
            وضع المحاكاة: {getSimulatedState(simActive)?.label} — للمعاينة فقط
          </span>
        </div>
      )}

      <div className="mt-3 grid min-h-0 flex-1 gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="hidden min-h-0 flex-col items-center justify-center lg:flex">
          <CharacterStage characterClassName="max-w-[280px]" expression={mood} listening={false} />
          {lessonProgress && (
            <span className="mt-2 flex items-center gap-1.5 rounded-full bg-sun/45 px-3 py-1.5 text-[11px] font-semibold text-inkSoft">
              <Star className="h-3.5 w-3.5 text-sunDeep" fill="currentColor" strokeWidth={0} />
              أُنجز سابقاً — للمراجعة
            </span>
          )}
        </aside>

        <main className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[1.8rem] border border-ink/[0.05] bg-paper/65 px-3.5 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[1.1rem] bg-cream/80">
                {lesson.visual?.type === 'illustration' ? (
                  <Illustration name={lesson.visual.key} className="h-10 w-10" />
                ) : (
                  <span className="font-display text-2xl font-semibold text-ink">{lesson.focus || 'أ'}</span>
                )}
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold text-inkFaint">
                  <StageIcon className="h-3 w-3" />
                  {STAGE_LABELS[stage?.kind] || 'نشاط'} · المرحلة {index + 1} من {total}
                </p>
                <h1 className="truncate text-base font-bold text-ink">{lesson.title}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ProgressDots count={total} active={index} done={index} className="hidden sm:flex" />
              <button
                type="button"
                aria-label={slow ? 'سرعة عادية' : 'ببطء أكثر'}
                aria-pressed={slow}
                onClick={() => {
                  setSlow((value) => !value)
                  sfx('tap')
                  say({ text: slow ? 'سأقرأ بإيقاعي المعتاد.' : 'سأقرأ أبطأ قليلاً.', icons: ['wind'] })
                }}
                className={cn(
                  'focus-ring flex h-[56px] w-[56px] items-center justify-center rounded-[1.2rem] border text-inkSoft',
                  slow ? 'border-tealDeep/20 bg-teal/35 text-ink' : 'border-ink/[0.05] bg-paper/80',
                )}
              >
                {slow ? <Pause className="h-5 w-5" /> : <Wind className="h-5 w-5" />}
              </button>
              <button
                type="button"
                aria-label={settings.readingMode === 'none' ? 'وضع بلا نص' : 'طريقة القراءة'}
                onClick={() => setShowSettings(true)}
                className="focus-ring flex h-[56px] items-center gap-1.5 rounded-[1.2rem] border border-ink/[0.05] bg-paper/80 px-3 text-[10px] font-semibold text-inkSoft"
              >
                <BookOpen className="h-4 w-4" />
                {settings.readingMode === 'normal' ? 'عادي' : settings.readingMode === 'word' ? 'كلمة' : settings.readingMode === 'line' ? 'سطر' : 'بلا نص'}
              </button>
            </div>
          </div>

          <div className="mb-3 flex items-start gap-2 lg:hidden">
            <div className="relative h-20 w-20 shrink-0">
              <CharacterStage characterClassName="max-w-[80px]" compactBubble showBubble={false} expression={mood} />
            </div>
            <div className="min-w-0 flex-1 self-center">
              <p className="mb-1 flex items-center gap-1 text-[10px] font-medium text-inkFaint">
                <Ear className="h-3 w-3" /> اضغط الحرف أو الصورة لتسمع
              </p>
              <div className="rounded-[1.2rem] border border-ink/[0.05] bg-paper/70 px-3 py-2 text-xs leading-relaxed text-inkSoft">
                {stage?.instruction}
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[2.2rem] border border-ink/[0.05] bg-paper/70 px-3 py-3 shadow-soft sm:px-5 sm:py-4">
            <span className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-mint/25 blur-md" aria-hidden="true" />
            <span className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-sky/25 blur-md" aria-hidden="true" />
            <div className="relative min-h-[420px] sm:min-h-[460px]">
              <motion.div
                key={`${stage?.kind}-${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="h-full"
              >
                {stageBody}
              </motion.div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="المرحلة السابقة"
                onClick={goPrev}
                className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/75 text-inkSoft hover:bg-paper"
              >
                <ArrowLeft className="h-6 w-6 rotate-180" />
              </button>
              <button
                type="button"
                aria-label="تلميح لطيف"
                onClick={() => {
                  setHint(true)
                  setSimplified(true)
                  sfx('pop')
                  say({ text: 'سأساعدك: انظر إلى الصورة، واستمع مرة أخرى. لا يوجد خطأ.', icons: ['lightbulb', 'heart'], tone: 'encourage' })
                }}
                className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.5rem] border border-sunDeep/15 bg-sun/40 px-4 text-xs font-semibold text-ink hover:bg-sun/60"
              >
                <Lightbulb className="h-5 w-5 text-sunDeep" />
                تلميح
              </button>
              {stageDone && (
                <span className="hidden items-center gap-1.5 rounded-full bg-mint/45 px-3 py-2 text-[11px] font-semibold text-mintDeep sm:flex">
                  <Check className="h-4 w-4" /> جاهز للانتقال
                </span>
              )}
            </div>

            <button
              type="button"
              aria-label={index + 1 >= total ? 'أنهِ الدرس' : 'المرحلة التالية'}
              onClick={goNext}
              className={cn(
                'focus-ring flex h-[78px] min-w-[150px] items-center justify-center gap-2 rounded-[1.6rem] px-5 text-sm font-bold shadow-soft transition-all duration-500 ease-calm hover:-translate-y-0.5',
                stageDone ? 'bg-mint/70 text-ink' : 'bg-cream/80 text-inkFaint',
                stageDone && index + 1 >= total && 'bg-peach/80',
              )}
            >
              {index + 1 >= total ? <Check className="h-5 w-5" /> : <Play className="mr-0.5 h-5 w-5" fill="currentColor" strokeWidth={0} />}
              {index + 1 >= total ? 'أنهِ الدرس' : stageDone ? 'التالي' : 'خذ وقتك'}
            </button>
          </div>
        </main>
      </div>

      <HelpCard
        open={showHelp}
        stage={stage}
        lesson={lesson}
        onClose={() => setShowHelp(false)}
        onReplay={replay}
      />

      <AnimatePresence>
        {showSim && (
          <motion.div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/25 p-3 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSim(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="محاكاة حالة الطفل"
              onClick={(event) => event.stopPropagation()}
              className="relative w-full max-w-3xl rounded-[2rem] border border-ink/[0.06] bg-paper p-5 shadow-lift"
            >
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowSim(false)}
                className="focus-ring absolute left-3 top-3 flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkSoft hover:bg-cream"
              >
                ×
              </button>
              <SimulatePanel onSelect={handleSimulate} activeId={simActive} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <SettingsSheet open={showSettings} onClose={() => setShowSettings(false)} onParent={onParent} />

      <CameraMonitor />

      <AnimatePresence>
        {showFinish && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/25 p-3 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="أكملت الدرس"
              initial={{ y: 24, scale: 0.97, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-lg overflow-hidden rounded-[2.5rem] border border-ink/[0.06] bg-paper p-6 text-center shadow-lift"
            >
              <StarBurst count={4} />
              <div className="relative z-10">
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-[2rem] bg-mint/35">
                  <Illustration name={lesson.visual?.key || 'star'} className="h-20 w-20" />
                </div>
                <div className="mt-3 flex items-center justify-center gap-2">
                  {[1, 2, 3].map((star) => (
                    <Star
                      key={star}
                      className={cn('h-9 w-9', star <= earnedStars ? 'text-sunDeep' : 'text-ink/15')}
                      fill="currentColor"
                      strokeWidth={0}
                    />
                  ))}
                </div>
                <h2 className="mt-2 text-2xl font-bold text-ink">أكملت {lesson.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-inkSoft">
                  كل محاولة جعلتك أقوى. أنت تعرف الآن أكثر مما كنت تعرف قبل قليل.
                </p>

                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowFinish(false)
                      onHome?.()
                    }}
                    className="focus-ring flex min-h-[76px] items-center justify-center gap-2 rounded-[1.5rem] bg-mint/60 text-sm font-bold text-ink hover:bg-mint/80"
                  >
                    <HomeIcon className="h-5 w-5" /> المسار
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowFinish(false)
                      onBreak?.()
                    }}
                    className="focus-ring flex min-h-[76px] items-center justify-center gap-2 rounded-[1.5rem] bg-lilac/45 text-sm font-bold text-ink hover:bg-lilac/65"
                  >
                    <Flower2 className="h-5 w-5" /> استراحة
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowFinish(false)
                    setIndex(0)
                    setStageDone(false)
                    setMistakes(0)
                    completedRef.current = false
                  }}
                  className="focus-ring mt-2 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[1.3rem] bg-cream/60 text-xs font-semibold text-inkSoft hover:bg-cream"
                >
                  <RotateCcw className="h-4 w-4" /> راجع الدرس مرة أخرى
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRest && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/25 p-3 backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              className="w-full max-w-md rounded-[2.5rem] border border-ink/[0.06] bg-paper p-6 text-center shadow-lift"
            >
              <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-lilac/40 text-lilacDeep">
                <Wind className="h-9 w-9" />
              </span>
              <h2 className="mt-3 text-xl font-bold text-ink">وقت الاستراحة</h2>
              <p className="mt-1 text-sm leading-relaxed text-inkSoft">
                لاحظنا أنك تعمل منذ قليل. نفس عميق، ثم نعود أقوى.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRest(false)
                    onBreak?.()
                  }}
                  className="focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-[1.4rem] bg-lilac/50 text-sm font-bold text-ink hover:bg-lilac/70"
                >
                  <Flower2 className="h-5 w-5" /> نتنفس معاً
                </button>
                <button
                  type="button"
                  onClick={() => setShowRest(false)}
                  className="focus-ring flex min-h-[64px] items-center justify-center gap-2 rounded-[1.4rem] bg-cream/60 text-xs font-semibold text-inkSoft hover:bg-cream"
                >
                  أكمل قليلاً
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

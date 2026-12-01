import { useEffect, useRef } from 'react'
import { BookOpen, Check, FileUp, Flower2, Moon, Play, ShieldCheck, SlidersHorizontal, Snowflake, Sparkles, Star, Volume2, VolumeX, Wind } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import CharacterStage from '../components/ui/CharacterStage'
import Illustration from '../components/art/Illustration'
import IconButton from '../components/ui/IconButton'
import VoiceAssistant from '../components/voice/VoiceAssistant'
import CameraMonitor from '../components/perception/CameraMonitor'
import { cn } from '../lib/utils'

const STAGE_ICONS = [Sparkles, Wind, Flower2, BookOpen, Moon, Check]

/**
 * Child home: one warm greeting, one clear "continue" action, and a visual journey map.
 * Everything is icon-first; tiles keep their imagery even when a child cannot read.
 */
export default function Home({ onOpenLesson, onUpload, onBreak, onParent, onOpenSettings }) {
  const { settings, updateSettings, progress, nextLesson, journey, say, sfx, speaking, getLessonById } = useApp()
  const greeted = useRef(false)
  const lesson = nextLesson?.lesson
  const completed = progress.completed || {}

  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    const timer = setTimeout(() => {
      say({
        text: nextLesson?.node?.custom
          ? 'درسك الجديد من كتابك جاهز. هل نبدأ بهدوء؟'
          : 'عدتَ! اشتقتُ إليك. هيا نكمل رحلتنا خطوة خطوة.',
        icons: ['wave', 'heart'],
        tone: 'warm',
      })
    }, 500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finished = Object.keys(completed).length

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-7xl flex-col px-4 pb-8 pt-4 sm:px-7">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-[1.3rem] border border-ink/[0.05] bg-paper/85 text-mintDeep shadow-soft">
            <Sparkles className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">حروف</p>
            <p className="flex items-center gap-1 text-[10px] font-medium text-inkFaint">
              <Star className="h-3 w-3 text-sunDeep" fill="currentColor" strokeWidth={0} />
              {progress.totalStars || 0} نجمة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <IconButton
            label={settings.sound ? 'أوقف الصوت' : 'شغّل الصوت'}
            size="sm"
            icons={['ear']}
            onClick={() => updateSettings({ sound: !settings.sound })}
            tone={settings.sound ? 'mint' : 'paper'}
          >
            {settings.sound ? <Volume2 className="h-5 w-5" strokeWidth={1.8} /> : <VolumeX className="h-5 w-5" strokeWidth={1.8} />}
          </IconButton>
          <IconButton
            label={settings.motion ? 'أوقف الحركة' : 'شغّل الحركة'}
            size="sm"
            icons={['wind']}
            onClick={() => {
              updateSettings({ motion: !settings.motion })
              sfx('tap')
            }}
            tone={settings.motion ? 'sky' : 'paper'}
            active={!settings.motion}
          >
            {settings.motion ? <Wind className="h-5 w-5" strokeWidth={1.8} /> : <Snowflake className="h-5 w-5" strokeWidth={1.8} />}
          </IconButton>
          <IconButton label="الإعدادات" size="sm" icons={['palette']} onClick={onOpenSettings} tone="paper">
            <SlidersHorizontal className="h-5 w-5" strokeWidth={1.8} />
          </IconButton>
          <IconButton label="مساحة الأهل والمعلم" voice="مساحة الكبار" size="sm" icons={['lock']} onClick={onParent} tone="lilac">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
          </IconButton>
          <VoiceAssistant
            compact
            onCommand={(commandId) => {
              if (commandId === 'repeat') say({ text: 'أعيد: درسك التالي جاهز. اضغط الزر الأخضر لنبدأ.', icons: ['ear', 'sparkles'] })
              else if (commandId === 'slower') say({ text: 'سنتكلم أبطأ. خذ وقتك، لا عجلة.', icons: ['wind', 'ear'], rate: 0.58 })
              else if (commandId === 'simpler') say({ text: 'سأشرح بالصورة: اضغط الصورة الكبيرة لتبدأ الدرس.', icons: ['image', 'book'] })
              else say({ text: 'لا بأس. أنا هنا. نبدأ بخطوة صغيرة واحدة.', icons: ['heart', 'smile'] })
            }}
          />
        </div>
      </header>

      <main className="mt-3 grid flex-1 items-center gap-4 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
        <CharacterStage
          className="min-h-[300px] lg:min-h-[480px]"
          characterClassName="max-w-[330px] lg:max-w-[430px]"
          wave={!speaking}
          expression="happy"
        />

        <div className="flex flex-col gap-3">
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            whileTap={{ scale: 0.99 }}
            onClick={() => {
              sfx('pop')
              if (lesson) onOpenLesson?.(lesson.id)
            }}
            className="focus-ring group relative w-full overflow-hidden rounded-[2.4rem] border border-ink/[0.06] bg-paper/85 p-4 text-right shadow-soft transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-lift sm:p-5"
          >
            <span
              className="absolute inset-0 opacity-70"
              style={{
                backgroundImage: `radial-gradient(120% 90% at 85% 15%, ${
                  lesson?.color === 'sky' ? '#C9E1EE' : lesson?.color === 'green' ? '#D5E8CB' : lesson?.color === 'lilac' ? '#DED0EC' : lesson?.color === 'sun' ? '#F6E4A4' : '#F8D9B8'
                }88, transparent 62%)`,
              }}
              aria-hidden="true"
            />
            <span className="relative flex items-center gap-4">
              <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-[1.8rem] bg-paper/85 shadow-sm sm:h-32 sm:w-32">
                {lesson?.visual?.type === 'illustration' ? (
                  <Illustration name={lesson.visual.key} className="h-20 w-20 sm:h-28 sm:w-28" />
                ) : lesson?.visual?.type === 'letters' ? (
                  <span className="font-display text-4xl font-semibold text-ink sm:text-5xl">{lesson.visual.letters.join(' ')}</span>
                ) : (
                  <span className="font-display text-5xl font-semibold text-ink sm:text-6xl">{lesson?.focus || 'أ'}</span>
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-inkFaint">
                  <Sparkles className="h-3.5 w-3.5 text-peachDeep" />
                  {completed[lesson?.id] ? 'مراجعة قصيرة' : 'درسك التالي'}
                </span>
                <span className="mt-1 block truncate text-2xl font-bold text-ink sm:text-3xl">{lesson?.title || 'نبدأ الرحلة'}</span>
                <span className="mt-1 block text-sm text-inkSoft">{lesson?.subtitle}</span>
                <span className="mt-2 flex items-center gap-1.5">
                  {Array.from({ length: 6 }).map((_, index) => {
                    const StageIcon = STAGE_ICONS[index]
                    return (
                      <span
                        key={index}
                        className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full',
                          index === 0 ? 'bg-mint/60 text-mintDeep' : 'bg-cream text-inkFaint/70',
                        )}
                      >
                        <StageIcon className="h-3.5 w-3.5" />
                      </span>
                    )
                  })}
                </span>
              </span>

              <span className="relative z-10 flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-mint/80 text-ink shadow-soft transition-transform duration-500 group-hover:scale-[1.04] sm:h-[88px] sm:w-[88px]">
                <Play className="mr-1 h-9 w-9" fill="currentColor" strokeWidth={0} />
              </span>
            </span>
          </motion.button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                sfx('tap')
                onUpload?.()
              }}
              className="focus-ring group flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-ink/[0.05] bg-paper/75 p-3.5 text-right shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-sky/60 text-skyDeep">
                <FileUp className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">من كتابك</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">ارفع PDF ونحوّله إلى درس مصوّر</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('soft')
                onBreak?.()
              }}
              className="focus-ring group flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-ink/[0.05] bg-paper/75 p-3.5 text-right shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-lilac/50 text-lilacDeep">
                <Moon className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">استراحة هادئة</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">تنفّس مع نور ودقيقة راحة</span>
              </span>
            </button>
          </div>
        </div>
      </main>

      <section className="mt-4 rounded-[2rem] border border-ink/[0.05] bg-paper/60 p-3.5 sm:p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Sparkles className="h-4 w-4 text-peachDeep" />
            رحلتك
          </h2>
          <span className="flex items-center gap-1 text-[11px] font-medium text-inkFaint">
            {finished} / {journey.length}
            <Check className="h-3.5 w-3.5 text-mintDeep" />
          </span>
        </div>

        <div className="no-scrollbar -mx-1 flex items-stretch gap-2 overflow-x-auto px-1 pb-1">
          {journey.map((node, index) => {
            const nodeLesson = getLessonById(node.lessonId)
            const isCompleted = Boolean(completed[node.lessonId])
            const isNext = node.lessonId === nextLesson?.node?.lessonId
            return (
              <div key={node.lessonId} className="flex items-center gap-2">
                {index > 0 && <span className="h-[2px] w-4 shrink-0 rounded-full bg-ink/10 sm:w-6" aria-hidden="true" />}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    sfx('tap')
                    onOpenLesson?.(node.lessonId)
                  }}
                  aria-label={node.label}
                  className={cn(
                    'focus-ring group relative flex h-[92px] w-[92px] shrink-0 flex-col items-center justify-center rounded-[1.6rem] border transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft sm:h-[104px] sm:w-[104px]',
                    isNext
                      ? 'border-mintDeep/30 bg-mint/30 shadow-soft'
                      : isCompleted
                        ? 'border-mintDeep/15 bg-paper/85'
                        : 'border-ink/[0.05] bg-paper/70',
                  )}
                >
                  {nodeLesson?.visual?.type === 'illustration' ? (
                    <Illustration name={nodeLesson.visual.key} className="h-12 w-12 sm:h-14 sm:w-14" />
                  ) : nodeLesson?.visual?.type === 'letters' ? (
                    <span className="font-display text-2xl font-semibold text-ink">{nodeLesson.visual.letters.slice(0, 2).join(' ')}</span>
                  ) : (
                    <span className="font-display text-3xl font-semibold text-ink">{nodeLesson?.focus || node.label?.[0] || 'ح'}</span>
                  )}
                  <span className={cn('mt-1 text-[10px] font-semibold', isNext ? 'text-mintDeep' : 'text-inkFaint')}>
                    {node.label}
                  </span>
                  {isCompleted && (
                    <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-mintDeep text-paper shadow-sm">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {isNext && !isCompleted && (
                    <span className="pulse-soft absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-peachDeep ring-2 ring-paper" />
                  )}
                  {node.fromUpload && (
                    <span className="absolute -left-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-sky text-skyDeep shadow-sm">
                      <FileUp className="h-3 w-3" />
                    </span>
                  )}
                </motion.button>
              </div>
            )
          })}
        </div>
      </section>

      <CameraMonitor />
    </div>
  )
}

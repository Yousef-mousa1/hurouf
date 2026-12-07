import { useEffect } from 'react'
import { BookOpen, Languages, Check, ClipboardCheck, FileUp, Flower2, Moon, Move, PenLine, Play, ShieldCheck, SlidersHorizontal, Snowflake, Sparkles, Star, UserRound, Volume2, VolumeX, Wind, Clapperboard, GraduationCap, LogOut } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import CharacterStage from '../components/ui/CharacterStage'
import Illustration from '../components/art/Illustration'
import IconButton from '../components/ui/IconButton'
import VoiceAssistant from '../components/voice/VoiceAssistant'
import CameraMonitor from '../components/perception/CameraMonitor'
import { pick, useI18n } from '../i18n/useI18n'
import { cn } from '../lib/utils'

const STAGE_ICONS = [Sparkles, Wind, Flower2, BookOpen, Moon, Check]

/**
 * Child home: one warm greeting, one clear "continue" action, and a visual journey map.
 * Everything is icon-first; tiles keep their imagery even when a child cannot read.
 */
export default function Home({ onOpenLesson, onUpload, onAvatar, onRealAvatar, onExam, onWriting, onFocus, onBreak, onParent, onTeacher, onOpenSettings, onLogOut, onTeacherSignup, session }) {
  const { settings, updateSettings, progress, nextLesson, journey, say, playMoment, sfx, speaking, getLessonById } = useApp()
  const { t, lang, setLang } = useI18n()
  const lesson = nextLesson?.lesson
  const completed = progress.completed || {}
  const lastExam = progress.exams?.[0] || null

  useEffect(() => {
    const timer = setTimeout(() => {
      playMoment('greet', nextLesson?.node?.custom
        ? t('home.greetUpload')
        : t('home.greet'), {
        icons: ['wave', 'heart'],
        tone: 'warm',
      })
    }, 500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finished = Object.keys(completed).length

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-7xl flex-col px-4 pb-28 pt-4 sm:px-7 sm:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-12 w-12 items-center justify-center rounded-[1.3rem] border border-ink/[0.05] bg-paper/85 text-mintDeep shadow-soft">
            <Sparkles className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-bold text-ink">{t('app.name')}</p>
            <p className="flex items-center gap-1 text-[10px] font-medium text-inkFaint">
              <Star className="h-3 w-3 text-sunDeep" fill="currentColor" strokeWidth={0} />
              {t('home.stars', { n: progress.totalStars || 0 })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <IconButton
            label={settings.sound ? t('home.soundOff') : t('home.soundOn')}
            size="sm"
            icons={['ear']}
            onClick={() => updateSettings({ sound: !settings.sound })}
            tone={settings.sound ? 'mint' : 'paper'}
          >
            {settings.sound ? <Volume2 className="h-5 w-5" strokeWidth={1.8} /> : <VolumeX className="h-5 w-5" strokeWidth={1.8} />}
          </IconButton>
          <IconButton
            label={settings.motion ? t('home.motionOff') : t('home.motionOn')}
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
          <IconButton
            label={t('lang.switchLabel')}
            size="sm"
            icons={['chat']}
            onClick={() => {
              setLang(lang === 'ar' ? 'en' : 'ar')
              sfx('tap')
            }}
            tone="paper"
          >
            <span className="flex items-center gap-1 text-[11px] font-bold">
              <Languages className="h-4 w-4" strokeWidth={1.8} />
              {lang === 'ar' ? 'EN' : 'ع'}
            </span>
          </IconButton>
          <IconButton label={t('home.settings')} size="sm" icons={['palette']} onClick={onOpenSettings} tone="paper">
            <SlidersHorizontal className="h-5 w-5" strokeWidth={1.8} />
          </IconButton>
          <IconButton label={t('home.parents')} voice={t('home.parentsVoice')} size="sm" icons={['lock']} onClick={onParent} tone="lilac">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
          </IconButton>
          {onTeacherSignup && (
            <button type="button" onClick={onTeacherSignup} className="focus-ring min-h-12 rounded-full bg-mint/60 px-3 text-xs font-bold text-ink">
              {pick(lang, 'تسجيل كمدرس', 'Register as a teacher')}
            </button>
          )}
          {onLogOut && (
            <IconButton
              label={pick(lang, `تسجيل الخروج${session?.name ? ` (${session.name})` : ''}`, `Log out${session?.name ? ` (${session.name})` : ''}`)}
              size="sm"
              icons={['wave']}
              onClick={onLogOut}
              tone="paper"
            >
              <LogOut className="h-5 w-5 ltr:rotate-180" strokeWidth={1.8} />
            </IconButton>
          )}
          <VoiceAssistant
            compact
            onCommand={(commandId) => {
              if (commandId === 'repeat') say({ text: t('home.cmdRepeat'), icons: ['ear', 'sparkles'] })
              else if (commandId === 'slower') say({ text: t('home.cmdSlower'), icons: ['wind', 'ear'], rate: 0.58 })
              else if (commandId === 'simpler') say({ text: t('home.cmdSimpler'), icons: ['image', 'book'] })
              else say({ text: t('home.cmdConfused'), icons: ['heart', 'smile'] })
            }}
          />
        </div>
      </header>

      <main className="mt-3 grid flex-1 grid-cols-1 items-center gap-4 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8 [&>*]:min-w-0">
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
            className="focus-ring group relative w-full overflow-hidden rounded-[2.4rem] border border-ink/[0.06] bg-paper/85 p-4 text-start shadow-soft transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-lift sm:p-5"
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
                  {completed[lesson?.id] ? t('home.review') : t('home.nextLesson')}
                </span>
                <span className="mt-1 block truncate text-2xl font-bold text-ink sm:text-3xl">{(lesson && pick(lang, lesson.title, lesson.titleEn)) || t('home.startJourney')}</span>
                <span className="mt-1 block text-sm text-inkSoft">{lesson && pick(lang, lesson.subtitle, lesson.subtitleEn)}</span>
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
              className="focus-ring group flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-ink/[0.05] bg-paper/75 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-sky/60 text-skyDeep">
                <FileUp className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{t('home.fromBook')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">{t('home.fromBookHint')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('soft')
                onBreak?.()
              }}
              className="focus-ring group flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-ink/[0.05] bg-paper/75 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-lilac/50 text-lilacDeep">
                <Moon className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{t('home.break')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">{t('home.breakHint')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('pop')
                onExam?.()
              }}
              className="focus-ring group col-span-2 flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-sunDeep/20 bg-sun/20 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-sun/70 text-sunDeep">
                <ClipboardCheck className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{t('home.quiz')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">
                  {t('home.quizHint')}
                </span>
              </span>
              {lastExam && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-paper/80 px-2.5 py-1 text-[10px] font-bold text-inkSoft">
                  <Star className="h-3 w-3 text-sunDeep" fill="currentColor" strokeWidth={0} />
                  {lastExam.correct}/{lastExam.total}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('soft')
                onWriting?.()
              }}
              className="focus-ring group flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-tealDeep/15 bg-teal/25 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-teal/60 text-tealDeep">
                <PenLine className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{t('home.writing')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">{t('home.writingHint')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('soft')
                onFocus?.()
              }}
              className="focus-ring group flex min-h-[108px] items-center gap-3 rounded-[1.9rem] border border-skyDeep/15 bg-sky/25 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-sky/70 text-skyDeep">
                <Move className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{t('home.games')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">{t('home.gamesHint')}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('pop')
                onAvatar?.()
              }}
              className="focus-ring group col-span-2 flex min-h-[108px] items-center gap-3 overflow-hidden rounded-[1.9rem] border border-ink/[0.05] bg-paper/75 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-gradient-to-br from-peach/80 to-coral/50 text-peachDeep">
                <UserRound className="h-7 w-7" strokeWidth={1.8} />
                <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-paper text-coralDeep shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{t('home.buddy')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">
                  {t('home.buddyHint')}
                </span>
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-inkSoft transition-transform duration-500 group-hover:-translate-x-0.5">
                <Flower2 className="h-5 w-5" strokeWidth={1.8} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx('pop')
                onRealAvatar?.()
              }}
              className="focus-ring group col-span-2 flex min-h-[92px] items-center gap-3 overflow-hidden rounded-[1.9rem] border border-ink/[0.05] bg-paper/75 p-3.5 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-gradient-to-br from-teal/70 to-lilac/60 text-tealDeep">
                <Clapperboard className="h-7 w-7" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{t('home.realAvatar')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">{t('home.realAvatarHint')}</span>
              </span>
            </button>

            {/* For grown-ups: behind a PIN inside the screen. */}
            <button
              type="button"
              onClick={() => {
                sfx('pop')
                onTeacher?.()
              }}
              className="focus-ring group col-span-2 flex min-h-[80px] items-center gap-3 rounded-[1.9rem] border border-ink/[0.05] bg-paper/60 p-3 text-start shadow-sm transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[1.1rem] bg-teal/40 text-tealDeep">
                <GraduationCap className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{t('home.teacher')}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-inkSoft">{t('home.teacherHint')}</span>
              </span>
            </button>
          </div>
        </div>
      </main>

      <section className="mt-4 rounded-[2rem] border border-ink/[0.05] bg-paper/60 p-3.5 sm:p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Sparkles className="h-4 w-4 text-peachDeep" />
            {t('home.journey')}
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
                  aria-label={pick(lang, node.label, node.labelEn)}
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
                    {pick(lang, node.label, node.labelEn)}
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

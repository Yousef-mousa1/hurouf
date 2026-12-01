import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, Check, Ear, Eye, Feather, Layers, Palette, Sparkles, Type } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { CHARACTERS } from '../data/characters'
import { READING_MODES, TEXT_SCALES, THEMES } from '../data/themes'
import Character from '../components/art/Character'
import { ProgressDots } from '../components/ui/Progress'
import IconButton from '../components/ui/IconButton'
import { cn } from '../lib/utils'

const MODE_ICONS = { lines: Layers, oneWord: Type, oneLine: Eye, noText: Eye }
const TOTAL = 4

/**
 * Four-step onboarding: character, theme, text size, reading mode.
 * The child never needs to read: every choice previews itself and the tutor speaks.
 */
export default function Onboarding({ onDone }) {
  const { settings, updateSettings, say, sfx, theme } = useApp()
  const [step, setStep] = useState(0)
  const [previewId, setPreviewId] = useState(settings.characterId)
  const greeted = useRef(false)
  const preview = useMemo(() => CHARACTERS.find((item) => item.id === previewId) || CHARACTERS[0], [previewId])

  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    say({ text: preview.lines.greet, icons: ['wave', 'smile'], characterId: preview.id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const goNext = () => {
    sfx('pop')
    if (step >= TOTAL - 1) {
      updateSettings({ onboarded: true })
      say({ text: 'رحلة الحروف تبدأ الآن. أنا معك خطوة بخطوة.', icons: ['star', 'heart'] })
      setTimeout(() => onDone?.(), 650)
      return
    }
    const next = step + 1
    setStep(next)
    const lines = [
      `${preview.lines.pickMe}`,
      'اختر لوناً هادئاً يريح عينيك.',
      'اختر حجم الحروف الأسهل لعينيك.',
      'كيف تحب أن نقرأ معاً؟',
      'كل شيء جاهز. لنبدأ!',
    ]
    say({ text: lines[next] || lines[lines.length - 1], icons: ['sparkles'] })
  }

  const goBack = () => {
    if (step === 0) return
    sfx('soft')
    setStep((value) => Math.max(0, value - 1))
  }

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-5xl flex-col px-4 py-5 sm:px-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mint/55 text-mintDeep">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="hidden text-sm font-semibold text-inkSoft sm:block">حروف</span>
        </div>
        <ProgressDots count={TOTAL} active={step} done={step} />
        <span className="h-[72px] w-[72px]" aria-hidden="true" />
      </div>

      <div className="mt-2 flex flex-1 flex-col items-center justify-center gap-6">
        <div className="flex w-full items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div
              className="absolute h-40 w-40 rounded-full blur-[2px] sm:h-52 sm:w-52"
              style={{ backgroundImage: `radial-gradient(circle at 40% 35%, ${preview.palette.base}66, ${theme.soft} 70%, transparent 75%)` }}
              aria-hidden="true"
            />
            <Character character={preview} expression="happy" wave className="relative z-10 h-40 w-40 drop-shadow-[0_18px_26px_rgba(70,80,70,0.12)] sm:h-52 sm:w-52" />
          </div>
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-3xl"
        >
            {step === 0 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4" role="radiogroup" aria-label="اختر الشخصية">
                {CHARACTERS.map((item) => {
                  const active = previewId === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`الشخصية ${item.name}`}
                      onClick={() => {
                        setPreviewId(item.id)
                        updateSettings({ characterId: item.id })
                        sfx('pop')
                        say({ text: item.lines.pickMe, icons: ['smile'], characterId: item.id })
                      }}
                      className={cn(
                        'focus-ring group relative flex flex-col items-center rounded-[1.8rem] border p-2.5 transition-all duration-500 ease-calm hover:-translate-y-0.5 sm:p-3',
                        active ? 'border-mintDeep/25 bg-mint/35 shadow-soft' : 'border-ink/[0.05] bg-paper/70 hover:bg-paper',
                      )}
                    >
                      <Character character={item} expression={active ? 'encourage' : 'happy'} className="h-20 w-20 sm:h-28 sm:w-28" />
                      <span className="mt-1 text-xs font-semibold text-inkSoft">{item.name}</span>
                      {active && (
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-paper text-mintDeep shadow-sm">
                          <Check className="h-4 w-4" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            {step === 1 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4" role="radiogroup" aria-label="اختر لون الخلفية">
                {THEMES.map((item) => {
                  const active = settings.themeId === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`لون ${item.name}`}
                      onClick={() => {
                        updateSettings({ themeId: item.id })
                        sfx('pop')
                        say({ text: `لون ${item.name}. لطيف وهادئ.`, icons: ['palette'] })
                      }}
                      className={cn(
                        'focus-ring group relative overflow-hidden rounded-[1.8rem] border p-3 transition-all duration-500 ease-calm hover:-translate-y-0.5',
                        active ? 'border-ink/15 shadow-soft' : 'border-ink/[0.05]',
                      )}
                      style={{ background: `linear-gradient(150deg, ${item.auraA} 0%, ${item.auraB} 55%, ${item.auraC} 100%)` }}
                    >
                      <span className="flex h-24 items-center justify-center rounded-[1.3rem] bg-paper/55 backdrop-blur-sm sm:h-32">
                        <span className="font-display text-4xl font-semibold" style={{ color: item.ink }}>
                          أ
                        </span>
                      </span>
                      <span className="mt-2 block text-center text-xs font-semibold text-ink/80">{item.name}</span>
                      {active && (
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-paper text-mintDeep shadow-sm">
                          <Check className="h-4 w-4" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4" role="radiogroup" aria-label="اختر حجم النص">
                <div className="flex flex-wrap items-end justify-center gap-2.5 sm:gap-4">
                  {TEXT_SCALES.map((scale, index) => {
                    const active = settings.textScale === scale
                    return (
                      <button
                        key={scale}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`حجم ${Math.round(scale * 100)} بالمئة`}
                        onClick={() => {
                          updateSettings({ textScale: scale })
                          sfx('tap')
                          say({ text: 'هذا حجم الحروف.', icons: ['eye', 'type'] })
                        }}
                        className={cn(
                          'focus-ring flex min-h-[96px] min-w-[88px] flex-1 flex-col items-center justify-center rounded-[1.6rem] border px-3 py-3 transition-all duration-500',
                          active ? 'border-skyDeep/25 bg-sky/45 shadow-soft' : 'border-ink/[0.05] bg-paper/70 hover:bg-paper',
                        )}
                      >
                        <span className="font-display font-semibold leading-none text-ink" style={{ fontSize: `${1.8 + index * 0.55}rem` }}>
                          أ
                        </span>
                        <span className="mt-2 text-[10px] font-medium text-inkFaint">{index + 1}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="reading-text mx-auto max-w-md rounded-[1.4rem] bg-cream/70 px-5 py-4 text-center text-xl font-medium text-ink">
                  بَطَّةٌ تَسْبَحُ فِي بِرْكَةٍ هَادِئَة
                </p>
              </div>
            )}

            {step === 3 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4" role="radiogroup" aria-label="اختر طريقة القراءة">
                {READING_MODES.map((mode) => {
                  const Icon = MODE_ICONS[mode.icon] || Feather
                  const active = settings.readingMode === mode.id
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={mode.label}
                      onClick={() => {
                        updateSettings({ readingMode: mode.id })
                        sfx('pop')
                        say({ text: mode.label, icons: ['eye', 'book'] })
                      }}
                      className={cn(
                        'focus-ring flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-[1.8rem] border p-3 transition-all duration-500 ease-calm hover:-translate-y-0.5',
                        active ? 'border-tealDeep/25 bg-teal/30 shadow-soft' : 'border-ink/[0.05] bg-paper/70 hover:bg-paper',
                      )}
                    >
                      <Icon className="h-9 w-9 text-inkSoft" strokeWidth={1.7} />
                      <span className="text-center text-[11px] font-semibold leading-tight text-ink">{mode.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </motion.div>
      </div>

      <div className="mt-4 flex items-center justify-between pb-2">
        <IconButton label="السابق" icons={['arrow']} size="lg" onClick={goBack} disabled={step === 0} tone="ghost">
          <ArrowLeft className="h-7 w-7" strokeWidth={1.9} />
        </IconButton>
        <div className="flex items-center gap-2 text-xs font-medium text-inkFaint">
          <Ear className="h-4 w-4" />
          كل شيء مسموع
        </div>
        <IconButton label={step >= TOTAL - 1 ? 'لنبدأ' : 'التالي'} voice={step >= TOTAL - 1 ? 'لنبدأ الرحلة' : 'التالي'} icons={['arrow']} size="lg" onClick={goNext} tone="mint">
          {step >= TOTAL - 1 ? <Sparkles className="h-7 w-7 text-mintDeep" /> : <ArrowLeft className="h-7 w-7 rotate-180" strokeWidth={1.9} />}
        </IconButton>
      </div>
    </div>
  )
}

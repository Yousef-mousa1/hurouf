import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  Ear,
  Eye,
  EyeOff,
  Feather,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Type,
  Volume2,
  Wind,
  X,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { CHARACTERS, getCharacter } from '../../data/characters'
import { READING_MODES, TEXT_SCALES } from '../../data/themes'
import { cn } from '../../lib/utils'
import Character from '../art/Character'

const TOGGLES = [
  { key: 'sound', label: 'الأصوات', icon: Volume2 },
  { key: 'motion', label: 'الحركة', icon: Wind },
  { key: 'syllables', label: 'ألوان المقاطع', icon: Palette },
]

const MODE_ICONS = {
  lines: Layers,
  oneWord: Type,
  oneLine: Eye,
  noText: EyeOff,
}

/**
 * Accessible settings sheet. Parents can adjust comfort settings; a child can still use the
 * three big toggles. Camera/microphone privacy toggles live in the parent dashboard only.
 */
export default function SettingsSheet({ open, onClose, onParent }) {
  const { settings, updateSettings, say, sfx, character } = useApp()
  const [characterPreview, setCharacterPreview] = useState(settings.characterId)

  useEffect(() => {
    if (open) setCharacterPreview(settings.characterId)
  }, [open, settings.characterId])

  const preview = getCharacter(characterPreview)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/25 backdrop-blur-[3px] sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="إعدادات الراحة"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
            className="no-scrollbar max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-[2.5rem] border border-ink/[0.06] bg-paper p-5 shadow-lift sm:rounded-[2.5rem] sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mint/60">
                  <Sparkles className="h-5 w-5 text-mintDeep" />
                </span>
                <h2 className="text-lg font-semibold text-ink">إعدادات الراحة</h2>
              </div>
              <button
                type="button"
                aria-label="إغلاق الإعدادات"
                onClick={onClose}
                className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkSoft hover:bg-cream"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {TOGGLES.map(({ key, label, icon: Icon }) => {
                const enabled = settings[key]
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={enabled}
                    aria-label={`${label}: ${enabled ? 'مفعل' : 'متوقف'}`}
                    onClick={() => {
                      updateSettings({ [key]: !enabled })
                      sfx('tap')
                      say({ text: `${label} ${!enabled ? 'مفعلة' : 'متوقفة'}.`, icons: key === 'sound' ? ['ear'] : key === 'motion' ? ['wind'] : ['palette'] })
                    }}
                    className={cn(
                      'focus-ring flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[1.6rem] border p-3 transition-all duration-500 ease-calm hover:-translate-y-0.5',
                      enabled ? 'border-mintDeep/20 bg-mint/40 text-ink' : 'border-ink/[0.06] bg-cream/60 text-inkFaint',
                    )}
                  >
                    <Icon className="h-7 w-7" strokeWidth={1.8} />
                    <span className="text-xs font-semibold">{label}</span>
                    <span className={cn('text-[10px] font-medium', enabled ? 'text-mintDeep' : 'text-inkFaint')}>
                      {enabled ? 'مفعل' : 'متوقف'}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Type className="h-4 w-4 text-skyDeep" /> حجم النص
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  className="calm-range"
                  min={0}
                  max={TEXT_SCALES.length - 1}
                  step={1}
                  value={Math.max(0, TEXT_SCALES.indexOf(settings.textScale))}
                  aria-label="حجم النص"
                  onChange={(event) => {
                    const next = TEXT_SCALES[Number(event.target.value)]
                    updateSettings({ textScale: next })
                    sfx('tap')
                  }}
                />
                <span className="min-w-[5.5rem] rounded-full bg-cream px-3 py-2 text-center text-sm font-semibold text-ink" aria-hidden="true">
                  {Math.round((settings.textScale || 1) * 100)}%
                </span>
              </div>
              <p className="reading-text mt-2 rounded-[1.2rem] bg-cream/60 px-4 py-3 text-ink">بَطَّةٌ تَسْبَحُ فِي بِرْكَةٍ هَادِئَة</p>
            </div>

            <div className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Feather className="h-4 w-4 text-tealDeep" /> طريقة القراءة
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {READING_MODES.map((mode) => {
                  const Icon = MODE_ICONS[mode.icon] || Layers
                  const active = settings.readingMode === mode.id
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      aria-label={mode.label}
                      onClick={() => {
                        updateSettings({ readingMode: mode.id })
                        sfx('tap')
                        say({ text: mode.label, icons: ['eye', 'book'] })
                      }}
                      className={cn(
                        'focus-ring flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-[1.4rem] border px-2 py-3 text-center transition-all duration-500',
                        active ? 'border-skyDeep/25 bg-sky/55 text-ink' : 'border-ink/[0.06] bg-cream/60 text-inkFaint hover:bg-cream',
                      )}
                    >
                      <Icon className="h-6 w-6" strokeWidth={1.8} />
                      <span className="text-[11px] font-semibold leading-tight">{mode.label}</span>
                      {active && <Check className="h-3.5 w-3.5 text-skyDeep" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Sparkles className="h-4 w-4 text-peachDeep" /> اختَر صديقك المعلم
              </p>
              <div className="grid grid-cols-4 gap-2">
                {CHARACTERS.map((item) => {
                  const active = characterPreview === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      aria-label={`الشخصية ${item.name}`}
                      onClick={() => {
                        setCharacterPreview(item.id)
                        updateSettings({ characterId: item.id })
                        sfx('pop')
                        say({ text: item.lines.pickMe, icons: ['smile'], characterId: item.id })
                      }}
                      className={cn(
                        'focus-ring flex flex-col items-center gap-1 rounded-[1.4rem] border p-2 transition-all duration-500',
                        active ? 'border-peachDeep/25 bg-peach/40' : 'border-ink/[0.05] bg-cream/50 hover:bg-cream',
                      )}
                    >
                      <Character character={item} expression="happy" className="h-16 w-16" />
                      <span className="text-[11px] font-semibold text-inkSoft">{item.name}</span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 flex items-center gap-2 rounded-[1.2rem] bg-cream/60 px-3 py-2 text-xs text-inkSoft">
                <Character character={preview} expression="calm" className="h-10 w-10" />
                {preview.tagline}
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  onClose?.()
                  onParent?.()
                }}
                className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.4rem] border border-ink/[0.06] bg-paper text-sm font-semibold text-inkSoft hover:bg-cream"
              >
                <ShieldCheck className="h-5 w-5" />
                مساحة الأهل والمعلم
              </button>
              <button
                type="button"
                onClick={() => say({ text: character.lines.probe, icons: ['heart'] })}
                className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.4rem] border border-ink/[0.06] bg-teal/30 text-sm font-semibold text-ink hover:bg-teal/45"
              >
                <Ear className="h-5 w-5" />
                اسمع نصيحة معلمك
              </button>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-inkFaint">
              <Lock className="h-3.5 w-3.5" />
              الكاميرا والميكروفون يُداران من مساحة الأهل فقط
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

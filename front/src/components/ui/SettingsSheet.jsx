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
  Languages,
  Lock,
  LogOut,
  Mic,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Type,
  UserRound,
  Volume2,
  Wind,
  X,
  Zap,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { CHARACTERS, getCharacter, localizeCharacter } from '../../data/characters'
import CharacterPicker from '../characters/CharacterPicker'
import { LANGUAGES } from '../../i18n/strings'
import { pick, useI18n } from '../../i18n/useI18n'
import { READING_MODES, TEXT_SCALES } from '../../data/themes'
import { VOICE_ENGINES, VOICE_PREVIEW_LINE, VOICE_PREVIEW_LINE_EN, getVoiceEngine } from '../../data/voices'
import { cn } from '../../lib/utils'
import Character from '../art/Character'

const TOGGLES = [
  { key: 'sound', labelKey: 'toggle.sound', icon: Volume2 },
  { key: 'motion', labelKey: 'toggle.motion', icon: Wind },
  { key: 'syllables', labelKey: 'toggle.syllables', icon: Palette },
]

const MODE_ICONS = {
  lines: Layers,
  oneWord: Type,
  oneLine: Eye,
  noText: EyeOff,
}

const ENGINE_ICONS = {
  sparkles: Sparkles,
  zap: Zap,
  volume: Volume2,
}

/**
 * Accessible settings sheet. Parents can adjust comfort settings; a child can still use the
 * three big toggles. Camera/microphone privacy toggles live in the parent dashboard only.
 */
export default function SettingsSheet({ open, onClose, onParent, onAvatar, session, onLogOut }) {
  const { settings, updateSettings, updateAvatar, say, sfx, character, avatar } = useApp()
  const [characterPreview, setCharacterPreview] = useState(settings.characterId)
  const activeEngine = getVoiceEngine(avatar?.voiceEngine).id

  useEffect(() => {
    if (open) setCharacterPreview(settings.characterId)
  }, [open, settings.characterId])

  const { t, lang, setLang } = useI18n()
  const preview = localizeCharacter(getCharacter(characterPreview), lang)
  const L = (ar, en) => pick(lang, ar, en)
  const creditedCharacters = CHARACTERS.filter((item) => item.credit)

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
            aria-label={t('settings.title')}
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
                <h2 className="text-lg font-semibold text-ink">{t('settings.title')}</h2>
              </div>
              <button
                type="button"
                aria-label={t('settings.close')}
                onClick={onClose}
                className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkSoft hover:bg-cream"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {TOGGLES.map(({ key, labelKey, icon: Icon }) => {
                const label = t(labelKey)
                const enabled = settings[key]
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={enabled}
                    aria-label={`${label}: ${enabled ? t('toggle.on') : t('toggle.off')}`}
                    onClick={() => {
                      updateSettings({ [key]: !enabled })
                      sfx('tap')
                      say({ text: `${label}: ${!enabled ? t('toggle.on') : t('toggle.off')}.`, icons: key === 'sound' ? ['ear'] : key === 'motion' ? ['wind'] : ['palette'] })
                    }}
                    className={cn(
                      'focus-ring flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[1.6rem] border p-3 transition-all duration-500 ease-calm hover:-translate-y-0.5',
                      enabled ? 'border-mintDeep/20 bg-mint/40 text-ink' : 'border-ink/[0.06] bg-cream/60 text-inkFaint',
                    )}
                  >
                    <Icon className="h-7 w-7" strokeWidth={1.8} />
                    <span className="text-xs font-semibold">{label}</span>
                    <span className={cn('text-[10px] font-medium', enabled ? 'text-mintDeep' : 'text-inkFaint')}>
                      {enabled ? t('toggle.on') : t('toggle.off')}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                  <Languages className="h-4 w-4 text-lilacDeep" /> {t('settings.language')}
                </p>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('settings.language')}>
                  {LANGUAGES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={lang === item.id}
                      onClick={() => {
                        setLang(item.id)
                        sfx('tap')
                      }}
                      className={cn(
                        'focus-ring min-h-[72px] rounded-[1.4rem] border px-3 text-sm font-bold transition-all duration-500',
                        lang === item.id ? 'border-lilacDeep/25 bg-lilac/40 text-ink' : 'border-ink/[0.06] bg-cream/60 text-inkSoft hover:bg-cream',
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                  <Mic className="h-4 w-4 text-tealDeep" /> {t('settings.wakeWord')}
                </p>
                <button
                  type="button"
                  aria-pressed={settings.wakeWord}
                  onClick={() => {
                    updateSettings({ wakeWord: !settings.wakeWord })
                    sfx('tap')
                  }}
                  className={cn(
                    'focus-ring flex min-h-[72px] w-full items-center gap-3 rounded-[1.4rem] border px-3 text-start transition-all duration-500',
                    settings.wakeWord ? 'border-tealDeep/20 bg-teal/30' : 'border-ink/[0.06] bg-cream/60',
                  )}
                >
                  <span className={cn('h-3 w-3 shrink-0 rounded-full', settings.wakeWord ? 'bg-tealDeep' : 'bg-inkFaint/50')} aria-hidden="true" />
                  <span className="text-[11px] leading-relaxed text-inkSoft">
                    <span className="block text-xs font-bold text-ink">{settings.wakeWord ? t('toggle.on') : t('toggle.off')}</span>
                    {t('settings.wakeWordHint')}
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Type className="h-4 w-4 text-skyDeep" /> {L('حجم النص', 'Text size')}
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  className="calm-range"
                  min={0}
                  max={TEXT_SCALES.length - 1}
                  step={1}
                  value={Math.max(0, TEXT_SCALES.indexOf(settings.textScale))}
                  aria-label={L('حجم النص', 'Text size')}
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
                <Feather className="h-4 w-4 text-tealDeep" /> {L('طريقة القراءة', 'Reading mode')}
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
                      aria-label={L(mode.label, mode.labelEn)}
                      onClick={() => {
                        updateSettings({ readingMode: mode.id })
                        sfx('tap')
                        say({ text: L(mode.label, mode.labelEn), icons: ['eye', 'book'] })
                      }}
                      className={cn(
                        'focus-ring flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-[1.4rem] border px-2 py-3 text-center transition-all duration-500',
                        active ? 'border-skyDeep/25 bg-sky/55 text-ink' : 'border-ink/[0.06] bg-cream/60 text-inkFaint hover:bg-cream',
                      )}
                    >
                      <Icon className="h-6 w-6" strokeWidth={1.8} />
                      <span className="text-[11px] font-semibold leading-tight">{L(mode.label, mode.labelEn)}</span>
                      {active && <Check className="h-3.5 w-3.5 text-skyDeep" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Sparkles className="h-4 w-4 text-peachDeep" /> {t('settings.chooseTutor')}
              </p>
              <CharacterPicker size="medium" onChosen={(item) => setCharacterPreview(item.id)} />
              <div className="mt-2 flex items-center gap-2 rounded-[1.2rem] bg-cream/60 px-3 py-2 text-xs text-inkSoft">
                <Character character={preview} expression="calm" className="h-10 w-10" />
                {preview.tagline}
              </div>
              {(preview.id === 'adam' || preview.id === 'nora') && (
                <a
                  href={preview.id === 'adam' ? '/mentor/?character=adam&lang=ar' : '/mentor/?character=noura&lang=en'}
                  className="focus-ring mt-2 inline-flex min-h-11 items-center rounded-xl bg-mint/35 px-3 text-sm font-semibold text-ink hover:bg-mint/60"
                >
                  {preview.id === 'adam' ? L('اتكلم مع آدم', 'Talk to Adam') : L('اتكلم مع نورا', 'Talk to Noura')}
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose?.()
                  onAvatar?.()
                }}
                className="focus-ring mt-2 flex w-full items-center gap-3 rounded-[1.3rem] border border-peachDeep/20 bg-peach/25 p-3 text-start transition-all duration-500 hover:bg-peach/40"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.9rem] bg-paper text-peachDeep">
                  <UserRound className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-ink">{L('رفيقك الخاص', 'Your own buddy')}</span>
                  <span className="mt-0.5 block text-[10px] leading-relaxed text-inkSoft">
                    {L('شخصية كرتونية أو صورة من عائلتك، وصوت تختاره', 'A cartoon or a family photo, with a voice you choose')}
                  </span>
                </span>
                <Sparkles className="h-4 w-4 text-peachDeep" />
              </button>
            </div>

            <div className="mt-6">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <Volume2 className="h-4 w-4 text-coralDeep" /> {L('اختَر صوت صديقك', 'Choose your buddy’s voice')}
              </p>
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={L('صوت الرفيق', 'Buddy voice')}>
                {VOICE_ENGINES.map((engine) => {
                  const Icon = ENGINE_ICONS[engine.icon] || Sparkles
                  const active = activeEngine === engine.id
                  return (
                    <button
                      key={engine.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={L(`صوت ${engine.name}: ${engine.tagline}`, `${engine.name} voice: ${engine.taglineEn}`)}
                      onClick={() => {
                        updateAvatar({ voiceEngine: engine.id })
                        sfx('pop')
                        say({
                          text: L(VOICE_PREVIEW_LINE, VOICE_PREVIEW_LINE_EN),
                          icons: ['ear', 'wave'],
                          engine: engine.id,
                          styleId: 'natural',
                          hold: 1200,
                        })
                      }}
                      className={cn(
                        'focus-ring flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-[1.5rem] border p-3 text-center transition-all duration-500 ease-calm hover:-translate-y-0.5',
                        active
                          ? 'border-coralDeep/25 bg-coral/25 text-ink shadow-soft'
                          : 'border-ink/[0.06] bg-cream/60 text-inkSoft hover:bg-cream',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-11 w-11 items-center justify-center rounded-full',
                          active ? 'bg-paper text-coralDeep' : 'bg-paper/70 text-inkFaint',
                        )}
                      >
                        <Icon className="h-6 w-6" strokeWidth={1.8} />
                      </span>
                      <span className="text-sm font-bold">{engine.name}</span>
                      <span className="text-[10px] leading-tight text-inkSoft">{L(engine.tagline, engine.taglineEn)}</span>
                      <span className={cn('flex items-center gap-1 text-[9px] font-semibold', active ? 'text-coralDeep' : 'text-inkFaint')}>
                        {active ? <Check className="h-3 w-3" /> : <Ear className="h-3 w-3" />}
                        {active ? L('صوتك المختار', 'Your chosen voice') : L('اضغط لتسمع', 'Tap to listen')}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 rounded-[1.1rem] bg-cream/60 px-3 py-2 text-[10px] leading-relaxed text-inkSoft">
                {L(getVoiceEngine(activeEngine).note, getVoiceEngine(activeEngine).noteEn)}
              </p>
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
                {L('مساحة الأهل والمعلم', 'Parents & teacher')}
              </button>
              <button
                type="button"
                onClick={() => say({ text: localizeCharacter(character, lang).lines.probe, icons: ['heart'] })}
                className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.4rem] border border-ink/[0.06] bg-teal/30 text-sm font-semibold text-ink hover:bg-teal/45"
              >
                <Ear className="h-5 w-5" />
                {L('اسمع نصيحة معلمك', 'Hear your coach’s tip')}
              </button>
            </div>

            {onLogOut && session && (
              <button
                type="button"
                onClick={onLogOut}
                className="focus-ring mt-3 flex min-h-[72px] w-full items-center justify-center gap-2 rounded-[1.4rem] border border-ink/[0.06] bg-paper text-sm font-semibold text-inkSoft hover:bg-cream"
              >
                <LogOut className="h-5 w-5 ltr:rotate-180" />
                {L(`تسجيل الخروج (${session.name})`, `Log out (${session.name})`)}
              </button>
            )}

            <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-inkFaint">
              <Lock className="h-3.5 w-3.5" />
              {L('الكاميرا والميكروفون يُداران من مساحة الأهل فقط', 'Camera and microphone are managed in the parents’ area only')}
            </div>
            <details className="mt-6 rounded-[1.2rem] bg-cream/50 px-3 py-2 text-[11px] text-inkSoft">
              <summary className="cursor-pointer font-semibold text-ink">{t('settings.credits')}</summary>
              <ul className="mt-2 space-y-1">
                {creditedCharacters.map((item) => (
                  <li key={item.id}>
                    <span className="font-semibold">{lang === 'en' ? item.nameEn : item.name}:</span> <span dir="ltr">{item.credit}</span>
                  </li>
                ))}
              </ul>
              </details>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, ChevronLeft, ChevronRight, Eye, Hand, Music, PenLine, Shapes, Sparkles, Volume2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import ConfusableDots from '../components/art/ConfusableDots'
import StrokeOrder from '../components/writing/StrokeOrder'
import LetterTrace from '../components/writing/LetterTrace'
import LetterSong from '../components/writing/LetterSong'
import { pick, useI18n } from '../i18n/useI18n'
import { getDotInfo } from '../data/letters'
import { EN_NAMES } from '../data/letterSongs'

const COUNT_EN = { 1: 'one dot', 2: 'two dots', 3: 'three dots' }
/** English twin of dotsSentence(): "Baa has one dot below." */
function dotsSentenceEn(letter) {
  const info = getDotInfo(letter)
  const name = EN_NAMES[letter] || letter
  return info.count ? `${name} has ${COUNT_EN[info.count] || `${info.count} dots`} ${info.position === 'below' ? 'below' : 'above'}` : `${name} has no dots`
}
import {
  WRITING_LETTERS,
  FORM_KEYS,
  getLetterForms,
  getLetterName,
  getConfusableGroup,
  isNonConnecting,
  dotsSentence,
} from '../data/writing'
import { cn } from '../lib/utils'

const TABS = [
  { id: 'strokes', label: 'ترتيب الحركات', en: 'Stroke order', icon: PenLine },
  { id: 'trace', label: 'تتبّع واكتب', en: 'Trace & write', icon: Hand },
  { id: 'song', label: 'نشيد الحرف', en: 'Letter chant', icon: Music },
  { id: 'forms', label: 'أشكاله', en: 'Its shapes', icon: Shapes },
  { id: 'similar', label: 'المتشابهة', en: 'Lookalikes', icon: Eye },
]

export default function Writing({ onBack }) {
  const { say, sfx, playMoment, settings } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [letter, setLetter] = useState('ب')
  const [tab, setTab] = useState('strokes')

  const name = getLetterName(letter)
  const forms = useMemo(() => getLetterForms(letter), [letter])
  const group = useMemo(() => getConfusableGroup(letter), [letter])
  const dotInfo = getDotInfo(letter)

  const hearLetter = () => {
    sfx('soft')
    say({
      text: L(`حرف ${name}. ${dotsSentence(letter)}.`, `${dotsSentenceEn(letter)}.`),
      icons: ['ear', 'sparkles'],
      tone: 'warm',
    })
  }

  const chooseLetter = (next) => {
    if (next === letter) {
      hearLetter()
      return
    }
    sfx('tap')
    setLetter(next)
  }

  useEffect(() => {
    say({
      text: L(`حرف ${getLetterName(letter)}. ${dotsSentence(letter)}.`, `${dotsSentenceEn(letter)}.`),
      icons: ['ear', 'eye', 'hand'],
      tone: 'warm',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter])

  const step = (index) => {
    const next = WRITING_LETTERS[(index + WRITING_LETTERS.length) % WRITING_LETTERS.length]
    chooseLetter(next)
  }

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col px-3 pb-10 pt-3 sm:px-6">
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
          <ArrowRight className="h-6 w-6 ltr:rotate-180" />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-ink">{L('دروس الكتابة', 'Writing lessons')}</p>
          <p className="text-[11px] font-medium text-inkFaint">{L(`حرف ${name} · ${dotsSentence(letter)}`, dotsSentenceEn(letter))}</p>
        </div>
        <button
          type="button"
          aria-label={L(`استمع إلى حرف ${name}`, `Hear ${EN_NAMES[letter] || name}`)}
          onClick={hearLetter}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-skyDeep/10 bg-sky/55 text-inkSoft shadow-soft hover:bg-sky/75"
        >
          <Volume2 className="h-6 w-6" />
        </button>
      </header>

      <section className="mt-3 rounded-[1.8rem] border border-ink/[0.05] bg-paper/60 p-2">
        <div className="no-scrollbar flex items-stretch gap-1.5 overflow-x-auto px-1 pb-1" dir="rtl">
          {WRITING_LETTERS.map((item) => {
            const active = item === letter
            return (
              <button
                key={item}
                type="button"
                aria-label={L(`حرف ${getLetterName(item)}`, `Letter ${EN_NAMES[item] || getLetterName(item)}`)}
                aria-pressed={active}
                onClick={() => chooseLetter(item)}
                className={cn(
                  'focus-ring flex h-[74px] w-[62px] shrink-0 flex-col items-center justify-center rounded-[1.2rem] border transition-all duration-500 ease-calm',
                  active
                    ? 'border-mintDeep/30 bg-mint/45 shadow-soft'
                    : 'border-ink/[0.05] bg-paper/80 hover:-translate-y-0.5 hover:bg-paper',
                )}
              >
                <span className={cn('font-display text-2xl font-semibold leading-none', active ? 'text-mintDeep' : 'text-ink')}>
                  {item}
                </span>
                <span className={cn('mt-1 text-[9px] font-semibold', active ? 'text-mintDeep' : 'text-inkFaint')}>
                  {getLetterName(item)}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <main className="mt-4 grid flex-1 gap-4 lg:grid-cols-[0.72fr_1.28fr]">
        <aside className="soft-panel relative flex flex-col items-center justify-center gap-3 overflow-hidden p-5">
          <span className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-mint/30 blur-md" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-sky/30 blur-md" aria-hidden="true" />

          <div className="relative flex h-40 w-40 items-center justify-center rounded-[2.2rem] border border-ink/[0.05] bg-paper/85 shadow-soft">
            <motion.span
              key={letter}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35 }}
              className="font-display text-[7.5rem] font-semibold leading-none text-ink"
            >
              {letter}
            </motion.span>
            {dotInfo.count > 0 && (
              <span className="absolute -left-2 top-2 flex h-10 min-w-10 items-center justify-center rounded-full bg-paper px-2 text-sm font-bold text-inkSoft shadow-sm">
                {dotInfo.count}
              </span>
            )}
          </div>

          <div className="text-center">
            <p className="text-lg font-bold text-ink">{L(`حرف ${name}`, `Letter ${EN_NAMES[letter] || name}`)}</p>
            <p className="mt-0.5 text-xs text-inkSoft">{L(dotsSentence(letter), dotsSentenceEn(letter))}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={L('الحرف السابق', 'Previous letter')}
              onClick={() => step(WRITING_LETTERS.indexOf(letter) - 1)}
              className="focus-ring flex h-[56px] w-[56px] items-center justify-center rounded-[1.1rem] border border-ink/[0.05] bg-paper/80 text-inkSoft hover:bg-cream"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label={L('الحرف التالي', 'Next letter')}
              onClick={() => step(WRITING_LETTERS.indexOf(letter) + 1)}
              className="focus-ring flex h-[56px] w-[56px] items-center justify-center rounded-[1.1rem] border border-ink/[0.05] bg-paper/80 text-inkSoft hover:bg-cream"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>

          <div className="w-full rounded-[1.3rem] border border-ink/[0.05] bg-cream/60 p-2.5">
            <p className="mb-1 flex items-center gap-1 text-[10px] font-bold text-inkFaint">
              <Sparkles className="h-3 w-3" /> {L('في نهاية الكلمة', 'In a word')}
            </p>
            <div className="flex items-center justify-center gap-4">
              {FORM_KEYS.map((form) => (
                <div key={form.id} className="text-center">
                  <span className="font-display text-3xl font-semibold text-ink">{forms[form.id]}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section className="soft-panel flex flex-col p-3 sm:p-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="tablist" aria-label={L('أقسام الكتابة', 'Writing sections')}>
            {TABS.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    sfx('tap')
                    setTab(item.id)
                  }}
                  className={cn(
                    'focus-ring flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-[1.2rem] border px-2 text-[11px] font-bold transition-all duration-500',
                    active
                      ? 'border-mintDeep/25 bg-mint/50 text-mintDeep shadow-sm'
                      : 'border-ink/[0.05] bg-paper/75 text-inkSoft hover:-translate-y-0.5 hover:bg-paper',
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                  {pick(lang, item.label, item.en)}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex-1">
            {tab === 'strokes' && <StrokeOrder letter={letter} onHear={hearLetter} />}

            {tab === 'trace' && (
              <LetterTrace
                letter={letter}
                lang={lang}
                moving={settings.motion !== false}
                onHear={hearLetter}
                say={(text) => say({ text, icons: ['eye', 'hand'], tone: 'warm' })}
                onStep={(kind, stage) => {
                  if (kind === 'traced') {
                    sfx('chime')
                    say({
                      text: pick(lang, 'تتبّع جميل. الآن اكتبه بنفسك بهدوء.', 'Lovely tracing. Now write it yourself, slowly.'),
                      icons: ['hand', 'star'],
                      tone: 'encourage',
                    })
                  } else if (kind === 'written') {
                    sfx('stars')
                    playMoment('praise', pick(lang, `أحسنت! كتبت حرف ${name} بنفسك.`, 'Well done! You wrote the letter yourself.'), {
                      icons: ['star', 'heart'],
                      tone: 'encourage',
                    })
                  } else if (kind === 'almost') {
                    say({
                      text:
                        stage === 'write'
                          ? pick(lang, 'اقتربت! انظر إلى الدليل لحظة، ثم جرّب مرة أخرى.', 'Almost! Look at the guide for a moment, then try again.')
                          : pick(lang, 'اقتربت! أكمل على النقاط المضيئة بهدوء.', 'Almost! Follow the glowing dots to finish.'),
                      icons: ['hand', 'sparkles'],
                      tone: 'encourage',
                    })
                  }
                }}
              />
            )}

            {tab === 'song' && (
              <LetterSong
                letter={letter}
                lang={lang}
                say={(text) => say({ text, icons: ['ear', 'sparkles'], tone: 'warm' })}
                onDraw={() => {
                  sfx('tap')
                  setTab('trace')
                }}
              />
            )}

            {tab === 'forms' && (
              <div className="flex flex-col gap-3">
                <p className="text-center text-xs leading-relaxed text-inkSoft">
                  {L('الحرف الواحد يتغيّر شكله حسب موقعه في الكلمة. اضغط أي شكل لتسمعه.', 'A letter changes shape depending on where it is in a word. Tap any shape to hear it.')}
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {FORM_KEYS.map((form) => {
                    const nonConnecting = isNonConnecting(letter) && form.id !== 'isolated' && form.id !== 'final'
                    return (
                      <button
                        key={form.id}
                        type="button"
                        onClick={() => {
                          sfx('soft')
                          say({ text: L(`${form.label}: ${forms[form.id]}. حرف ${name}`, `${EN_NAMES[letter] || name}, ${form.hintEn.toLowerCase()}.`), icons: ['ear', 'eye'] })
                        }}
                        className="focus-ring flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-[1.6rem] border border-ink/[0.05] bg-paper/80 p-2 transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft"
                      >
                        <span className="font-display text-[3.4rem] font-semibold leading-none text-ink">{forms[form.id]}</span>
                        <span className="rounded-full bg-cream px-2.5 py-0.5 text-[10px] font-bold text-inkSoft">{pick(lang, form.label, form.labelEn)}</span>
                        <span className="text-[9px] text-inkFaint">{nonConnecting ? L('لا يتصل بما بعده', 'Does not join the next letter') : pick(lang, form.hint, form.hintEn)}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="text-center text-[11px] text-inkFaint">{L(`${dotsSentence(letter)} — النقاط لا تتغيّر مع الشكل.`, `${dotsSentenceEn(letter)}: the dots stay the same in every shape.`)}</p>
              </div>
            )}

            {tab === 'similar' && (
              <div className="flex flex-col items-center gap-3">
                <p className="max-w-md text-center text-xs leading-relaxed text-inkSoft">
                  {group.length > 1
                    ? L('هذه الحروف تشبه بعضها. النقاط هي المفتاح: عدّها وانظر إلى مكانها.', 'These letters look alike. The dots are the key: count them and see where they are.')
                    : L('هذا الحرف لا يشبه حرفاً آخر كثيراً. جرّب مجموعة الباء والتاء والثاء.', 'This letter does not look much like another. Try the group ب ت ث.')}
                </p>
                <div className={cn('grid w-full gap-3', group.length > 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2')}>
                  {group.map((item) => {
                    const active = item === letter
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => chooseLetter(item)}
                        className={cn(
                          'focus-ring flex min-h-[160px] flex-col items-center justify-center rounded-[2rem] border p-2 transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft',
                          active ? 'border-mintDeep/30 bg-mint/35 ring-4 ring-mintDeep/25' : 'border-ink/[0.05] bg-paper/80',
                        )}
                      >
                        <ConfusableDots letter={item} size="lg" />
                        <span className="mt-1 text-[11px] font-bold text-inkSoft">{pick(lang, getLetterName(item), EN_NAMES[item])}</span>
                        <span className="text-[9px] text-inkFaint">{pick(lang, dotsSentence(item), dotsSentenceEn(item))}</span>
                      </button>
                    )
                  })}
                </div>
                {group.length === 1 && (
                  <button
                    type="button"
                    onClick={() => chooseLetter('ب')}
                    className="focus-ring flex min-h-[64px] items-center gap-2 rounded-[1.3rem] bg-sky/50 px-4 text-sm font-bold text-inkSoft hover:bg-sky/70"
                  >
                    <Eye className="h-5 w-5" /> {L('جرّب ب ت ث', 'Try ب ت ث')}
                  </button>
                )}
                <p className="text-center text-[11px] text-inkFaint">{L('اضغط على أي حرف لسماع اسمه وفتح درسه.', 'Tap any letter to hear its name and open its lesson.')}</p>
              </div>
            )}
          </div>
        </section>
      </main>

      <p className="mt-4 text-center text-[11px] font-medium text-inkFaint">
        {L('خذ وقتك. الكتابة بإصبعك، بلا وقت ولا ضغط.', 'Take your time. Write with your finger, no timer, no pressure.')}
      </p>
    </div>
  )
}

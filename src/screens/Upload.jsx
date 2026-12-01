import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  Check,
  Ear,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Lock,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { analyzePdf } from '../services/contentAnalyzer'
import Illustration from '../components/art/Illustration'
import { cn } from '../lib/utils'

const PLAN_ICONS = { image: ImageIcon, audio: Ear, simplify: Wand2, syllables: BookOpen }

export default function Upload({ onBack, onOpenLesson }) {
  const { addUploadedLesson, say, sfx, progress } = useApp()
  const [phase, setPhase] = useState('idle')
  const [percent, setPercent] = useState(0)
  const [stepLabel, setStepLabel] = useState('')
  const [result, setResult] = useState(null)
  const inputRef = useRef(null)
  const alive = useRef(true)
  const savedRef = useRef(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (phase === 'idle') {
      say({ text: 'ارفع كتاباً أو قصة. سأحوّلها إلى درس قصير، بصور وأصوات ومقاطع.', icons: ['book', 'image'], tone: 'think' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const start = async (fileLike) => {
    if (phase === 'analyzing') return
    sfx('pop')
    setPhase('analyzing')
    setPercent(0)
    setStepLabel('نفتح الكتاب بهدوء...')
    savedRef.current = null
    const analysis = await analyzePdf(
      { name: fileLike.name || 'حكايات النحلة.pdf', size: fileLike.size || 420000 },
      (value, step) => {
        if (!alive.current) return
        setPercent(value)
        setStepLabel(step?.label || '')
      },
    )
    if (!alive.current) return
    setResult(analysis)
    setPhase('done')
    say({
      text: `جهّزت درساً من ${analysis.fileName}. فيه صور ومقاطع وجمل مبسطة. جاهز؟`,
      icons: ['sparkles', 'book'],
      tone: 'encourage',
    })
  }

  const pick = (event) => {
    const file = event.target.files?.[0]
    if (file) start(file)
    event.target.value = ''
  }

  const openLesson = () => {
    if (!result) return
    let stored = savedRef.current
    if (!stored) {
      stored = addUploadedLesson(result.lesson, result)
      savedRef.current = stored
    }
    sfx('chime')
    onOpenLesson?.(stored.id)
  }

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-4 pb-8 pt-4 sm:px-7">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="رجوع"
          onClick={onBack}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-sm hover:bg-paper"
        >
          <ArrowRight className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-2 rounded-full border border-ink/[0.05] bg-paper/70 px-4 py-2 text-xs font-medium text-inkSoft">
          <Lock className="h-3.5 w-3.5" />
          الملف يبقى على الجهاز في هذه التجربة
        </div>
        <span className="h-[72px] w-[72px]" aria-hidden="true" />
      </header>

      <div className="mt-4 flex flex-1 flex-col items-center justify-center">
        {phase === 'idle' && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-2xl"
            >
              <div className="mb-5 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.6rem] bg-sky/55 text-skyDeep">
                  <FileUp className="h-8 w-8" strokeWidth={1.7} />
                </span>
                <h1 className="mt-3 text-2xl font-bold text-ink">حوّل كتاباً إلى درس</h1>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-inkSoft">
                  ارفع PDF، وسيستخرج المحلل النص، ويبسّط الجمل الطويلة، ويضيف صوراً ومقاطع
                  صوتية. كل قرار يظهر في سجل الوكلاء.
                </p>
              </div>

              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  const file = event.dataTransfer.files?.[0]
                  if (file) start(file)
                }}
                className="focus-ring group flex min-h-[230px] w-full flex-col items-center justify-center gap-3 rounded-[2.4rem] border-2 border-dashed border-skyDeep/25 bg-paper/60 p-6 transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:border-skyDeep/40 hover:bg-paper/80"
              >
                <span className="relative flex h-20 w-20 items-center justify-center rounded-[1.6rem] bg-sky/45 text-skyDeep transition-transform duration-500 group-hover:-translate-y-1">
                  <FileText className="h-9 w-9" strokeWidth={1.6} />
                  <span className="absolute -bottom-1 -left-1 flex h-7 w-7 items-center justify-center rounded-full bg-mintDeep text-paper shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                </span>
                <span className="text-lg font-bold text-ink">اسحب ملف PDF هنا</span>
                <span className="text-xs text-inkSoft">أو اضغط لاختيار ملف — حتى 10 صفحات</span>
              </button>

              <div className="mt-4 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    sfx('tap')
                    start({ name: 'حكايات النحلة.pdf', size: 428000 })
                  }}
                  className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-mint/45 px-5 text-sm font-semibold text-ink hover:bg-mint/65"
                >
                  <Sparkles className="h-5 w-5 text-mintDeep" />
                  جرّب بملف تجريبي
                </button>
                <p className="text-center text-[11px] text-inkFaint">
                  تجربة أولية: لا يُرفع الملف فعلياً. في الإنتاج يُشفّر ويُحذف بعد التحليل.
                </p>
              </div>

              {(progress.uploadedLessons || []).length > 0 && (
                <div className="mt-6 rounded-[1.6rem] border border-ink/[0.05] bg-cream/50 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-inkSoft">
                    <BookOpen className="h-3.5 w-3.5" /> دروس من كتبك
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {progress.uploadedLessons.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onOpenLesson?.(item.id)}
                        className="focus-ring flex shrink-0 items-center gap-2 rounded-[1.2rem] border border-ink/[0.05] bg-paper/80 px-3 py-2 text-xs font-semibold text-ink hover:bg-paper"
                      >
                        <Illustration name={item.visual?.key || 'book'} className="h-8 w-8" />
                        {item.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {phase === 'analyzing' && (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.45 }}
              className="w-full max-w-md text-center"
            >
              <div className="relative mx-auto flex h-40 w-40 items-center justify-center">
                <span
                  className="absolute inset-0 rounded-full"
                  style={{ background: `conic-gradient(#6D9E78 ${percent * 3.6}deg, #EFE5D4 0deg)` }}
                  aria-hidden="true"
                />
                <span className="absolute inset-[12px] flex flex-col items-center justify-center rounded-full bg-paper shadow-inner">
                  <span className="text-3xl font-bold tabular-nums text-ink">{percent}%</span>
                  <Loader2 className="mt-1 h-5 w-5 animate-spin text-mintDeep" />
                </span>
              </div>
              <h2 className="mt-5 text-xl font-bold text-ink">نبني درسك بهدوء</h2>
              <p className="mt-1 text-sm text-inkSoft" aria-live="polite">
                {stepLabel || 'نقرأ الصفحات...'}
              </p>
              <div className="mx-auto mt-4 flex max-w-xs flex-wrap justify-center gap-1.5">
                {['نص', 'جمل', 'صور', 'صوت', 'مقاطع', 'مسار'].map((label, index) => (
                  <span
                    key={label}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors duration-500',
                      percent >= (index + 1) * (100 / 6) ? 'bg-mint/60 text-mintDeep' : 'bg-cream text-inkFaint',
                    )}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {phase === 'done' && result && (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-3xl"
            >
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-[2rem] border border-ink/[0.05] bg-paper/85 shadow-soft">
                  <Illustration name={result.lesson.visual?.key || 'bee'} className="h-28 w-28" />
                  <span className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full bg-mintDeep text-paper shadow-sm">
                    <Check className="h-5 w-5" />
                  </span>
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-right">
                  <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-mintDeep sm:justify-start">
                    <Sparkles className="h-3.5 w-3.5" /> الدرس جاهز
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-ink">{result.lesson.title}</h2>
                  <p className="mt-1 text-sm text-inkSoft">{result.lesson.subtitle}</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-[11px] text-inkSoft sm:justify-start">
                    <span className="rounded-full bg-cream px-2.5 py-1">{result.fileName}</span>
                    <span className="rounded-full bg-cream px-2.5 py-1">{result.pages} صفحات</span>
                    <span className="rounded-full bg-cream px-2.5 py-1">{result.words} كلمة</span>
                    <span className="rounded-full bg-cream px-2.5 py-1">6 مراحل</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {result.plan.map((item) => {
                  const Icon = PLAN_ICONS[item.type] || Sparkles
                  return (
                    <div key={item.title} className="rounded-[1.5rem] border border-ink/[0.05] bg-paper/70 p-3">
                      <p className="flex items-center gap-2 text-xs font-bold text-ink">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cream text-inkSoft">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">{item.reason}</p>
                      {item.after && (
                        <p className="reading-text mt-2 rounded-xl bg-mint/25 px-2.5 py-1.5 text-xs text-ink">{item.after}</p>
                      )}
                      {item.words && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {item.words.map((word) => (
                            <span key={word.word} className="rounded-full bg-sky/35 px-2 py-0.5 text-[10px] font-medium text-inkSoft">
                              {word.word}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={openLesson}
                  className="focus-ring flex min-h-[72px] flex-1 items-center justify-center gap-2 rounded-[1.5rem] bg-mint/65 px-5 text-sm font-bold text-ink shadow-soft transition-transform duration-500 hover:-translate-y-0.5"
                >
                  <PlayCircle />
                  ابدأ الدرس الآن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhase('idle')
                    setResult(null)
                  }}
                  className="focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-[1.5rem] border border-ink/[0.06] bg-paper/80 px-5 text-sm font-semibold text-inkSoft hover:bg-paper"
                >
                  <X className="h-5 w-5" />
                  ملف آخر
                </button>
              </div>
            </motion.div>
          )}
      </div>

      <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={pick} aria-label="اختر ملف PDF" />
    </div>
  )
}

function PlayCircle() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/80">
      <svg viewBox="0 0 24 24" className="mr-0.5 h-4 w-4 text-mintDeep" fill="currentColor" aria-hidden="true">
        <path d="M8 5.5v13l11-6.5z" />
      </svg>
    </span>
  )
}

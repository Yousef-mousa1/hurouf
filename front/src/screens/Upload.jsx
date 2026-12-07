import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  FileText,
  FileUp,
  Lock,
  Sparkles,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { lectureFromText, splitPageTitle } from '../lib/splitLecture'
import { deleteLecture, normalizeLecture, saveLecture, useLectures } from '../data/lectures'
import PdfPagePicker from '../components/lecture/PdfPagePicker'
import LecturePlayer from '../components/lecture/LecturePlayer'
import LectureVideoPanel from '../components/lecture/LectureVideoPanel'
import { deleteLectureVideo } from '../data/lectureVideos'
import { primeVideoAudio } from '../lib/lectureVideo'
import { pick as pickLang, useI18n } from '../i18n/useI18n'
import Illustration from '../components/art/Illustration'

export default function Upload({ onBack, onOpenLesson }) {
  const { say, sfx, progress, stopSpeaking, character } = useApp()
  const [phase, setPhase] = useState('idle')
  const [file, setFile] = useState(null)
  const inputRef = useRef(null)
  const alive = useRef(true)
  const { lang } = useI18n()
  const L = (ar, en) => pickLang(lang, ar, en)
  const selectedSpeaker = character.voice.source === 'mentor' ? character.id : undefined
  const lectures = useLectures()
  const [lecture, setLecture] = useState(null) // the lecture being viewed
  const [lessonId, setLessonId] = useState(null)
  const [problem, setProblem] = useState('')
  const [freshId, setFreshId] = useState(null) // a lecture just made: its video starts by itself

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (phase === 'idle') {
      say({ text: L('ارفع كتاباً أو قصة. سأحوّلها إلى درس قصير، بصور وأصوات ومقاطع.', 'Upload a book or a story. I will turn it into short lessons, with pictures, sounds and syllables.'), icons: ['book', 'image'], tone: 'think' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const start = (selected) => {
    setProblem('')
    if (!/\.pdf$/i.test(selected.name) && selected.type !== 'application/pdf') {
      setProblem(L('اختار ملف PDF.', 'Choose a PDF file.'))
      return
    }
    if (selected.size > 30 * 1024 * 1024) {
      setProblem(L('اختار PDF أصغر من 30 ميجا.', 'Choose a PDF smaller than 30 MB.'))
      return
    }
    sfx('pop')
    stopSpeaking()
    setFile(selected)
    setPhase('page')
  }

  const choosePage = (page) => {
    primeVideoAudio()
    // Single line breaks in scan text are often just the edges of the printed column.
    // A short first line without end punctuation is the page's heading, not part of sentence 1.
    const { title, body } = splitPageTitle(page.text)
    const text = page.ocr ? body.replace(/(?<=[^\n])\n(?=[^\n])/g, ' ') : body
    const raw = lectureFromText(text, file.name)
    const make = normalizeLecture(title ? { ...raw, title } : raw, file.name)
    if (!make.lessons.length) {
      setProblem(L('مفيش جمل كفاية لعمل الدرس من الصفحة دي.', 'This page does not contain enough text to make the lesson.'))
      return
    }
    const saved = { ...make, onDevice: true, sourcePage: { number: page.number, count: page.count, image: page.image }, narrator: selectedSpeaker || (/\p{Script=Arabic}/u.test(make.lessons.flatMap((l) => l.slides.map((x) => x.text)).join(' ')) ? 'adam' : 'nora') }
    saveLecture(saved)
    setFreshId(saved.id)
    setLecture(saved)
    setFile(null)
    setProblem('')
    setPhase('lecture')
  }

  const pick = (event) => {
    const selected = event.target.files?.[0]
    if (selected) start(selected)
    event.target.value = ''
  }

  const openSample = async () => {
    setProblem('')
    try {
      const response = await fetch('/reading-sample.pdf')
      if (!response.ok) throw new Error('sample unavailable')
      const sample = new File([await response.blob()], L('الحديقة والسماء.pdf', 'Garden-and-sky.pdf'), { type: 'application/pdf' })
      if (alive.current) start(sample)
    } catch {
      if (alive.current) setProblem(L('ملف التجربة مش متاح حاليًا.', 'The sample PDF is not available right now.'))
    }
  }

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-4 pb-8 pt-4 sm:px-7">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={L('رجوع', 'Back')}
          onClick={() => {
            if (lessonId) setLessonId(null)
            else if (phase === 'lecture') {
              setLecture(null)
              setPhase('idle')
            } else if (phase === 'page') {
              setFile(null)
              setPhase('idle')
            } else onBack?.()
          }}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-sm hover:bg-paper"
        >
          <ArrowRight className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-2 rounded-full border border-ink/[0.05] bg-paper/70 px-4 py-2 text-xs font-medium text-inkSoft">
          <Lock className="h-3.5 w-3.5" />
          {lecture?.sourcePage
            ? L('الصفحة ' + lecture.sourcePage.number + ' من ' + lecture.sourcePage.count, 'Page ' + lecture.sourcePage.number + ' of ' + lecture.sourcePage.count)
            : lecture
            ? lecture.onDevice
              ? L('الكتاب اتقسّم على الجهاز، ومفيش حاجة اتبعتت', 'The book was split on this device; nothing was sent')
              : L('المحتوى أُرسل للتقسيم بلا أسماء، والدروس محفوظة على الجهاز', 'The content was sent to be split, without names; lessons stay on this device')
            : L('الملف لا يُحفظ، والدروس تبقى على الجهاز', 'The file is not kept; lessons stay on this device')}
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
                <h1 className="mt-3 text-2xl font-bold text-ink">{L('حوّل صفحة من كتابك لدرس', 'Turn a page into a lesson')}</h1>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-inkSoft">
                  {L('ارفع PDF واختار صفحة عشان تتحوّل لفيديو قصير بصوت الرفيق.', 'Upload a PDF and pick a page for a short narrated video.')}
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
                <span className="text-lg font-bold text-ink">{L('اسحب ملف PDF هنا', 'Drop a PDF here')}</span>
                <span className="text-xs text-inkSoft">{L('أو اضغط لاختيار ملف حتى 30 ميجا', 'Or tap to choose a file up to 30 MB')}</span>
              </button>

              {problem && (
                <p role="status" className="mt-3 rounded-[1.2rem] bg-sky/35 px-4 py-2.5 text-center text-sm font-semibold text-ink">
                  {problem}
                </p>
              )}

              {lectures.length > 0 && (
                <div className="mt-4 rounded-[1.6rem] border border-ink/[0.05] bg-paper/70 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-inkSoft">
                    <BookOpen className="h-3.5 w-3.5" /> {L('كتبي المحوّلة إلى دروس', 'My books as lessons')}
                  </p>
                  <div className="flex flex-col gap-2">
                    {lectures.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            sfx('tap')
                            setLecture(item)
                            setPhase('lecture')
                          }}
                          className="focus-ring flex min-h-[72px] flex-1 items-center gap-3 rounded-[1.3rem] bg-cream/70 px-4 text-start text-sm font-bold text-ink hover:bg-cream"
                        >
                          <BookOpen className="h-5 w-5 text-skyDeep" />
                          <span className="min-w-0 flex-1 truncate">{item.title}</span>
                          <span className="text-[11px] font-medium text-inkSoft">{L(item.lessons.length === 1 ? 'درس واحد' : item.lessons.length === 2 ? 'درسان' : `${item.lessons.length} دروس`, `${item.lessons.length} lesson${item.lessons.length === 1 ? '' : 's'}`)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.confirm(L('حذف هذا الكتاب من الجهاز؟', 'Remove this book from the device?')) && (deleteLecture(item.id), deleteLectureVideo(item.id))}
                          aria-label={L(`حذف ${item.title}`, `Remove ${item.title}`)}
                          className="focus-ring flex h-[72px] w-[56px] items-center justify-center rounded-[1.3rem] text-inkFaint hover:bg-cream"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={openSample}
                  className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-mint/45 px-5 text-sm font-semibold text-ink hover:bg-mint/65"
                >
                  <Sparkles className="h-5 w-5 text-mintDeep" />
                  {L('جرّب بملف PDF حقيقي', 'Try a real sample PDF')}
                </button>

              </div>

              {(progress.uploadedLessons || []).length > 0 && (
                <div className="mt-6 rounded-[1.6rem] border border-ink/[0.05] bg-cream/50 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-inkSoft">
                    <BookOpen className="h-3.5 w-3.5" /> {L('دروس من كتبك', 'Lessons from your books')}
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

          {phase === 'page' && file && (
            <>
              <PdfPagePicker file={file} lang={lang} selectedSpeaker={selectedSpeaker} onChoose={choosePage} />
              {problem && <p role="alert" className="mt-3 text-sm text-inkSoft">{problem}</p>}
            </>
          )}

          {phase === 'lecture' && lecture && (
            <div className="w-full">
              {lessonId ? (
                <LecturePlayer
                  key={`${lessonId}:${selectedSpeaker || ''}`}
                  lecture={lecture}
                  lesson={lecture.lessons.find((l) => l.id === lessonId)}
                  lang={lang}
                  onExit={() => setLessonId(null)}
                />
              ) : (
                <div className="flex flex-col gap-3">
                  <h2 className="text-center text-2xl font-bold text-ink">{lecture.title}</h2>
                  <LectureVideoPanel key={`${lecture.id}:${selectedSpeaker || ''}`} lecture={lecture} lang={lang} selectedSpeaker={selectedSpeaker} autoStart={freshId === lecture.id} />
                  <p className="text-center text-xs text-inkSoft">{L('اختار درس عشان تتدرّب على قراءة الشرائح.', 'Choose a lesson to practice reading its slides.')}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {lecture.lessons.map((lesson, i) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          sfx('tap')
                          setLessonId(lesson.id)
                        }}
                        className="focus-ring flex min-h-[96px] items-center gap-3 rounded-[1.8rem] border border-ink/[0.05] bg-paper/85 p-4 text-start shadow-soft hover:bg-paper"
                      >
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-sun/45 text-3xl">{lesson.emoji || i + 1}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-base font-bold text-ink">{lesson.title}</span>
                          <span className="block text-xs text-inkSoft">{L(`${lesson.slides.length} شرائح`, `${lesson.slides.length} slides`)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLecture(null)
                      setPhase('idle')
                    }}
                    className="focus-ring mx-auto min-h-[72px] rounded-[1.4rem] bg-cream px-6 text-sm font-bold text-inkSoft"
                  >
                    {L('كتاب آخر', 'Another book')}
                  </button>
                </div>
              )}
            </div>
          )}

      </div>

      <input ref={inputRef} type="file" accept="application/pdf" className="hidden" onChange={pick} aria-label={L('اختر ملف PDF', 'Choose a PDF file')} />
    </div>
  )
}

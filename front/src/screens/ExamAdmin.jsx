import { useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Copy, Download, FilePlus2, Pencil, Plus, Trash2, Upload, Volume2 } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useI18n } from '../i18n/useI18n'
import {
  deleteExam,
  exportExam,
  importExam,
  isReadyQuestion,
  QUESTION_TYPES,
  newExam,
  newQuestion,
  saveExam,
  useCustomExams,
} from '../data/customExams'
import { parseExamFile } from '../data/examFiles'
import { cn } from '../lib/utils'

const COPY = {
  ar: {
    title: 'إدارة الامتحانات',
    subtitle: 'اكتب امتحانًا للطفل. كل سؤال وكل إجابة بيتقروا بصوت عالي بزرار السماعة.',
    back: 'رجوع',
    newExam: 'امتحان جديد',
    import: 'استورد ملف',
    empty: 'لسه مفيش امتحانات. اعمل أول امتحان.',
    questions: (n) => `${n} سؤال`,
    edit: 'تعديل',
    delete: 'حذف',
    confirmDelete: 'متأكد إنك عايز تحذف الامتحان ده؟',
    export: 'تصدير',
    duplicate: 'نسخة',
    examTitle: 'اسم الامتحان',
    examTitlePh: 'مثلًا: الحروف ب ت ث',
    question: (n) => `سؤال ${n}`,
    prompt: 'نص السؤال (بيتقرا للطفل)',
    promptPh: 'مثلًا: أنهي حرف بيبدأ بيه «بطة»؟',
    emoji: 'صورة (إيموجي)',
    answer: (n) => `إجابة ${n}`,
    correct: 'الصح',
    addAnswer: 'زوّد إجابة',
    addQuestion: 'زوّد سؤال',
    removeQuestion: 'احذف السؤال',
    listen: 'اسمع',
    save: 'احفظ',
    saved: 'اتحفظ',
    cancel: 'إلغاء',
    notReady: 'السؤال محتاج نص، وإجابتين على الأقل، واختيار الإجابة الصح.',
    readyCount: (r, t) => `${r} من ${t} أسئلة جاهزة`,
    badFile: 'الملف ده مش امتحان من Beyond Letters.',
    imported: 'اتستورد',
    type: 'نوع السؤال',
    types: { choice: 'اختيار', truefalse: 'صح وخطأ', listen: 'اسمع واختار', write: 'اكتب الحرف' },
    letter: 'الحرف اللي يكتبه الطفل',
    writeHint: 'الطفل بيكتب الحرف بصباعه على لوح التتبّع.',
  },
  en: {
    title: 'Manage exams',
    subtitle: 'Write an exam for the child. Every question and answer is read aloud with a speaker button.',
    back: 'Back',
    newExam: 'New exam',
    import: 'Import file',
    empty: 'No exams yet. Make the first one.',
    questions: (n) => `${n} questions`,
    edit: 'Edit',
    delete: 'Delete',
    confirmDelete: 'Delete this exam?',
    export: 'Export',
    duplicate: 'Copy',
    examTitle: 'Exam name',
    examTitlePh: 'e.g. Letters B, T, Th',
    question: (n) => `Question ${n}`,
    prompt: 'Question text (read to the child)',
    promptPh: 'e.g. Which letter does “duck” start with?',
    emoji: 'Picture (emoji)',
    answer: (n) => `Answer ${n}`,
    correct: 'Right',
    addAnswer: 'Add answer',
    addQuestion: 'Add question',
    removeQuestion: 'Remove question',
    listen: 'Listen',
    save: 'Save',
    saved: 'Saved',
    cancel: 'Cancel',
    notReady: 'A question needs text, at least two answers, and the right answer chosen.',
    readyCount: (r, t) => `${r} of ${t} questions ready`,
    badFile: 'This file is not a Beyond Letters exam.',
    imported: 'Imported',
    type: 'Question type',
    types: { choice: 'Choice', truefalse: 'True / false', listen: 'Listen & choose', write: 'Write the letter' },
    letter: 'Letter the child writes',
    writeHint: 'The child writes the letter with a finger on the tracing board.',
  },
}

const input =
  // No width here: cn() does not merge classes, so each field sets its own (w-full, flex-1, w-14…).
  'focus-ring min-w-0 rounded-[1rem] border border-ink/10 bg-paper/90 px-3 py-2.5 text-sm text-ink placeholder:text-inkFaint'
const pill =
  'focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors disabled:opacity-50'

function SpeakButton({ text, label, onSpeak }) {
  return (
    <button
      type="button"
      disabled={!text?.trim()}
      onClick={() => onSpeak(text)}
      aria-label={`${label}: ${text || ''}`}
      className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky/50 text-inkSoft disabled:opacity-40"
    >
      <Volume2 className="h-4 w-4" />
    </button>
  )
}

export function Editor({ initial, c, onSpeak, onDone }) {
  const [exam, setExam] = useState(initial)
  const ready = exam.questions.filter(isReadyQuestion).length

  const patchQuestion = (id, patch) =>
    setExam((prev) => ({ ...prev, questions: prev.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) }))

  const patchOption = (qid, oid, patch) =>
    setExam((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === qid ? { ...q, options: q.options.map((o) => (o.id === oid ? { ...o, ...patch } : o)) } : q,
      ),
    }))

  const addOption = (qid) =>
    setExam((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === qid && q.options.length < 4
          ? { ...q, options: [...q.options, { id: `o_${Math.random().toString(36).slice(2, 9)}`, label: '', emoji: '' }] }
          : q,
      ),
    }))

  const removeOption = (qid, oid) =>
    setExam((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== qid || q.options.length <= 2) return q
        const options = q.options.filter((o) => o.id !== oid)
        return { ...q, options, correctId: q.correctId === oid ? options[0].id : q.correctId }
      }),
    }))

  return (
    <div className="space-y-4">
      <label className="block rounded-[1.8rem] border border-ink/[0.06] bg-paper/85 p-4 shadow-soft">
        <span className="text-sm font-bold text-ink">{c.examTitle}</span>
        <input
          value={exam.title}
          onChange={(e) => setExam((prev) => ({ ...prev, title: e.target.value }))}
          placeholder={c.examTitlePh}
          maxLength={120}
          className={cn(input, 'mt-2 w-full text-base')}
        />
      </label>

      {exam.questions.map((question, qIndex) => {
        const okay = isReadyQuestion(question)
        return (
          <section key={question.id} className="rounded-[1.8rem] border border-ink/[0.06] bg-paper/85 p-4 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <span className={cn('flex h-7 w-7 items-center justify-center rounded-full text-xs', okay ? 'bg-mint text-mintDeep' : 'bg-cream text-inkSoft')}>
                  {okay ? <Check className="h-3.5 w-3.5" /> : qIndex + 1}
                </span>
                {c.question(qIndex + 1)}
              </h3>
              {exam.questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setExam((prev) => ({ ...prev, questions: prev.questions.filter((q) => q.id !== question.id) }))}
                  className={cn(pill, 'bg-cream text-inkSoft')}
                  aria-label={`${c.removeQuestion} ${qIndex + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{c.removeQuestion}</span>
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={c.type}>
              {QUESTION_TYPES.map((type) => {
                const on = (question.type || 'choice') === type
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (on) return
                      const fresh = newQuestion(type)
                      const keep = type !== 'write' && type !== 'truefalse' && question.type !== 'truefalse' && question.options?.length
                      patchQuestion(question.id, {
                        type,
                        options: keep ? question.options : fresh.options,
                        correctId: keep ? question.correctId : fresh.correctId,
                        letter: type === 'write' ? question.letter || '' : undefined,
                      })
                    }}
                    className={cn(pill, on ? 'bg-teal/60 text-ink' : 'bg-cream text-inkSoft')}
                  >
                    {c.types[type]}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 flex items-start gap-2">
              <input
                value={question.emoji}
                onChange={(e) => patchQuestion(question.id, { emoji: e.target.value.slice(0, 8) })}
                placeholder="🦆"
                aria-label={c.emoji}
                className={cn(input, 'w-14 shrink-0 text-center text-xl')}
              />
              <textarea
                value={question.prompt}
                onChange={(e) => patchQuestion(question.id, { prompt: e.target.value })}
                placeholder={c.promptPh}
                aria-label={c.prompt}
                rows={2}
                maxLength={300}
                className={cn(input, 'flex-1 resize-none')}
              />
              <SpeakButton text={question.prompt} label={c.listen} onSpeak={onSpeak} />
            </div>

            {question.type === 'write' && (
              <label className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-ink">{c.letter}</span>
                <input
                  value={question.letter || ''}
                  onChange={(e) => patchQuestion(question.id, { letter: e.target.value.trim().slice(-1) })}
                  placeholder="ب"
                  maxLength={2}
                  className={cn(input, 'w-16 text-center font-display text-2xl')}
                />
                <span className="text-[11px] text-inkFaint">{c.writeHint}</span>
              </label>
            )}

            <div className="mt-3 space-y-2" role="radiogroup" aria-label={c.correct} hidden={question.type === 'write'}>
              {question.options.map((option, oIndex) => {
                const right = question.correctId === option.id
                return (
                  <div key={option.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={right}
                      onClick={() => patchQuestion(question.id, { correctId: option.id })}
                      title={c.correct}
                      className={cn(
                        'focus-ring flex h-11 shrink-0 items-center gap-1 rounded-full px-3 text-[11px] font-bold',
                        right ? 'bg-mint text-mintDeep' : 'bg-cream text-inkFaint',
                      )}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{c.correct}</span>
                    </button>
                    <input
                      value={option.emoji}
                      onChange={(e) => patchOption(question.id, option.id, { emoji: e.target.value.slice(0, 8) })}
                      placeholder="🙂"
                      aria-label={`${c.emoji} ${oIndex + 1}`}
                      className={cn(input, 'w-12 shrink-0 px-1 text-center text-lg')}
                    />
                    <input
                      value={option.label}
                      onChange={(e) => patchOption(question.id, option.id, { label: e.target.value })}
                      placeholder={c.answer(oIndex + 1)}
                      aria-label={c.answer(oIndex + 1)}
                      maxLength={120}
                      className={cn(input, 'flex-1')}
                    />
                    <SpeakButton text={option.label} label={c.listen} onSpeak={onSpeak} />
                    {question.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(question.id, option.id)}
                        aria-label={`${c.delete} ${c.answer(oIndex + 1)}`}
                        className="focus-ring flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-inkFaint hover:bg-cream"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {question.type !== 'write' && question.type !== 'truefalse' && question.options.length < 4 && (
                <button type="button" onClick={() => addOption(question.id)} className={cn(pill, 'bg-cream text-inkSoft')}>
                  <Plus className="h-3.5 w-3.5" /> {c.addAnswer}
                </button>
              )}
              {!okay && <span className="text-[11px] text-inkFaint">{c.notReady}</span>}
            </div>
          </section>
        )
      })}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-2 rounded-[1.6rem] border border-ink/[0.06] bg-paper/95 p-3 shadow-lift">
        <button
          type="button"
          onClick={() => setExam((prev) => ({ ...prev, questions: [...prev.questions, newQuestion()] }))}
          className={cn(pill, 'bg-cream text-inkSoft')}
        >
          <Plus className="h-4 w-4" /> {c.addQuestion}
        </button>
        <span className="text-[11px] font-semibold text-inkSoft">{c.readyCount(ready, exam.questions.length)}</span>
        <span className="flex-1" />
        <button type="button" onClick={() => onDone(null)} className={cn(pill, 'bg-cream text-inkSoft')}>
          {c.cancel}
        </button>
        <button
          type="button"
          disabled={!exam.title.trim() || !ready}
          onClick={() => onDone(saveExam({ ...exam, title: exam.title.trim() }))}
          className={cn(pill, 'bg-tealDeep px-6 text-paper')}
        >
          <Check className="h-4 w-4" /> {c.save}
        </button>
      </div>
    </div>
  )
}

export { COPY as EXAM_COPY }

export default function ExamAdmin({ onBack, embedded = false }) {
  const { say, sfx, logDecision } = useApp()
  const { lang } = useI18n()
  const c = COPY[lang] || COPY.ar
  const exams = useCustomExams()
  const [editing, setEditing] = useState(null)
  const [notice, setNotice] = useState(null)
  const fileRef = useRef(null)

  const sorted = useMemo(() => [...exams].sort((a, b) => b.updatedAt - a.updatedAt), [exams])

  const speak = (text) => {
    if (!text?.trim()) return
    say({ text: text.trim(), icons: ['ear'] })
  }

  const download = (exam) => {
    const blob = new Blob([exportExam(exam)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${exam.title || 'exam'}.hurouf.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const onImport = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      // The simple JSON from the template ({ question, answers, correct }) goes through the
      // file reader; a file exported from the app keeps its own ids.
      const data = JSON.parse(text)
      const simple = ((data?.exam || data)?.questions || []).some((q) => q && ('question' in q || 'answers' in q || 'correct' in q))
      let exam
      if (simple) {
        const { problems: _problems, ...parsed } = parseExamFile(file.name, text)
        if (!parsed.questions.length) throw new Error('bad-file')
        exam = saveExam(parsed)
      } else exam = importExam(text)
      setNotice(`${c.imported}: ${exam.title}`)
      sfx('chime')
    } catch {
      setNotice(c.badFile)
    }
  }

  return (
    <div className={cn('relative mx-auto flex w-full max-w-3xl flex-col gap-4', embedded ? 'pb-6' : 'min-h-[100svh] px-3 pb-16 pt-3 sm:px-6')}>
      <header className={cn('flex items-center gap-3', embedded && !editing && 'hidden')}>
        <button
          type="button"
          aria-label={c.back}
          onClick={() => (editing ? setEditing(null) : onBack?.())}
          className="focus-ring flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-soft hover:bg-paper"
        >
          <ArrowRight className="h-6 w-6 ltr:rotate-180" />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">{c.title}</h1>
          <p className="mt-0.5 text-xs text-inkSoft sm:text-sm">{c.subtitle}</p>
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded-[1.2rem] bg-sky/30 px-4 py-2.5 text-sm font-semibold text-ink">
          {notice}
        </p>
      )}

      {editing ? (
        <Editor
          key={editing.id}
          initial={editing}
          c={c}
          onSpeak={speak}
          onDone={(saved) => {
            if (saved) {
              setNotice(`${c.saved}: ${saved.title}`)
              logDecision('planner', lang === 'en' ? `A new exam is ready: "${saved.title}".` : `امتحان جديد جاهز: «${saved.title}».`, { source: 'exam-admin' })
              sfx('chime')
            }
            setEditing(null)
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEditing(newExam())} className={cn(pill, 'min-h-[52px] bg-tealDeep px-5 text-sm text-paper')}>
              <FilePlus2 className="h-5 w-5" /> {c.newExam}
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className={cn(pill, 'min-h-[52px] bg-paper px-5 text-sm text-inkSoft shadow-soft')}>
              <Upload className="h-4 w-4" /> {c.import}
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={onImport} />
          </div>

          {!sorted.length && <p className="rounded-[1.6rem] bg-paper/70 p-6 text-center text-sm text-inkSoft">{c.empty}</p>}

          <ul className="space-y-2.5">
            {sorted.map((exam) => (
              <li key={exam.id} className="flex flex-wrap items-center gap-2 rounded-[1.6rem] border border-ink/[0.06] bg-paper/85 p-3 shadow-soft">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{exam.title}</p>
                  <p className="text-[11px] text-inkSoft">{c.questions(exam.questions.filter(isReadyQuestion).length)}</p>
                </div>
                <button type="button" onClick={() => setEditing(exam)} className={cn(pill, 'bg-cream text-inkSoft')}>
                  <Pencil className="h-3.5 w-3.5" /> {c.edit}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...exam, id: newExam().id, title: `${exam.title} (2)` })}
                  className={cn(pill, 'bg-cream text-inkSoft')}
                >
                  <Copy className="h-3.5 w-3.5" /> {c.duplicate}
                </button>
                <button type="button" onClick={() => download(exam)} className={cn(pill, 'bg-cream text-inkSoft')}>
                  <Download className="h-3.5 w-3.5" /> {c.export}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(c.confirmDelete)) deleteExam(exam.id)
                  }}
                  className={cn(pill, 'bg-coral/30 text-ink')}
                  aria-label={`${c.delete} ${exam.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

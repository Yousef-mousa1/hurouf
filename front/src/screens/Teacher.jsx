import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, BarChart3, Download, FileUp, KeyRound, ListChecks, Loader2, Lock, Sparkles, Trash2, UserPlus, Users } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { pick, useI18n } from '../i18n/useI18n'
import ExamAdmin, { EXAM_COPY, Editor } from './ExamAdmin'
import FocusResults from '../components/ui/FocusResults'
import { getLocalExams, isReadyQuestion, useCustomExams } from '../data/customExams'
import { CSV_TEMPLATE, JSON_TEMPLATE, parseExamFile } from '../data/examFiles'
import { attemptsCsv, downloadText, listLocalAttempts, questionStats, useAttempts } from '../data/examResults'
import { addStudent, getLocalStudents, removeStudent, setActiveExam, setActiveStudent, toggleAssignment, useStudents } from '../data/students'
import { cn } from '../lib/utils'
import { createStudentCredentials } from '../data/accounts'
import { updateWorkspace, useWorkspace } from '../data/teacherWorkspace'
import ThemeToggle from '../components/ui/ThemeToggle'
import { extractPdfText, fileToBase64 } from '../lib/pdfText'

const PIN_KEY = 'hurouf.teacherPin.v1'
const UNLOCK_KEY = 'hurouf.teacherUnlocked'

async function hashPin(pin) {
  const bytes = new TextEncoder().encode(`hurouf:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const pill =
  'focus-ring inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors disabled:opacity-50'
const field = 'focus-ring w-full min-w-0 rounded-[1rem] border border-ink/10 bg-paper/90 px-3 py-2.5 text-sm text-ink placeholder:text-inkFaint'

/** A simple local PIN (4–8 digits). It keeps children out of the teacher pages; it is not a login. */
function PinGate({ lang, onOpen }) {
  const L = (ar, en) => pick(lang, ar, en)
  const [stored, setStored] = useState(() => localStorage.getItem(PIN_KEY))
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [note, setNote] = useState('')
  const holdTimer = useRef(null)

  const submit = async (event) => {
    event.preventDefault()
    if (!/^\d{4,8}$/.test(pin)) return setNote(L('الرقم السري من 4 إلى 8 أرقام.', 'The PIN is 4 to 8 digits.'))
    if (!stored) {
      if (pin !== again) return setNote(L('الرقمين مش زي بعض.', 'The two PINs do not match.'))
      const hash = await hashPin(pin)
      localStorage.setItem(PIN_KEY, hash)
      setStored(hash)
      sessionStorage.setItem(UNLOCK_KEY, '1')
      return onOpen()
    }
    if ((await hashPin(pin)) === stored) {
      sessionStorage.setItem(UNLOCK_KEY, '1')
      onOpen()
    } else {
      setPin('')
      setNote(L('الرقم مش مظبوط. جرّب تاني.', 'That PIN is not right. Try again.'))
    }
  }

  // Forgot the PIN: hold the button for 3 seconds to set a new one (children rarely hold that long).
  const startHold = () => {
    holdTimer.current = setTimeout(() => {
      localStorage.removeItem(PIN_KEY)
      setStored(null)
      setPin('')
      setNote(L('اختار رقم سري جديد.', 'Choose a new PIN.'))
    }, 3000)
  }
  const stopHold = () => clearTimeout(holdTimer.current)

  return (
    <form onSubmit={submit} className="soft-panel mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 p-6 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.6rem] bg-teal/40 text-tealDeep">
        <Lock className="h-8 w-8" />
      </span>
      <h1 className="text-xl font-bold text-ink">{L('لوحة المعلم', 'Teacher dashboard')}</h1>
      <p className="text-xs text-inkSoft">
        {stored ? L('اكتب الرقم السري.', 'Enter the PIN.') : L('أول مرة: اختار رقم سري للوحة المعلم (على الجهاز ده بس).', 'First time: choose a PIN for the teacher pages (this device only).')}
      </p>
      <input
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
        inputMode="numeric"
        type="password"
        autoComplete="off"
        aria-label={L('الرقم السري', 'PIN')}
        className={cn(field, 'text-center text-2xl tracking-[0.5em]')}
      />
      {!stored && (
        <input
          value={again}
          onChange={(e) => setAgain(e.target.value.replace(/\D/g, '').slice(0, 8))}
          inputMode="numeric"
          type="password"
          autoComplete="off"
          placeholder={L('اكتبه تاني', 'Type it again')}
          aria-label={L('تأكيد الرقم السري', 'Confirm PIN')}
          className={cn(field, 'text-center text-2xl tracking-[0.5em]')}
        />
      )}
      {note && <p className="text-xs font-semibold text-coralDeep" role="status">{note}</p>}
      <button type="submit" className="focus-ring min-h-[56px] rounded-[1.3rem] bg-tealDeep text-sm font-bold text-paper">
        {stored ? L('افتح', 'Open') : L('احفظ وافتح', 'Save and open')}
      </button>
      {stored && (
        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          className="focus-ring min-h-[44px] rounded-full text-[11px] text-inkFaint"
        >
          {L('نسيت الرقم؟ اضغط مطوّلًا 3 ثواني', 'Forgot it? Press and hold for 3 seconds')}
        </button>
      )}
    </form>
  )
}

function UploadTab({ lang, onSaved }) {
  const { say } = useApp()
  const L = (ar, en) => pick(lang, ar, en)
  const c = EXAM_COPY[lang] || EXAM_COPY.ar
  const students = useStudents()
  const [draft, setDraft] = useState(null)
  const [problems, setProblems] = useState([])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const fileRef = useRef(null)

  const fromAi = async (file) => {
    setBusy(true)
    setNote(L('بقرا الملف…', 'Reading the file…'))
    try {
      const body = { name: file.name, mime: file.type, names: students.students.map((s) => s.name) }
      // Text PDFs: send only the text (names removed on the server). Scanned PDFs and photos: the file.
      if (file.type === 'application/pdf') body.text = (await extractPdfText(file, 20)).text
      if (!body.text || body.text.trim().length < 20) {
        if (file.size > 10 * 1024 * 1024) throw new Error(L('الملف أكبر من 10 ميجا.', 'The file is larger than 10 MB.'))
        body.data = await fileToBase64(file)
        delete body.text
      }
      const response = await fetch('/api/exam-from-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const out = await response.json().catch(() => ({}))
      if (response.status === 503 && out.error === 'no provider key')
        throw new Error(L('قراءة PDF والصور محتاجة مفتاح Gemini أو Claude في .env.local.', 'Reading PDFs and photos needs a Gemini or Claude key in .env.local.'))
      if (!response.ok) throw new Error(out.error === 'empty' ? L('الملف فاضي.', 'The file is empty.') : out.error || `HTTP ${response.status}`)
      const parsed = parseExamFile(`${file.name}.json`, JSON.stringify(out.exam))
      if (!parsed.questions.length) throw new Error(L('ملقيتش أسئلة في الملف.', 'No questions found in the file.'))
      setProblems(parsed.problems)
      setDraft(parsed)
      setNote(L(`طلع ${parsed.questions.length} سؤال. راجعهم وصلّح قبل الحفظ.`, `${parsed.questions.length} questions found. Check and fix them before saving.`))
    } catch (error) {
      setNote(String(error.message || error))
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setDraft(null)
    setProblems([])
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      setNote(L('ملف Excel: من Excel اختار «حفظ باسم» ← CSV UTF-8، وارفع الـ CSV.', 'Excel file: in Excel choose Save As → CSV UTF-8, then upload the CSV.'))
      return
    }
    if (file.type === 'application/pdf' || file.type.startsWith('image/')) return fromAi(file)
    try {
      const parsed = parseExamFile(file.name, await file.text())
      setProblems(parsed.problems)
      setDraft(parsed)
      setNote(L(`اتقرا ${parsed.questions.length} سؤال.`, `${parsed.questions.length} questions read.`))
    } catch (error) {
      setNote(error.message === 'no-header' ? L('أول سطر لازم يكون عناوين الأعمدة (زي النموذج).', 'The first row must be the column headers (like the template).') : L('الملف ده مش مفهوم. استخدم النموذج.', 'Could not read this file. Use the template.'))
    }
  }

  if (draft) {
    return (
      <div className="space-y-3">
        {problems.length > 0 && (
          <ul className="rounded-[1.4rem] bg-sun/30 p-3 text-xs text-ink">
            {problems.map((p, i) => (
              <li key={i}>
                {L(`سطر ${p.row}: `, `Row ${p.row}: `)}
                {pick(lang, p.message.ar, p.message.en)}
              </li>
            ))}
          </ul>
        )}
        <Editor
          initial={draft}
          c={c}
          onSpeak={(text) => text?.trim() && say({ text: text.trim(), icons: ['ear'] })}
          onDone={(saved) => {
            setDraft(null)
            setProblems([])
            setNote(saved ? `${c.saved}: ${saved.title}` : '')
            if (saved) onSaved?.()
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        className="focus-ring flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-[2rem] border-2 border-dashed border-tealDeep/25 bg-paper/70 p-5"
      >
        {busy ? <Loader2 className="h-9 w-9 animate-spin text-tealDeep" /> : <FileUp className="h-9 w-9 text-tealDeep" />}
        <span className="text-base font-bold text-ink">{L('ارفع ملف امتحان', 'Upload an exam file')}</span>
        <span className="text-xs text-inkSoft">CSV · JSON · PDF · {L('صورة', 'photo')}</span>
      </button>
      <input ref={fileRef} type="file" accept=".csv,.json,.txt,.xlsx,.xls,application/pdf,image/*" className="sr-only" onChange={onFile} />
      {note && <p role="status" className="rounded-[1.2rem] bg-sky/30 px-4 py-2.5 text-sm font-semibold text-ink">{note}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => downloadText('hurouf-exam-template.csv', CSV_TEMPLATE)} className={cn(pill, 'bg-paper text-inkSoft shadow-soft')}>
          <Download className="h-4 w-4" /> {L('نموذج CSV (يفتح في Excel)', 'CSV template (opens in Excel)')}
        </button>
        <button type="button" onClick={() => downloadText('hurouf-exam-template.json', JSON_TEMPLATE, 'application/json')} className={cn(pill, 'bg-paper text-inkSoft shadow-soft')}>
          <Download className="h-4 w-4" /> {L('نموذج JSON', 'JSON template')}
        </button>
      </div>
      <div className="rounded-[1.4rem] bg-cream/70 p-3 text-[11px] leading-relaxed text-inkSoft">
        <p>
          {L(
            'الأعمدة: النوع (choice / truefalse / listen / write)، السؤال، صورة (إيموجي)، إجابة 1 لـ 4، والصح (رقم الإجابة، أو صح/خطأ، أو الحرف في سؤال الكتابة).',
            'Columns: type (choice / truefalse / listen / write), question, emoji, answer1–4, correct (answer number, true/false, or the letter for a write question).',
          )}
        </p>
        <p className="mt-1.5 flex items-start gap-1.5">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tealDeep" />
          {L(
            'PDF والصور بتتقري بـ Google Gemini (المجاني): نص الـ PDF بيتبعت بعد ما أسماء الطلاب تتشال منه، والصورة أو الـ PDF الممسوح ضوئيًا بيتبعت زي ما هو. ماترفعش ملف فيه بيانات شخصية.',
            'PDFs and photos are read by Google Gemini (free tier): a PDF’s text is sent with student names removed; a photo or scanned PDF is sent as it is. Do not upload files with personal details.',
          )}
        </p>
      </div>
    </div>
  )
}

function StudentCredentials({ student, lang }) {
  const L = (ar, en) => pick(lang, ar, en)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async event => {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      const result = await createStudentCredentials(student.id, username, password)
      if (result.username) {
        setPassword('')
        setNotice(L(`حساب الطالب جاهز باسم ${result.username}.`, `Student account ready: ${result.username}.`))
      } else {
        const message = {
          taken: L('اسم المستخدم موجود بالفعل.', 'That username is already taken.'),
          username: L('اسم المستخدم من ٣ إلى ٤٠ حرف أو رقم.', 'Use 3–40 letters or numbers for the username.'),
          short: L('كلمة السر لازم تكون ٨ خانات على الأقل.', 'Use a password of at least eight characters.'),
        }
        setNotice(message[result.error] || L('اتعذّر حفظ حساب الطالب.', 'Could not save the student account.'))
      }
    } finally { setBusy(false) }
  }
  return (
    <details className="mt-3 border-t border-ink/10 pt-3">
      <summary className="cursor-pointer rounded-lg px-2 py-2 text-sm font-bold">{L('حساب دخول الطالب', 'Student sign-in account')}</summary>
      <form onSubmit={save} className="mt-2 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-xs font-bold">{L('اسم مستخدم الطالب', 'Student username')}
          <input className={field} autoComplete="off" minLength={3} maxLength={40} required value={username} onChange={e => setUsername(e.target.value)} />
        </label>
        <label className="text-xs font-bold">{L('كلمة سر الطالب', 'Student password')}
          <input type="password" className={field} autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={busy} className={cn(pill, 'justify-center bg-teal text-ink sm:col-span-2')}>{L('احفظ حساب الطالب', 'Save student account')}</button>
        {notice && <p role="status" className="text-sm text-inkSoft sm:col-span-2">{notice}</p>}
      </form>
    </details>
  )
}

function importDeviceWorkspace() {
  const local = getLocalStudents()
  const combine = (cloud, device) => [...new Map([...device, ...cloud].map(item => [item.id, item])).values()]
  return updateWorkspace(data => ({
    roster: { students: combine(data.roster.students, local.students), activeId: data.roster.activeId || local.activeId },
    exams: combine(data.exams, getLocalExams()),
    attempts: combine(data.attempts, listLocalAttempts()).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 300),
  }))
}

function StudentsTab({ lang, cloud }) {
  const L = (ar, en) => pick(lang, ar, en)
  const { students, activeId } = useStudents()
  const exams = useCustomExams().filter((exam) => exam.questions.some(isReadyQuestion))
  const [name, setName] = useState('')

  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (addStudent(name)) setName('')
        }}
        className="flex min-w-0 flex-wrap gap-2 sm:flex-nowrap"
      >
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={L('اسم الطالب أو اسم مستعار', 'Student name or nickname')} className={field} />
        <button type="submit" disabled={!name.trim()} className={cn(pill, 'shrink-0 bg-tealDeep text-paper')}>
          <UserPlus className="h-4 w-4" /> {L('أضف', 'Add')}
        </button>
      </form>
      <p className="text-[11px] text-inkFaint">{cloud ? L('استخدم اسم أول أو اسم مستعار للطالب.', 'Use a first name or nickname.') : L('الأسماء بتتحفظ على الجهاز ده بس.', 'Names stay on this device only.')}</p>
      {!students.length && <p className="rounded-[1.4rem] bg-paper/70 p-5 text-center text-sm text-inkSoft">{L('لسه مفيش طلاب.', 'No students yet.')}</p>}
      {students.map((student) => (
        <section key={student.id} className="rounded-[1.6rem] border border-ink/[0.06] bg-paper/85 p-3 shadow-soft">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveStudent(student.id)}
              aria-pressed={activeId === student.id}
              className={cn(pill, activeId === student.id ? 'bg-mint text-mintDeep' : 'bg-cream text-inkSoft')}
            >
              {activeId === student.id ? L('الطالب الحالي على الجهاز', 'Current student on this device') : L('اجعله الحالي', 'Make current')}
            </button>
            <p className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{student.name}</p>
            <button
              type="button"
              onClick={() => window.confirm(L(`حذف ${student.name}؟`, `Remove ${student.name}?`)) && removeStudent(student.id)}
              aria-label={L(`حذف ${student.name}`, `Remove ${student.name}`)}
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-full text-inkFaint hover:bg-cream"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-[11px] font-semibold text-inkSoft">{L('الامتحانات المطلوبة (★ = يفتح أول ما الطالب يدخل الامتحان)', 'Assigned exams (★ = opens first when the student starts an exam)')}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {exams.map((exam) => {
              const on = student.examIds.includes(exam.id)
              const active = student.activeExamId === exam.id
              return (
                <span key={exam.id} className="inline-flex items-center gap-1">
                  <button type="button" onClick={() => toggleAssignment(student.id, exam.id)} aria-pressed={on} className={cn(pill, 'min-h-[44px]', on ? 'bg-teal/50 text-ink' : 'bg-cream text-inkFaint')}>
                    {exam.title}
                  </button>
                  {on && (
                    <button
                      type="button"
                      onClick={() => setActiveExam(student.id, exam.id)}
                      aria-pressed={active}
                      aria-label={L(`اجعل ${exam.title} الامتحان الحالي`, `Make ${exam.title} the active exam`)}
                      className={cn('focus-ring flex h-11 w-11 items-center justify-center rounded-full text-lg', active ? 'bg-sun text-sunDeep' : 'bg-cream text-inkFaint')}
                    >
                      ★
                    </button>
                  )}
                </span>
              )
            })}
            {!exams.length && <span className="text-[11px] text-inkFaint">{L('اعمل امتحان الأول.', 'Make an exam first.')}</span>}
          </div>
          {cloud && <StudentCredentials student={student} lang={lang} />}
        </section>
      ))}
    </div>
  )
}

function ResultsTab({ lang, cloud }) {
  const L = (ar, en) => pick(lang, ar, en)
  const { students } = useStudents()
  const [who, setWho] = useState('all')
  const all = useAttempts()
  const attempts = who === 'all' ? all : all.filter((a) => a.studentId === who)
  const stats = useMemo(() => questionStats(attempts), [attempts])
  const date = (iso) => new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short' })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select value={who} onChange={(e) => setWho(e.target.value)} className={cn(field, 'w-auto min-h-[48px]')} aria-label={L('الطالب', 'Student')}>
          <option value="all">{L('كل الطلاب', 'All students')}</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!attempts.length}
          onClick={() => downloadText(`hurouf-results-${new Date().toISOString().slice(0, 10)}.csv`, attemptsCsv(attempts))}
          className={cn(pill, 'bg-tealDeep text-paper')}
        >
          <Download className="h-4 w-4" /> {L('صدّر CSV', 'Export CSV')}
        </button>
      </div>

      <section className="rounded-[1.6rem] border border-ink/[0.06] bg-paper/85 p-3 shadow-soft">
        <h2 className="text-sm font-bold text-ink">{L('المحاولات', 'Attempts')}</h2>
        {!attempts.length ? (
          <p className="mt-2 text-xs text-inkSoft">{L('لسه مفيش نتايج.', 'No results yet.')}</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="results-table w-full text-xs text-inkSoft sm:min-w-[480px]" role="table">
              <thead className="text-inkFaint">
                <tr>
                  <th className="py-1 text-start">{L('الطالب', 'Student')}</th>
                  <th className="py-1 text-start">{L('الامتحان', 'Exam')}</th>
                  <th className="py-1">{L('التاريخ', 'Date')}</th>
                  <th className="py-1">{L('الدرجة', 'Score')}</th>
                  <th className="py-1">{L('الوقت', 'Time')}</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id} className="border-t border-ink/[0.05]">
                    <td data-label={L('الطالب', 'Student')} className="py-1.5 font-semibold text-ink">{a.studentName || '—'}</td>
                    <td data-label={L('الامتحان', 'Exam')} className="py-1.5">{a.examTitle}</td>
                    <td data-label={L('التاريخ', 'Date')} className="py-1.5 text-center">{date(a.at)}</td>
                    <td data-label={L('الدرجة', 'Score')} className="py-1.5 text-center tabular-nums">{a.correct} / {a.total}</td>
                    <td data-label={L('الوقت', 'Time')} className="py-1.5 text-center tabular-nums">{Math.round((a.seconds || 0) / 60)}:{String((a.seconds || 0) % 60).padStart(2, '0')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {stats.length > 0 && (
        <section className="rounded-[1.6rem] border border-ink/[0.06] bg-paper/85 p-3 shadow-soft">
          <h2 className="text-sm font-bold text-ink">{L('الأسئلة (الأصعب أولًا)', 'Questions (hardest first)')}</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="results-table w-full text-xs text-inkSoft sm:min-w-[480px]" role="table">
              <thead className="text-inkFaint">
                <tr>
                  <th className="py-1 text-start">{L('السؤال', 'Question')}</th>
                  <th className="py-1">{L('مرات', 'Answered')}</th>
                  <th className="py-1">{L('الدقة', 'Accuracy')}</th>
                  <th className="py-1">{L('متوسط الوقت', 'Avg time')}</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((row, i) => (
                  <tr key={i} className="border-t border-ink/[0.05]">
                    <td className="py-1.5 text-ink">
                      {row.prompt}
                      <span className="ms-1 text-[10px] text-inkFaint">· {row.examTitle}</span>
                    </td>
                    <td data-label={L('مرات', 'Answered')} className="py-1.5 text-center tabular-nums">{row.answered}</td>
                    <td data-label={L('الدقة', 'Accuracy')} className={cn('py-1.5 text-center font-bold tabular-nums', row.accuracy < 50 ? 'text-peachDeep' : 'text-mintDeep')}>{row.accuracy}%</td>
                    <td data-label={L('متوسط الوقت', 'Avg time')} className="py-1.5 text-center tabular-nums">{row.avgSeconds} {L('ث', 's')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!cloud && <FocusResults />}
    </div>
  )
}

const TABS = [
  { id: 'exams', Icon: ListChecks, ar: 'الامتحانات', en: 'Exams' },
  { id: 'upload', Icon: FileUp, ar: 'رفع ملف', en: 'Upload' },
  { id: 'students', Icon: Users, ar: 'الطلاب', en: 'Students' },
  { id: 'results', Icon: BarChart3, ar: 'النتائج', en: 'Results' },
]

/**
 * Write and assign exams, manage student accounts, and review or export results.
 * Signed-in cloud teachers use their own workspace. Device mode keeps its existing PIN.
 */
export default function Teacher({ onBack, tab = 'exams', onTab }) {
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [open, setOpen] = useState(() => sessionStorage.getItem(UNLOCK_KEY) === '1')
  const workspace = useWorkspace()
  const cloud = workspace.account?.role === 'teacher'
  const setTab = next => onTab?.(next)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [tab])

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col gap-4 px-3 pb-24 pt-3 sm:px-6 sm:pt-6">
      <header className="flex flex-wrap items-center gap-3 rounded-3xl border border-ink/10 bg-paper px-3 py-4 shadow-soft sm:px-5">
        <button
          type="button"
          aria-label={L('رجوع', 'Back')}
          onClick={onBack}
          className="focus-ring flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-soft hover:bg-paper"
        >
          <ArrowRight className="h-6 w-6 ltr:rotate-180" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">{L('لوحة المعلم', 'Teacher dashboard')}</h1>
          <p className="text-xs text-inkSoft">{cloud ? L('الطلاب والامتحانات والنتائج على حسابك.', 'Your students, exams, and results are saved to your account.') : L('الطلاب والامتحانات والنتائج على الجهاز ده.', 'Students, exams, and results stay on this device.')}</p>
        </div>
        <ThemeToggle />
        {open && !cloud && (
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(UNLOCK_KEY)
              setOpen(false)
            }}
            className={cn(pill, 'bg-cream text-inkSoft')}
          >
            <KeyRound className="h-4 w-4" /> {L('اقفل', 'Lock')}
          </button>
        )}
      </header>

      {!open && !cloud ? (
        <PinGate lang={lang} onOpen={() => setOpen(true)} />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <div className="min-w-0">
            <nav aria-label={L('أقسام لوحة المعلم', 'Teacher dashboard sections')} className="grid grid-cols-2 gap-2 rounded-3xl bg-paper/90 p-2 sm:grid-cols-4 lg:grid-cols-1" role="tablist">
              {TABS.map(({ id, Icon, ar, en }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    'focus-ring flex min-h-[54px] items-center justify-center gap-2 rounded-[1.1rem] lg:justify-start lg:px-4 border text-xs font-bold',
                    tab === id ? 'border-tealDeep/25 bg-teal/45 text-ink' : 'border-ink/[0.05] bg-paper/80 text-inkSoft',
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {pick(lang, ar, en)}
                </button>
              ))}
            </nav>
            {cloud && (
              <section className="mt-3 rounded-2xl bg-paper/90 p-3">
                <p role="status" className="text-xs text-inkSoft">{workspace.status === 'saving' ? L('بنحفظ التعديلات…', 'Saving changes…') :
                  workspace.status === 'ready' ? L('البيانات متزامنة', 'Up to date') : L('المزامنة متوقفة', 'Sync paused')}</p>
                {(getLocalExams().length > 0 || listLocalAttempts().length > 0 || getLocalStudents().students.length > 0) && (
                  <button type="button" onClick={importDeviceWorkspace} className={cn(pill, 'mt-2 w-full bg-cream text-ink')}>
                    {L('انسخ بيانات الجهاز للحساب', 'Copy device data to this account')}
                  </button>
                )}
              </section>
            )}
          </div>
          <div className="min-w-0 rounded-3xl border border-ink/10 bg-paper/65 p-3 sm:p-5">
            {tab === 'exams' && <ExamAdmin embedded onBack={onBack} />}
            {tab === 'upload' && <UploadTab lang={lang} onSaved={() => setTab('exams')} />}
            {tab === 'students' && <StudentsTab lang={lang} cloud={cloud} />}
            {tab === 'results' && <ResultsTab lang={lang} cloud={cloud} />}
          </div>
        </div>
      )}
    </div>
  )
}

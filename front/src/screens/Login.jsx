import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, GraduationCap, KeyRound, Languages, Loader2, LogIn, Plus, UserRound } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { CHARACTERS } from '../data/characters'
import { useStudents } from '../data/students'
import {
  addAndLogInStudent,
  checkOldPin,
  createTeacher,
  hasOldTeacherPin,
  logInStudent,
  loginCloudStudent,
  logInTeacher,
  readTeacherStatus,
  submitCloudTeacher,
  useAccounts,
} from '../data/accounts'
import Character from '../components/art/Character'
import ThemeToggle from '../components/ui/ThemeToggle'
import { pick, useI18n } from '../i18n/useI18n'
import { cn } from '../lib/utils'

const DRAWN = CHARACTERS.filter((c) => !c.face && c.kind !== 'image')

/** A student's card face: one of the drawn characters, always the same one for that student. */
export function studentCharacter(id = '') {
  let hash = 0
  for (const ch of String(id)) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return DRAWN[Math.abs(hash) % DRAWN.length] || CHARACTERS[0]
}

const bigButton =
  'focus-ring flex min-h-[120px] flex-1 flex-col items-center justify-center gap-2 rounded-[2rem] border border-ink/[0.06] p-5 text-center shadow-soft transition-all duration-500 ease-calm hover:-translate-y-0.5'
const field = 'focus-ring w-full rounded-[1.2rem] border border-ink/10 bg-paper/95 px-4 py-3.5 text-base text-ink placeholder:text-inkFaint'
const primary =
  'focus-ring inline-flex min-h-[72px] w-full items-center justify-center gap-2 rounded-[1.6rem] bg-mintDeep px-6 text-base font-bold text-paper shadow-soft transition-opacity disabled:opacity-50'

/**
 * Who is using the app: a student (pick your card, no password) or a teacher (username and
 * password). Student profiles stay on this device.
 */
export default function Login({ initialStep = 'role', onCancel, onTeacherReady, onStudentReady } = {}) {
  const { say, sfx } = useApp()
  const { lang, setLang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const { students } = useStudents()
  const { teachers } = useAccounts()
  const [step, setStep] = useState(initialStep)
  const [teacherMode, setTeacherMode] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [newName, setNewName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [usePin, setUsePin] = useState(false)
  const greeted = useRef(false)

  const register = step === 'teacher-signup'
  const teacherForm = register || step === 'teacher'
  const oldPin = register && teacherMode === 'local' && teachers.length === 0 && hasOldTeacherPin()

  useEffect(() => {
    let active = true
    if (teacherForm) readTeacherStatus().then(({ mode, error }) => {
      if (active) setTeacherMode(error ? 'unavailable' : mode)
    })
    return () => { active = false }
  }, [teacherForm])

  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    say({ text: L('أهلاً! إنت طالب ولا مدرس؟', 'Hello! Are you a student or a teacher?'), icons: ['wave', 'smile'] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const go = (next, line) => {
    sfx?.('pop')
    setNote('')
    setUsePin(false)
    setPassword('')
    setAgain('')
    setStep(next)
    if (line) say({ text: line, icons: ['sparkles'] })
  }

  const enterStudent = (result) => {
    if (result.error) return setNote(L('اكتب اسمك الأول.', 'Write your first name.'))
    sfx?.('success')
    // The student's own progress was put in place: reload so the app reads it.
    if (result.reload) window.location.reload()
  }

  const submitTeacher = async (event) => {
    event.preventDefault()
    setNote('')
    setBusy(true)
    try {
      const { mode, error } = await readTeacherStatus()
      if (error) return setNote(L('خدمة حسابات المدرسين مش متاحة دلوقتي.', 'Teacher accounts are temporarily unavailable.'))
      if (register && !usePin && password !== again) {
        return setNote(L('كلمتين السر مش زي بعض.', 'The two passwords do not match.'))
      }

      let result
      if (mode === 'cloud') {
        result = await submitCloudTeacher(register ? 'register' : 'login', username, password)
      } else {
        if (register) {
          if (usePin && !(await checkOldPin(password))) {
            return setNote(L('الرقم السري القديم مش مظبوط.', 'That old PIN is not right.'))
          }
          result = await createTeacher({ username, password })
        }
        if (!result?.error) result = await logInTeacher({ username, password })
      }

      if (result.error) {
        const messages = {
          username: L('اكتب اسم مستخدم من ٣ حروف أو أرقام على الأقل.', 'Enter a username of at least three letters or numbers.'),
          short: mode === 'cloud'
            ? L('كلمة السر لازم تكون ٨ خانات على الأقل.', 'Enter a password of at least eight characters.')
            : L('كلمة السر ٤ خانات على الأقل.', 'Enter a password of at least four characters.'),
          taken: L('اسم المستخدم ده موجود.', 'That username is taken.'),
          rate: L('محاولات كتير. جرّب بعد شوية.', 'Too many attempts. Try again in a few minutes.'),
          unavailable: L('خدمة حسابات المدرسين مش متاحة دلوقتي.', 'Teacher accounts are temporarily unavailable.'),
        }
        return setNote(messages[result.error] || L('الاسم أو كلمة السر مش مظبوطين.', 'The username or password is not right.'))
      }
      sfx?.('success')
      onTeacherReady?.()
    } finally {
      setBusy(false)
    }
  }

  const submitStudent = async (event) => {
    event.preventDefault()
    setBusy(true)
    setNote('')
    try {
      const outcome = await loginCloudStudent(username, password)
      if (outcome.error) {
        setNote(outcome.error === 'unavailable'
          ? L('خدمة حسابات الطلاب مش متاحة دلوقتي.', 'Student sign-in is currently unavailable.')
          : L('اسم المستخدم أو كلمة السر مش مظبوطين.', 'Check your username and password.'))
        return
      }
      onStudentReady?.()
      if (outcome.reload) window.location.reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[100svh] max-w-3xl flex-col px-4 pb-10 pt-6 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-ink/10 bg-paper p-4 shadow-soft sm:px-6">
        <div className="flex items-center gap-3">
          {step !== 'role' && (
            <button
              type="button"
              onClick={() => onCancel ? onCancel() : go('role', L('إنت طالب ولا مدرس؟', 'Are you a student or a teacher?'))}
              aria-label={L('رجوع', 'Back')}
              className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] border border-ink/[0.07] bg-paper/95 shadow-sm"
            >
              <ArrowRight className="h-6 w-6 ltr:rotate-180" />
            </button>
          )}
          <div>
            <p className="font-display text-2xl font-bold text-ink">{L('حروف', 'Hurouf')}</p>
            <p className="text-xs text-inkSoft">{L('تسجيل الدخول', 'Log in')}</p>
          </div>
        </div>
        {step !== 'teacher-signup' && (
          <button type="button" onClick={() => go('teacher-signup')} className="focus-ring min-h-12 rounded-full bg-mint/60 px-4 text-sm font-bold text-ink">
            {L('تسجيل كمدرس', 'Register as a teacher')}
          </button>
        )}
        <ThemeToggle />
        <button
          type="button"
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center gap-1 rounded-[1.4rem] border border-ink/[0.07] bg-paper/95 text-sm font-bold shadow-sm"
        >
          <Languages className="h-4 w-4" /> {lang === 'ar' ? 'EN' : 'ع'}
        </button>
      </header>

      <motion.main key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-5 flex-1 rounded-3xl border border-ink/10 bg-paper/80 p-4 sm:mt-8 sm:p-7">
        {step === 'role' && (
          <>
            <h1 className="text-center font-display text-3xl font-bold text-ink">{L('أهلاً بيك!', 'Welcome!')}</h1>
            <p className="mt-2 text-center text-inkSoft">{L('إنت مين؟', 'Who are you?')}</p>
            <div className="mt-8 flex flex-col gap-4 sm:flex-row">
              <button
                type="button"
                onClick={() => go('student', L('اضغط على الكارت بتاعك.', 'Tap your card.'))}
                className={cn(bigButton, 'bg-sun/45')}
              >
                <Character character={CHARACTERS[0]} expression="happy" className="h-24 w-24" />
                <span className="text-xl font-bold text-ink">{L('أنا طالب', "I'm a student")}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  go('teacher', L('اكتب اسمك وكلمة السر.', 'Write your username and password.'))
                }
                className={cn(bigButton, 'bg-teal/35')}
              >
                <span className="flex h-24 w-24 items-center justify-center rounded-full bg-paper/80 text-tealDeep">
                  <GraduationCap className="h-12 w-12" strokeWidth={1.6} />
                </span>
                <span className="text-xl font-bold text-ink">{L('أنا مدرس', "I'm a teacher")}</span>
              </button>
            </div>
          </>
        )}

        {step === 'student' && (
          <>
            <h1 className="text-center font-display text-2xl font-bold text-ink">{L('اختار الكارت بتاعك', 'Pick your card')}</h1>
            <button type="button" onClick={() => go('student-account')} className={cn(primary, 'mx-auto mt-4 flex max-w-md')}>
              {L('دخول بحساب الطالب', 'Sign in to a student account')}
            </button>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {students.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => {
                    say({ text: L(`أهلاً يا ${student.name}!`, `Hello ${student.name}!`), icons: ['wave'] })
                    enterStudent(logInStudent(student.id))
                  }}
                  aria-label={L(`أنا ${student.name}`, `I am ${student.name}`)}
                  className="focus-ring flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-[1.8rem] border border-ink/[0.06] bg-paper/80 p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-soft"
                >
                  <Character character={studentCharacter(student.id)} expression="happy" className="h-20 w-20" />
                  <span className="text-lg font-bold text-ink">{student.name}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => go('newStudent', L('اكتب اسمك الأول.', 'Write your first name.'))}
                className="focus-ring flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-[1.8rem] border-2 border-dashed border-ink/15 bg-cream/60 p-3"
              >
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-mint/50 text-mintDeep">
                  <Plus className="h-10 w-10" />
                </span>
                <span className="text-lg font-bold text-ink">{L('طالب جديد', 'New student')}</span>
              </button>
            </div>
          </>
        )}

        {step === 'newStudent' && (
          <form
            className="mx-auto mt-4 max-w-md space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              enterStudent(addAndLogInStudent(newName))
            }}
          >
            <h1 className="text-center font-display text-2xl font-bold text-ink">{L('اسمك إيه؟', "What's your name?")}</h1>
            <p className="text-center text-sm text-inkSoft">{L('اسمك الأول بس، أو اسم الدلع.', 'Just your first name or nickname.')}</p>
            <label className="block">
              <span className="sr-only">{L('الاسم', 'Name')}</span>
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} className={cn(field, 'text-center text-xl')} placeholder={L('مثلاً: ليلى', 'e.g. Layla')} />
            </label>
            <button type="submit" className={primary} disabled={!newName.trim()}>
              <UserRound className="h-5 w-5" /> {L('يلا نبدأ', "Let's start")}
            </button>
          </form>
        )}

        {step === 'student-account' && (
          <form className="mx-auto mt-2 max-w-md space-y-4" onSubmit={submitStudent}>
            <h1 className="text-center font-display text-2xl font-bold text-ink">{L('دخول الطالب', 'Student sign-in')}</h1>
            <p className="text-center text-sm text-inkSoft">{L('استخدم اسم المستخدم وكلمة السر اللي استلمتهم من مدرسك.', 'Use the username and password your teacher gave you.')}</p>
            <label className="block">
              <span className="mb-1 block text-sm text-inkSoft">{L('اسم المستخدم', 'Username')}</span>
              <input autoComplete="username" maxLength={40} className={field} value={username} onChange={event => setUsername(event.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-inkSoft">{L('كلمة السر', 'Password')}</span>
              <input type="password" autoComplete="current-password" maxLength={128} className={field} value={password} onChange={event => setPassword(event.target.value)} />
            </label>
            <button type="submit" disabled={busy || !username.trim() || !password} className={primary}>{L('دخول الطالب', 'Sign in as student')}</button>
          </form>
        )}

        {teacherForm && (
          <form className="mx-auto mt-2 max-w-md space-y-4" onSubmit={submitTeacher}>
            <h1 className="text-center font-display text-2xl font-bold text-ink">
              {register ? L('أنشئ حساب مدرس', 'Create a teacher account') : L('دخول المدرس', 'Teacher log in')}
            </h1>
            {register && ['local', 'cloud'].includes(teacherMode) && (
              <p className="text-center text-sm text-inkSoft">
                {teacherMode === 'local'
                  ? L('الحساب محفوظ على الجهاز ده.', 'This account is stored on this device.')
                  : L('تقدر تستخدم حساب المدرس من جهاز تاني.', 'You can sign in to the teacher account from another device.')}
              </p>
            )}
            {teacherMode === 'unavailable' && !note && (
              <p role="status" className="text-center text-sm text-inkSoft">
                {L('خدمة حسابات المدرسين مش متاحة دلوقتي.', 'Teacher accounts are temporarily unavailable.')}
              </p>
            )}
            {oldPin && (
              <div className="flex rounded-full border border-ink/10 bg-paper/70 p-1 text-sm font-bold">
                {[
                  [false, L('كلمة سر جديدة', 'New password')],
                  [true, L('الرقم السري القديم', 'Old teacher PIN')],
                ].map(([value, label]) => (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => {
                      setUsePin(value)
                      setNote('')
                    }}
                    className={cn('focus-ring min-h-[52px] flex-1 rounded-full', usePin === value ? 'bg-mint/70 text-ink' : 'text-inkSoft')}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-inkSoft">{L('اسم المستخدم', 'Username')}</span>
              <input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={40} className={field} dir="ltr" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-inkSoft">
                {register && usePin ? L('الرقم السري القديم للمدرس', 'The old teacher PIN') : L('كلمة السر', 'Password')}
              </span>
              <input
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                inputMode={register && usePin ? 'numeric' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={field}
                dir="ltr"
              />
            </label>
            {register && !usePin && (
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-inkSoft">{L('كلمة السر تاني', 'Password again')}</span>
                <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} dir="ltr" />
              </label>
            )}
            {register && usePin && (
              <p className="text-xs text-inkSoft">{L('الرقم القديم هيبقى كلمة السر بتاعتك.', 'Your old PIN becomes your password.')}</p>
            )}
            <button type="submit" className={primary} disabled={busy || !teacherMode || !username.trim() || !password}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : register ? <KeyRound className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
              {register ? L('أنشئ الحساب وادخل', 'Create and log in') : L('دخول', 'Log in')}
            </button>
            <button type="button" onClick={() => go(register ? 'teacher' : 'teacher-signup')} className="focus-ring block min-h-12 w-full rounded-full text-sm font-bold text-tealDeep">
              {register ? L('عندي حساب مدرس', 'I already have a teacher account') : L('إنشاء حساب مدرس', 'Create a teacher account')}
            </button>
          </form>
        )}

        {note && (
          <p role="status" className="mx-auto mt-4 max-w-md rounded-[1.2rem] bg-sun/40 px-4 py-3 text-center text-sm font-semibold text-ink">
            {note}
          </p>
        )}
      </motion.main>
    </div>
  )
}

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
  logInTeacher,
  useAccounts,
} from '../data/accounts'
import Character from '../components/art/Character'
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
 * password). Accounts stay on this device. Everything is spoken; buttons are big.
 */
export default function Login() {
  const { say, sfx } = useApp()
  const { lang, setLang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const { students } = useStudents()
  const { teachers } = useAccounts()
  const [step, setStep] = useState('role')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [newName, setNewName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [usePin, setUsePin] = useState(false)
  const greeted = useRef(false)

  const firstTeacher = teachers.length === 0
  const oldPin = firstTeacher && hasOldTeacherPin()

  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    say({ text: L('أهلاً! إنت طالب ولا مدرس؟', 'Hello! Are you a student or a teacher?'), icons: ['wave', 'smile'] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const go = (next, line) => {
    sfx?.('pop')
    setNote('')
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
      if (firstTeacher) {
        if (usePin) {
          if (!(await checkOldPin(password))) return setNote(L('الرقم السري القديم مش مظبوط.', 'That old PIN is not right.'))
        } else if (password !== again) return setNote(L('كلمتين السر مش زي بعض.', 'The two passwords do not match.'))
        const made = await createTeacher({ username, password })
        if (made.error === 'username') return setNote(L('اكتب اسم المستخدم.', 'Write a username.'))
        if (made.error === 'short') return setNote(L('كلمة السر 4 حروف أو أرقام على الأقل.', 'The password needs at least 4 characters.'))
        if (made.error) return setNote(L('الاسم ده موجود.', 'That username is taken.'))
      }
      const result = await logInTeacher({ username, password })
      if (result.error) {
        setPassword('')
        return setNote(L('الاسم أو كلمة السر مش مظبوطين. جرّب تاني.', 'The username or password is not right. Try again.'))
      }
      sfx?.('success')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[100svh] max-w-3xl flex-col px-4 pb-10 pt-6 sm:px-8">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {step !== 'role' && (
            <button
              type="button"
              onClick={() => go('role', L('إنت طالب ولا مدرس؟', 'Are you a student or a teacher?'))}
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
        <button
          type="button"
          onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center gap-1 rounded-[1.4rem] border border-ink/[0.07] bg-paper/95 text-sm font-bold shadow-sm"
        >
          <Languages className="h-4 w-4" /> {lang === 'ar' ? 'EN' : 'ع'}
        </button>
      </header>

      <motion.main key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mt-8 flex-1">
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
                  go('teacher', firstTeacher ? L('أنشئ حساب المدرس.', 'Create the teacher account.') : L('اكتب اسمك وكلمة السر.', 'Write your username and password.'))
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

        {step === 'teacher' && (
          <form className="mx-auto mt-2 max-w-md space-y-4" onSubmit={submitTeacher}>
            <h1 className="text-center font-display text-2xl font-bold text-ink">
              {firstTeacher ? L('أنشئ حساب مدرس', 'Create a teacher account') : L('دخول المدرس', 'Teacher log in')}
            </h1>
            {firstTeacher && (
              <p className="text-center text-sm text-inkSoft">
                {L('الحساب محفوظ على الجهاز ده بس. كلمة السر بتتحفظ مشفّرة.', 'The account stays on this device. The password is stored only as a hash.')}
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
                {firstTeacher && usePin ? L('الرقم السري القديم للمدرس', 'The old teacher PIN') : L('كلمة السر', 'Password')}
              </span>
              <input
                type="password"
                autoComplete={firstTeacher ? 'new-password' : 'current-password'}
                inputMode={firstTeacher && usePin ? 'numeric' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={field}
                dir="ltr"
              />
            </label>
            {firstTeacher && !usePin && (
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-inkSoft">{L('كلمة السر تاني', 'Password again')}</span>
                <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} dir="ltr" />
              </label>
            )}
            {firstTeacher && usePin && (
              <p className="text-xs text-inkSoft">{L('الرقم القديم هيبقى كلمة السر بتاعتك.', 'Your old PIN becomes your password.')}</p>
            )}
            <button type="submit" className={primary} disabled={busy || !username.trim() || !password}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : firstTeacher ? <KeyRound className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
              {firstTeacher ? L('أنشئ الحساب وادخل', 'Create and log in') : L('دخول', 'Log in')}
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

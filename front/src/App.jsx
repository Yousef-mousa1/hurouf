import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { AppProvider, useApp } from './context/AppContext'
import Onboarding from './screens/Onboarding'
import HomeScreen from './screens/Home'
import Lesson from './screens/Lesson'
import Upload from './screens/Upload'
import AvatarStudio from './screens/AvatarStudio'
import AvatarLive from './screens/AvatarLive'
import ExamAdmin from './screens/ExamAdmin'
import Teacher from './screens/Teacher'
import Exam from './screens/Exam'
import Writing from './screens/Writing'
import Focus from './screens/Focus'
import Break from './screens/Break'
import Dashboard from './screens/Dashboard'
import SettingsSheet from './components/ui/SettingsSheet'
import ParentGate from './components/perception/ParentGate'
import AlwaysOnCompanion from './components/voice/AlwaysOnCompanion'
import CharacterRegistrySync from './components/characters/CharacterRegistrySync'
import Login from './screens/Login'
import TeacherOnly from './components/auth/TeacherOnly'
import { logOut, migrateAccounts, restoreTeacherSession, useSession } from './data/accounts'
import { useDocumentLanguage } from './i18n/useI18n'
import { cn } from './lib/utils'
import { useRoute } from './lib/routes'
import { retryWorkspace, useWorkspace } from './data/teacherWorkspace'

const EASE = [0.22, 1, 0.36, 1]

// Pages only a logged-in teacher may open. A student who reaches one sees a gentle note.
const TEACHER_ONLY = new Set(['teacher', 'examAdmin', 'dashboard'])

// The data on the device before log in existed belongs to a first student profile.
migrateAccounts()

function Shell() {
  const { settings, theme, updateSettings, stopSpeaking, say, nextLesson } = useApp()
  useDocumentLanguage()
  const [route, setScreen] = useRoute()
  const lessonId = route.screen === 'lesson' ? route.detail : null
  const workspace = useWorkspace()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [gateOpen, setGateOpen] = useState(false)
  const [lastLesson, setLastLesson] = useState(null)
  const session = useSession()
  const teacher = session?.role === 'teacher'
  const screen = route.screen === 'home' && session && !session.cloud && !settings.onboarded
    ? 'onboarding' : route.screen === 'login' ? 'home' : route.screen
  const ar = settings.language !== 'en'
  useEffect(() => { document.documentElement.dataset.theme = settings.appearance || 'light' }, [settings.appearance])
  const [teacherEntry, setTeacherEntry] = useState(false)
  useEffect(() => {
    let active = true
    restoreTeacherSession().then(restored => {
      if (active && restored && ['/', '/login'].includes(window.location.pathname)) {
        setScreen(restored === 'student' ? 'exam' : 'teacher', undefined, true)
      }
    })
    return () => { active = false }
  }, [])

  const signOut = useCallback(async () => {
    stopSpeaking()
    setSettingsOpen(false)
    try {
      await logOut()
      setScreen('home')
    } catch {
      say({ text: settings.language === 'en' ? 'Try signing out again.' : 'جرّب تسجيل الخروج مرة تانية.' })
    }
  }, [stopSpeaking, say, settings.language])

  const openLesson = useCallback((id) => {
    stopSpeaking()
    setLastLesson(id)
    setScreen('lesson', id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [stopSpeaking])

  const goHome = useCallback(() => {
    stopSpeaking()
    setScreen('home')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [stopSpeaking])

  const openParent = useCallback(() => {
    stopSpeaking()
    // A logged-in teacher goes straight in; anyone else gets the press-and-hold gate's place: the note.
    if (session?.role === 'teacher') {
      setScreen(session.cloud ? 'teacher' : 'dashboard')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (session?.role === 'student') setScreen('dashboard')
    else setGateOpen(true)
  }, [stopSpeaking, session?.role, session?.cloud, setScreen])

  const screens = {
    onboarding: (
      <Onboarding
        onDone={() => {
          updateSettings({ onboarded: true })
          setScreen('home')
        }}
      />
    ),
    home: (
      <HomeScreen
        onOpenLesson={openLesson}
        onUpload={() => {
          stopSpeaking()
          setScreen('upload')
        }}
        onAvatar={() => {
          stopSpeaking()
          setScreen('avatar')
        }}
        onRealAvatar={() => {
          stopSpeaking()
          setScreen('avatarLive')
        }}
        onExam={() => {
          stopSpeaking()
          setScreen('exam')
        }}
        onWriting={() => {
          stopSpeaking()
          setScreen('writing')
        }}
        onFocus={() => {
          stopSpeaking()
          setScreen('focus')
        }}
        onBreak={() => {
          stopSpeaking()
          setScreen('break')
        }}
        onTeacher={() => {
          stopSpeaking()
          setScreen('teacher')
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogOut={signOut}
        onTeacherSignup={!teacher ? () => setTeacherEntry(true) : undefined}
        session={session}
      />
    ),
    upload: (
      <Upload
        onBack={goHome}
        onOpenLesson={(id) => {
          setLastLesson(id)
          openLesson(id)
        }}
      />
    ),
    avatar: (
      <AvatarStudio
        onBack={() => {
          stopSpeaking()
          setScreen('home')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    ),
    teacher: (
      <Teacher
        tab={route.screen === 'teacher' ? route.detail || 'exams' : 'exams'}
        onTab={tab => setScreen('teacher', tab)}
        onBack={() => {
          stopSpeaking()
          setScreen('home')
        }}
      />
    ),
    examAdmin: (
      <ExamAdmin
        onBack={() => {
          stopSpeaking()
          setScreen('dashboard')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    ),
    avatarLive: (
      <AvatarLive
        onBack={() => {
          stopSpeaking()
          setScreen('home')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    ),
    exam: (
      <Exam
        onBack={() => {
          stopSpeaking()
          setScreen('home')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    ),
    writing: (
      <Writing
        onBack={() => {
          stopSpeaking()
          setScreen('home')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    ),
    focus: (
      <Focus
        onBack={() => {
          stopSpeaking()
          setScreen('home')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    ),
    lesson: (
      <Lesson
        lessonId={lessonId}
        onBack={goHome}
        onHome={goHome}
        onBreak={() => {
          stopSpeaking()
          setScreen('break')
        }}
        onParent={openParent}
      />
    ),
    break: (
      <Break
        onHome={goHome}
        onBackLesson={() => {
          if (lastLesson) openLesson(lastLesson)
          else goHome()
        }}
      />
    ),
    teacherOnly: <TeacherOnly onBack={goHome} />,
    dashboard: (
      <Dashboard
        onBack={goHome}
        onOpenUpload={() => {
          setScreen('upload')
        }}
        onOpenExamAdmin={() => {
          stopSpeaking()
          setScreen('examAdmin')
        }}
        onOpenLesson={(id) => {
          if (!id) return
          openLesson(id)
        }}
      />
    ),
  }

  // Nobody logged in: the log in screen comes first (before the first-time setup).
  if (!session || teacherEntry) {
    return (
      <div className={cn('relative min-h-[100svh]', !settings.motion && 'freeze-motion')}>
        <Login
          initialStep={teacherEntry ? 'teacher-signup' : route.screen === 'teacher' ? 'teacher' : route.screen === 'exam' ? 'student-account' : route.screen === 'focus' ? 'student' : 'role'}
          onCancel={teacherEntry ? () => setTeacherEntry(false) : undefined}
          onTeacherReady={() => {
            setTeacherEntry(false)
            setScreen('teacher', route.screen === 'teacher' ? route.detail : undefined)
          }}
          onStudentReady={() => setScreen(route.screen === 'focus' ? 'focus' : 'exam')}
        />
      </div>
    )
  }

  const shown = TEACHER_ONLY.has(screen) && !teacher ? 'teacherOnly'
    : teacher && session.cloud && screen === 'dashboard' ? 'teacher' : screen

  return (
    <div
      className={cn('relative min-h-[100svh]', !settings.motion && 'freeze-motion')}
      style={{
        backgroundImage: settings.appearance === 'dark' ? undefined : `radial-gradient(52rem 38rem at 88% -12%, ${theme.auraA}77, transparent 60%), radial-gradient(46rem 34rem at 2% 12%, ${theme.auraB}66, transparent 58%), radial-gradient(44rem 30rem at 55% 108%, ${theme.auraC}55, transparent 62%)`,
      }}
    >
      <motion.div
        key={shown}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: EASE }}
        className="min-h-[100svh]"
      >
        {workspace.account && ['teacher', 'exam', 'examAdmin'].includes(shown)
          && !workspace.ready ? (
            <div className="mx-auto mt-8 max-w-lg rounded-3xl bg-paper p-6 text-ink" role="status">
              <p>{workspace.status === 'error' ? (ar ? 'تعذّر تحميل بيانات الحساب.' : 'Could not load account data.')
                : (ar ? 'بنحمّل بيانات حسابك…' : 'Loading your account data…')}</p>
              {workspace.status === 'error' && <button type="button" onClick={retryWorkspace} className="mt-3 rounded-full bg-teal px-4 py-2">{ar ? 'جرّب تاني' : 'Retry'}</button>}
            </div>
          ) : screens[shown] || screens.home}
      </motion.div>

      {workspace.account && workspace.ready && workspace.status === 'error' && (
        <aside className="fixed bottom-28 end-3 z-[60] max-w-xs rounded-2xl bg-paper p-4 text-sm text-ink shadow-lift" role="status">
          {ar ? 'التعديلات لسه ما اتحفظتش.' : 'Your changes have not been saved.'}
          <button type="button" onClick={retryWorkspace} className="ms-2 rounded-full bg-teal px-3 py-2">{ar ? 'إعادة المحاولة' : 'Retry'}</button>
        </aside>
      )}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onAvatar={() => {
          stopSpeaking()
          setScreen('avatar')
        }}
        onParent={() => {
          setSettingsOpen(false)
          openParent()
        }}
        session={session}
        onLogOut={signOut}
        onTeacherSignup={!teacher ? () => setTeacherEntry(true) : undefined}
      />

      <CharacterRegistrySync />
      {(settings.onboarded || (session.cloud && session.role === 'student')) && (
        <AlwaysOnCompanion
          screen={screen}
          onNavigate={(target) => {
            if (target === 'lesson') {
              const id = nextLesson?.node?.lessonId || lastLesson
              if (id) openLesson(id)
              return
            }
            stopSpeaking()
            setScreen(target)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      )}

      <ParentGate
        open={gateOpen}
        onClose={() => setGateOpen(false)}
        onUnlock={() => {
          setGateOpen(false)
          setScreen('dashboard')
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { AppProvider, useApp } from './context/AppContext'
import Onboarding from './screens/Onboarding'
import HomeScreen from './screens/Home'
import Lesson from './screens/Lesson'
import Upload from './screens/Upload'
import Break from './screens/Break'
import Dashboard from './screens/Dashboard'
import SettingsSheet from './components/ui/SettingsSheet'
import ParentGate from './components/perception/ParentGate'
import { cn } from './lib/utils'

const EASE = [0.22, 1, 0.36, 1]

function Shell() {
  const { settings, theme, updateSettings, stopSpeaking } = useApp()
  const [screen, setScreen] = useState(settings.onboarded ? 'home' : 'onboarding')
  const [lessonId, setLessonId] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [gateOpen, setGateOpen] = useState(false)
  const [lastLesson, setLastLesson] = useState(null)

  useEffect(() => {
    if (!settings.onboarded && screen !== 'onboarding') setScreen('onboarding')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.onboarded])

  const openLesson = useCallback((id) => {
    stopSpeaking()
    setLessonId(id)
    setLastLesson(id)
    setScreen('lesson')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [stopSpeaking])

  const goHome = useCallback(() => {
    stopSpeaking()
    setScreen('home')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [stopSpeaking])

  const openParent = useCallback(() => {
    stopSpeaking()
    setGateOpen(true)
  }, [stopSpeaking])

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
        onBreak={() => {
          stopSpeaking()
          setScreen('break')
        }}
        onParent={openParent}
        onOpenSettings={() => setSettingsOpen(true)}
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
    dashboard: (
      <Dashboard
        onBack={goHome}
        onOpenUpload={() => {
          setScreen('upload')
        }}
        onOpenLesson={(id) => {
          if (!id) return
          openLesson(id)
        }}
      />
    ),
  }

  return (
    <div
      className={cn('relative min-h-[100svh]', !settings.motion && 'freeze-motion')}
      style={{
        backgroundImage: `radial-gradient(52rem 38rem at 88% -12%, ${theme.auraA}77, transparent 60%), radial-gradient(46rem 34rem at 2% 12%, ${theme.auraB}66, transparent 58%), radial-gradient(44rem 30rem at 55% 108%, ${theme.auraC}55, transparent 62%)`,
      }}
    >
      <motion.div
        key={screen}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: EASE }}
        className="min-h-[100svh]"
      >
        {screens[screen] || screens.home}
      </motion.div>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onParent={() => {
          setSettingsOpen(false)
          openParent()
        }}
      />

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

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { coachLine, getCharacter } from '../data/characters'
import { getTheme } from '../data/themes'
import {
  LESSONS,
  JOURNEY,
  SEED_ANALYSIS,
  SEED_COMPLETED,
  SEED_DECISIONS,
  SEED_PROFILE,
  SEED_SESSIONS,
} from '../data/lessons'
import { tts, subscribeTts } from '../services/tts'
import { playSfx } from '../lib/audio'
import { todayISO, uid, delay } from '../lib/utils'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { getSimulatedState, VOICE_COMMANDS } from '../services/perception'

const AppContext = createContext(null)

const DEFAULT_SETTINGS = {
  onboarded: false,
  characterId: 'noor',
  themeId: 'meadow',
  textScale: 1.05,
  readingMode: 'normal',
  syllables: true,
  motion: true,
  sound: true,
  cameraEnabled: false,
  micEnabled: true,
}

const DEFAULT_PROGRESS = {
  completed: SEED_COMPLETED,
  totalStars: 7,
  sessions: SEED_SESSIONS,
  profile: SEED_PROFILE,
  uploadedLessons: [],
}

const DEFAULT_PERCEPTION = {
  attention: 'unknown',
  focusScore: null,
  frustration: null,
  readingPosition: null,
  simulatedState: null,
  lastCommand: null,
  lastPronunciation: null,
  updatedAt: null,
}

export function AppProvider({ children }) {
  const [settings, setSettings] = useLocalStorage('hurouf.settings.v1', DEFAULT_SETTINGS)
  const [progress, setProgress] = useLocalStorage('hurouf.progress.v1', DEFAULT_PROGRESS)
  const [decisions, setDecisions] = useLocalStorage('hurouf.decisions.v1', SEED_DECISIONS)
  const [analysis, setAnalysis] = useLocalStorage('hurouf.analysis.v1', SEED_ANALYSIS)
  const [perception, setPerception] = useLocalStorage('hurouf.perception.v1', DEFAULT_PERCEPTION)
  const [speaking, setSpeaking] = useState(false)
  const [bubble, setBubble] = useState(null)
  const speechToken = useRef(0)
  const progressRef = useRef(progress)
  const settingsRef = useRef(settings)
  const bubbleTimer = useRef(null)

  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  useEffect(() => {
    settingsRef.current = settings
    document.documentElement.style.setProperty('--text-scale', String(settings.textScale))
  }, [settings])

  useEffect(() => subscribeTts((state) => setSpeaking(state.speaking)), [])

  useEffect(() => {
    return () => {
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current)
      tts.cancel()
    }
  }, [])

  const character = useMemo(() => getCharacter(settings.characterId), [settings.characterId])
  const theme = useMemo(() => getTheme(settings.themeId), [settings.themeId])

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => ({ ...prev, ...patch }))
    },
    [setSettings],
  )

  const stopSpeaking = useCallback(() => {
    tts.cancel()
    setSpeaking(false)
    setBubble(null)
  }, [])

  /**
   * The tutor's voice + an icon-only speech bubble.
   * `icons` are illustration keys; text is spoken, never shown in the child UI.
   */
  const say = useCallback(
    async ({ text, icons = ['chat'], tone = 'warm', characterId, rate, pitch, hold = 900, muted } = {}) => {
      if (!text) return
      const token = ++speechToken.current
      const activeCharacter = getCharacter(characterId || settingsRef.current.characterId)
      const isMuted = muted ?? !settingsRef.current.sound
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current)
      setBubble({ icons, tone, text, at: Date.now() })
      if (settingsRef.current.sound && !isMuted) playSfx('soft', true)
      const reason = await tts.speak(text, {
        rate: rate ?? activeCharacter.voice.rate,
        pitch: pitch ?? activeCharacter.voice.pitch,
        lang: activeCharacter.voice.lang,
        muted: isMuted,
      })
      if (token !== speechToken.current) return
      if (reason !== 'cancelled') {
        bubbleTimer.current = setTimeout(() => {
          if (token === speechToken.current) setBubble(null)
        }, hold)
      }
    },
    [],
  )

  const speak = useCallback(
    (text, options = {}) => say({ text, icons: options.icons, ...options }),
    [say],
  )

  const logDecision = useCallback(
    (agent, text, meta = {}) => {
      const entry = { id: uid('dec'), agent, at: todayISO(), text, ...meta }
      setDecisions((prev) => [entry, ...prev].slice(0, 60))
      return entry
    },
    [setDecisions],
  )

  const recordMistake = useCallback(
    (letter, detail = '') => {
      if (!letter) return 0
      const current = progressRef.current
      const previousCount = current.profile?.mistakes?.[letter] || 0
      const count = previousCount + 1
      const nextProfile = {
        ...(current.profile || SEED_PROFILE),
        mistakes: { ...(current.profile?.mistakes || {}), [letter]: count },
        recent: [
          { letter, at: todayISO(), detail },
          ...(current.profile?.recent || []),
        ].slice(0, 30),
      }
      const next = { ...current, profile: nextProfile }
      progressRef.current = next
      setProgress(next)
      if (count === 3) {
        logDecision(
          'profiler',
          `التبس حرف «${letter}» ثلاث مرات مع الطفل${detail ? ` (${detail})` : ''} ← رُفع للخطط لإضافة لعبة نقاط وتلميح بصري.`,
        )
      }
      return count
    },
    [logDecision, setProgress],
  )

  const completeLesson = useCallback(
    (lesson, stars = 3, minutes = 2) => {
      const current = progressRef.current
      const key = lesson?.id || lesson
      const previous = current.completed?.[key]
      const earned = Math.max(0, stars - (previous?.stars || 0))
      const completed = {
        ...(current.completed || {}),
        [key]: {
          stars: Math.max(stars, previous?.stars || 0),
          completedAt: todayISO(),
          title: lesson?.title,
        },
      }
      const session = {
        day: 'اليوم',
        date: todayISO(),
        minutes: Math.max(1, Math.round(minutes)),
        stars,
      }
      const next = {
        ...current,
        completed,
        totalStars: (current.totalStars || 0) + earned,
        sessions: [...(current.sessions || []), session],
      }
      progressRef.current = next
      setProgress(next)
      logDecision(
        'planner',
        `أكمل الطفل درس «${lesson?.title || 'درس'}» بنجاح (+${earned} نجمة) ← يقترح المخطط مراجعة صوتية قصيرة ثم الدرس التالي.`,
      )
    },
    [logDecision, setProgress],
  )

  const addUploadedLesson = useCallback(
    (lesson, analyzerResult) => {
      const id = `${lesson.id}_${Date.now().toString(36)}`
      const stored = { ...lesson, id, uploadedAt: todayISO() }
      const current = progressRef.current
      const next = {
        ...current,
        uploadedLessons: [stored, ...(current.uploadedLessons || [])],
      }
      progressRef.current = next
      setProgress(next)
      setAnalysis({ ...analyzerResult, lessonId: id })
      logDecision(
        'analyzer',
        `حلّل ملف «${analyzerResult.fileName}»: ${analyzerResult.words} كلمة، ${analyzerResult.pages} صفحات ← صور ومقاطع صوتية وتبسيط جاهزة.`,
        { file: analyzerResult.fileName },
      )
      logDecision(
        'adapter',
        `قسّم الملف إلى 6 مراحل، وبسّط الجمل الطويلة، وأضاف درس «${lesson.title}» إلى المسار.`,
      )
      return stored
    },
    [logDecision, setAnalysis, setProgress],
  )

  const journey = useMemo(() => {
    const seenTitles = new Set()
    const customNodes = (progress.uploadedLessons || [])
      .filter((lesson) => {
        if (seenTitles.has(lesson.title)) return false
        seenTitles.add(lesson.title)
        return true
      })
      .map((lesson) => ({
        lessonId: lesson.id,
        label: lesson.title,
        hint: lesson.subtitle,
        fromUpload: true,
        custom: true,
      }))
    // An uploaded book replaces the seeded story with the same title instead of repeating it.
    const staticNodes = JOURNEY.filter((node) => !seenTitles.has(node.label))
    return [...staticNodes, ...customNodes]
  }, [progress.uploadedLessons])

  const lessonsById = useMemo(() => {
    const map = new Map(LESSONS.map((lesson) => [lesson.id, lesson]))
    for (const lesson of progress.uploadedLessons || []) map.set(lesson.id, lesson)
    return map
  }, [progress.uploadedLessons])

  const getLessonById = useCallback((id) => lessonsById.get(id), [lessonsById])

  const nextLesson = useMemo(() => {
    const completed = progress.completed || {}
    const node = journey.find((n) => !completed[n.lessonId]) || journey[0]
    return { node, lesson: getLessonById(node.lessonId) }
  }, [journey, progress.completed, getLessonById])

  const sfx = useCallback((name = 'tap') => playSfx(name, settingsRef.current.sound), [])

  const resetProgress = useCallback(() => {
    setSettings(DEFAULT_SETTINGS)
    setProgress(DEFAULT_PROGRESS)
    setDecisions(SEED_DECISIONS)
    setAnalysis(SEED_ANALYSIS)
    setPerception(DEFAULT_PERCEPTION)
    tts.cancel()
    setBubble(null)
  }, [setAnalysis, setDecisions, setPerception, setProgress, setSettings])

  const markAnalysis = useCallback((value) => setAnalysis(value), [setAnalysis])

  const updatePerception = useCallback(
    (patch) => {
      setPerception((prev) => ({ ...prev, ...patch, updatedAt: todayISO() }))
    },
    [setPerception],
  )

  const recordVoiceCommand = useCallback(
    (commandId, transcript = '') => {
      const config = VOICE_COMMANDS.find((c) => c.id === commandId)
      const entry = {
        command: commandId,
        label: config?.label || commandId,
        transcript,
        at: todayISO(),
      }
      setPerception((prev) => ({ ...prev, lastCommand: entry, updatedAt: todayISO() }))
      const consequences = {
        repeat: 'أعاد المعلم الشرح بنفس الطريقة، مع إبطاء بسيط.',
        slower: 'خفّض المعلم سرعة الصوت والمؤثرات، وأبقى المهمة واحدة.',
        simpler: 'حوّل المعلم الشرح إلى صورة ومقاطع صوتية بدلاً من النص.',
        confused: 'عرض المعلم خطوة أصغر مع تلميح بصري، دون ذكر خطأ.',
      }
      logDecision(
        'perception',
        `سمع المراقب الطفل يقول «${config?.label || 'طلبه'}» ← ${consequences[commandId] || 'استجاب المعلم بلطف.'}`,
      )
      if (commandId === 'simpler' || commandId === 'confused') {
        logDecision('adapter', 'أعاد المحوّل صياغة المحتوى: صورة + مقاطع + جملة واحدة قصيرة.')
      }
      return entry
    },
    [logDecision, setPerception],
  )

  const recordPronunciation = useCallback(
    (result, context = '') => {
      setPerception((prev) => ({
        ...prev,
        lastPronunciation: { score: result.score, at: todayISO(), context },
        updatedAt: todayISO(),
      }))
      const flagged = result.flagged?.[0]?.word
      logDecision(
        'tutor',
        flagged
          ? `قرأ الطفل ${context ? `«${context}» ` : ''}بوضوح جزئي ← أعاد المعلم كلمة «${flagged}» مقسّمة إلى أصوات دون ذكر خطأ.`
          : 'قرأ الطفل النص بوضوح ← قدّم المعلم نجمة تشجيع وواصل القراءة.',
      )
      if (flagged) {
        logDecision('profiler', `أضاف الملف الصوتي «${flagged}» إلى كلمات المراجعة اللطيفة للجلسة القادمة.`)
      }
      return result
    },
    [logDecision, setPerception],
  )

  const simulateChildState = useCallback(
    (stateId) => {
      const sim = getSimulatedState(stateId)
      if (!sim) return null
      setPerception((prev) => ({
        ...prev,
        simulatedState: stateId,
        attention: sim.attention,
        focusScore: sim.focusScore,
        frustration: sim.frustration,
        readingPosition: sim.readingPosition,
        updatedAt: todayISO(),
      }))
      logDecision('perception', sim.log)
      if (sim.action === 'simplify') {
        logDecision('planner', 'خطة معدّلة: تقليل الخيارات، إظهار تلميح، وتأجيل التحدي الصعب.')
      } else if (sim.action === 'explain') {
        logDecision('adapter', 'خطة معدّلة: عرض صورة ومقاطع صوتية بدلاً من الجملة المكتوبة.')
      } else if (sim.action === 'challenge') {
        logDecision('planner', 'خطة معدّلة: إضافة تحدٍّ قصير من نجمة واحدة ومواصلة الإيقاع الهادئ.')
      }
      return sim
    },
    [logDecision, setPerception],
  )

  const setDeviceEnabled = useCallback(
    (key, enabled) => {
      updateSettings({ [key]: enabled })
      const label = key === 'cameraEnabled' ? 'كاميرا الانتباه' : 'الميكروفون'
      logDecision(
        'perception',
        enabled
          ? `فعّل ولي الأمر ${label}. ${
              key === 'cameraEnabled'
                ? 'المعالجة على الجهاز فقط، ولا يُحفظ أي فيديو.'
                : 'يُستخدم الصوت لالتقاط الأسئلة وقراءة الطفل، دون تخزين التسجيلات.'
            }`
          : `أوقف ولي الأمر ${label} ← توقفت إشارات الإدراك المرتبطة به فوراً.`,
      )
      if (key === 'cameraEnabled' && !enabled) {
        setPerception((prev) => ({
          ...prev,
          attention: 'unknown',
          focusScore: null,
          frustration: null,
          readingPosition: null,
          simulatedState: null,
        }))
      }
    },
    [logDecision, setPerception, updateSettings],
  )

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      character,
      theme,
      progress,
      decisions,
      analysis,
      perception,
      journey,
      nextLesson,
      getLessonById,
      completeLesson,
      recordMistake,
      logDecision,
      addUploadedLesson,
      markAnalysis,
      updatePerception,
      recordVoiceCommand,
      recordPronunciation,
      simulateChildState,
      setDeviceEnabled,
      say,
      speak,
      stopSpeaking,
      speaking,
      bubble,
      sfx,
      resetProgress,
      coachLine: (key) => coachLine(settings.characterId, key),
    }),
    [
      settings,
      updateSettings,
      character,
      theme,
      progress,
      decisions,
      analysis,
      perception,
      journey,
      nextLesson,
      getLessonById,
      completeLesson,
      recordMistake,
      logDecision,
      addUploadedLesson,
      markAnalysis,
      updatePerception,
      recordVoiceCommand,
      recordPronunciation,
      simulateChildState,
      setDeviceEnabled,
      say,
      speak,
      stopSpeaking,
      speaking,
      bubble,
      sfx,
      resetProgress,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}

export { delay }

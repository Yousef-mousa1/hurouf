import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { coachLine, getCharacter, localizeCharacter } from '../data/characters'
import { getVoiceStyle } from '../data/voices'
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
import {
  listAllClips,
  saveClip as saveClipToStore,
  deleteClip as deleteClipFromStore,
} from '../lib/clipStore'

const AppContext = createContext(null)

const DEFAULT_AVATAR = {
  type: 'character', // 'character' | 'photo'
  relationship: '',
  photo: null,
  mouth: { x: 50, y: 64, size: 13 },
  voiceStyle: 'natural',
  voiceEngine: 'chatterbox', // 'chatterbox' | 'piper' | 'majed'
  ownVoice: null, // { dataUrl, mime, seconds }
  videoClipId: null, // the neural MP4 shown as the companion's face
  momentClips: {}, // { greet?: clipId, praise?: clipId, bye?: clipId }
}

const DEFAULT_SETTINGS = {
  onboarded: false,
  characterId: 'noor',
  themeId: 'meadow',
  appearance: 'light',
  textScale: 1.05,
  readingMode: 'normal',
  syllables: true,
  motion: true,
  sound: true,
  cameraEnabled: false,
  micEnabled: true,
  // Interface language ('ar' | 'en') and the always-on "hey + name" listener.
  language: 'ar',
  wakeWord: true,
  // One-time marker: older builds shipped Piper as the implicit default. When it is
  // missing we upgrade the saved voice to Chatterbox once, then respect the child's choice.
  voiceEngineMigration: 2,
  avatar: DEFAULT_AVATAR,
}

const DEFAULT_PROGRESS = {
  completed: SEED_COMPLETED,
  totalStars: 7,
  sessions: SEED_SESSIONS,
  profile: SEED_PROFILE,
  uploadedLessons: [],
  exams: [],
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
  const [clips, setClips] = useState([])
  const [videoRequest, setVideoRequest] = useState(null)
  const [videoStopSignal, setVideoStopSignal] = useState(0)
  const [videoPlaying, setVideoPlaying] = useState(false)
  const speechToken = useRef(0)
  const progressRef = useRef(progress)
  const settingsRef = useRef(settings)
  const bubbleTimer = useRef(null)
  const clipsRef = useRef([])
  const videoPlayingRef = useRef(false)
  const videoRequestRef = useRef(null)
  const videoFallbackRef = useRef(null)

  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  useEffect(() => {
    settingsRef.current = settings
    document.documentElement.style.setProperty('--text-scale', String(settings.textScale))
  }, [settings])

  // Upgrade saved settings from older builds once: Chatterbox becomes the default voice.
  // We inspect the raw record because useLocalStorage merges new defaults into old ones.
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem('hurouf.settings.v1')
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (parsed.voiceEngineMigration >= 2) return
      setSettings((prev) => ({
        ...prev,
        voiceEngineMigration: 2,
        avatar: { ...DEFAULT_AVATAR, ...(prev.avatar || {}), voiceEngine: 'chatterbox' },
      }))
    } catch {
      /* unreadable storage: keep defaults */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    videoPlayingRef.current = videoPlaying
  }, [videoPlaying])

  useEffect(() => {
    videoRequestRef.current = videoRequest
  }, [videoRequest])

  useEffect(() => subscribeTts((state) => setSpeaking(state.speaking)), [])

  useEffect(() => {
    return () => {
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current)
      tts.cancel()
    }
  }, [])

  const character = useMemo(
    () => localizeCharacter(getCharacter(settings.characterId), settings.language),
    [settings.characterId, settings.language],
  )
  const theme = useMemo(() => getTheme(settings.themeId), [settings.themeId])
  const avatar = useMemo(
    () => ({
      ...DEFAULT_AVATAR,
      ...(settings.avatar || {}),
      mouth: { ...DEFAULT_AVATAR.mouth, ...(settings.avatar?.mouth || {}) },
    }),
    [settings.avatar],
  )
  const avatarName =
    avatar.type === 'photo' && avatar.relationship ? avatar.relationship : character.name

  const updateSettings = useCallback(
    (patch) => {
      setSettings((prev) => ({ ...prev, ...patch }))
    },
    [setSettings],
  )

  const updateAvatar = useCallback(
    (patch) => {
      setSettings((prev) => {
        const base = {
          ...DEFAULT_AVATAR,
          ...(prev.avatar || {}),
          mouth: { ...DEFAULT_AVATAR.mouth, ...(prev.avatar?.mouth || {}) },
        }
        return {
          ...prev,
          avatar: {
            ...base,
            ...patch,
            mouth: patch?.mouth ? { ...base.mouth, ...patch.mouth } : base.mouth,
          },
        }
      })
    },
    [setSettings],
  )

  const refreshClips = useCallback(async () => {
    const list = await listAllClips()
    clipsRef.current = list
    setClips(list)
    return list
  }, [])

  useEffect(() => {
    refreshClips()
  }, [refreshClips])

  const videoClip = useMemo(() => {
    const id = avatar.videoClipId
    if (!id) return null
    return clips.find((clip) => clip.id === id) || null
  }, [avatar.videoClipId, clips])

  const pauseVideo = useCallback(() => {
    videoPlayingRef.current = false
    setVideoPlaying(false)
  }, [])

  const stopVideo = useCallback(() => {
    pauseVideo()
    videoFallbackRef.current = null
    setVideoRequest(null)
    setVideoStopSignal((value) => value + 1)
  }, [pauseVideo])

  const startVideo = useCallback(() => {
    videoPlayingRef.current = true
    setVideoPlaying(true)
  }, [])

  const requestClip = useCallback((clip, fallback = null) => {
    if (!clip?.url) return false
    tts.cancel()
    setSpeaking(false)
    videoFallbackRef.current = fallback ? { clipId: clip.id, run: fallback } : null
    setVideoRequest({ clip, nonce: Date.now(), at: Date.now() })
    return true
  }, [])

  const playAvatarClip = useCallback(
    (idOrClip, fallback = null) => {
      const clip =
        typeof idOrClip === 'string'
          ? clipsRef.current.find((item) => item.id === idOrClip)
          : idOrClip
      return requestClip(clip, fallback)
    },
    [requestClip],
  )

  const handleVideoBlocked = useCallback((clipId) => {
    const pending = videoFallbackRef.current
    if (!pending || pending.clipId !== clipId) return
    videoFallbackRef.current = null
    setVideoRequest(null)
    pending.run?.()
  }, [])

  const endVideo = useCallback((clipId) => {
    pauseVideo()
    const current = videoRequestRef.current
    if (!clipId || !current || current.clip?.id === clipId) {
      setVideoRequest(null)
      videoFallbackRef.current = null
      setBubble(null)
    }
  }, [pauseVideo])

  const stopSpeaking = useCallback(() => {
    tts.cancel()
    stopVideo()
    setSpeaking(false)
    setBubble(null)
  }, [stopVideo])

  const saveAvatarClip = useCallback(
    async (file, meta) => {
      const clip = await saveClipToStore(file, meta)
      await refreshClips()
      return clip
    },
    [refreshClips],
  )

  const deleteAvatarClip = useCallback(
    async (id) => {
      stopVideo()
      await deleteClipFromStore(id)
      setSettings((prev) => {
        const base = {
          ...DEFAULT_AVATAR,
          ...(prev.avatar || {}),
          mouth: { ...DEFAULT_AVATAR.mouth, ...(prev.avatar?.mouth || {}) },
        }
        const momentClips = { ...(base.momentClips || {}) }
        let changed = false
        for (const key of Object.keys(momentClips)) {
          if (momentClips[key] === id) {
            delete momentClips[key]
            changed = true
          }
        }
        return {
          ...prev,
          avatar: {
            ...base,
            videoClipId: base.videoClipId === id ? null : base.videoClipId,
            momentClips: changed ? momentClips : base.momentClips,
          },
        }
      })
      await refreshClips()
    },
    [refreshClips, stopVideo, setSettings],
  )

  const setVideoAvatar = useCallback(
    (id) => updateAvatar({ videoClipId: id || null }),
    [updateAvatar],
  )

  const bindMomentClip = useCallback(
    (moment, id) => {
      setSettings((prev) => {
        const base = {
          ...DEFAULT_AVATAR,
          ...(prev.avatar || {}),
          mouth: { ...DEFAULT_AVATAR.mouth, ...(prev.avatar?.mouth || {}) },
        }
        const momentClips = { ...(base.momentClips || {}) }
        if (id) momentClips[moment] = id
        else delete momentClips[moment]
        return { ...prev, avatar: { ...base, momentClips } }
      })
    },
    [setSettings],
  )

  /**
   * The tutor's voice + an icon-only speech bubble.
   * `icons` are illustration keys; text is spoken, never shown in the child UI.
   */
  const say = useCallback(
    async ({ text, icons = ['chat'], tone = 'warm', characterId, rate, pitch, hold = 900, muted, styleId, engine, companionReply, acknowledgement } = {}) => {
      if (!text) return
      if (videoPlayingRef.current) stopVideo()
      const token = ++speechToken.current
      const activeCharacter = localizeCharacter(
        getCharacter(characterId || settingsRef.current.characterId),
        settingsRef.current.language,
      )
      const activeStyle = getVoiceStyle(styleId || settingsRef.current.avatar?.voiceStyle)
      const activeEngine = engine || settingsRef.current.avatar?.voiceEngine || 'chatterbox'
      const isMuted = muted ?? !settingsRef.current.sound
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current)
      setBubble({ icons, tone, text, at: Date.now() })
      if (settingsRef.current.sound && !isMuted) playSfx('soft', true)
      const reason = await tts.speak(text, {
        rate: rate ?? activeStyle.rate ?? activeCharacter.voice.rate,
        pitch: pitch ?? activeStyle.pitch ?? activeCharacter.voice.pitch,
        lang: activeCharacter.voice.lang,
        voiceSource: activeCharacter.voice.source,
        characterId: activeCharacter.id,
        voiceProfile: activeCharacter.custom ? 'buddy' : activeCharacter.id,
        styleId: activeStyle.id,
        engine: activeEngine,
        muted: isMuted,
        companionReply,
        acknowledgement,
      })
      if (token !== speechToken.current) return 'cancelled'
      if (reason !== 'cancelled') {
        bubbleTimer.current = setTimeout(() => {
          if (token === speechToken.current) setBubble(null)
        }, hold)
      }
      return reason
    },
    [stopVideo],
  )

  const speak = useCallback(
    (text, options = {}) => say({ text, icons: options.icons, ...options }),
    [say],
  )

  /**
   * Speak a fixed companion moment. If a neural clip is bound to that moment
   * (welcome / praise / goodbye), play the clip instead of the device voice.
   * Returns 'video' or 'voice' so callers can react.
   */
  const playMoment = useCallback(
    (moment, text, options = {}) => {
      const selected = getCharacter(options.characterId || settingsRef.current.characterId)
      if (selected.voice.source === 'mentor') {
        say({ text, ...options })
        return 'voice'
      }
      const clipId = settingsRef.current.avatar?.momentClips?.[moment]
      const clip = clipId ? clipsRef.current.find((item) => item.id === clipId) : null
      if (clip) {
        if (bubbleTimer.current) clearTimeout(bubbleTimer.current)
        setBubble({
          icons: options.icons || ['wave', 'heart'],
          tone: options.tone || 'warm',
          text,
          at: Date.now(),
        })
        if (settingsRef.current.sound) playSfx('soft', true)
        requestClip(clip, () => say({ text, ...options }))
        return 'video'
      }
      say({ text, ...options })
      return 'voice'
    },
    [requestClip, say],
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

  const recordExam = useCallback(
    ({ title, lessonIds = [], correct = 0, total = 0, stars = 1, answers = [] }) => {
      const current = progressRef.current
      const key = lessonIds.join('+') || title || 'exam'
      const previousBest = (current.exams || [])
        .filter((exam) => exam.key === key)
        .reduce((best, exam) => Math.max(best, exam.stars || 0), 0)
      const earned = Math.max(0, stars - previousBest)
      const exam = {
        id: uid('exam'),
        key,
        title,
        lessonIds,
        correct,
        total,
        stars,
        answers,
        at: todayISO(),
      }
      const next = {
        ...current,
        exams: [exam, ...(current.exams || [])].slice(0, 30),
        totalStars: (current.totalStars || 0) + earned,
      }
      progressRef.current = next
      setProgress(next)
      logDecision(
        'assessor',
        `اختبار «${title}»: ${correct} من ${total}، ${stars} نجوم ← ${stars >= 3 ? 'أتقن، جاهز للتالي.' : 'يحتاج مراجعة صوتية قصيرة قبل التالي.'}`,
      )
      return exam
    },
    [logDecision, setProgress],
  )

  const addUploadedLesson = useCallback(    (lesson, analyzerResult) => {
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
    stopVideo()
    setBubble(null)
  }, [setAnalysis, setDecisions, setPerception, setProgress, setSettings, stopVideo])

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
      avatar,
      avatarName,
      updateAvatar,
      progress,
      decisions,
      analysis,
      perception,
      journey,
      nextLesson,
      getLessonById,
      completeLesson,
      recordExam,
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
      playMoment,
      stopSpeaking,
      speaking,
      bubble,
      sfx,
      clips,
      refreshClips,
      videoClip,
      videoRequest,
      videoStopSignal,
      videoPlaying,
      playAvatarClip,
      stopVideo,
      startVideo,
      pauseVideo,
      endVideo,
      handleVideoBlocked,
      saveAvatarClip,
      deleteAvatarClip,
      setVideoAvatar,
      bindMomentClip,
      resetProgress,
      coachLine: (key) => coachLine(settings.characterId, key, settings.language),
    }),
    [
      settings,
      updateSettings,
      character,
      theme,
      avatar,
      avatarName,
      updateAvatar,
      progress,
      decisions,
      analysis,
      perception,
      journey,
      nextLesson,
      getLessonById,
      completeLesson,
      recordExam,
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
      playMoment,
      stopSpeaking,
      speaking,
      bubble,
      sfx,
      clips,
      refreshClips,
      videoClip,
      videoRequest,
      videoStopSignal,
      videoPlaying,
      playAvatarClip,
      stopVideo,
      startVideo,
      pauseVideo,
      endVideo,
      handleVideoBlocked,
      saveAvatarClip,
      deleteAvatarClip,
      setVideoAvatar,
      bindMomentClip,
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

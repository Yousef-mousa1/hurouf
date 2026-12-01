/**
 * Perception Agent.
 *
 * The prototype simulates voice understanding, pronunciation scoring and on-device
 * attention estimates. The contracts are intentionally small so a real pipeline can
 * replace each function:
 *   - listenForCommand(): Whisper / STT + intent classification.
 *   - assessPronunciation(): forced alignment or phoneme scoring (e.g. wav2vec).
 *   - estimateAttention(): MediaPipe / on-device vision; never upload video.
 *   - summarizeSignals(): aggregate into a short, parent-readable summary.
 */
import { delay } from '../lib/utils'
import { SERVICE_CONFIG, apiPost } from './config'
import { bareLetters } from './splitSyllables'

export const VOICE_COMMANDS = [
  {
    id: 'repeat',
    label: 'أعد من فضلك',
    short: 'أعد',
    icon: 'ear',
    phraseHints: ['أعد', 'مرة ثانية', 'مرة أخرى', 'ما سمعت'],
    reply: 'أعيد لك بهدوء. أنا معك.',
  },
  {
    id: 'slower',
    label: 'ببطء أكثر',
    short: 'ببطء',
    icon: 'feather',
    phraseHints: ['ببطء', 'أبطأ', 'بطيء', 'تمهل'],
    reply: 'سنتكلم أبطأ. خذ وقتك.',
  },
  {
    id: 'simpler',
    label: 'اشرح بالصورة',
    short: 'بالصورة',
    icon: 'image',
    phraseHints: ['صورة', 'اشرح', 'لا أفهم', 'لم أفهم', 'صعب'],
    reply: 'سأشرح بالصورة والمقاطع، خطوة خطوة.',
  },
  {
    id: 'confused',
    label: 'لم أفهم',
    short: 'لم أفهم',
    icon: 'help',
    phraseHints: ['لم أفهم', 'ما فهمت', 'ماذا', 'ساعدني'],
    reply: 'لا بأس. سنبدأ من خطوة أصغر معاً.',
  },
]

export function interpretUtterance(transcript = '') {
  const text = transcript.trim()
  if (!text) return { command: 'repeat', confidence: 0.4, transcript: text }
  const normalized = text.replace(/[إأآ]/g, 'ا')
  for (const command of VOICE_COMMANDS) {
    if (command.phraseHints.some((hint) => normalized.includes(hint.replace(/[إأآ]/g, 'ا')))) {
      return { command: command.id, confidence: 0.88, transcript: text, commandConfig: command }
    }
  }
  return { command: 'confused', confidence: 0.55, transcript: text }
}

let mockCursor = 0

/** Mock listening. Cycles through commands so the prototype can be demoed without a mic. */
export async function listenForCommand({ mockCommand, mock = SERVICE_CONFIG.useMock } = {}) {
  if (!mock) return apiPost('/perception/voice-intent', { childId: 'demo', language: 'ar' })
  await delay(1600)
  const command = mockCommand || VOICE_COMMANDS[mockCursor++ % VOICE_COMMANDS.length].id
  const config = VOICE_COMMANDS.find((c) => c.id === command)
  return {
    command,
    confidence: mockCommand ? 0.94 : 0.72,
    transcript: config?.label || 'لم أفهم',
    mock: true,
  }
}

/**
 * Pronunciation check that never says "wrong". Each word gets a gentle status:
 * clear | almost | tryAgain. UI renders colours/icons only.
 */
export function assessPronunciation({ words = [], transcript = '' } = {}) {
  const cleanWords = words.map((w) => bareLetters(w)).filter(Boolean)
  const spoken = new Set(bareLetters(transcript).split(/\s+/))
  const targetIndex = Math.max(0, cleanWords.length - 1)
  const flagged = []

  const results = cleanWords.map((word, index) => {
    const spokenClear = spoken.has(word)
    let status = spokenClear ? 'clear' : 'almost'
    if (index === 0 && !spoken.size) status = 'clear'
    if (!spokenClear && index !== targetIndex) status = 'clear'
    if (status === 'almost') flagged.push({ word, index })
    return { word, index, status }
  })

  // If every word was heard clearly, celebrate instead of inventing a coaching moment.
  if (!flagged.length && results.length) {
    return {
      score: 100,
      results,
      flagged: [],
      feedbackIcons: ['star', 'heart'],
      hint: 'قراءة جميلة وواضحة. أنا فخور بك.',
      mock: true,
    }
  }

  const score = Math.round(((results.length - flagged.length) / Math.max(1, results.length)) * 100)
  return {
    score,
    results,
    flagged,
    feedbackIcons: ['ear', 'heart'],
    hint: flagged[0]?.word ? `لنسمع «${flagged[0].word}» معاً مرة أخرى، ونقسمها إلى أصوات.` : 'قراءة جميلة.',
    mock: true,
  }
}

const SIMULATION_MAP = {
  focused: {
    id: 'focused',
    label: 'مركّز',
    description: 'عينان على الشاشة، إيقاع هادئ.',
    attention: 'focused',
    focusScore: 0.91,
    frustration: 0.08,
    readingPosition: 0.78,
    icon: 'eye',
    color: 'mint',
    log: 'إشارات الانتباه مرتفعة ← يقترح المخطط تحدياً قصيراً إضافياً بعد الدرس.',
    reaction: 'أنت مركّز وهادئ! أرى عينيك معي. لنكمل بثقة.',
    icons: ['eye', 'star'],
    action: 'challenge',
  },
  distracted: {
    id: 'distracted',
    label: 'مشتّت',
    description: 'نظرات بعيدة عن الشاشة، وتوقف قصير.',
    attention: 'away',
    focusScore: 0.38,
    frustration: 0.22,
    readingPosition: 0.31,
    icon: 'eyeOff',
    color: 'sun',
    log: 'رصد المراقب نظرات بعيدة وتوقفاً 35 ثانية ← تبسيط النشاط وتقليل الخيارات.',
    reaction: 'أنا هنا معك. لنرجع خطوة صغيرة ونكمل بهدوء.',
    icons: ['eye', 'heart'],
    action: 'simplify',
  },
  frustrated: {
    id: 'frustrated',
    label: 'متضايق',
    description: 'محاولات متكررة، وشد في تعبير الوجه.',
    attention: 'strained',
    focusScore: 0.52,
    frustration: 0.74,
    readingPosition: 0.44,
    icon: 'heart',
    color: 'coral',
    log: 'أشارت إشارات الضيق إلى 3 محاولات صعبة ← أوقف المعلم العدّ وأظهر تلميحاً بصرياً.',
    reaction: 'لنجرب معاً. لا شيء يستعجلنا. سأجعلها أسهل.',
    icons: ['heart', 'lightbulb'],
    action: 'simplify',
  },
  confused: {
    id: 'confused',
    label: 'محتار',
    description: 'توقف عند كلمة وصوت سؤال.',
    attention: 'focused',
    focusScore: 0.7,
    frustration: 0.34,
    readingPosition: 0.39,
    icon: 'help',
    color: 'lilac',
    log: 'طلب الطفل شرحاً مختلفاً ← عرض المعلم صورة ومقاطع صوتية بدلاً من النص.',
    reaction: 'سأشرح بطريقة أخرى: صورة ومقاطع. هل هذا أوضح؟',
    icons: ['image', 'ear'],
    action: 'explain',
  },
}

export const SIMULATED_STATES = Object.values(SIMULATION_MAP)

export function getSimulatedState(id) {
  return SIMULATION_MAP[id] || null
}

/** On-device attention estimate (mock). No frames ever leave the device in the real plan. */
export async function estimateAttention({ cameraEnabled = false, mockState = 'focused' } = {}) {
  if (!cameraEnabled) {
    return {
      cameraEnabled: false,
      attention: 'unknown',
      focusScore: null,
      frustration: null,
      readingPosition: null,
      onDevice: true,
      note: 'الكاميرا مغلقة. لا تُجمع أي إشارات بصرية.',
    }
  }
  await delay(260)
  const sim = SIMULATION_MAP[mockState] || SIMULATION_MAP.focused
  return {
    cameraEnabled: true,
    attention: sim.attention,
    focusScore: sim.focusScore,
    frustration: sim.frustration,
    readingPosition: sim.readingPosition,
    onDevice: true,
    note: 'المعالجة على الجهاز فقط. لا يتم حفظ أي فيديو.',
    mock: true,
  }
}

export function summarizeSignals(perception = {}) {
  const attention =
    perception.focusScore == null
      ? 'غير متاح (الكاميرا مغلقة)'
      : perception.focusScore > 0.7
        ? 'مرتفع'
        : perception.focusScore > 0.45
          ? 'متوسط'
          : 'منخفض'
  return {
    attention,
    frustration:
      perception.frustration == null
        ? 'غير متاح'
        : perception.frustration > 0.6
          ? 'مرتفع'
          : perception.frustration > 0.3
            ? 'متوسط'
            : 'منخفض',
    readingPosition:
      perception.readingPosition == null ? null : Math.round(perception.readingPosition * 100),
    onDevice: true,
    summary: `انتباه ${attention}، ضيق ${perception.frustration > 0.6 ? 'مرتفع' : 'منخفض'}، موضع القراءة ${
      perception.readingPosition == null ? 'غير معروف' : `${Math.round(perception.readingPosition * 100)}%`
    }.`,
  }
}

export const perception = {
  interpretUtterance,
  listenForCommand,
  assessPronunciation,
  estimateAttention,
  summarizeSignals,
  getSimulatedState,
  VOICE_COMMANDS,
  SIMULATED_STATES,
}
export default perception

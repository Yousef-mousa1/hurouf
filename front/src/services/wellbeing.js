/**
 * Wellbeing Monitor agent.
 * Detects frustration or distraction from lightweight, privacy-friendly signals
 * (idle time, repeated attempts, session length) and proposes the gentlest useful action.
 * It never punishes and never surfaces the word "wrong".
 */
import { delay } from '../lib/utils'
import { SERVICE_CONFIG, apiPost } from './config'

const COPY = {
  idle: {
    state: 'distracted',
    action: 'nudge',
    icons: ['wave', 'ear'],
    message: 'أنا هنا معك. هل نكمل أم نأخذ استراحة صغيرة؟',
    log: 'رصد توقفاً لمدة 35 ثانية ← ناداه المعلم بلطف واقترح خطوة أصغر.',
  },
  frustrated: {
    state: 'frustrated',
    action: 'simplify',
    icons: ['heart', 'lightbulb'],
    message: 'لنجرب معاً. سأجعلها أسهل وأقرب.',
    log: 'ثلاث محاولات متتالية ← بسّط المعلم التمرين وأظهر تلميحاً بصرياً دون ذكر خطأ.',
  },
  longSession: {
    state: 'tired',
    action: 'break',
    icons: ['moon', 'flower'],
    message: 'تعبنا قليلاً. هيا نتنفس معاً مثل النسمة.',
    log: 'اكتمل مؤقت الجلسة الهادئ ← اقترح المراقب استراحة تنفّس قبل الدرس التالي.',
  },
  calm: {
    state: 'calm',
    action: 'continue',
    icons: ['smile', 'star'],
    message: 'إيقاعك هادئ وجميل. نكمل؟',
    log: 'المؤشرات هادئة ← استمرار الجلسة دون تغيير.',
  },
}

export async function evaluateWellbeing(signals = {}, { useMock = SERVICE_CONFIG.useMock } = {}) {
  if (!useMock) return apiPost('/wellbeing', signals)
  await delay(360)
  const { idleSeconds = 0, mistakes = 0, sessionMinutes = 0 } = signals
  let key = 'calm'
  if (mistakes >= 3) key = 'frustrated'
  else if (idleSeconds >= 30) key = 'idle'
  else if (sessionMinutes >= 6) key = 'longSession'
  return { ...COPY[key], key, signals, mock: true }
}

export const wellbeing = { evaluateWellbeing }
export default wellbeing

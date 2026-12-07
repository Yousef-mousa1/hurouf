/**
 * Planner agent.
 * Chooses the next lesson and a small, explainable remediation plan from the learner profile.
 * Real: this is the ideal place to call an LLM with the profile + curriculum as context,
 * or to run deterministic pedagogical rules (recommended for safety and auditability).
 */
import { delay } from '../lib/utils'
import { JOURNEY } from '../data/lessons'
import { profilerSummary } from './learnerProfiler'
import { SERVICE_CONFIG, apiPost } from './config'

export async function plan({ profile = {}, completed = [], journey = JOURNEY } = {}) {
  if (!SERVICE_CONFIG.useMock) return apiPost('/plan', { profile, completed })
  await delay(420)

  const completedSet = new Set(completed)
  const next = journey.find((node) => !completedSet.has(node.lessonId)) || journey[0]
  const summary = profilerSummary(profile)
  const focus = summary.focusLetters
  const pair = summary.topPair

  const suggestions = []
  if (focus.includes('ب') || focus.includes('ت')) {
    suggestions.push({
      title: 'لعبة النقاط قبل القراءة',
      body: 'يفرق الطفل بين ب/ت بصرياً عندما تُلوّن النقاط ويُسمّى عددها بصوت هادئ.',
      agent: 'planner',
    })
  }
  if (pair) {
    suggestions.push({
      title: `تهيئة ${pair.pair.join('/')} في جلسة قصيرة`,
      body: 'ابدأ بمقارنة حرفين فقط، ثم أضف الثالث بعد نجاحين متتاليين.',
      agent: 'profiler',
    })
  }
  suggestions.push({
    title: 'قراءة مشتركة 4 دقائق',
    body: 'اجلس بجانب الطفل، واتركه يتبع الكلمة المضيئة بدلاً من تصحيح النطق.',
    agent: 'tutor',
  })

  return {
    nextLessonId: next.lessonId,
    focusLetters: focus,
    rationale: pair
      ? `تكرر التباس ${pair.pair.join('/')} ${pair.count} مرات؛ نبدأ بلعبة نقاط قصيرة ثم نعود للحرف.`
      : 'التقدم متوازن؛ نكمل الدرس التالي مع تكرار صوتي قصير.',
    suggestions,
    mock: true,
  }
}

export const planner = { plan }
export default planner

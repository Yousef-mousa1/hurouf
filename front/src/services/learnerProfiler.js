/**
 * Learner Profiler agent.
 * Turns raw events into a small, explainable picture of which letters are confused.
 * Real: store events in your DB and fit a per-letter confusion matrix over time.
 */
export const LETTER_NAMES = {
  ب: 'الباء',
  ت: 'التاء',
  ث: 'الثاء',
  ج: 'الجيم',
  ح: 'الحاء',
  خ: 'الخاء',
  د: 'الدال',
  ذ: 'الذال',
  ر: 'الراء',
  ز: 'الزاي',
  ع: 'العين',
  غ: 'الغين',
  ن: 'النون',
  ي: 'الياء',
}

export function topMistakes(mistakes = {}, limit = 5) {
  return Object.entries(mistakes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([letter, count]) => ({ letter, count, name: LETTER_NAMES[letter] || letter }))
}

export function topConfusions(confusions = [], limit = 3) {
  return [...confusions].sort((a, b) => b.count - a.count).slice(0, limit)
}

export function shouldRemediate(mistakeCount = 0) {
  if (mistakeCount >= 3) return { level: 'remediate', easier: true, addGame: true }
  if (mistakeCount >= 2) return { level: 'hint', easier: false, addGame: false }
  return { level: 'none', easier: false, addGame: false }
}

export function profilerSummary(profile = {}) {
  const mistakes = profile.mistakes || {}
  const top = topMistakes(mistakes, 4)
  const total = Object.values(mistakes).reduce((a, b) => a + b, 0)
  const strength = Object.entries(mistakes)
    .filter(([, count]) => count === 0)
    .map(([letter]) => letter)
  return {
    top,
    total,
    strength,
    topPair: topConfusions(profile.confusions, 1)[0] || null,
    focusLetters: top.slice(0, 2).map((t) => t.letter),
  }
}

export const profiler = { topMistakes, topConfusions, shouldRemediate, profilerSummary }
export default profiler

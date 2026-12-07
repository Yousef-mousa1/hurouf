/**
 * Results of the focus games, kept on this device (localStorage) for the parent dashboard.
 * Only counts are stored: no audio, no video, nothing personal.
 *
 *   saveFocusResult({ game, correct, tries, ms, streak })
 *   listFocusResults()      → newest first
 *   summarizeFocus()        → per game: { plays, accuracy, bestStreak, avgSeconds, last }
 */
import { getActiveStudent } from './students'
import { CHALLENGES } from './focusChallenges'

const KEY = 'hurouf.focusGames.v1'
const MAX = 120

export const FOCUS_GAMES = {
  ...Object.fromEntries(Object.entries(CHALLENGES).map(([id, { title: [ar, en] }]) => [id, { ar, en }])),
  arrows: { ar: 'ترتيب الأسهم', en: 'Arrow order' },
  find: { ar: 'دوّر على الحرف', en: 'Find the letter' },
  pairs: { ar: 'الأزواج', en: 'Memory pairs' },
  listen: { ar: 'اسمع واضغط', en: 'Listen and tap' },
}

export function listFocusResults() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveFocusResult({ game, correct = 0, tries = 0, ms = 0, streak = 0 }) {
  const entry = {
    game,
    correct,
    tries,
    accuracy: tries ? Math.round((correct / tries) * 100) : 0,
    seconds: Math.round(ms / 1000),
    streak,
    // Who played: the logged-in student (only an id and a first name, kept on this device).
    studentId: getActiveStudent()?.id || null,
    studentName: getActiveStudent()?.name || null,
    at: new Date().toISOString(),
  }
  try {
    localStorage.setItem(KEY, JSON.stringify([entry, ...listFocusResults()].slice(0, MAX)))
  } catch {
    /* storage full or blocked: the game still works */
  }
  return entry
}

export function summarizeFocus(list = listFocusResults()) {
  const out = {}
  for (const id of Object.keys(FOCUS_GAMES)) {
    const plays = list.filter((r) => r.game === id)
    if (!plays.length) continue
    const sum = (key) => plays.reduce((total, r) => total + (r[key] || 0), 0)
    const tries = sum('tries')
    out[id] = {
      plays: plays.length,
      accuracy: tries ? Math.round((sum('correct') / tries) * 100) : 0,
      bestStreak: Math.max(...plays.map((r) => r.streak || 0)),
      avgSeconds: Math.round(sum('seconds') / plays.length),
      last: plays[0].at,
    }
  }
  return out
}

/** Small helper for the games: counts taps, the longest run of right taps, and time. */
export function createScore() {
  const started = Date.now()
  let correct = 0
  let tries = 0
  let run = 0
  let streak = 0
  return {
    hit() {
      correct += 1
      tries += 1
      run += 1
      streak = Math.max(streak, run)
    },
    miss() {
      tries += 1
      run = 0
    },
    result(game) {
      return { game, correct, tries, ms: Date.now() - started, streak }
    },
  }
}

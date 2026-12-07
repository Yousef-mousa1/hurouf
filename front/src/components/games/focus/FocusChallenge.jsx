import { useEffect, useState } from 'react'
import { ArrowUpRight, Check, LockKeyhole, RotateCcw, Trophy } from 'lucide-react'
import { CHALLENGES } from '../../../data/focusChallenges'
import { saveFocusResult } from '../../../data/focusResults'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'
import ArrowPathsGame from './ArrowPathsGame'
import PictureChallenges from './PictureChallenges'
import RobotChallenge from './RobotChallenge'

const button = 'focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-ink disabled:opacity-60'

function readPractice(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {}
  } catch {
    return {}
  }
}

async function loadScores(game, owner, payload, signal) {
  const response = await fetch(`/api/focus-leaderboard?game=${encodeURIComponent(game)}`, payload ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner, ...payload }), signal,
  } : { signal })
  if (!response.ok) throw new Error('leaderboard_unavailable')
  const data = await response.json()
  if (data.owner !== owner || data.game !== game) throw new Error('account_changed')
  return data
}

export default function FocusChallenge({ game, session, lang, speak, sfx }) {
  const L = (ar, en) => pick(lang, ar, en)
  const ranked = session?.role === 'student' && session.cloud
  const key = `hurouf.${game}.practice.${session?.id || 'guest'}`
  const challenge = CHALLENGES[game]
  const Game = game === 'arrowPaths' ? ArrowPathsGame : game === 'robot' ? RobotChallenge : PictureChallenges
  const [practice, setPractice] = useState(() => readPractice(key))
  const [standing, setStanding] = useState(null)
  const [boardError, setBoardError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [level, setLevel] = useState(null)
  const [result, setResult] = useState(null)
  const [saveStatus, setSaveStatus] = useState('idle')

  useEffect(() => {
    if (!ranked) return
    const controller = new AbortController()
    loadScores(game, session.id, null, controller.signal)
      .then(setStanding)
      .catch(() => { if (!controller.signal.aborted) setBoardError(true) })
    return () => controller.abort()
  }, [game, ranked, session?.id, refresh])

  const best = ranked ? Object.fromEntries((standing?.best || []).map(item => [item.level, item.points])) : practice
  const openLevel = (index) => index === 0 || Boolean(best[index - 1])
  const total = Object.values(best).reduce((sum, points) => sum + points, 0)
  const start = (index) => {
    setLevel(index)
    setResult(null)
    setSaveStatus('idle')
    sfx('tap')
  }

  async function saveRanked({ level, moves }) {
    setSaveStatus('saving')
    try {
      setStanding(await loadScores(game, session.id, { level, moves }, AbortSignal.timeout(10000)))
      setBoardError(false)
      setSaveStatus('saved')
    } catch {
      setSaveStatus('error')
    }
  }

  function finish(index, moves, points, stats) {
    saveFocusResult(stats)
    const submitted = { level: index, moves, points }
    setResult(submitted)
    if (ranked) {
      void saveRanked(submitted)
      return
    }
    const updated = { ...practice, [index]: Math.max(practice[index] || 0, points) }
    setPractice(updated)
    try { localStorage.setItem(key, JSON.stringify(updated)) } catch { /* continue for this session */ }
  }

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-5">
      {level === null && (
        <section className="w-full">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink">{L('المستويات', 'Levels')}</h2>
            <span className="rounded-full bg-mint/35 px-3 py-2 text-sm font-bold text-ink">{L(`مجموعك: ${total} نقطة`, `Your total: ${total} points`)}</span>
          </div>
          <p className="mb-3 text-sm text-inkSoft">
            {game === 'arrowPaths' ? L('كل سهم يخرج يكسبك ١٠ نقاط. حافظ على نقاط المكافأة بتقليل المحاولات المسدودة والتلميحات.', 'Earn 10 points for every arrow you clear. Keep your bonus by avoiding blocked moves and using fewer hints.') : L(...challenge.intro)}
          </p>
          <div className="grid gap-2 min-[370px]:grid-cols-2 sm:grid-cols-3">
            {challenge.levels.map((_, index) => (
              <button key={index} type="button" disabled={!openLevel(index) || (ranked && !standing)}
                onClick={() => start(index)} className={cn(button, 'justify-between border border-ink/10 bg-paper text-start')}>
                <span>
                  <span className="block">{L(`المستوى ${index + 1}`, `Level ${index + 1}`)}</span>
                  {best[index] > 0 && <span className="block text-xs text-inkSoft">{L(`أفضل نتيجة: ${best[index]}`, `Best: ${best[index]}`)}</span>}
                </span>
                {best[index] ? <Check size={18} aria-hidden="true" /> : openLevel(index) ? <ArrowUpRight size={18} aria-hidden="true" /> : <LockKeyhole size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </section>
      )}

      {level !== null && !result && <Game key={level} game={game} level={level} lang={lang} speak={speak} sfx={sfx} onFinish={finish} />}

      {result && (
        <section className="w-full rounded-3xl border border-ink/10 bg-paper p-4 text-center sm:p-6">
          <h2 className="text-xl font-bold text-ink">{L(`أحسنت! جمعت ${result.points} نقطة`, `Well done! You earned ${result.points} points`)}</h2>
          {ranked && (
            <p role="status" className="mt-2 text-sm text-inkSoft">
              {saveStatus === 'saving' ? L('بنحفظ نقاطك…', 'Saving your points…')
                : saveStatus === 'error' ? L('حفظ النقاط متمّش. جرّب تاني.', 'Points could not be saved. Try again.')
                : L('أفضل نتيجة اتحفظت في الترتيب.', 'Your best score was saved to the leaderboard.')}
            </p>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {saveStatus === 'error' && <button type="button" onClick={() => saveRanked(result)} className={cn(button, 'bg-sun/45')}>{L('حاول الحفظ تاني', 'Retry save')}</button>}
            {level < challenge.levels.length - 1 && openLevel(level + 1) && saveStatus !== 'saving' && saveStatus !== 'error' && (
              <button type="button" onClick={() => start(level + 1)} className={cn(button, 'bg-mint/45')}>{L('المستوى التالي', 'Next level')}</button>
            )}
            <button type="button" onClick={() => start(level)} disabled={saveStatus === 'saving' || saveStatus === 'error'} className={cn(button, 'bg-sky/40')}>
              <RotateCcw size={17} aria-hidden="true" /> {L('أعد المستوى', 'Replay level')}
            </button>
            <button type="button" onClick={() => { setResult(null); setLevel(null) }} disabled={saveStatus === 'saving'} className={cn(button, 'border border-ink/10')}>
              {L('كل المستويات', 'All levels')}
            </button>
          </div>
        </section>
      )}

      <section className="w-full rounded-3xl border border-ink/10 bg-paper p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-ink"><Trophy size={21} aria-hidden="true" /> {L('ترتيب طلاب الفصل', 'Class leaderboard')}</h2>
        {!ranked && <p className="mt-2 text-sm text-inkSoft">{L('ادخل بحساب الطالب اللي عمله المدرس عشان نقاطك تدخل ترتيب الفصل.', 'Sign in with the account your teacher created to join your class leaderboard.')}</p>}
        {ranked && boardError && (
          <button type="button" className={cn(button, 'mt-2 bg-sky/40')} onClick={() => { setBoardError(false); setRefresh(value => value + 1) }}>
            {L('حاول تحميل الترتيب تاني', 'Reload leaderboard')}
          </button>
        )}
        {ranked && !standing && !boardError && <p role="status" className="mt-2 text-sm text-inkSoft">{L('بنحمّل الترتيب…', 'Loading the leaderboard…')}</p>}
        {standing?.entries.length === 0 && <p className="mt-2 text-sm text-inkSoft">{L('خلّص أول مستوى عشان تظهر في الترتيب.', 'Finish a level to appear on the leaderboard.')}</p>}
        {standing?.entries.length > 0 && (
          <ol className="mt-3 space-y-2">
            {standing.entries.map(({ rank, alias, points, own }) => (
              <li key={alias} className={cn('flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm text-ink', own ? 'bg-mint/40 font-bold' : 'bg-cream/70')}>
                <span className="flex items-center gap-2">
                  <span className="tabular-nums">#{rank}</span>
                  {own ? L('إنت', 'You') : L('طالب', 'Student')}
                  <bdi className="text-xs text-inkSoft">{alias}</bdi>
                </span>
                <span className="tabular-nums">{L(`${points} نقطة`, `${points} points`)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

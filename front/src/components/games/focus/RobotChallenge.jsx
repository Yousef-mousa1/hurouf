import { useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bot, Play, Star, Undo2 } from 'lucide-react'
import { CHALLENGES, gradeFocusLevel, walkRobot } from '../../../data/focusChallenges'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'
import { gameButton } from './PictureChallenges'

const directions = [
  [ArrowUp, 'فوق', 'Up'], [ArrowRight, 'يمين', 'Right'],
  [ArrowDown, 'تحت', 'Down'], [ArrowLeft, 'شمال', 'Left'],
]

export default function RobotChallenge({ level, lang, speak, sfx, onFinish }) {
  const L = (ar, en) => pick(lang, ar, en)
  const board = CHALLENGES.robot.levels[level]
  const [moves, setMoves] = useState([])
  const [position, setPosition] = useState(() => walkRobot(board, []))
  const [tries, setTries] = useState(0)
  const [started] = useState(Date.now)
  const points = position.finished ? gradeFocusLevel('robot', level, moves) : null

  function run() {
    const next = walkRobot(board, moves)
    setPosition(next)
    setTries(value => value + 1)
    if (next.finished) {
      sfx('stars')
      speak('الروبوت وصل للنجمة!', 'The robot reached the star!')
    } else {
      sfx('soft')
      speak('راجع آخر خطوة وجرّب تاني.', 'Check your steps and try again.')
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <p className="text-center font-semibold text-ink">
        {L('اختار خطوات الروبوت وبعدين شغّله. كل ما كان الطريق أقصر، تاخد نقاط أكتر.', 'Plan the steps, then run the robot. A shorter route earns more points.')}
      </p>
      <div dir="ltr" role="group" aria-label={L('لوحة الروبوت', 'Robot board')}
        className="grid w-full max-w-72 gap-1.5 rounded-3xl bg-cream/75 p-2"
        style={{ gridTemplateColumns: `repeat(${board[0].length}, minmax(0, 1fr))` }}>
        {board.flatMap((line, row) => [...line].map((cell, col) => {
          const here = position.row === row && position.col === col
          return <div key={`${row}-${col}`} aria-label={here ? L('روبوت', 'Robot') : cell === 'G' ? L('نجمة', 'Star') : cell === '#' ? L('حاجز', 'Wall') : undefined}
            className={cn('grid aspect-square min-h-9 place-items-center rounded-xl border border-ink/10', cell === '#' ? 'bg-ink/20' : 'bg-paper', here && 'bg-mint/55')}>
            {here ? <Bot size={23} className="text-tealDeep" aria-hidden="true" />
              : cell === 'G' ? <Star size={23} className="text-sunDeep" fill="currentColor" aria-hidden="true" /> : null}
          </div>
        }))}
      </div>
      <ol dir="ltr" aria-label={L('خطوات الروبوت', 'Robot commands')}
        className="flex min-h-12 w-full flex-wrap content-center gap-1.5 rounded-xl bg-cream/70 p-2">
        {moves.map((move, index) => {
          const [Icon, ar, en] = directions[move]
          return <li key={index} aria-label={L(ar, en)} className="grid size-7 place-items-center rounded-lg bg-paper text-ink"><Icon size={17} aria-hidden="true" /></li>
        })}
      </ol>
      {points === null && (
        <>
          <div dir="ltr" className="grid w-full grid-cols-2 gap-2 min-[370px]:grid-cols-4">
            {directions.map(([Icon, ar, en], index) => (
              <button key={en} type="button" aria-label={L(ar, en)} disabled={moves.length >= 40}
                className={cn(gameButton, 'bg-sky/40')} onClick={() => {
                  setMoves([...moves, index])
                  setPosition(walkRobot(board, []))
                }}><Icon aria-hidden="true" /></button>
            ))}
          </div>
          <p role="status" className="text-center text-sm text-inkSoft">
            {position.invalid ? L('فيه حاجز في الطريق. عدّل الخطوات.', 'The route is blocked. Edit your steps.') : L(`${moves.length} خطوة`, `${moves.length} steps`)}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" disabled={!moves.length} className={cn(gameButton, 'bg-cream')} onClick={() => {
              setMoves(moves.slice(0, -1)); setPosition(walkRobot(board, []))
            }}><Undo2 size={18} aria-hidden="true" />{L('ارجع خطوة', 'Undo step')}</button>
            <button type="button" disabled={!moves.length} className={cn(gameButton, 'bg-mint/45')} onClick={run}>
              <Play size={18} aria-hidden="true" />{L('شغّل الروبوت', 'Run robot')}
            </button>
          </div>
        </>
      )}
      {points !== null && (
        <button type="button" className={cn(gameButton, 'bg-mint/45')} onClick={() => onFinish(level, moves, points, {
          game: 'robot', correct: 1, tries, ms: Date.now() - started, streak: 1,
        })}>{L('اعتمد النتيجة', 'Finish level')}</button>
      )}
    </div>
  )
}

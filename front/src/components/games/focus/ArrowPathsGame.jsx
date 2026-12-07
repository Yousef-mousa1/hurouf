import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Ear, Lightbulb } from 'lucide-react'
import { ARROW_COLUMNS, ARROW_LEVELS, BLOCKED_COST, CLEAR_POINTS, HINT_COST, HINT_MOVE, createArrowGrid, findArrowBlocker, levelBonus } from '../../../data/arrowPaths'
import { createScore } from '../../../data/focusResults'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'

const DIRECTIONS = {
  '^': { Icon: ArrowUp, ar: 'فوق', en: 'up' },
  'v': { Icon: ArrowDown, ar: 'تحت', en: 'down' },
  '<': { Icon: ArrowLeft, ar: 'شمال', en: 'left' },
  '>': { Icon: ArrowRight, ar: 'يمين', en: 'right' },
}

const WORDS = { ar: ['باب', 'قلم'], en: ['MAP', 'SUN'] }
const ROW_NAMES = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس', 'السابع']

export default function ArrowPathsGame({ level, lang, speak, sfx, onFinish }) {
  const L = (ar, en) => pick(lang, ar, en)
  const [grid, setGrid] = useState(() => createArrowGrid(level))
  const [bonus, setBonus] = useState(() => levelBonus(level))
  const moves = useRef([])
  const [hint, setHint] = useState(null)
  const [blocked, setBlocked] = useState(null)
  const score = useRef(createScore())
  const round = useRef(null)
  const moveFocus = useRef(false)
  const nextButton = useRef(null)
  const remaining = grid.flat().filter((cell) => cell !== '.').length
  const points = score.current.result('arrowPaths').correct * CLEAR_POINTS + bonus
  const wordIndex = Math.floor(level / 3)
  const letters = [...WORDS[lang === 'en' ? 'en' : 'ar'][wordIndex]]
  const revealed = level % 3 + Number(remaining === 0)
  const instructions = () => speak(
    'اضغط على سهم طريقه مفتوح لحد حافة اللوحة. لما تخلّي كل الأسهم تخرج، هتكتشف حرف.',
    'Tap an arrow with a clear path to the edge. Guide every arrow out to reveal a letter.',
  )

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    const nextTarget = remaining ? round.current?.querySelector('button[data-arrow]') : nextButton.current
    nextTarget?.focus()
  }, [grid, remaining])

  function tap(row, col, keyboard) {
    const blocker = findArrowBlocker(grid, row, col)
    setHint(null)
    setBlocked(blocker)
    const index = row * ARROW_COLUMNS + col
    if (blocker !== null) {
      if (bonus) moves.current.push(index)
      setBonus(Math.max(0, bonus - BLOCKED_COST))
      score.current.miss()
      sfx('soft')
      speak('فيه سهم في الطريق. جرّب تفتح المسار الأول.', 'There’s an arrow in the way. Try opening the path first.')
      return
    }

    moves.current.push(index)
    score.current.hit()
    sfx(remaining === 1 ? 'stars' : 'tap')
    moveFocus.current = keyboard
    setGrid(grid.map((cells, rowIndex) =>
      rowIndex === row ? cells.map((cell, colIndex) => colIndex === col ? '.' : cell) : cells))
    if (remaining === 1) {
      const ar = WORDS.ar[wordIndex]
      const en = WORDS.en[wordIndex]
      if (revealed === 2) speak(`جمّعت الحروف! الكلمة هي ${ar}.`, `You found all the letters! The word is ${en}.`)
      else speak(`لقيت حرف ${ar[revealed]}!`, `You found the letter ${en[revealed]}!`)
    }
  }

  function showHint() {
    for (const [row, cells] of grid.entries()) {
      const col = cells.findIndex((cell, index) => cell !== '.' && findArrowBlocker(grid, row, index) === null)
      if (col < 0) continue
      if (hint === null && bonus) moves.current.push(HINT_MOVE)
      if (hint === null) setBonus(Math.max(0, bonus - HINT_COST))
      setBlocked(null)
      setHint(row * ARROW_COLUMNS + col)
      const direction = DIRECTIONS[cells[col]]
      speak(`جرّب السهم اللي ناحيته ${direction.ar} في الصف ${ROW_NAMES[row]}.`, `Try the arrow pointing ${direction.en} in row ${row + 1}.`)
      return
    }
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <p className="max-w-sm text-center text-sm text-inkSoft">
        {L('طلّع الأسهم من اللوحة وافتح حرف جديد في كل مرحلة.', 'Guide the arrows out and uncover a letter in each level.')}
      </p>

      <div className="flex w-full flex-wrap justify-center gap-x-4 gap-y-2 text-sm font-bold text-ink">
        <span>{L(`المرحلة ${level + 1} من ${ARROW_LEVELS.length}`, `Level ${level + 1} of ${ARROW_LEVELS.length}`)}</span>
        <span className="tabular-nums">{L(`${points} نقطة`, `${points} points`)}</span>
      </div>
      <div className="flex gap-2" aria-label={L('الحروف المكتشفة', 'Discovered letters')} aria-live="polite">
        {letters.map((letter, index) => (
          <span key={index} className={cn('grid size-12 place-items-center rounded-2xl border border-ink/10 text-xl font-bold', index < revealed ? 'bg-mint/40 text-ink' : 'bg-paper text-inkFaint')}>
            {index < revealed ? letter : '·'}
          </span>
        ))}
      </div>

      {revealed === letters.length && (
        <p className="font-display text-3xl font-bold text-ink" role="status">{L(WORDS.ar[wordIndex], WORDS.en[wordIndex])}</p>
      )}

      <div ref={round} dir="ltr" role="group" aria-label={L('لوحة الأسهم', 'Arrow board')}
        className="grid w-full max-w-[19rem] grid-cols-3 gap-2 rounded-[1.6rem] border border-ink/10 bg-cream/80 p-2 sm:p-3">
        {grid.flatMap((cells, row) => cells.map((cell, col) => {
          const index = row * ARROW_COLUMNS + col
          const direction = DIRECTIONS[cell]
          if (!direction) return <div key={index} className="min-h-[72px] rounded-xl border border-dashed border-ink/15" aria-hidden="true" />
          const { Icon } = direction
          return (
            <button
              key={index} type="button" data-arrow
              aria-label={L(`سهم ${direction.ar}، صف ${row + 1}، عمود ${col + 1}`, `Arrow ${direction.en}, row ${row + 1}, column ${col + 1}`)}
              onClick={(event) => tap(row, col, event.detail === 0)}
              className={cn('focus-ring grid min-h-[72px] place-items-center rounded-xl border border-ink/10 bg-paper text-ink shadow-soft hover:bg-sky/45', index === blocked && 'ring-2 ring-sunDeep', index === hint && 'bg-mint/45 ring-2 ring-mintDeep')}
            >
              <Icon className="size-8" aria-hidden="true" />
            </button>
          )
        }))}
      </div>

      {remaining === 0 ? (
        <button ref={nextButton} type="button" onClick={() => onFinish(level, moves.current, points, score.current.result('arrowPaths'))} className="focus-ring min-h-[72px] rounded-2xl bg-mint/40 px-6 font-bold text-ink">
          {L('اعتمد النتيجة', 'Finish level')}
        </button>
      ) : (
        <>
          <p role="status" className="text-center text-sm text-inkSoft">
            {blocked !== null ? L('فيه سهم في الطريق. جرّب تفتح المسار الأول.', 'There’s an arrow in the way. Try opening the path first.') : L(`${remaining} سهم باقي`, `${remaining} arrows left`)}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={instructions} className="focus-ring flex min-h-[72px] items-center gap-2 rounded-2xl bg-sky/40 px-4 text-sm font-bold text-ink">
              <Ear className="size-5" aria-hidden="true" /> {L('اسمع الطريقة', 'Hear instructions')}
            </button>
            <button type="button" onClick={showHint} className="focus-ring flex min-h-[72px] items-center gap-2 rounded-2xl bg-sun/40 px-4 text-sm font-bold text-ink">
              <Lightbulb className="size-5" aria-hidden="true" /> {L('مساعدة', 'Hint')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

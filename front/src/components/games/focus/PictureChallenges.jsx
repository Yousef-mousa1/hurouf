import { useRef, useState } from 'react'
import { Ear } from 'lucide-react'
import { CHALLENGES, choiceProgress, gradeFocusLevel } from '../../../data/focusChallenges'
import { createScore } from '../../../data/focusResults'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'

const pictures = {
  flower: ['🌷', 'زهرة', 'flower'], seed: ['🌱', 'زرع البذرة', 'plant the seed'],
  water: ['💧', 'ميّه', 'water'], food: ['🍳', 'الفطار جاهز', 'breakfast is ready'],
  pan: ['🥣', 'نكسر البيضة', 'crack the egg'], egg: ['🥚', 'نجهّز البيضة', 'get an egg'],
  stove: ['🔥', 'نسوّي البيضة', 'cook the egg'], parcel: ['📦', 'نلف الهدية', 'wrap the gift'],
  gift: ['🧸', 'نختار هدية', 'choose a gift'], wash: ['🧼', 'صابون', 'soap'],
  bow: ['🎀', 'نحط شريطة', 'tie a ribbon'], brush: ['🪥', 'فرشة', 'brush'],
  book: ['📕', 'كتاب', 'book'], pen: ['✏️', 'قلم', 'pencil'], bag: ['🎒', 'شنطة', 'backpack'],
  ball: ['⚽', 'كورة', 'ball'], sun: ['☀️', 'شمس', 'sun'], moon: ['🌙', 'قمر', 'moon'],
  apple: ['🍎', 'تفاحة', 'apple'], bird: ['🐦', 'عصفور', 'bird'], pear: ['🍐', 'كمثرى', 'pear'],
  circle: ['🔵', 'دايرة', 'circle'], square: ['🟩', 'مربع', 'square'],
  triangle: ['🔺', 'مثلث', 'triangle'], star: ['⭐', 'نجمة', 'star'],
}

export const gameButton = 'focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-2xl px-4 font-bold text-ink disabled:opacity-50'
const grid = 'grid w-full grid-cols-3 gap-2'
const tile = 'grid min-h-[72px] min-w-0 place-items-center rounded-2xl border border-ink/10 bg-paper text-3xl'

function Symbol({ picture, lang }) {
  if (!picture) return <span aria-hidden="true">؟</span>
  const [icon, ar, en] = pictures[picture]
  return <span role="img" aria-label={pick(lang, ar, en)}>{icon}</span>
}

export default function PictureChallenges({ game, level, lang, speak, sfx, onFinish }) {
  const L = (ar, en) => pick(lang, ar, en)
  const puzzle = CHALLENGES[game].levels[level]
  const isChange = game === 'change'
  const [view, setView] = useState(isChange ? 'memorize' : 'play')
  const [moves, setMoves] = useState([])
  const [chosen, setChosen] = useState([])
  const [message, setMessage] = useState(null)
  const [caption, setCaption] = useState(false)
  const score = useRef(createScore())
  const progress = choiceProgress(puzzle, moves)
  const points = gradeFocusLevel(game, level, moves)

  function choose(index) {
    const next = [...moves, index]
    const attempt = choiceProgress(puzzle, next)
    if (attempt.correct === progress.correct) {
      score.current.miss()
      setMessage(L('بص مرة كمان وجرّب اختيار تاني.', 'Take another look and try another choice.'))
      if (attempt.misses <= 8) setMoves(next)
      sfx('soft')
      return
    }
    setMoves(next)
    setChosen([...chosen, index])
    setMessage(null)
    score.current.hit()
    sfx(attempt.finished ? 'stars' : 'tap')
    if (attempt.finished && game === 'story') speak(...puzzle.spoken)
  }

  const choices = (view === 'memorize' ? puzzle.before : puzzle.options)
  const repeatedChoices = game === 'pattern'
  const storyAnswer = game === 'story' ? chosen.map(choice => puzzle.options[choice]) : null
  const patternAnswer = game === 'pattern' ? [...puzzle.prefix, ...chosen.map(choice => puzzle.options[choice])] : null
  return (
    <div className="flex w-full max-w-lg flex-col items-center gap-4">
      <p className="text-center font-semibold text-ink">
        {view === 'memorize' ? L('بُص على الصور وافتكر أماكنها.', 'Look at the pictures and remember their places.')
          : isChange ? L('اختار الصور اللي اتغيّرت.', 'Pick the pictures that changed.')
            : L(...CHALLENGES[game].intro)}
      </p>

      {(patternAnswer || storyAnswer) && (
        <ol dir={lang === 'en' ? 'ltr' : 'rtl'} aria-label={L('الترتيب الحالي', 'Current sequence')}
          className="flex w-full flex-wrap justify-center gap-2 rounded-2xl bg-cream/70 p-2">
          {Array.from({ length: (puzzle.prefix?.length || 0) + puzzle.answer.length }, (_, index) => (
            <li key={index} className="grid size-10 place-items-center rounded-lg bg-paper text-xl">
              <Symbol picture={(patternAnswer || storyAnswer)[index]} lang={lang} />
            </li>
          ))}
        </ol>
      )}

      {game === 'listenSteps' && (
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => speak(...puzzle.spoken)} className={cn(gameButton, 'bg-sky/45')}>
            <Ear size={20} aria-hidden="true" /> {L('اسمع التعليمات', 'Hear the instructions')}
          </button>
          <button type="button" onClick={() => setCaption(value => !value)} aria-expanded={caption} className={cn(gameButton, 'bg-cream')}>
            {L('التعليمات مكتوبة', 'Read the instructions')}
          </button>
          {caption && <p className="w-full text-center text-sm text-ink">{L(...puzzle.spoken)}</p>}
        </div>
      )}

      <div role="group" aria-label={view === 'memorize' ? L('المشهد الأول', 'Original scene') : L('الاختيارات', 'Choices')} className={grid}>
        {choices.map((picture, index) => view === 'memorize' ? (
          <div key={index} className={tile}><Symbol picture={picture} lang={lang} /></div>
        ) : (
          <button key={index} type="button" disabled={progress.finished || (!repeatedChoices && chosen.includes(index))}
            className={cn(tile, 'focus-ring hover:bg-sky/35 disabled:opacity-60', chosen.includes(index) && !repeatedChoices && 'bg-mint/45')}
            aria-label={L(pictures[picture][1], pictures[picture][2])} onClick={() => choose(index)}>
            <Symbol picture={picture} lang={lang} />
          </button>
        ))}
      </div>

      {view === 'memorize' && (
        <button type="button" className={cn(gameButton, 'bg-mint/45')} onClick={() => {
          setView('play')
          speak('اختار الصور اللي اتغيّرت.', 'Pick the pictures that changed.')
        }}>{L('جاهز، غيّر الصور', 'Ready, change the pictures')}</button>
      )}

      {view === 'play' && (
        <p role="status" className="text-center text-sm text-inkSoft">
          {message || L(`${progress.correct} من ${puzzle.answer.length}`, `${progress.correct} of ${puzzle.answer.length}`)}
        </p>
      )}
      {points !== null && (
        <button type="button" className={cn(gameButton, 'bg-mint/45')}
          onClick={() => onFinish(level, moves, points, score.current.result(game))}>
          {L('اعتمد النتيجة', 'Finish level')}
        </button>
      )}
    </div>
  )
}

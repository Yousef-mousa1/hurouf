import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Ear, RotateCcw, Volume2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { shuffle } from '../../lib/utils'
import Illustration from '../art/Illustration'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'

export default function SpellingStage({
  stage,
  readingMode,
  slow,
  replayKey,
  hint,
  simplified,
  onComplete,
  onMistake,
  onMood,
}) {
  const { say, sfx, coachLine } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const letters = stage.letters
  const makeTiles = () =>
    shuffle(
      [...letters, ...stage.distractors].map((letter, index) => ({
        id: `${letter}-${index}`,
        letter,
      })),
      19,
    )
  const [tiles, setTiles] = useState(makeTiles)
  const [placed, setPlaced] = useState([])
  const [done, setDone] = useState(false)
  const [hintTile, setHintTile] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const slotsRef = useRef(null)
  const dragged = useRef(false)
  const noText = readingMode === 'none'

  useEffect(() => {
    onMood?.('happy')
    say({ text: stage.voice, icons: ['ear', 'hand'], rate: slow ? 0.6 : undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey, slow])

  const nextLetter = letters[placed.length]
  const showGhost = (hint || simplified || attempts >= 2) && !done

  const reset = () => {
    setTiles(makeTiles())
    setPlaced([])
    setDone(false)
    setHintTile(null)
    setAttempts(0)
    sfx('soft')
    say({ text: L('نبدأ من جديد بهدوء.', 'We start again, calmly.'), icons: ['heart'] })
  }

  const place = (tile) => {
    if (done) return
    const index = placed.length
    if (index >= letters.length) return
    const expected = letters[index]
    if (tile.letter === expected) {
      sfx('pop')
      const nextPlaced = [...placed, tile]
      setPlaced(nextPlaced)
      setTiles((list) => list.filter((item) => item.id !== tile.id))
      setHintTile(null)
      if (nextPlaced.length === letters.length) {
        setDone(true)
        onMood?.('encourage')
        onComplete?.()
      }
      return
    }
    setAttempts((value) => value + 1)
    onMistake?.(expected, 'spelling')
    const correctTile = tiles.find((item) => item.letter === expected)
    setHintTile(correctTile?.id || null)
    sfx('soft')
    say({
      text: L(`${coachLine('tryTogether')} استمع: ${expected}.`, `${coachLine('tryTogether')} Listen: ${expected}.`),
      icons: ['heart', 'ear'],
      tone: 'encourage',
    })
  }

  const handleDrop = (tile, info) => {
    if (dragged.current) dragged.current = false
    const rect = slotsRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = info.point.x - window.scrollX
    const y = info.point.y - window.scrollY
    const padding = 50
    if (x >= rect.left - padding && x <= rect.right + padding && y >= rect.top - padding && y <= rect.bottom + padding) {
      place(tile)
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 py-2">
      <div className="flex w-full max-w-2xl items-center justify-between gap-3 rounded-[1.8rem] border border-ink/[0.05] bg-cream/55 p-3">
        <Illustration name={stage.illustration} className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
        <button
          type="button"
          aria-label={L('اسمع الكلمة', 'Hear the word')}
          onClick={() => {
            sfx('soft')
            say({ text: stage.word, icons: ['ear'], rate: slow ? 0.56 : 0.7 })
          }}
          className="focus-ring flex items-center gap-2 rounded-[1.4rem] bg-sky/50 px-4 py-3 text-inkSoft hover:bg-sky/70"
        >
          <Volume2 className="h-6 w-6" />
          {!noText && <span className="reading-text text-xl font-semibold text-ink">{stage.word}</span>}
        </button>
        <button
          type="button"
          aria-label={L('أعد من البداية', 'Start again')}
          onClick={reset}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] text-inkFaint hover:bg-paper"
        >
          <RotateCcw className="h-6 w-6" />
        </button>
      </div>

      <div
        ref={slotsRef}
        className="flex flex-wrap items-center justify-center gap-2 rounded-[1.8rem] border border-dashed border-ink/10 bg-paper/60 px-3 py-4 sm:gap-3"
        dir="rtl"
        aria-label={L('أماكن الحروف', 'Letter places')}
      >
        {letters.map((letter, index) => {
          const filled = placed[index]
          const isNext = index === placed.length
          return (
            <div
              key={`${letter}-${index}`}
              className={cn(
                'flex h-[86px] w-[86px] items-center justify-center rounded-[1.3rem] border bg-cream/65 transition-all duration-500 sm:h-[96px] sm:w-[96px]',
                filled ? 'border-mintDeep/20 bg-mint/30' : 'border-ink/10',
                isNext && !done && 'border-ink/25 bg-paper',
              )}
            >
              {filled ? (
                <span className={cn('font-display font-semibold text-ink', noText ? 'text-2xl opacity-70' : 'text-4xl')}>
                  {filled.letter}
                </span>
              ) : (
                showGhost && isNext ? (
                  <span className="font-display text-4xl font-medium text-inkFaint/25">{letter}</span>
                ) : (
                  <span className="h-2 w-2 rounded-full bg-inkFaint/25" />
                )
              )}
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5" dir="rtl">
        {tiles.map((tile) => (
          <motion.button
            key={tile.id}
            type="button"
            aria-label={L(`حرف ${tile.letter}`, `Letter ${tile.letter}`)}
            drag
            dragSnapToOrigin
            dragElastic={0.12}
            whileDrag={{ scale: 1.06, zIndex: 40 }}
            onDragStart={() => {
              dragged.current = true
              sfx('tap')
              say({ text: tile.letter, icons: ['ear'], rate: slow ? 0.55 : 0.7 })
            }}
            onDragEnd={(event, info) => handleDrop(tile, info)}
            onClick={() => {
              if (dragged.current) {
                dragged.current = false
                return
              }
              sfx('tap')
              say({ text: tile.letter, icons: ['ear'], rate: slow ? 0.55 : 0.7 })
              place(tile)
            }}
            className={cn(
              'focus-ring relative flex h-[86px] w-[86px] cursor-grab flex-col items-center justify-center rounded-[1.4rem] border border-ink/[0.05] shadow-soft transition-all duration-300 active:cursor-grabbing',
              hintTile === tile.id ? 'bg-sun/60 ring-4 ring-sunDeep/30' : 'bg-peach/45 hover:bg-peach/60',
            )}
          >
            <span className={cn('font-display font-semibold text-ink', noText ? 'text-2xl opacity-70' : 'text-4xl')}>
              {tile.letter}
            </span>
            {noText && <Ear className="mt-0.5 h-3.5 w-3.5 text-inkFaint" />}
          </motion.button>
        ))}
        {tiles.length === 0 && done && (
          <span className="flex items-center gap-2 rounded-full bg-mint/50 px-5 py-3 text-sm font-semibold text-mintDeep">
            <Check className="h-5 w-5" /> {L('أحسنت', 'Well done')}
          </span>
        )}
      </div>

      <p className="text-center text-sm text-inkSoft">
        {done ? L('كلمة كاملة! انتقل عندما تكون جاهزاً.', 'A whole word! Move on when you are ready.') : L('اسحب الحرف إلى مكانه، أو اضغطه مرة واحدة.', 'Drag the letter to its place, or tap it once.')}
      </p>
    </div>
  )
}

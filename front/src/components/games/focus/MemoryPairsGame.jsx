import { useEffect, useMemo, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { letterName } from '../../../data/letters'
import { EN_NAMES, SONG_LETTERS, getLetterSong } from '../../../data/letterSongs'
import { createScore } from '../../../data/focusResults'
import { pick } from '../../../i18n/useI18n'
import { cn } from '../../../lib/utils'

const PAIRS = 4

function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Memory pairs: a letter card and a word card that starts with that letter. Turn two cards;
 * a pair stays open, two that do not match turn back quietly. Every card says what it shows.
 */
export default function MemoryPairsGame({ lang, speak, sfx, onFinish }) {
  const deck = useMemo(() => {
    const letters = shuffle(SONG_LETTERS).slice(0, PAIRS)
    const cards = letters.flatMap((letter) => {
      const word = getLetterSong(letter).words[0]
      return [
        { id: `${letter}-l`, letter, kind: 'letter', face: letter },
        { id: `${letter}-w`, letter, kind: 'word', face: word.word, sound: word.sound, meaning: word.meaning },
      ]
    })
    return shuffle(cards)
  }, [])
  const [open, setOpen] = useState([]) // indexes turned this try
  const [matched, setMatched] = useState([]) // letters
  const busy = useRef(false)
  const score = useRef(createScore())

  useEffect(() => {
    speak('اقلب بطاقتين: حرف، وكلمة تبدأ به.', 'Turn two cards: a letter, and a word that starts with it.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tap = (index) => {
    const card = deck[index]
    if (busy.current || open.includes(index) || matched.includes(card.letter)) return
    sfx('tap')
    speak(card.kind === 'letter' ? `حرف ${letterName(card.letter)}` : card.face, card.kind === 'letter' ? EN_NAMES[card.letter] : `${card.sound}, ${card.meaning}`)
    const next = [...open, index]
    setOpen(next)
    if (next.length < 2) return
    const [a, b] = next.map((i) => deck[i])
    busy.current = true
    if (a.letter === b.letter && a.kind !== b.kind) {
      score.current.hit()
      setTimeout(() => {
        sfx('chime')
        const done = [...matched, a.letter]
        setMatched(done)
        setOpen([])
        busy.current = false
        speak(`${a.kind === 'word' ? a.face : b.face} تبدأ بحرف ${letterName(a.letter)}.`, `It starts with ${EN_NAMES[a.letter]}!`)
        if (done.length >= PAIRS) setTimeout(() => onFinish(score.current.result('pairs')), 1500)
      }, 700)
    } else {
      score.current.miss()
      setTimeout(() => {
        setOpen([])
        busy.current = false
      }, 1300)
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="grid w-full max-w-[520px] grid-cols-4 gap-3">
        {deck.map((card, index) => {
          const shown = open.includes(index) || matched.includes(card.letter)
          const done = matched.includes(card.letter)
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => tap(index)}
              aria-label={shown ? card.face : pick(lang, 'بطاقة مقلوبة', 'Face-down card')}
              className={cn(
                'focus-ring flex aspect-[3/4] min-h-[100px] flex-col items-center justify-center rounded-[1.6rem] border transition-colors duration-500',
                done ? 'border-mintDeep/30 bg-mint/55' : shown ? 'border-sunDeep/25 bg-sun/45' : 'border-skyDeep/15 bg-sky/45 hover:bg-sky/60',
              )}
            >
              {shown ? (
                <>
                  <span className={cn('font-display leading-tight text-ink', card.kind === 'letter' ? 'text-5xl' : 'text-2xl')} dir="rtl">
                    {card.face}
                  </span>
                  {card.kind === 'word' && lang === 'en' && <span className="mt-1 text-[10px] text-inkSoft">{card.meaning}</span>}
                </>
              ) : (
                <Sparkles className="h-7 w-7 text-skyDeep/70" />
              )}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-inkFaint">
        {pick(lang, `الأزواج: ${matched.length} من ${PAIRS}`, `Pairs: ${matched.length} of ${PAIRS}`)}
      </p>
    </div>
  )
}

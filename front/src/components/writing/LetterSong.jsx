import { useEffect, useRef, useState } from 'react'
import { Music, Square } from 'lucide-react'
import { getLetterSong } from '../../data/letterSongs'
import { getBankAudio } from '../../services/voiceBank'
import { pick } from '../../i18n/useI18n'
import { cn } from '../../lib/utils'

/**
 * A short chant for the letter: three lines spoken one after another, with the line being
 * spoken highlighted. Each word card can be tapped to hear the word alone. The letter is
 * shown beside each word.
 * Speech goes through `say` (the app voice: bank → Colab → local), awaited line by line.
 */
export default function LetterSong({ letter, lang = 'ar', say, onDraw }) {
  const song = getLetterSong(letter)
  const [line, setLine] = useState(-1)
  const [preparing, setPreparing] = useState(false)
  const run = useRef(0)
  const L = (ar, en) => pick(lang, ar, en)

  const stop = () => {
    run.current += 1
    setLine(-1)
  }

  useEffect(() => stop, [letter])

  if (!song) return null

  const play = async () => {
    const id = ++run.current
    for (let i = 0; i < song.lines.length; i++) {
      if (run.current !== id) return
      setLine(i)
      const text = pick(lang, song.lines[i].ar, song.lines[i].en)
      // A line that is not recorded yet may have no voice right now (live voices busy or off).
      const recorded = await getBankAudio(text, lang === 'en' ? 'en' : 'ar').catch(() => null)
      setPreparing(!recorded)
      await say(text)
      await new Promise((r) => setTimeout(r, 350))
    }
    if (run.current === id) setLine(-1)
  }

  const playing = line >= 0

  return (
    <div className="flex flex-col items-center gap-4">
      <button
        type="button"
        onClick={playing ? stop : play}
        className={cn(
          'focus-ring flex h-[84px] min-w-[220px] items-center justify-center gap-3 rounded-[1.8rem] border px-6 text-base font-bold transition-colors',
          playing ? 'border-skyDeep/20 bg-sky/70 text-inkSoft' : 'border-sunDeep/20 bg-sun/70 text-ink hover:bg-sun',
        )}
      >
        {playing ? <Square className="h-6 w-6" /> : <Music className="h-7 w-7" />}
        {playing ? L('إيقاف', 'Stop') : L('غنِّ نشيد الحرف', 'Sing the letter chant')}
      </button>

      {preparing && playing && (
        <p className="rounded-full bg-sky/50 px-4 py-2 text-xs font-bold text-skyDeep" role="status">
          {L('الصوت يتجهّز… اقرأ السطر المضيء معي', 'The voice is getting ready… read the bright line with me')}
        </p>
      )}

      <ol className="flex w-full max-w-[460px] flex-col gap-2" aria-live="polite">
        {song.lines.map((item, i) => (
          <li
            key={i}
            className={cn(
              'rounded-[1.3rem] px-4 py-3 text-center text-lg leading-relaxed transition-colors duration-300',
              line === i ? 'bg-sun/60 font-bold text-ink ring-2 ring-sunDeep/25' : 'bg-cream/70 text-inkSoft',
            )}
            dir={lang === 'en' ? 'ltr' : 'rtl'}
          >
            {pick(lang, item.ar, item.en)}
          </li>
        ))}
      </ol>

      <div className="grid w-full max-w-[460px] grid-cols-2 gap-3">
        {song.words.map((w) => (
          <button
            key={w.word}
            type="button"
            onClick={() => say(w.word)}
            className="focus-ring flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-[1.6rem] border border-ink/[0.06] bg-paper/80 p-3 hover:bg-cream"
            aria-label={L(`استمع إلى كلمة ${w.word}`, `Hear the word ${w.sound}, ${w.meaning}`)}
          >
            {/* Colouring one letter inside a joined Arabic word breaks unevenly across browsers,
                so the letter is shown beside the word instead. */}
            <span className="flex items-center gap-2" dir="rtl">
              <span className="font-display text-4xl leading-tight text-ink">{w.word}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-mint/60 font-display text-lg text-mintDeep" aria-hidden="true">
                {letter}
              </span>
            </span>
            {lang === 'en' && <span className="text-xs text-inkSoft">{`${w.sound} · ${w.meaning}`}</span>}
          </button>
        ))}
      </div>

      {onDraw && (
        <button
          type="button"
          onClick={onDraw}
          className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.4rem] border border-mintDeep/15 bg-mint/45 px-5 text-sm font-bold text-mintDeep"
        >
          {L('هيا نرسمه', "Let's draw it")}
        </button>
      )}
    </div>
  )
}

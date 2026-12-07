import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Bot, Ear, ScanEye, Shapes } from 'lucide-react'
import { useApp } from '../context/AppContext'
import FocusChallenge from '../components/games/focus/FocusChallenge'
import { useSession } from '../data/accounts'
import { CHALLENGES } from '../data/focusChallenges'
import { pick, useI18n } from '../i18n/useI18n'
import { cn } from '../lib/utils'

const tiles = {
  arrowPaths: [ArrowUpRight, 'bg-lilac/50 text-lilacDeep'],
  story: [BookOpen, 'bg-peach/55 text-peachDeep'],
  change: [ScanEye, 'bg-sky/50 text-skyDeep'],
  listenSteps: [Ear, 'bg-mint/50 text-mintDeep'],
  pattern: [Shapes, 'bg-sun/45 text-sunDeep'],
  robot: [Bot, 'bg-teal/45 text-tealDeep'],
}

export default function Focus({ onBack }) {
  const session = useSession()
  const { say, sfx } = useApp()
  const { lang } = useI18n()
  const [game, setGame] = useState(null)
  const L = (ar, en) => pick(lang, ar, en)
  const speak = (ar, en) => say({ text: L(ar, en), icons: ['ear', 'eye'], tone: 'warm' })

  useEffect(() => {
    if (!game) speak('اختار لعبة من ألعاب التركيز.', 'Pick a focus game.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game])

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-3 pb-24 pt-3 sm:px-6">
      <header className="flex items-center gap-3">
        <button type="button" aria-label={L('رجوع', 'Back')} onClick={() => game ? setGame(null) : onBack?.()}
          className="focus-ring grid size-[72px] shrink-0 place-items-center rounded-[1.5rem] border border-ink/10 bg-paper text-inkSoft shadow-soft">
          <ArrowRight className="size-6 ltr:rotate-180" aria-hidden="true" />
        </button>
        <div>
          <h1 className="font-display text-xl font-bold text-ink">{game ? L(...CHALLENGES[game].title) : L('ألعاب التركيز', 'Focus games')}</h1>
          <p className="mt-1 text-xs text-inkSoft">{L('العب على مهلك', 'Play at your own pace')}</p>
        </div>
      </header>

      {game ? (
        <main className="soft-panel mt-4 flex flex-1 justify-center p-3 sm:p-6">
          <FocusChallenge key={`${session?.id}-${game}`} game={game} session={session} lang={lang} speak={speak} sfx={sfx} />
        </main>
      ) : (
        <main className="mt-5 grid gap-3 sm:grid-cols-2">
          {Object.entries(CHALLENGES).map(([id, challenge]) => {
            const [Icon, tone] = tiles[id]
            return (
              <button key={id} type="button" onClick={() => {
                sfx('tap')
                setGame(id)
                speak(...challenge.intro)
              }} className="focus-ring flex min-h-[112px] items-center gap-4 rounded-3xl border border-ink/10 bg-paper p-4 text-start shadow-soft hover:bg-paper/70">
                <span className={cn('grid size-16 shrink-0 place-items-center rounded-2xl', tone)}>
                  <Icon size={30} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-bold text-ink">{L(...challenge.title)}</span>
                  <span className="mt-1 block text-xs text-inkSoft">{L(...challenge.intro)}</span>
                </span>
              </button>
            )
          })}
        </main>
      )}
    </div>
  )
}

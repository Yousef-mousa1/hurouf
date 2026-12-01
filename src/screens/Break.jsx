import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Cloud, Flower2, Home, Sparkles, Wind } from 'lucide-react'
import { useApp } from '../context/AppContext'
import CharacterStage from '../components/ui/CharacterStage'
import CalmTimer from '../components/ui/CalmTimer'
import Illustration from '../components/art/Illustration'
import { cn } from '../lib/utils'

const PHASES = [
  { id: 'in', label: 'شهيق هادئ', icon: Wind, ms: 4000 },
  { id: 'hold', label: 'احبس النفس بلطف', icon: Flower2, ms: 2500 },
  { id: 'out', label: 'زفير طويل', icon: Cloud, ms: 4500 },
]

export default function Break({ onHome, onBackLesson }) {
  const { say, sfx, settings } = useApp()
  const [phase, setPhase] = useState(0)
  const [clouds, setClouds] = useState([false, false, false])
  const greeted = useRef(false)

  useEffect(() => {
    if (greeted.current) return
    greeted.current = true
    say({ text: 'تعبنا قليلاً. هيا نتنفس معاً مثل النسمة. شهيق... وزفير.', icons: ['moon', 'wind'], tone: 'calm' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setPhase((value) => (value + 1) % PHASES.length)
    }, PHASES[phase].ms)
    return () => clearTimeout(timer)
  }, [phase])

  const active = PHASES[phase]
  const PhaseIcon = active.icon
  const found = clouds.filter(Boolean).length

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-4 pb-6 pt-4 sm:px-7">
      <header className="flex items-center justify-between">
        <button
          type="button"
          aria-label="رجوع"
          onClick={onHome}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-sm hover:bg-paper"
        >
          <ArrowRight className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-2 rounded-full bg-lilac/35 px-4 py-2 text-xs font-semibold text-inkSoft">
          <Wind className="h-4 w-4 text-lilacDeep" />
          استراحة تنفّس
        </div>
        <CalmTimer minutes={2} sessionKey="break" onComplete={() => say({ text: 'انتهت الاستراحة. عُد عندما تشعر أنك جاهز.', icons: ['smile'] })} muted={!settings.sound} />
      </header>

      <main className="mt-2 flex flex-1 flex-col items-center justify-center gap-5">
        <div className="relative flex h-64 w-64 items-center justify-center sm:h-80 sm:w-80">
          <motion.span
            className="absolute inset-0 rounded-full bg-gradient-to-b from-sky/50 via-teal/35 to-mint/40"
            animate={{ scale: active.id === 'in' ? 1.08 : active.id === 'hold' ? 1.08 : 0.84, opacity: 0.9 }}
            transition={{ duration: active.ms / 1000, ease: 'easeInOut' }}
            aria-hidden="true"
          />
          <motion.span
            className="absolute inset-6 rounded-full border border-paper/60 bg-paper/40 backdrop-blur-sm"
            animate={{ scale: active.id === 'in' ? 1.14 : active.id === 'hold' ? 1.14 : 0.9 }}
            transition={{ duration: active.ms / 1000, ease: 'easeInOut' }}
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col items-center gap-2 text-center">
            <PhaseIcon className="h-8 w-8 text-tealDeep" strokeWidth={1.7} />
            <span className="text-lg font-semibold text-ink" aria-live="polite">{active.label}</span>
            <span className="flex gap-1.5" aria-hidden="true">
              {PHASES.map((item, index) => (
                <span key={item.id} className={cn('h-1.5 rounded-full transition-all duration-700', index === phase ? 'w-6 bg-tealDeep' : 'w-1.5 bg-ink/15')} />
              ))}
            </span>
          </div>
        </div>

        <section className="w-full max-w-xl rounded-[2rem] border border-ink/[0.05] bg-paper/70 p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-bold text-ink">
              <Cloud className="h-4 w-4 text-skyDeep" /> لعبة السحاب
            </p>
            <span className="text-[11px] font-medium text-inkFaint">{found} / 3</span>
          </div>
          <div className="relative mt-3 flex items-end justify-center gap-2 overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-sky/25 to-cream/40 px-3 pb-2 pt-6">
            {[0, 1, 2].map((index) => (
              <motion.button
                key={index}
                type="button"
                aria-label={clouds[index] ? 'سحابة وجدتها' : 'اضغط السحابة'}
                onClick={() => {
                  if (clouds[index]) return
                  sfx('pop')
                  setClouds((list) => list.map((value, i) => (i === index ? true : value)))
                  const next = found + 1
                  if (next >= 3) {
                    say({ text: 'ثلاث سحابات! تنفسك صار أهدأ. أنا فخور بك.', icons: ['star', 'cloud'], tone: 'encourage' })
                  } else {
                    say({ text: 'وجدت واحدة. انظر إلى السحابة التالية.', icons: ['cloud', 'eye'] })
                  }
                }}
                whileTap={{ scale: 0.94 }}
                className={cn(
                  'focus-ring relative flex h-24 w-24 items-center justify-center rounded-full transition-colors duration-500',
                  clouds[index] ? 'bg-mint/35' : 'bg-paper/45 hover:bg-paper/75',
                  index === 1 && 'mb-7',
                )}
              >
                <Illustration name="cloud" className={cn('h-20 w-20 transition-opacity duration-500', clouds[index] ? 'opacity-100' : 'opacity-60')} />
                {clouds[index] && (
                  <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-mintDeep text-paper shadow-sm">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </motion.button>
            ))}
            <span className="absolute bottom-1 left-2 h-4 w-[85%] rounded-full bg-mint/40" aria-hidden="true" />
          </div>
          <p className="mt-2 text-center text-xs leading-relaxed text-inkSoft">
            {found >= 3 ? 'رائع! عينك ويدك تتعاونان بهدوء.' : 'اضغط على كل سحابة مرة واحدة، ثم خذ نفساً.'}
          </p>
        </section>

        <div className="flex w-full max-w-md flex-col gap-2">
          <button
            type="button"
            onClick={onBackLesson}
            className="focus-ring flex min-h-[76px] items-center justify-center gap-2 rounded-[1.5rem] bg-mint/55 text-sm font-bold text-ink hover:bg-mint/75"
          >
            <Sparkles className="h-5 w-5 text-mintDeep" /> عد إلى الدرس
          </button>
          <button
            type="button"
            onClick={onHome}
            className="focus-ring flex min-h-[64px] items-center justify-center gap-2 rounded-[1.4rem] bg-paper/75 text-xs font-semibold text-inkSoft hover:bg-paper"
          >
            <Home className="h-4 w-4" /> المسار
          </button>
        </div>

        <div className="hidden lg:block">
          <CharacterStage showBubble={false} characterClassName="max-w-[150px]" expression="calm" />
        </div>
      </main>
    </div>
  )
}

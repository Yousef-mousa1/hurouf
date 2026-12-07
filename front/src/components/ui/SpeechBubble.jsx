import {
  ArrowLeft,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  Ear,
  Eye,
  Flower2,
  Hand,
  Heart,
  Home,
  Lightbulb,
  Lock,
  MessageCircle,
  Mic,
  Moon,
  Palette,
  Sparkles,
  Star,
  Timer,
  Wind,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'

const ICONS = {
  chat: MessageCircle,
  wave: Hand,
  ear: Ear,
  heart: Heart,
  lightbulb: Lightbulb,
  smile: Sparkles,
  star: Star,
  moon: Moon,
  flower: Flower2,
  check: Check,
  eye: Eye,
  book: BookOpen,
  mic: Mic,
  timer: Timer,
  brain: Brain,
  hand: Hand,
  sparkles: Sparkles,
  lock: Lock,
  wind: Wind,
  home: Home,
  arrow: ChevronLeft,
  palette: Palette,
  think: Brain,
}

const TONE_STYLES = {
  warm: 'bg-paper text-ink border-ink/[0.06]',
  encourage: 'bg-mint/55 text-ink border-mintDeep/15',
  think: 'bg-sky/55 text-ink border-skyDeep/15',
  calm: 'bg-lilac/45 text-ink border-lilacDeep/10',
  listen: 'bg-peach/60 text-ink border-peachDeep/10',
}

/**
 * Speech bubble that shows PICTURES rather than text. Text is only exposed to
 * screen readers for accessibility; the visible UI stays readable by icons alone.
 */
export default function SpeechBubble({ icons = ['chat'], tone = 'warm', className, compact = false, side = 'bottom' }) {
  const { bubble, say } = useApp()
  const { lang } = useI18n()
  if (!bubble) return null

  const activeIcons = bubble.icons?.length ? bubble.icons : icons
  const activeTone = TONE_STYLES[bubble.tone] || TONE_STYLES[tone]

  return (
    <motion.button
      type="button"
      aria-live="polite"
      aria-label={pick(lang, 'إعادة ما قاله المعلم', 'Repeat what the tutor said')}
      initial={{ opacity: 0, y: 8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => bubble.text && say({ text: bubble.text, icons: activeIcons, tone: bubble.tone })}
      className={cn(
        'focus-ring relative flex items-center gap-2 border shadow-soft backdrop-blur-sm',
        compact ? 'rounded-[1.4rem] px-3.5 py-2.5' : 'rounded-[1.8rem] px-4 py-3',
        activeTone,
        className,
      )}
    >
      <span className={cn('flex items-center', compact ? 'gap-1.5' : 'gap-2.5')}>
        {activeIcons.slice(0, 3).map((key, index) => {
          const Icon = ICONS[key] || ICONS.sparkles
          return (
            <span
              key={`${key}-${index}`}
              className={cn(
                'flex items-center justify-center rounded-full bg-paper/80',
                compact ? 'h-8 w-8' : 'h-11 w-11',
              )}
              style={{ opacity: 1 - index * 0.16 }}
            >
              <Icon
                className={compact ? 'h-4 w-4 text-inkSoft' : 'h-6 w-6 text-inkSoft'}
                strokeWidth={1.9}
                aria-hidden="true"
              />
            </span>
          )
        })}
      </span>
      {!compact && <Ear className="h-4 w-4 text-inkFaint/70" strokeWidth={1.8} aria-hidden="true" />}
      <span className="sr-only">{bubble.text}</span>
      <span
        aria-hidden="true"
        className={cn(
          'absolute h-4 w-4 rotate-45 border-b border-l bg-inherit',
          side === 'bottom' ? '-bottom-2 right-8' : '-top-2 left-8',
        )}
      />
    </motion.button>
  )
}

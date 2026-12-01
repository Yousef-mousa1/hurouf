import { useRef } from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../../context/AppContext'
import { cn } from '../../lib/utils'

const TONES = {
  paper: 'bg-paper/95 text-ink border-ink/[0.07]',
  sky: 'bg-sky/80 text-ink border-skyDeep/10',
  mint: 'bg-mint/80 text-ink border-mintDeep/10',
  peach: 'bg-peach/80 text-ink border-peachDeep/10',
  coral: 'bg-coral/45 text-ink border-coralDeep/10',
  lilac: 'bg-lilac/60 text-ink border-lilacDeep/10',
  sun: 'bg-sun/60 text-ink border-sunDeep/10',
  ghost: 'bg-transparent text-ink border-transparent shadow-none hover:bg-paper/60',
}

const SIZES = {
  sm: 'h-[72px] w-[72px] rounded-[1.4rem]',
  md: 'h-[78px] w-[78px] rounded-[1.7rem]',
  lg: 'h-[92px] w-[92px] rounded-[2rem]',
  xl: 'h-[112px] w-[112px] rounded-[2.4rem]',
}

/**
 * Big, icon-only button. It always has an accessible label and the tutor speaks that
 * label on hover, focus or tap, so a pre-reader never has to guess.
 */
export default function IconButton({
  children,
  label,
  voice,
  icons = ['sparkles'],
  onClick,
  active = false,
  disabled = false,
  tone = 'paper',
  size = 'md',
  className,
  speakOnTap = true,
  ...rest
}) {
  const { say, sfx } = useApp()
  const hoverTimer = useRef(null)
  const lastSpoken = useRef(0)

  const announce = () => {
    if (disabled) return
    const now = Date.now()
    if (now - lastSpoken.current < 500) return
    lastSpoken.current = now
    say({ text: voice || label, icons })
  }

  const clearHover = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = null
  }

  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={active || undefined}
      disabled={disabled}
      onPointerEnter={() => {
        clearHover()
        if (!disabled) hoverTimer.current = setTimeout(announce, 480)
      }}
      onPointerLeave={clearHover}
      onFocus={() => {
        if (!disabled) announce()
      }}
      onClick={(event) => {
        if (disabled) return
        clearHover()
        sfx('tap')
        if (speakOnTap) announce()
        onClick?.(event)
      }}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'focus-ring touch relative inline-flex shrink-0 select-none items-center justify-center border shadow-soft transition-all duration-500 ease-calm',
        'hover:-translate-y-0.5 hover:shadow-lift active:translate-y-0',
        SIZES[size],
        TONES[tone] || TONES.paper,
        active && 'ring-4 ring-mintDeep/30 ring-offset-2 ring-offset-cream',
        disabled && 'cursor-not-allowed opacity-40',
        className,
      )}
      {...rest}
    >
      {children}
      {active && (
        <span className="absolute -top-1.5 -left-1.5 h-3.5 w-3.5 rounded-full bg-mintDeep shadow-sm" />
      )}
    </motion.button>
  )
}

export function ToolbarButton(props) {
  return <IconButton size="sm" {...props} />
}

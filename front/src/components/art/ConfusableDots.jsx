import { getDotInfo } from '../../data/letters'
import { cn, tr } from '../../lib/utils'

const LETTER_SIZES = {
  sm: 'text-[2.6rem]',
  md: 'text-[3.8rem]',
  lg: 'text-[5.4rem]',
  xl: 'text-[7rem]',
}

const DOT_SIZES = {
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3.5 w-3.5',
  xl: 'h-4 w-4',
}

export function DotCluster({ count, color, size = 'md', dim = false }) {
  const dotClass = DOT_SIZES[size] || DOT_SIZES.md
  if (count === 0) {
    return (
      <span className="flex h-7 items-center gap-1" aria-label={tr('بلا نقاط', 'No dots')}>
        <span className={cn('rounded-full border-2 border-dashed border-inkFaint/40', dotClass, dim && 'opacity-50')} />
        <span className={cn('h-[2px] w-3 rounded-full bg-inkFaint/40', dim && 'opacity-50')} />
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1.5" aria-label={tr(`${count} نقاط`, `${count} dots`)}>
      {Array.from({ length: count }).map((_, index) => (
        <span
          key={index}
          className={cn('rounded-full shadow-sm', dotClass, dim && 'opacity-40')}
          style={{ backgroundColor: color, outline: '2px solid rgba(255,251,242,0.75)' }}
        />
      ))}
    </span>
  )
}

/**
 * Large letter with an enlarged, colour-coded dot badge. This is the core visual support
 * for confusable letters: dot count is encoded by both colour and quantity.
 */
export default function ConfusableDots({ letter, size = 'lg', className, showBadge = true, letterClassName }) {
  const info = getDotInfo(letter)
  const badge = (
    <span className="mt-1 inline-flex items-center justify-center rounded-full bg-paper/90 px-2.5 py-1 shadow-sm">
      <DotCluster count={info.count} color={info.color} size={size === 'xl' ? 'xl' : size} />
    </span>
  )

  return (
    <span className={cn('inline-flex flex-col items-center leading-none', className)} aria-label={tr(`حرف ${info.name}`, `Letter ${info.name}`)}>
      {showBadge && info.position === 'above' && badge}
      <span
        className={cn(
          'font-display font-semibold tracking-normal text-ink',
          LETTER_SIZES[size] || LETTER_SIZES.lg,
          letterClassName,
        )}
      >
        {letter}
      </span>
      {showBadge && info.position !== 'above' && badge}
    </span>
  )
}

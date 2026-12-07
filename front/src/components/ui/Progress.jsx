import { Star } from 'lucide-react'
import { cn, tr } from '../../lib/utils'

export function ProgressDots({ count = 4, active = 0, done = 0, className }) {
  return (
    <div className={cn('flex items-center justify-center gap-2.5', className)} role="progressbar" aria-valuenow={active + 1} aria-valuemax={count}>
      {Array.from({ length: count }).map((_, index) => {
        const isDone = index < done
        const isActive = index === active
        return (
          <span
            key={index}
            className={cn(
              'h-2.5 rounded-full transition-all duration-700 ease-calm',
              isActive ? 'w-8 bg-ink/55' : isDone ? 'w-2.5 bg-mintDeep/70' : 'w-2.5 bg-ink/15',
            )}
          />
        )
      })}
    </div>
  )
}

export function StarBurst({ count = 3, className, soft = false }) {
  return (
    <div className={cn('pointer-events-none absolute inset-0 z-30 flex items-center justify-center', className)} aria-hidden="true">
      {Array.from({ length: count * 2 }).map((_, index) => {
        const angle = (index / (count * 2)) * Math.PI * 2
        const radius = 34 + (index % 3) * 17
        const x = Math.cos(angle) * radius
        const y = Math.sin(angle) * radius
        return (
          <Star
            key={index}
            className={cn('star-pop absolute', soft ? 'text-paper' : 'text-sunDeep/80')}
            style={{
              transform: `translate(${x}%, ${y}%)`,
              animationDelay: `${index * 0.06}s`,
              width: 14 + (index % 4) * 6,
              height: 14 + (index % 4) * 6,
            }}
            fill="currentColor"
            strokeWidth={0}
          />
        )
      })}
    </div>
  )
}

export function StarCounter({ stars = 0, className }) {
  return (
    <span
      className={cn(
        'inline-flex h-[72px] items-center gap-2 rounded-[1.5rem] border border-sunDeep/15 bg-sun/50 px-4 text-xl font-semibold text-ink shadow-soft',
        className,
      )}
      aria-label={tr(`${stars} نجمة`, `${stars} stars`)}
    >
      <Star className="h-6 w-6 text-sunDeep" fill="currentColor" strokeWidth={0} aria-hidden="true" />
      <span className="tabular-nums">{stars}</span>
    </span>
  )
}

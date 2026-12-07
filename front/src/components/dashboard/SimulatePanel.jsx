import { Eye, EyeOff, Heart, HelpCircle, Play, Sparkles, X } from 'lucide-react'
import { SIMULATED_STATES } from '../../services/perception'
import { cn, tr } from '../../lib/utils'

const ICONS = { eye: Eye, eyeOff: EyeOff, heart: Heart, help: HelpCircle }

const TONES = {
  mint: 'border-mintDeep/15 bg-mint/45',
  sun: 'border-sunDeep/15 bg-sun/45',
  coral: 'border-coralDeep/15 bg-coral/30',
  lilac: 'border-lilacDeep/15 bg-lilac/40',
}

/**
 * Adult-only demo controls. These are surfaced in the lesson toolbar (flask icon) and in
 * the parent dashboard, never as part of the child's normal flow.
 */
export default function SimulatePanel({ onSelect, onClose, overlay = false, activeId = null }) {
  const content = (
    <div className="w-full">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="h-4 w-4 text-lilacDeep" />
            {tr('محاكاة إشارات الطفل — وضع العرض', 'Simulate the child’s signals: demo mode')}
          </p>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-inkSoft">
            {tr('هذه لوحة للمعلم أو المعاينة فقط. اختَر حالة وسيستجيب المعلم والوكلاء: تبسيط، شرح بصورة، أو اقتراح استراحة.', 'This panel is for the teacher or a preview only. Pick a state and the tutor and agents respond: simpler text, a picture, or a break.')}
          </p>
        </div>
        {overlay && (
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('إغلاق لوحة المحاكاة', 'Close the simulation panel')}
            className="focus-ring flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full text-inkSoft hover:bg-cream"
          >
            <X className="h-6 w-6" />
          </button>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {SIMULATED_STATES.map((state) => {
          const Icon = ICONS[state.icon] || Eye
          return (
            <button
              key={state.id}
              type="button"
              onClick={() => onSelect?.(state.id)}
              className={cn(
                'focus-ring group rounded-[1.5rem] border p-3.5 text-start transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft',
                TONES[state.color] || TONES.mint,
                activeId === state.id && 'ring-4 ring-ink/10',
              )}
            >
              <span className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/80">
                    <Icon className="h-4 w-4 text-inkSoft" />
                  </span>
                  {tr(state.label, state.labelEn || state.label)}
                </span>
                <Play className="h-3.5 w-3.5 text-inkFaint transition-transform group-hover:-translate-x-0.5" />
              </span>
              <span className="mt-2 block text-[11px] leading-relaxed text-inkSoft">{tr(state.description, state.descriptionEn || state.description)}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-inkFaint">
        <span>• {tr('الانتباه: قياس على الجهاز فقط', 'Attention: measured on the device only')}</span>
        <span>• {tr('لا فيديو ولا تسجيلات محفوظة', 'No video or recordings saved')}</span>
        <span>• {tr('كل قرار يظهر في سجل القرارات', 'Every decision appears in the decision log')}</span>
      </div>
    </div>
  )

  if (!overlay) return content

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/25 p-3 backdrop-blur-[3px] sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('محاكاة حالة الطفل', 'Simulate the child state')}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-3xl rounded-[2rem] border border-ink/[0.06] bg-paper p-5 shadow-lift sm:p-6"
      >
        {content}
      </div>
    </div>
  )
}

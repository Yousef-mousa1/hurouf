import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Camera, Eye, Heart, Lock, MapPin, Sparkles, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { estimateAttention } from '../../services/perception'
import { cn, tr } from '../../lib/utils'

const TONE = {
  mint: 'bg-mintDeep',
  sky: 'bg-skyDeep',
  sun: 'bg-sunDeep',
  coral: 'bg-coralDeep',
  lilac: 'bg-lilacDeep',
}

/**
 * Visible camera indicator. The prototype never opens a real camera: it shows a simulated
 * on-device frame and the mocked perception estimate. A real build would render a tiny,
 * locally-processed preview here and discard every frame.
 */
export default function CameraMonitor({ className }) {
  const { settings, perception, simulateChildState, say } = useApp()
  const [open, setOpen] = useState(false)
  const [estimate, setEstimate] = useState(null)

  useEffect(() => {
    if (!open || !settings.cameraEnabled) return undefined
    let alive = true
    estimateAttention({
      cameraEnabled: true,
      mockState: perception.simulatedState || 'focused',
    }).then((value) => {
      if (alive) setEstimate(value)
    })
    return () => {
      alive = false
    }
  }, [open, settings.cameraEnabled, perception.simulatedState])

  if (!settings.cameraEnabled) return null

  const attention = estimate?.focusScore ?? perception.focusScore ?? 0.72
  const frustration = estimate?.frustration ?? perception.frustration ?? 0.18
  const reading = estimate?.readingPosition ?? perception.readingPosition ?? 0.54

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          say({ text: tr('الكاميرا تعمل على الجهاز فقط. لا نحفظ أي صورة.', 'The camera works on this device only. We save no pictures.'), icons: ['eye', 'lock'] })
        }}
        aria-label={tr('كاميرا الانتباه مفعلة. اضغط لعرض الملخص', 'Attention camera on. Tap to see the summary')}
        className={cn(
          'focus-ring group fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-tealDeep/20 bg-paper/90 py-2 pl-2 pr-3 shadow-soft backdrop-blur-sm transition-transform duration-500 hover:scale-[1.03]',
          className,
        )}
      >
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-teal/40 text-tealDeep">
          <Camera className="h-4 w-4" />
          <span className="pulse-soft absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-mintDeep ring-2 ring-paper" />
        </span>
        <span className="flex items-end gap-0.5" aria-hidden="true">
          {[0.4, 0.75, 0.55].map((value, index) => (
            <span
              key={index}
              className="w-1 rounded-full bg-tealDeep/70"
              style={{ height: `${Math.round(6 + value * 10)}px` }}
            />
          ))}
        </span>
        <span className="text-[10px] font-semibold text-inkSoft">{tr('على الجهاز', 'On device')}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/25 p-3 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setOpen(false)
              setEstimate(null)
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={tr('ملخص كاميرا الانتباه', 'Attention camera summary')}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 14, opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-md rounded-[2rem] border border-ink/[0.06] bg-paper p-5 shadow-lift"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Eye className="h-4 w-4 text-tealDeep" /> {tr('إشارات الانتباه', 'Attention signals')}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">
                    {tr('محاكاة معالجة على الجهاز. لا فيديو ولا صور تُحفظ أو تُرسل.', 'Simulated on-device processing. No video or pictures are saved or sent.')}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={tr('إغلاق', 'Close')}
                  onClick={() => setOpen(false)}
                  className="focus-ring flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full text-inkSoft hover:bg-cream"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="relative mx-auto mb-4 flex aspect-[4/3] w-full max-w-[280px] items-center justify-center overflow-hidden rounded-[1.6rem] border border-ink/[0.06] bg-gradient-to-b from-cream to-sky/40">
                <div className="absolute inset-0 opacity-50" aria-hidden="true">
                  <div className="absolute -left-6 top-6 h-24 w-24 rounded-full bg-teal/40 blur-md" />
                  <div className="absolute -right-4 bottom-8 h-28 w-28 rounded-full bg-peach/50 blur-md" />
                </div>
                <div className="relative flex flex-col items-center" aria-hidden="true">
                  <span className="h-16 w-16 rounded-full bg-paper/90 shadow-sm" />
                  <span className="mt-1 h-16 w-24 rounded-t-[2.5rem] bg-paper/85" />
                </div>
                <span className="absolute inset-x-4 top-1/2 h-[2px] rounded-full bg-tealDeep/30" />
                <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-paper/85 px-2 py-1 text-[10px] font-semibold text-tealDeep">
                  <Lock className="h-3 w-3" /> {tr('على الجهاز', 'On device')}
                </span>
                <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-paper/85 px-2 py-1 text-[10px] font-semibold text-inkFaint">
                  <Sparkles className="h-3 w-3" /> {tr('تجربة', 'Trial')}
                </span>
              </div>

              <div className="space-y-3">
                <Metric icon={Eye} label={tr('الانتباه', 'Attention')} value={attention} tone="mint" />
                <Metric icon={Heart} label={tr('الضيق', 'Frustration')} value={frustration} tone="coral" />
                <Metric icon={MapPin} label={tr('موضع القراءة', 'Reading position')} value={reading} tone="sky" />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { id: 'focused', label: tr('مركّز', 'Focused') },
                  { id: 'distracted', label: tr('مشتّت', 'Distracted') },
                  { id: 'frustrated', label: tr('متضايق', 'Frustrated') },
                  { id: 'confused', label: tr('محتار', 'Confused') },
                ].map((state) => (
                  <button
                    key={state.id}
                    type="button"
                    onClick={() => {
                      simulateChildState(state.id)
                      setEstimate(null)
                    }}
                    className="focus-ring rounded-full border border-ink/[0.06] bg-cream/70 px-3 py-2 text-[11px] font-semibold text-inkSoft hover:bg-cream"
                  >
                    {state.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-center text-[11px] text-inkFaint">
                {tr('هذه الأزرار للمعاينة فقط — توقف الكاميرا من مساحة الأهل.', 'These buttons are for preview only. Turn the camera off from the parent area.')}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function Metric({ icon: Icon, label, value, tone }) {
  const percent = Math.round((value ?? 0) * 100)
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-inkSoft">
        <span className="flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5" /> {label}
        </span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-ink/[0.07]">
        <span
          className={cn('block h-full rounded-full transition-[width] duration-1000 ease-calm', TONE[tone] || TONE.mint)}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Ear, Feather, HelpCircle, Image, Lock, Mic, MicOff, Sparkles, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { listenForCommand, VOICE_COMMANDS } from '../../services/perception'
import { cn } from '../../lib/utils'
import { pick, useI18n } from '../../i18n/useI18n'
import Character from '../art/Character'
import SpeechBubble from '../ui/SpeechBubble'

const COMMAND_ICONS = {
  repeat: Ear,
  slower: Feather,
  simpler: Image,
  confused: HelpCircle,
}

/**
 * Big, always-available microphone. A pre-reader can tap a command icon; a real child can
 * simply speak (mock STT in the prototype). The tutor then re-explains with a simpler method.
 */
export default function VoiceAssistant({ onCommand, className, compact = false, intro }) {
  const { settings, character, say, speaking, videoPlaying } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [chosen, setChosen] = useState(null)
  const micEnabled = settings.micEnabled
  const enabled = micEnabled && !videoPlaying

  // Commands picked by the always-on companion ("هاي نور، مش فاهم") reach the screen's handler.
  useEffect(() => {
    const handler = (event) => onCommand?.(event.detail?.command, { ...event.detail, source: 'companion' })
    window.addEventListener('hurouf:voice-command', handler)
    return () => window.removeEventListener('hurouf:voice-command', handler)
  }, [onCommand])

  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => {
      say({
        text:
          intro ||
          L('أنا أسمعك. قل: أعد، أو ببطء، أو اشرح بالصورة. أو اضغط أحد الرموز.', 'I am listening. Say: again, slower, or show me a picture. Or tap one of the icons.'),
        icons: ['ear', 'mic', 'sparkles'],
        tone: 'listen',
      })
    }, 260)
    return () => {
      clearTimeout(timer)
    }
  }, [open, say, intro])

  const run = async (commandId) => {
    if (busy) return
    setBusy(true)
    setChosen(commandId)
    const result = await listenForCommand({ mockCommand: commandId })
    setTimeout(() => {
      setBusy(false)
      setChosen(null)
      setOpen(false)
      onCommand?.(result.command, result)
    }, 650)
  }

  const simulateListening = async () => {
    if (busy) return
    setBusy(true)
    setChosen(null)
    const result = await listenForCommand()
    setChosen(result.command)
    setTimeout(() => {
      setBusy(false)
      setChosen(null)
      setOpen(false)
      onCommand?.(result.command, result)
    }, 750)
  }

  return (
    <>
      <motion.button
        type="button"
        aria-label={
          videoPlaying
            ? L('الرفيق يتكلم الآن، انتظر قليلًا', 'Your companion is talking, wait a moment')
            : micEnabled
              ? L('تحدث مع المعلم', 'Talk to the tutor')
              : L('الميكروفون مغلق من إعدادات الوالدين', 'The microphone is off in the parent settings')
        }
        aria-disabled={!enabled}
        onClick={() => {
          if (videoPlaying) return
          if (!micEnabled) {
            say({ text: L('الميكروفون مغلق. يستطيع ولي الأمر تشغيله من مساحة المتابعة.', 'The microphone is off. A parent can turn it on from the parent area.'), icons: ['lock', 'mic'] })
            return
          }
          setOpen(true)
        }}
        whileTap={{ scale: 0.97 }}
        className={cn(
          'focus-ring touch relative inline-flex items-center justify-center rounded-full border border-ink/[0.06] shadow-lift transition-all duration-500 ease-calm hover:-translate-y-0.5',
          compact ? 'h-[72px] w-[72px]' : 'h-[88px] w-[88px]',
          enabled ? 'bg-coral/75 text-ink' : 'bg-sand/70 text-inkFaint',
          className,
        )}
      >
        <span className="absolute inset-0 rounded-full border border-coralDeep/15" aria-hidden="true" />
        {enabled ? <Mic className="h-8 w-8" strokeWidth={1.9} /> : <MicOff className="h-8 w-8" strokeWidth={1.9} />}
        <span className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-paper bg-paper shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-coralDeep" strokeWidth={2} />
        </span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/25 p-3 backdrop-blur-[3px] sm:items-center sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={L('التحدث مع المعلم', 'Talk to the tutor')}
              initial={{ y: 24, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 16, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              onClick={(event) => event.stopPropagation()}
              className="relative w-full max-w-3xl overflow-hidden rounded-[2.5rem] border border-ink/[0.06] bg-paper p-5 shadow-lift sm:p-7"
            >
              <button
                type="button"
                aria-label={L('إغلاق', 'Close')}
                onClick={() => setOpen(false)}
                className="focus-ring absolute left-4 top-4 z-10 flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkSoft hover:bg-cream"
              >
                <X className="h-7 w-7" />
              </button>

              <div className="flex flex-col items-center gap-5 sm:flex-row-reverse sm:items-center sm:justify-between">
                <div className="relative flex shrink-0 items-center justify-center">
                  <div className="absolute h-44 w-44 rounded-full bg-gradient-to-b from-teal/40 to-sky/25 blur-[2px]" />
                  <SpeechBubble compact className="absolute -top-2 z-20 min-w-[70px]" />
                  <Character character={character} expression={busy ? 'think' : 'encourage'} speaking={speaking} className="relative z-10 h-44 w-44" />
                </div>

                <div className="flex flex-1 flex-col items-center gap-4">
                  <button
                    type="button"
                    aria-label={L('اسمح لي بالاستماع', 'Let me listen')}
                    disabled={busy}
                    onClick={simulateListening}
                    className="focus-ring relative flex h-32 w-32 items-center justify-center rounded-full border border-tealDeep/15 bg-teal/35 text-ink shadow-soft transition-transform duration-500 hover:scale-[1.02] disabled:opacity-90"
                  >
                    <span className="pulse-soft absolute inset-2 rounded-full border border-tealDeep/25" aria-hidden="true" />
                    <span className="absolute inset-5 rounded-full border border-tealDeep/20" aria-hidden="true" />
                    {chosen ? (
                      (() => {
                        const Icon = COMMAND_ICONS[chosen] || Sparkles
                        return <Icon className="h-12 w-12 text-tealDeep" strokeWidth={1.7} />
                      })()
                    ) : (
                      <Mic className="h-12 w-12 text-tealDeep" strokeWidth={1.7} />
                    )}
                  </button>

                  <div className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {VOICE_COMMANDS.map((command) => {
                      const Icon = COMMAND_ICONS[command.id]
                      return (
                        <button
                          key={command.id}
                          type="button"
                          aria-label={pick(lang, command.label, command.labelEn)}
                          onClick={() => run(command.id)}
                          disabled={busy}
                          className="focus-ring touch flex flex-col items-center justify-center gap-1 rounded-[1.4rem] border border-ink/[0.06] bg-cream/70 px-2 py-3 text-inkSoft transition-all duration-500 hover:-translate-y-0.5 hover:bg-mint/40 hover:text-ink disabled:opacity-60"
                        >
                          <Icon className="h-7 w-7" strokeWidth={1.8} />
                          <span className="mt-1 flex gap-1" aria-hidden="true">
                            {command.id === 'slower' && <span className="h-1 w-4 rounded-full bg-current opacity-40" />}
                            {command.id === 'repeat' && <span className="h-1 w-4 rounded-full bg-current opacity-40" />}
                            {command.id === 'simpler' && <span className="h-1 w-4 rounded-full bg-current opacity-40" />}
                            {command.id === 'confused' && <span className="h-1 w-4 rounded-full bg-current opacity-40" />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 text-inkFaint">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                <span className="text-[11px] font-medium tracking-wide">{L('الصوت لا يُحفظ — تجربة أولية', 'Your voice is not saved: an early trial')}</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

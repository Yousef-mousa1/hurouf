import { useMemo } from 'react'
import { Ear, Lightbulb, Volume2, X } from 'lucide-react'
import { motion } from 'framer-motion'
import Illustration from '../art/Illustration'
import ConfusableDots from '../art/ConfusableDots'
import { splitSyllables } from '../../services/splitSyllables'
import { useApp } from '../../context/AppContext'
import { pick, useI18n } from '../../i18n/useI18n'

/**
 * "Explain differently" card: picture + syllable split + slower audio.
 * Triggered by the voice assistant or by a frustrated/confused simulated state.
 */
export default function HelpCard({ open, onClose, stage, lesson, onReplay }) {
  const { settings, say, sfx } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const word = stage?.word || stage?.lines?.join(' ')?.split(' ')[0] || lesson?.title || ''
  const letter = stage?.letter || lesson?.focus
  const illustration = stage?.illustration || lesson?.visual?.key || 'star'
  const syllables = useMemo(() => splitSyllables(word), [word])

  if (!open) return null

  const colors = ['bg-sky/60', 'bg-mint/60', 'bg-peach/65', 'bg-lilac/55']

  return (
    <motion.div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-ink/25 p-3 backdrop-blur-[3px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={L('شرح بصورة ومقاطع', 'Explained with a picture and syllables')}
        initial={{ y: 16, scale: 0.98, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 10, opacity: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-2xl rounded-[2.4rem] border border-ink/[0.06] bg-paper p-5 shadow-lift"
      >
        <button
          type="button"
          aria-label={L('إغلاق', 'Close')}
          onClick={onClose}
          className="focus-ring absolute left-4 top-4 flex h-[72px] w-[72px] items-center justify-center rounded-full text-inkSoft hover:bg-cream"
        >
          <X className="h-6 w-6" />
        </button>

        <div className="mb-4 mt-2 flex items-center justify-center gap-2 text-sm font-semibold text-inkSoft">
          <Lightbulb className="h-4 w-4 text-sunDeep" />
          {L('طريقة أخرى — صورة ومقاطع', 'Another way: picture and syllables')}
        </div>

        <div className="grid items-center gap-5 sm:grid-cols-[180px_1fr]">
          <Illustration name={illustration} className="mx-auto aspect-square w-full max-w-[180px]" />
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-5">
              {letter && settings.readingMode !== 'none' && (
                <ConfusableDots letter={letter} size="lg" />
              )}
              <div className="rounded-[1.5rem] border border-ink/[0.05] bg-cream/70 px-4 py-3 text-center">
                <p className="reading-text text-2xl font-semibold text-ink">{word}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2" dir="rtl">
              {syllables.map((block, index) => (
                <button
                  key={`${block.text}-${index}`}
                  type="button"
                  onClick={() => {
                    sfx('tap')
                    say({ text: block.text, icons: ['ear'], rate: 0.6 })
                  }}
                  className={`focus-ring touch rounded-[1.3rem] px-4 py-3 text-3xl font-semibold text-ink shadow-sm transition-transform duration-500 hover:-translate-y-0.5 ${
                    settings.syllables ? colors[index % colors.length] : 'bg-cream'
                  }`}
                >
                  {settings.readingMode === 'none' ? (
                    <Ear className="h-8 w-8 text-inkSoft" />
                  ) : (
                    block.text
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                aria-label={L('استمع ببطء', 'Listen slowly')}
                onClick={() => {
                  sfx('pop')
                  onReplay?.()
                }}
                className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.4rem] bg-teal/40 px-5 text-sm font-semibold text-ink hover:bg-teal/55"
              >
                <Volume2 className="h-5 w-5" />
                {L('استمع ببطء', 'Listen slowly')}
              </button>
              <button
                type="button"
                aria-label={L('فهمت، لنكمل', 'I understand, let us go on')}
                onClick={onClose}
                className="focus-ring flex h-[72px] items-center gap-2 rounded-[1.4rem] bg-mint/50 px-5 text-sm font-semibold text-ink hover:bg-mint/70"
              >
                {L('فهمت', 'Got it')}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

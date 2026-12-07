import { useEffect } from 'react'
import { ArrowRight, GraduationCap } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { pick, useI18n } from '../../i18n/useI18n'

/** Shown in place of a teacher page when a student reaches it: gentle, spoken, one way back. */
export default function TeacherOnly({ onBack }) {
  const { say } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const line = L('الصفحة دي للمدرس. يلا نرجع نلعب ونتعلم!', "This page is for the teacher. Let's go back and learn!")

  useEffect(() => {
    say({ text: line, icons: ['heart', 'smile'] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="mx-auto flex min-h-[100svh] max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-teal/35 text-tealDeep">
        <GraduationCap className="h-12 w-12" strokeWidth={1.6} />
      </span>
      <p className="font-display text-2xl font-bold text-ink">{line}</p>
      <button
        type="button"
        onClick={onBack}
        className="focus-ring inline-flex min-h-[72px] items-center gap-2 rounded-[1.6rem] bg-mintDeep px-8 text-lg font-bold text-paper shadow-soft"
      >
        <ArrowRight className="h-5 w-5 ltr:rotate-180" /> {L('ارجع للرئيسية', 'Back home')}
      </button>
    </div>
  )
}

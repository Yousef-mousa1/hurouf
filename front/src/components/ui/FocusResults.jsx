import { useMemo, useState } from 'react'
import { Brain } from 'lucide-react'
import { FOCUS_GAMES, listFocusResults, summarizeFocus } from '../../data/focusResults'
import { useStudents } from '../../data/students'
import { tr } from '../../lib/utils'

/** Parent view of the focus games: plays, accuracy, longest run and average time per game. */
export default function FocusResults() {
  const { students } = useStudents()
  const [who, setWho] = useState('all')
  const summary = useMemo(() => {
    const all = listFocusResults()
    return summarizeFocus(who === 'all' ? all : all.filter((r) => r.studentId === who))
  }, [who])
  const ids = Object.keys(summary)
  return (
    <section className="rounded-[2rem] border border-peachDeep/15 bg-peach/20 p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
        <Brain className="h-4 w-4 text-peachDeep" /> {tr('ألعاب التركيز', 'Focus games')}
        {students.length > 0 && (
          <select
            value={who}
            onChange={(e) => setWho(e.target.value)}
            aria-label={tr('الطالب', 'Student')}
            className="focus-ring ms-auto min-h-[44px] rounded-full border border-ink/10 bg-paper/90 px-3 text-[11px] font-semibold"
          >
            <option value="all">{tr('كل الطلاب', 'All students')}</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </h2>
      {ids.length === 0 ? (
        <p className="mt-2 text-[11px] leading-relaxed text-inkSoft">{tr('لم يلعب الطفل ألعاب التركيز بعد على هذا الجهاز.', 'The child has not played the focus games on this device yet.')}</p>
      ) : (
        <table className="mt-2 w-full text-[11px] text-inkSoft">
          <thead>
            <tr className="text-inkFaint">
              <th className="py-1 text-start font-semibold">{tr('اللعبة', 'Game')}</th>
              <th className="py-1 font-semibold">{tr('مرات', 'Plays')}</th>
              <th className="py-1 font-semibold">{tr('الدقة', 'Accuracy')}</th>
              <th className="py-1 font-semibold">{tr('أطول سلسلة', 'Best streak')}</th>
              <th className="py-1 font-semibold">{tr('متوسط الوقت', 'Average time')}</th>
            </tr>
          </thead>
          <tbody>
            {ids.map((id) => (
              <tr key={id} className="border-t border-ink/[0.05]">
                <td className="py-1.5 font-semibold text-ink">{tr(FOCUS_GAMES[id].ar, FOCUS_GAMES[id].en)}</td>
                <td className="py-1.5 text-center tabular-nums">{summary[id].plays}</td>
                <td className="py-1.5 text-center tabular-nums">{summary[id].accuracy}%</td>
                <td className="py-1.5 text-center tabular-nums">{summary[id].bestStreak}</td>
                <td className="py-1.5 text-center tabular-nums">{summary[id].avgSeconds} {tr('ث', 's')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

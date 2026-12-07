import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Camera,
  Check,
  Clock,
  Download,
  Eye,
  FileText,
  Heart,
  Lightbulb,
  Mic,
  RotateCcw,
  Route,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  TrendingUp,
  User,
  Wand2,
  X, ClipboardList } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { summarizeSignals } from '../services/perception'
import { seedTextEn } from '../data/lessons'
import FocusResults from '../components/ui/FocusResults'
import CharacterPicker from '../components/characters/CharacterPicker'
import { READING_MODES, TEXT_SCALES } from '../data/themes'
import Illustration from '../components/art/Illustration'
import SimulatePanel from '../components/dashboard/SimulatePanel'
import { cn, timeAgo, tr } from '../lib/utils'
import { pick, useI18n } from '../i18n/useI18n'

const DAY_EN = { السبت: 'Sat', الأحد: 'Sun', الاثنين: 'Mon', الثلاثاء: 'Tue', الأربعاء: 'Wed', الخميس: 'Thu', الجمعة: 'Fri', اليوم: 'Today' }

const TABS = [
  { id: 'overview', label: 'نظرة عامة', labelEn: 'Overview', icon: BarChart3 },
  { id: 'plan', label: 'خطة اليوم', labelEn: 'Today’s plan', icon: Route },
  { id: 'agents', label: 'الوكلاء', labelEn: 'Agents', icon: Brain },
  { id: 'log', label: 'سجل القرارات', labelEn: 'Decision log', icon: Clock },
  { id: 'settings', label: 'الإعدادات', labelEn: 'Settings', icon: Settings },
]

const AGENTS = [
  { id: 'orchestrator', name: 'المنسّق', role: 'يسمع طلب الطفل ويقرر أي وكيل يرد.', nameEn: 'Orchestrator', roleEn: 'Hears the child’s request and decides which agent answers.', icon: Brain, tone: 'lilac' },
  { id: 'companion', name: 'الرفيق', role: 'يرد على الطفل بشخصية وصوت الكراكتر.', nameEn: 'Companion', roleEn: 'Answers the child in the character’s personality and voice.', icon: Heart, tone: 'peach' },
  { id: 'analyzer', name: 'محلل المحتوى', role: 'يقرأ الملف ويقترح صوراً وتبسيطاً.', nameEn: 'Content analyzer', roleEn: 'Reads the file and suggests pictures and simpler text.', icon: FileText, tone: 'sky' },
  { id: 'profiler', name: 'ملف المتعلم', role: 'يتابع الالتباسات والكلمات الصعبة.', nameEn: 'Learner profile', roleEn: 'Tracks mix-ups and hard words.', icon: User, tone: 'mint' },
  { id: 'planner', name: 'المخطط', role: 'يختار الدرس التالي ويعدّل الصعوبة.', nameEn: 'Planner', roleEn: 'Picks the next lesson and adjusts the difficulty.', icon: Route, tone: 'lilac' },
  { id: 'adapter', name: 'محوّل المحتوى', role: 'يقسّم ويبسّط ويضيف الصوت والصورة.', nameEn: 'Content adapter', roleEn: 'Splits, simplifies, and adds sound and pictures.', icon: Wand2, tone: 'peach' },
  { id: 'tutor', name: 'المعلم', role: 'يشرح بلطف ويعيد دون ذكر خطأ.', nameEn: 'Tutor', roleEn: 'Explains gently and repeats without calling anything a mistake.', icon: Sparkles, tone: 'sun' },
  { id: 'wellbeing', name: 'مراقب الرفاهية', role: 'يرصد التعب والضيق ويقترح استراحة.', nameEn: 'Wellbeing', roleEn: 'Notices tiredness and frustration and suggests a break.', icon: Heart, tone: 'coral' },
  { id: 'perception', name: 'مراقب الإدراك', role: 'يسمع الأسئلة ويقدّر الانتباه على الجهاز.', nameEn: 'Perception', roleEn: 'Hears questions and estimates attention, on the device.', icon: Eye, tone: 'teal' },
]

const AGENT_TONE = {
  orchestrator: 'bg-lilac/40 text-lilacDeep border-lilacDeep/15',
  companion: 'bg-peach/40 text-peachDeep border-peachDeep/15',
  analyzer: 'bg-sky/40 text-skyDeep border-skyDeep/15',
  profiler: 'bg-mint/40 text-mintDeep border-mintDeep/15',
  planner: 'bg-lilac/40 text-lilacDeep border-lilacDeep/15',
  adapter: 'bg-peach/40 text-peachDeep border-peachDeep/15',
  tutor: 'bg-sun/40 text-sunDeep border-sunDeep/15',
  wellbeing: 'bg-coral/30 text-coralDeep border-coralDeep/15',
  perception: 'bg-teal/35 text-tealDeep border-tealDeep/15',
}

const PLAN_ICONS = { image: Eye, audio: Mic, simplify: Wand2, syllables: BookOpen }

export default function Dashboard({ onBack, onOpenUpload, onOpenLesson, onOpenExamAdmin }) {
  const {
    progress,
    decisions,
    analysis,
    perception,
    settings,
    updateSettings,
    setDeviceEnabled,
    resetProgress,
    simulateChildState,
    getLessonById,
    say,
  } = useApp()
  const { lang } = useI18n()
  const L = (ar, en) => pick(lang, ar, en)
  const [tab, setTab] = useState('overview')
  const [filter, setFilter] = useState('all')
  const [confirmReset, setConfirmReset] = useState(false)

  const completed = progress.completed || {}
  const sessions = progress.sessions || []
  const totalMinutes = sessions.reduce((sum, item) => sum + (item.minutes || 0), 0)
  const completedCount = Object.keys(completed).length
  const maxMinutes = Math.max(10, ...sessions.map((item) => item.minutes || 0))
  const profile = progress.profile || {}
  const mistakes = Object.entries(profile.mistakes || {}).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const confusions = profile.confusions || []
  const summary = useMemo(() => summarizeSignals(perception, settings.language), [perception, settings.language])
  const cameraOn = settings.cameraEnabled
  const micOn = settings.micEnabled
  const filteredDecisions = filter === 'all' ? decisions : decisions.filter((item) => item.agent === filter)

  const exportSummary = () => {
    const payload = { exportedAt: new Date().toISOString(), progress, decisions, analysis, perception, settings }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'hurouf-summary.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const simState = perception.simulatedState

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-[1400px] flex-col px-4 pb-8 pt-4 sm:px-7">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={L('رجوع إلى مسار الطفل', 'Back to the child’s path')}
            onClick={onBack}
            className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-sm hover:bg-paper"
          >
            <ArrowRight className="h-6 w-6" />
          </button>
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-mintDeep">
              <ShieldCheck className="h-3.5 w-3.5" /> {L('مساحة الأهل والمعلم', 'Parents and teachers')}
            </p>
            <h1 className="text-2xl font-bold text-ink">{L('ملخص التعلّم', 'Learning summary')}</h1>
            <p className="mt-0.5 text-xs text-inkSoft">{L('بيانات توضيحية لطفل تجريبي — عمر 7 سنوات، العربية.', 'Sample data for a demo child: 7 years old, Arabic.')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportSummary}
            className="focus-ring flex min-h-[56px] items-center gap-2 rounded-[1.3rem] border border-ink/[0.06] bg-paper/80 px-4 text-xs font-semibold text-inkSoft hover:bg-paper"
          >
            <Download className="h-4 w-4" /> {L('ملخص JSON', 'JSON summary')}
          </button>
          <button
            type="button"
            onClick={onBack}
            className="focus-ring flex min-h-[56px] items-center gap-2 rounded-[1.3rem] bg-mint/45 px-4 text-xs font-semibold text-ink hover:bg-mint/65"
          >
            <X className="h-4 w-4" /> {L('خروج', 'Exit')}
          </button>
        </div>
      </header>

      <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto rounded-[1.6rem] border border-ink/[0.05] bg-paper/55 p-1.5">
        {TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'focus-ring flex min-h-[52px] shrink-0 items-center gap-2 rounded-[1.2rem] px-3.5 text-xs font-semibold transition-all duration-300',
                active ? 'bg-paper text-ink shadow-sm' : 'text-inkFaint hover:text-inkSoft',
              )}
            >
              <Icon className="h-4 w-4" />
              {pick(lang, item.label, item.labelEn)}
            </button>
          )
        })}
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mt-4 flex-1"
      >
          {tab === 'overview' && (
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="grid grid-cols-2 gap-3 lg:col-span-1">
                <Stat icon={Star} tone="sun" label={L('النجوم', 'Stars')} value={progress.totalStars || 0} hint={L('مكتسبة', 'earned')} />
                <Stat icon={Check} tone="mint" label={L('دروس مكتملة', 'Lessons done')} value={completedCount} hint={L('في المسار', 'on the path')} />
                <Stat icon={Timer} tone="sky" label={L('دقائق هادئة', 'Calm minutes')} value={totalMinutes} hint={L('آخر 7 أيام', 'last 7 days')} />
                <Stat icon={TrendingUp} tone="lilac" label={L('متوسط الجلسة', 'Average session')} value={sessions.length ? Math.round(totalMinutes / sessions.length) : 0} hint={L('دقيقة', 'minutes')} />
              </div>

              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft lg:col-span-2">
                <div className="mb-3 flex items-end justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                      <BarChart3 className="h-4 w-4 text-skyDeep" /> {L('وقت التعلّم اليومي', 'Daily learning time')}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-inkFaint">{L('جلسات قصيرة ومنتظمة أفضل من جلسة طويلة.', 'Short, regular sessions beat one long session.')}</p>
                  </div>
                  <span className="rounded-full bg-cream px-2.5 py-1 text-[10px] font-semibold text-inkSoft">{L('آخر 7 أيام', 'Last 7 days')}</span>
                </div>
                <div className="flex h-40 items-end justify-between gap-1.5 sm:gap-2" role="img" aria-label={L('رسم أعمدة لدقائق التعلّم اليومية', 'Bar chart of daily learning minutes')}>
                  {sessions.slice(-7).map((item, index) => {
                    const height = Math.max(8, Math.round(((item.minutes || 0) / maxMinutes) * 100))
                    return (
                      <div key={`${item.day}-${index}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <span className="text-[10px] font-semibold tabular-nums text-inkFaint">{item.minutes}</span>
                        <div className="flex w-full max-w-[38px] flex-1 items-end">
                          <span
                            className={cn('w-full rounded-t-[0.7rem] transition-all duration-700', index === sessions.slice(-7).length - 1 ? 'bg-mintDeep/70' : 'bg-skyDeep/45')}
                            style={{ height: `${height}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-medium text-inkFaint">{lang === 'en' ? DAY_EN[item.day] || item.day : item.day}</span>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft lg:col-span-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Brain className="h-4 w-4 text-lilacDeep" /> {L('ما يلاحظه ملف المتعلم', 'What the learner profile notices')}
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-inkFaint">{L('حروف تحتاج مراجعة لطيفة', 'Letters that need gentle review')}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {mistakes.map(([letter, count]) => (
                        <span key={letter} className="flex items-center gap-1.5 rounded-[0.9rem] border border-ink/[0.05] bg-cream/70 px-2.5 py-1.5">
                          <span className="font-display text-xl font-semibold text-ink">{letter}</span>
                          <span className="rounded-full bg-paper px-1.5 text-[10px] font-bold tabular-nums text-inkSoft">{count}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-inkFaint">{L('التباسات متكررة', 'Frequent mix-ups')}</p>
                    <div className="space-y-1.5">
                      {confusions.map((item) => (
                        <div key={item.pair.join('-')} className="flex items-center gap-2">
                          <span className="font-display text-lg font-semibold text-ink">{item.pair.join(' / ')}</span>
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.07]">
                            <span className="block h-full rounded-full bg-coralDeep/45" style={{ width: `${Math.min(100, item.count * 20)}%` }} />
                          </span>
                          <span className="text-[10px] font-semibold text-inkFaint">{item.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="mt-3 flex items-start gap-1.5 rounded-[1rem] bg-sky/20 px-3 py-2 text-[11px] leading-relaxed text-inkSoft">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-skyDeep" />
                  {L('توصية: ابدأ الجلسة القادمة بلعبة النقاط، ثم اقرأ جملة واحدة فقط بصوت مشترك.', 'Suggestion: start the next session with the dots game, then read just one sentence together out loud.')}
                </p>
              </section>

              <section className="rounded-[2rem] border border-tealDeep/15 bg-teal/15 p-4 lg:col-span-1">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Eye className="h-4 w-4 text-tealDeep" /> {L('ملخص الإدراك', 'Perception summary')}
                  </h2>
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', cameraOn ? 'bg-mintDeep/15 text-mintDeep' : 'bg-paper/70 text-inkFaint')}>
                    {cameraOn ? L('الكاميرا مفعلة', 'Camera on') : L('الكاميرا مغلقة', 'Camera off')}
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-inkSoft">{summary.summary}</p>
                <div className="mt-3 space-y-2">
                  <MiniBar label={L('الانتباه', 'Attention')} value={perception.focusScore} tone="mint" />
                  <MiniBar label={L('الضيق', 'Frustration')} value={perception.frustration} tone="coral" />
                  <MiniBar label={L('موضع القراءة', 'Reading position')} value={perception.readingPosition} tone="sky" />
                </div>
                <div className="mt-3 space-y-1.5 text-[11px]">
                  <p className="flex items-center justify-between gap-2 rounded-[0.8rem] bg-paper/60 px-2.5 py-1.5">
                    <span className="text-inkFaint">{L('آخر طلب', 'Last request')}</span>
                    <span className="font-semibold text-ink">{perception.lastCommand ? pick(lang, perception.lastCommand.label, perception.lastCommand.labelEn) : L('لا يوجد', 'None')}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2 rounded-[0.8rem] bg-paper/60 px-2.5 py-1.5">
                    <span className="text-inkFaint">{L('آخر قراءة', 'Last reading')}</span>
                    <span className="font-semibold text-ink">
                      {perception.lastPronunciation ? `${perception.lastPronunciation.score}%` : L('لا يوجد', 'None')}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2 rounded-[0.8rem] bg-paper/60 px-2.5 py-1.5">
                    <span className="text-inkFaint">{L('حالة المحاكاة', 'Simulated state')}</span>
                    <span className="font-semibold text-ink">{simState ? simLabel(simState) : L('طبيعية', 'Normal')}</span>
                  </p>
                </div>
                <p className="mt-2 flex items-center gap-1 text-[10px] text-inkFaint">
                  <ShieldCheck className="h-3 w-3" /> {L('على الجهاز فقط، بلا تخزين', 'On this device only, nothing stored')}
                </p>
              </section>

              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft lg:col-span-3">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Clock className="h-4 w-4 text-inkFaint" /> {L('آخر قرارات الوكلاء', 'Latest agent decisions')}
                  </h2>
                  <button type="button" onClick={() => setTab('log')} className="text-[11px] font-semibold text-skyDeep hover:underline">
                    {L('عرض الكل', 'See all')}
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {decisions.slice(0, 4).map((item) => (
                    <DecisionRow key={item.id} item={item} />
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'plan' && (
            <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-skyDeep">
                      <FileText className="h-3.5 w-3.5" /> {L('تحليل المحتوى', 'Content analysis')}
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-ink">{analysis.fileName}</h2>
                    <p className="mt-0.5 text-xs text-inkSoft">
                      {L(`${analysis.pages} صفحات · ${analysis.words} كلمة`, `${analysis.pages} pages · ${analysis.words} words`)} · {timeAgo(analysis.at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLesson?.(analysis.lessonId || 'bee')}
                    className="focus-ring flex min-h-[52px] items-center gap-2 rounded-[1.2rem] bg-mint/45 px-4 text-xs font-semibold text-ink hover:bg-mint/65"
                  >
                    <Sparkles className="h-4 w-4 text-mintDeep" /> {L('افتح الدرس', 'Open the lesson')}
                  </button>
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {(analysis.plan || []).map((item) => {
                    const Icon = PLAN_ICONS[item.type] || Sparkles
                    return (
                      <div key={item.title} className="rounded-[1.5rem] border border-ink/[0.05] bg-cream/45 p-3">
                        <p className="flex items-center gap-2 text-xs font-bold text-ink">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-paper text-inkSoft">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          {L(item.title, seedTextEn(item.title))}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">{L(item.reason, seedTextEn(item.reason))}</p>
                        {item.after && (
                          <div className="mt-2 space-y-1.5">
                            <p className="reading-text rounded-lg bg-coral/15 px-2 py-1 text-[11px] text-inkSoft line-through decoration-coralDeep/40">{item.before}</p>
                            <p className="reading-text rounded-lg bg-mint/30 px-2 py-1 text-[11px] text-ink">{item.after}</p>
                          </div>
                        )}
                        {item.words && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {item.words.map((entry) => {
                              const word = typeof entry === 'string' ? entry : entry?.word || ''
                              const parts = Array.isArray(entry?.parts) ? entry.parts : null
                              return (
                                <span key={word} className="rounded-full bg-sky/30 px-2 py-0.5 text-[10px] font-medium text-inkSoft">
                                  {word} {parts && <span className="text-inkFaint">({parts.join('·')})</span>}
                                </span>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>

              <div className="space-y-3">
                <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Sparkles className="h-4 w-4 text-peachDeep" /> {L('الدرس القادم', 'Next lesson')}
                  </h2>
                  {(() => {
                    const lesson = getLessonById(analysis.lessonId || 'bee')
                    return lesson ? (
                      <div className="mt-3 flex items-center gap-3">
                        <Illustration name={lesson.visual?.key || 'book'} className="h-20 w-20 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{pick(lang, lesson.title, lesson.titleEn)}</p>
                          <p className="mt-0.5 text-[11px] text-inkSoft">{pick(lang, lesson.subtitle, lesson.subtitleEn)}</p>
                          <p className="mt-1 text-[10px] text-inkFaint">{L('6 مراحل · 5–7 دقائق · صوت + صورة', '6 steps · 5–7 minutes · sound + pictures')}</p>
                        </div>
                      </div>
                    ) : null
                  })()}
                </section>

                <section className="rounded-[2rem] border border-skyDeep/15 bg-sky/20 p-4">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Route className="h-4 w-4 text-skyDeep" /> {L('خطة الجلسة', 'Session plan')}
                  </h2>
                  <ol className="mt-2 space-y-2 text-[11px] leading-relaxed text-inkSoft">
                    <li className="flex gap-2"><span className="font-bold text-coralDeep">1</span> {L('تهيئة صوتية: مقطعان من «نَحْلَة».', 'Sound warm-up: two syllables of «نَحْلَة» (bee).')}</li>
                    <li className="flex gap-2"><span className="font-bold text-coralDeep">2</span> {L('لعبة نقاط قصيرة لتمييز ب/ت.', 'A short dots game to tell ب from ت.')}</li>
                    <li className="flex gap-2"><span className="font-bold text-coralDeep">3</span> {L('قراءة مشتركة لجملة واحدة.', 'Reading one sentence together.')}</li>
                    <li className="flex gap-2"><span className="font-bold text-coralDeep">4</span> {L('سؤال فهم بالصورة، ثم استراحة.', 'A picture question, then a break.')}</li>
                  </ol>
                  <button
                    type="button"
                    onClick={onOpenUpload}
                    className="focus-ring mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[1.2rem] bg-paper/75 text-xs font-semibold text-inkSoft hover:bg-paper"
                  >
                    <FileText className="h-4 w-4" /> {L('ارفع ملفاً آخر', 'Upload another file')}
                  </button>
                </section>

                <section className="rounded-[2rem] border border-sunDeep/15 bg-sun/20 p-4">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <ClipboardList className="h-4 w-4 text-sunDeep" /> {L('الامتحانات', 'Exams')}
                  </h2>
                  <p className="mt-2 text-[11px] leading-relaxed text-inkSoft">
                    {L('اكتب امتحانًا للطفل. الأسئلة والإجابات بتتقرا بصوت عالي بزرار السماعة.', 'Write an exam for the child. The speaker button reads questions and answers aloud.')}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenExamAdmin}
                    className="focus-ring mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[1.2rem] bg-paper/75 text-xs font-semibold text-inkSoft hover:bg-paper"
                  >
                    <ClipboardList className="h-4 w-4" /> {L('إدارة الامتحانات', 'Manage exams')}
                  </button>
                </section>

                <FocusResults />

                <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                    <AlertCircle className="h-4 w-4 text-coralDeep" /> {L('للمعلم', 'For the teacher')}
                  </h2>
                  <p className="mt-2 text-[11px] leading-relaxed text-inkSoft">
                    {L('لا تصحّح النطق مباشرة. أعد الكلمة مقسّمة، وانتظر. الهدف هو الأمان أولاً، ثم الدقة.', 'Do not correct pronunciation directly. Repeat the word in parts, and wait. Safety first, then accuracy.')}
                  </p>
                </section>
              </div>
            </div>
          )}

          {tab === 'agents' && (
            <div className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {AGENTS.map((agent) => {
                  const Icon = agent.icon
                  const latest = decisions.find((item) => item.agent === agent.id)
                  return (
                    <div key={agent.id} className="rounded-[1.7rem] border border-ink/[0.05] bg-paper/80 p-3.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className={cn('flex h-10 w-10 items-center justify-center rounded-[1rem] border', AGENT_TONE[agent.id])}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="rounded-full bg-mint/35 px-2 py-0.5 text-[9px] font-bold text-mintDeep">{L('نشط', 'Active')}</span>
                      </div>
                      <p className="mt-2 text-sm font-bold text-ink">{pick(lang, agent.name, agent.nameEn)}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-inkSoft">{pick(lang, agent.role, agent.roleEn)}</p>
                      {latest && <p className="mt-2 line-clamp-2 rounded-lg bg-cream/60 px-2 py-1.5 text-[10px] leading-relaxed text-inkFaint">{L(latest.text, seedTextEn(latest.text))}</p>}
                    </div>
                  )
                })}
              </div>

              <section className="rounded-[2rem] border border-lilacDeep/15 bg-lilac/15 p-4">
                <SimulatePanel onSelect={(stateId) => simulateChildState(stateId)} activeId={simState} />
                {simState && (
                  <p className="mt-3 rounded-[1rem] bg-paper/70 px-3 py-2 text-[11px] text-inkSoft">
                    ✅ {L('طُبّق التعديل على الجلسة الحالية وأُضيف إلى سجل القرارات. حالة:', 'Applied to this session and added to the decision log. State:')} <span className="font-semibold text-ink">{simLabel(simState)}</span>.
                  </p>
                )}
              </section>

              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft">
                <p className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ShieldCheck className="h-4 w-4 text-mintDeep" /> {L('عقد الوكلاء', 'The agents’ contract')}
                </p>
                <div className="mt-2 grid gap-2 text-[11px] leading-relaxed text-inkSoft sm:grid-cols-3">
                  <p className="rounded-[1rem] bg-cream/50 p-2.5">{L('كل قرار مكتوب وقابل للتفسير — لا صندوق أسود.', 'Every decision is written down and explainable: no black box.')}</p>
                  <p className="rounded-[1rem] bg-cream/50 p-2.5">{L('الطفل لا يرى رسائل خطأ، فقط دعوة للمحاولة.', 'The child never sees error messages, only an invitation to try.')}</p>
                  <p className="rounded-[1rem] bg-cream/50 p-2.5">{L('الصوت والفيديو لا يُخزّنان، والمعالجة على الجهاز.', 'Audio and video are not stored; processing is on the device.')}</p>
                </div>
              </section>
            </div>
          )}

          {tab === 'log' && (
            <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/80 p-4 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Clock className="h-4 w-4 text-inkFaint" /> {L('سجل قرارات الوكلاء', 'Agent decision log')}
                </h2>
                <span className="text-[11px] text-inkFaint">{L(`${filteredDecisions.length} قراراً`, `${filteredDecisions.length} decisions`)}</span>
              </div>

              <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
                <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} label={L('الكل', 'All')} />
                {AGENTS.map((agent) => (
                  <FilterChip key={agent.id} active={filter === agent.id} onClick={() => setFilter(agent.id)} label={pick(lang, agent.name, agent.nameEn)} />
                ))}
              </div>

              <div className="mt-3 space-y-2">
                {filteredDecisions.map((item) => (
                  <DecisionRow key={item.id} item={item} extended />
                ))}
                {filteredDecisions.length === 0 && (
                  <p className="rounded-[1.2rem] bg-cream/60 px-3 py-6 text-center text-xs text-inkFaint">{L('لا قرارات بعد لهذا الوكيل.', 'No decisions yet for this agent.')}</p>
                )}
              </div>
            </section>
          )}

          {tab === 'settings' && (
            <div className="grid gap-3 lg:grid-cols-2">
              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/85 p-4 shadow-soft">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ShieldCheck className="h-4 w-4 text-mintDeep" /> {L('الخصوصية والأجهزة', 'Privacy and devices')}
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">
                  {L('هذه المفاتيح لولي الأمر فقط. عند الإيقاف تتوقف الإشارات فوراً، وتختفي مؤشرات الكاميرا من شاشة الطفل.', 'These switches are for parents only. When off, the signals stop at once and the camera indicators leave the child’s screen.')}
                </p>

                <div className="mt-3 space-y-2.5">
                  <DeviceToggle
                    icon={Mic}
                    title={L('الميكروفون', 'Microphone')}
                    description={L('لفهم أسئلة الطفل وطلباته وقراءته. لا تُخزّن التسجيلات.', 'To understand the child’s questions, requests and reading. Recordings are not stored.')}
                    enabled={micOn}
                    onChange={() => setDeviceEnabled('micEnabled', !micOn)}
                    tone="sky"
                  />
                  <DeviceToggle
                    icon={Camera}
                    title={L('كاميرا الانتباه', 'Attention camera')}
                    description={L('تقدير الانتباه والضيق على الجهاز فقط. مؤشر ظاهر دائماً، وبلا حفظ للفيديو.', 'Estimates attention and frustration on the device only. Always a visible indicator, no video saved.')}
                    enabled={cameraOn}
                    onChange={() => setDeviceEnabled('cameraEnabled', !cameraOn)}
                    tone="teal"
                  />
                </div>

                <div className="mt-3 rounded-[1.2rem] border border-ink/[0.05] bg-cream/45 p-3 text-[11px] leading-relaxed text-inkSoft">
                  <p className="flex items-center gap-1.5 font-semibold text-ink">
                    <Check className="h-3.5 w-3.5 text-mintDeep" /> {L('ما لا نفعله', 'What we never do')}
                  </p>
                  <ul className="mt-1 list-inside list-disc space-y-0.5">
                    <li>{L('لا نرفع الصوت أو الفيديو إلى خادم.', 'We do not upload audio or video to a server.')}</li>
                    <li>{L('لا نستخدم الكاميرا لتشخيص طبي.', 'We do not use the camera for medical diagnosis.')}</li>
                    <li>{L('لا نعاقب الطفل على التشتت أو الخطأ.', 'We never punish the child for distraction or mistakes.')}</li>
                  </ul>
                </div>
              </section>

              <section className="rounded-[2rem] border border-ink/[0.05] bg-paper/85 p-4 shadow-soft">
                <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Settings className="h-4 w-4 text-inkFaint" /> {L('تفضيلات القراءة', 'Reading preferences')}
                </h2>

                <p className="mt-3 text-[11px] font-semibold text-inkFaint">{L('حجم النص الافتراضي', 'Default text size')}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="range"
                    className="calm-range"
                    min={0}
                    max={TEXT_SCALES.length - 1}
                    step={1}
                    value={Math.max(0, TEXT_SCALES.indexOf(settings.textScale))}
                    aria-label={L('حجم النص الافتراضي', 'Default text size')}
                    onChange={(event) => updateSettings({ textScale: TEXT_SCALES[Number(event.target.value)] })}
                  />
                  <span className="min-w-[4.5rem] rounded-full bg-cream px-2 py-1 text-center text-xs font-semibold text-ink">
                    {Math.round((settings.textScale || 1) * 100)}%
                  </span>
                </div>

                <p className="mt-3 text-[11px] font-semibold text-inkFaint">{L('طريقة القراءة', 'Reading mode')}</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {READING_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={settings.readingMode === mode.id}
                      onClick={() => updateSettings({ readingMode: mode.id })}
                      className={cn(
                        'focus-ring min-h-[48px] rounded-[0.9rem] border px-2 text-[11px] font-semibold transition-colors',
                        settings.readingMode === mode.id ? 'border-skyDeep/25 bg-sky/40 text-ink' : 'border-ink/[0.05] bg-cream/50 text-inkFaint',
                      )}
                    >
                      {pick(lang, mode.label, mode.labelEn)}
                    </button>
                  ))}
                </div>

                <p className="mt-3 text-[11px] font-semibold text-inkFaint">{L('الشخصية المعلمة', 'Tutor character')}</p>
                <CharacterPicker size="small" canHide className="mt-1.5" />

                <div className="mt-4 border-t border-ink/[0.06] pt-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-coralDeep">
                    <RotateCcw className="h-3.5 w-3.5" /> {L('إعادة ضبط التجربة', 'Reset the demo')}
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-inkFaint">
                    {L('يمسح التقدم والقرارات ويعيد البيانات التجريبية. مناسب قبل عرض جديد.', 'Clears progress and decisions and restores the sample data. Good before a new demo.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmReset) {
                        setConfirmReset(true)
                        return
                      }
                      resetProgress()
                      setConfirmReset(false)
                      onBack?.()
                    }}
                    className={cn(
                      'focus-ring mt-2 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[1.2rem] text-xs font-semibold transition-colors',
                      confirmReset ? 'bg-coralDeep text-paper hover:bg-coralDeep/90' : 'bg-cream/70 text-inkSoft hover:bg-cream',
                    )}
                  >
                    {confirmReset ? <AlertCircle className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                    {confirmReset ? L('اضغط مرة أخرى للتأكيد', 'Tap again to confirm') : L('إعادة الضبط', 'Reset')}
                  </button>
                </div>
              </section>
            </div>
          )}
      </motion.div>
    </div>
  )
}

function simLabel(id) {
  const ar = { focused: 'مركّز', distracted: 'مشتّت', frustrated: 'متضايق', confused: 'محتار' }
  const en = { focused: 'Focused', distracted: 'Distracted', frustrated: 'Frustrated', confused: 'Confused' }
  return tr(ar[id], en[id]) || id
}

function Stat({ icon: Icon, label, value, hint, tone }) {
  const tones = {
    sun: 'bg-sun/35 text-sunDeep',
    mint: 'bg-mint/35 text-mintDeep',
    sky: 'bg-sky/35 text-skyDeep',
    lilac: 'bg-lilac/35 text-lilacDeep',
  }
  return (
    <div className="rounded-[1.6rem] border border-ink/[0.05] bg-paper/80 p-3 shadow-sm">
      <span className={cn('flex h-9 w-9 items-center justify-center rounded-[0.9rem]', tones[tone] || tones.mint)}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{value}</p>
      <p className="text-[11px] font-semibold text-inkSoft">{label}</p>
      <p className="text-[10px] text-inkFaint">{hint}</p>
    </div>
  )
}

function MiniBar({ label, value, tone }) {
  const percent = value == null ? 0 : Math.round(value * 100)
  const tones = { mint: 'bg-mintDeep', coral: 'bg-coralDeep', sky: 'bg-skyDeep' }
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] font-medium text-inkSoft">
        <span>{label}</span>
        <span className="tabular-nums">{value == null ? '—' : `${percent}%`}</span>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-paper/80">
        <span className={cn('block h-full rounded-full transition-[width] duration-700', tones[tone])} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

function DeviceToggle({ icon: Icon, title, description, enabled, onChange, tone }) {
  return (
    <div className={cn('flex items-start gap-2.5 rounded-[1.3rem] border p-3', enabled ? 'border-mintDeep/15 bg-mint/20' : 'border-ink/[0.05] bg-cream/40')}>
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.9rem]', enabled ? 'bg-paper text-mintDeep' : 'bg-paper/70 text-inkFaint')}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-ink">{title}</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-inkSoft">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={`${title}: ${enabled ? tr('مفعل', 'on') : tr('متوقف', 'off')}`}
        onClick={onChange}
        className={cn('focus-ring relative mt-0.5 h-9 w-16 shrink-0 rounded-full transition-colors duration-300', enabled ? 'bg-mintDeep' : 'bg-ink/15')}
      >
        <span
          className={cn(
            'absolute top-1 h-7 w-7 rounded-full bg-paper shadow-sm transition-all duration-300',
            enabled ? 'right-1' : 'right-8',
          )}
        />
      </button>
    </div>
  )
}

function FilterChip({ active, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'focus-ring shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors',
        active ? 'bg-ink text-paper' : 'bg-cream/70 text-inkSoft hover:bg-cream',
      )}
    >
      {label}
    </button>
  )
}

function DecisionRow({ item, extended = false }) {
  const agent = AGENTS.find((entry) => entry.id === item.agent)
  const Icon = agent?.icon || Sparkles
  return (
    <div className={cn('flex gap-2.5 rounded-[1.2rem] border border-ink/[0.04] bg-cream/40 p-2.5', extended && 'bg-cream/50 p-3')}>
      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-[0.8rem] border', AGENT_TONE[item.agent] || AGENT_TONE.tutor)}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold text-ink">{(agent && tr(agent.name, agent.nameEn)) || item.agent}</span>
          <span className="text-[9px] text-inkFaint">{timeAgo(item.at)}</span>
        </div>
        <p className={cn('mt-0.5 text-[11px] leading-relaxed text-inkSoft', !extended && 'line-clamp-2')}>{tr(item.text, seedTextEn(item.text))}</p>
      </div>
    </div>
  )
}

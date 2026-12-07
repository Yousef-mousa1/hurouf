import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, BookOpen, Check, ClipboardList, Ear, ListChecks, RotateCcw, Sparkles, Star, Volume2, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import CharacterStage from '../components/ui/CharacterStage'
import VoiceAssistant from '../components/voice/VoiceAssistant'
import Illustration from '../components/art/Illustration'
import { buildExam, examTitle } from '../data/exams'
import { toExamQuestions, useCustomExams } from '../data/customExams'
import { useWorkspace } from '../data/teacherWorkspace'
import { getActiveStudent } from '../data/students'
import { saveAttempt } from '../data/examResults'
import LetterTrace from '../components/writing/LetterTrace'
import { cn } from '../lib/utils'
import { pick } from '../i18n/useI18n'

const OPTION_LETTER = (option) => option.label?.trim()?.[0] || '؟'

export default function Exam({ onBack }) {
  const {
    settings,
    journey,
    getLessonById,
    say,
    sfx,
    coachLine,
    recordExam,
    recordMistake,
    playMoment,
    stopSpeaking,
  } = useApp()
  const L = (ar, en) => pick(settings.language, ar, en)

  const lessons = useMemo(
    () => journey.map((node) => getLessonById(node.lessonId)).filter(Boolean),
    [journey, getLessonById],
  )
  const workspace = useWorkspace()
  const cloudStudent = workspace.account?.role === 'student'
  const customExams = useCustomExams()
  const readyCustom = useMemo(
    () => customExams.filter((exam) => toExamQuestions(exam, settings.language).length),
    [customExams, settings.language],
  )
  // Which exam the child is taking: 'lessons' (built from the journey) or a teacher's exam id.
  // The teacher may have set an active exam for the active student: it opens directly.
  const [chosen, setChosen] = useState(() => {
    const active = getActiveStudent()?.activeExamId
    return active && readyCustom.some((exam) => exam.id === active) ? active : null
  })
  const questionStart = useRef(Date.now())
  const examChoice = chosen || (readyCustom.length || cloudStudent ? null : 'lessons')
  const customExam = readyCustom.find((exam) => exam.id === examChoice) || null
  const questions = useMemo(
    () =>
      customExam
        ? toExamQuestions(customExam, settings.language)
        : buildExam(lessons).map((q) =>
            settings.language === 'en'
              ? { ...q, prompt: q.promptEn || q.prompt, voice: q.voiceEn || q.voice, instruction: q.instructionEn || q.instruction }
              : q,
          ),
    [customExam, lessons, settings.language],
  )
  const title = useMemo(
    () => (customExam ? customExam.title : examTitle(lessons, settings.language)),
    [customExam, lessons, settings.language],
  )

  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState(null)
  const [results, setResults] = useState([])
  const [done, setDone] = useState(false)
  const [replayKey, setReplayKey] = useState(0)
  const [slow, setSlow] = useState(false)
  const [expression, setExpression] = useState('think')
  const savedRef = useRef(false)

  const question = questions[index]
  const total = questions.length
  const noText = settings.readingMode === 'none'
  const answered = selected !== null

  useEffect(() => {
    questionStart.current = Date.now()
  }, [index, examChoice])

  useEffect(() => {
    if (!question || !examChoice) return
    setExpression('think')
    say({
      text: question.voice,
      icons: ['ear', 'book'],
      rate: slow ? 0.6 : undefined,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, replayKey, slow, examChoice])

  const finish = (allResults) => {
    const correctCount = allResults.filter((item) => item.correct).length
    const ratio = total ? correctCount / total : 0
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1
    setResults(allResults)
    setDone(true)
    setExpression('encourage')
    sfx('stars')
    if (!savedRef.current) {
      savedRef.current = true
      recordExam({
        title,
        lessonIds: [...new Set(questions.map((item) => item.lessonId))],
        correct: correctCount,
        total,
        stars,
        answers: allResults,
      })
      const student = getActiveStudent()
      saveAttempt({
        examId: customExam?.id || 'lessons',
        examTitle: title,
        studentId: student?.id || null,
        studentName: student?.name || '',
        seconds: allResults.reduce((sum, item) => sum + (item.seconds || 0), 0),
        correct: correctCount,
        total,
        answers: allResults.map(({ questionId, prompt, type, correct, seconds, chosenId }) => ({ questionId, prompt, type, correct, seconds, chosenId })),
      })
    }
    playMoment(
      'praise',
      stars === 3
        ? L('ممتاز! أجبت عن الامتحان بثقة. أنا فخور بك.', 'Excellent! You answered the exam with confidence. I am proud of you.')
        : L('أنهيت الامتحان! كل سؤال جرّبته جعلك أقوى. هيا نراجع معًا بهدوء.', 'You finished the exam! Every question you tried made you stronger. Let us review together, calmly.'),
      { icons: ['star', 'heart'], tone: 'encourage' },
    )
  }

  const choose = (option) => {
    if (!question || done) return
    sfx('tap')
    setSelected(option.id)
    setExpression('think')
    // Read the answer aloud (accessibility) without revealing whether it is right.
    say({ text: option.voice || option.label, icons: ['ear'], rate: slow ? 0.6 : undefined })
  }

  const next = () => {
    if (!answered) return
    const correct = selected === question.correctId
    const entry = {
      questionId: question.id,
      lessonId: question.lessonId,
      prompt: question.prompt,
      type: question.type || 'choice',
      chosenId: selected,
      correct,
      seconds: Math.round((Date.now() - questionStart.current) / 1000),
    }
    if (!correct) recordMistake(question.focus, 'exam')
    stopSpeaking()
    if (index + 1 >= total) {
      finish([...results, entry])
      return
    }
    setResults((list) => [...list, entry])
    setIndex((value) => value + 1)
    setSelected(null)
    setReplayKey(0)
  }

  const restart = () => {
    stopSpeaking()
    savedRef.current = false
    setIndex(0)
    setSelected(null)
    setResults([])
    setDone(false)
    setReplayKey(0)
    setExpression('think')
  }

  const hearOptions = async () => {
    sfx('soft')
    for (const option of question.options) {
      // Stop if the child moved on while the list was still being read.
      await say({ text: option.voice || option.label, icons: ['ear'], rate: slow ? 0.6 : undefined })
    }
  }

  const pickExam = (id) => {
    stopSpeaking()
    sfx('pop')
    savedRef.current = false
    setIndex(0)
    setSelected(null)
    setResults([])
    setDone(false)
    setReplayKey(0)
    setChosen(id)
  }

  if (cloudStudent && !readyCustom.length) {
    return (
      <main className="mx-auto max-w-lg px-4 py-8">
        <button type="button" onClick={onBack} className="focus-ring min-h-12 rounded-xl bg-paper px-4">{L('رجوع', 'Back')}</button>
        <h1 className="mt-6 text-xl font-bold">{L('امتحاناتي', 'My exams')}</h1>
        <p className="mt-3 text-inkSoft">{L('المدرس لسه ما عيّنش لك امتحانات.', 'Your teacher has not assigned any exams yet.')}</p>
      </main>
    )
  }

  if (!examChoice) {
    const lessonQuestions = buildExam(lessons).length
    const choices = [
      ...(!cloudStudent && lessonQuestions ? [{ id: 'lessons', title: examTitle(lessons, settings.language), count: lessonQuestions, icon: BookOpen }] : []),
      ...readyCustom.map((exam) => ({ id: exam.id, title: exam.title, count: toExamQuestions(exam).length, icon: ClipboardList })),
    ]
    return (
      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-3xl flex-col px-3 pb-10 pt-3 sm:px-6">
        <header className="flex items-center gap-3">
          <button
            type="button"
            aria-label={L('رجوع', 'Back')}
            onClick={() => {
              stopSpeaking()
              onBack?.()
            }}
            className="focus-ring flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-[1.4rem] bg-paper/85 text-inkSoft shadow-soft"
          >
            <ArrowRight className="h-7 w-7 ltr:rotate-180" />
          </button>
          <h1 className="text-xl font-bold text-ink sm:text-2xl">{settings.language === 'en' ? 'Choose an exam' : 'اختار الامتحان'}</h1>
        </header>
        <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {choices.map((choice) => {
            const Icon = choice.icon
            return (
              <li key={choice.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => pickExam(choice.id)}
                  className="focus-ring flex min-h-[96px] min-w-0 flex-1 items-center gap-3 rounded-[1.8rem] border border-ink/[0.05] bg-paper/85 p-4 text-start shadow-soft transition-transform duration-500 hover:-translate-y-0.5"
                >
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.2rem] bg-sun/40 text-sunDeep">
                    <Icon className="h-7 w-7" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-bold text-ink">{choice.title}</span>
                    <span className="block text-xs text-inkSoft">
                      {settings.language === 'en' ? `${choice.count} questions` : `${choice.count} أسئلة`}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={L(`استمع: ${choice.title}`, `Listen: ${choice.title}`)}
                  onClick={() => say({ text: choice.title, icons: ['ear'] })}
                  className="focus-ring flex w-[60px] shrink-0 items-center justify-center rounded-[1.4rem] bg-sky/50 text-inkSoft"
                >
                  <Volume2 className="h-6 w-6" />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  if (!total) {
    return (
      <div className="mx-auto flex min-h-[100svh] w-full max-w-2xl flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg font-bold text-ink">{L('لا يوجد اختبار جاهز بعد', 'No exam is ready yet')}</p>
        <p className="text-sm text-inkSoft">{L('أكمل درسًا أولًا، ثم عد إلى هنا.', 'Finish a lesson first, then come back here.')}</p>
        <button
          type="button"
          onClick={onBack}
          className="focus-ring min-h-[72px] rounded-[1.4rem] bg-mint/60 px-6 text-sm font-bold text-mintDeep"
        >
          {L('رجوع للرحلة', 'Back to the journey')}
        </button>
      </div>
    )
  }

  if (done) {
    const correctCount = results.filter((item) => item.correct).length
    const ratio = correctCount / total
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1
    return (
      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col px-3 pb-10 pt-3 sm:px-6">
        <header className="flex items-center justify-between">
          <button
            type="button"
            aria-label={L('رجوع', 'Back')}
            onClick={() => {
              stopSpeaking()
              onBack?.()
            }}
            className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] bg-paper/85 text-inkSoft shadow-soft"
          >
            <ArrowRight className="h-7 w-7 ltr:rotate-180" />
          </button>
          <p className="text-sm font-bold text-inkFaint">{title}</p>
          <span className="h-[72px] w-[72px]" aria-hidden="true" />
        </header>

        <main className="mt-4 grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <CharacterStage expression="encourage" className="min-h-[240px]" />
          <section className="soft-panel flex flex-col p-6">
            <div className="flex flex-col items-center text-center">
              <span className="flex items-center gap-2">
                {[0, 1, 2].map((item) => (
                  <Star
                    key={item}
                    className={cn('h-12 w-12', item < stars ? 'text-sunDeep' : 'text-ink/15')}
                    fill={item < stars ? 'currentColor' : 'none'}
                    strokeWidth={1.4}
                  />
                ))}
              </span>
              <h2 className="mt-3 text-2xl font-bold text-ink">
                {stars === 3 ? L('أتقنت الامتحان!', 'You mastered the exam!') : stars === 2 ? L('نتيجة جيدة!', 'A good result!') : L('أنهيت الامتحان!', 'You finished the exam!')}
              </h2>
              <p className="mt-1 text-sm text-inkSoft">
                {L(`أجبت ${correctCount} من ${total} إجابة صحيحة.`, `${correctCount} of ${total} answers were right.`)}
              </p>
            </div>

            <div className="mt-4 max-h-[38vh] space-y-2 overflow-y-auto pr-1">
              {results.map((item, itemIndex) => {
                const source = questions[itemIndex]
                const correctOption = source?.options.find((option) => option.id === source.correctId)
                return (
                  <button
                    key={item.questionId}
                    type="button"
                    onClick={() => say({ text: source?.voice || source?.prompt, icons: ['ear'] })}
                    className="focus-ring flex w-full items-center gap-3 rounded-[1.2rem] border border-ink/[0.05] bg-paper/70 p-3 text-right"
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        item.correct ? 'bg-mint/50 text-mintDeep' : 'bg-sun/40 text-sunDeep',
                      )}
                    >
                      {item.correct ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-ink">{source?.prompt}</span>
                      {!item.correct && correctOption && (
                        <span className="mt-0.5 block text-[10px] text-inkSoft">
                          {L('الإجابة الصحيحة', 'The right answer')}: {correctOption.label}
                        </span>
                      )}
                    </span>
                    <Volume2 className="h-4 w-4 shrink-0 text-inkFaint" />
                  </button>
                )
              })}
            </div>

            <div className="mt-5 flex w-full flex-col gap-2">
              <button
                type="button"
                onClick={restart}
                className="focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-[1.4rem] bg-mint/60 text-sm font-bold text-mintDeep"
              >
                <RotateCcw className="h-5 w-5" />
                {L('أعد الامتحان', 'Take the exam again')}
              </button>
              {readyCustom.length > 0 && (
                <button
                  type="button"
                  onClick={() => pickExam(null)}
                  className="focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-[1.4rem] bg-sun/40 text-sm font-bold text-ink"
                >
                  <ClipboardList className="h-5 w-5" />
                  {L('امتحان تاني', 'Another exam')}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  stopSpeaking()
                  onBack?.()
                }}
                className="focus-ring flex min-h-[72px] items-center justify-center gap-2 rounded-[1.4rem] bg-paper text-sm font-bold text-inkSoft shadow-soft"
              >
                {L('رجوع للرحلة', 'Back to the journey')}
              </button>
            </div>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-5xl flex-col px-3 pb-10 pt-3 sm:px-6">
      <header className="flex items-center justify-between">
        <button
          type="button"
          aria-label={L('رجوع', 'Back')}
          onClick={() => {
            stopSpeaking()
            onBack?.()
          }}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.4rem] bg-paper/85 text-inkSoft shadow-soft"
        >
          <ArrowRight className="h-7 w-7 ltr:rotate-180" />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-ink">{title}</p>
          <p className="text-[11px] font-medium text-inkFaint">
            {L(`سؤال ${index + 1} من ${total}`, `Question ${index + 1} of ${total}`)}
          </p>
        </div>
        <span className="h-[72px] w-[72px]" aria-hidden="true" />
      </header>

      <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
        {questions.map((item, itemIndex) => (
          <span
            key={item.id}
            className={cn(
              'h-2.5 rounded-full transition-all duration-500',
              itemIndex < index ? 'w-7 bg-mintDeep' : itemIndex === index ? 'w-7 bg-peachDeep' : 'w-2.5 bg-ink/10',
            )}
          />
        ))}
      </div>

      <main className="mt-4 grid flex-1 gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <CharacterStage
          expression={expression}
          compactBubble
          showBubble={false}
          className="min-h-[220px] lg:min-h-0"
        />

        <section className="soft-panel flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <button
              type="button"
              aria-label={L('استمع إلى السؤال', 'Listen to the question')}
              onClick={() => {
                sfx('soft')
                say({ text: question.voice, icons: ['ear', 'book'], rate: slow ? 0.6 : undefined })
              }}
              className="focus-ring flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[1.2rem] bg-sky/55 text-inkSoft"
            >
              <Ear className="h-7 w-7" />
            </button>
            <div className="min-w-0 flex-1">
              {question.emoji && <span className="mb-1 block text-5xl leading-none" aria-hidden="true">{question.emoji}</span>}
              {question.hidePrompt ? (
                <p className="flex items-center gap-2 text-lg font-bold text-skyDeep">
                  <Ear className="h-6 w-6" /> {settings.language === 'en' ? 'Listen to the question' : 'استمع إلى السؤال'}
                </p>
              ) : !noText && (
                <p className="reading-text text-xl font-semibold leading-relaxed text-ink sm:text-2xl">
                  {question.prompt}
                </p>
              )}
              <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">{question.instruction}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sfx('tap')
                    setSlow((value) => !value)
                    setReplayKey((value) => value + 1)
                  }}
                  aria-pressed={slow}
                  className={cn(
                    'focus-ring flex min-h-[44px] items-center gap-1 rounded-full px-3 text-[11px] font-bold',
                    slow ? 'bg-lilac/60 text-lilacDeep' : 'bg-cream text-inkSoft',
                  )}
                >
                  {slow ? L('بطيء', 'Slow') : L('ببطء أكثر', 'Slower')}
                </button>
                <button
                  type="button"
                  onClick={hearOptions}
                  className="focus-ring flex min-h-[44px] items-center gap-1 rounded-full bg-cream px-3 text-[11px] font-bold text-inkSoft"
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  {L('اسمع الخيارات', 'Hear the choices')}
                </button>
              </div>
            </div>
          </div>

          {question.type === 'write' && (
            <LetterTrace
              key={question.id}
              letter={question.letter}
              lang={settings.language}
              moving={settings.motion !== false}
              startMode="write"
              onHear={() => say({ text: question.voice, icons: ['ear'] })}
              onStep={(kind) => {
                // Written well → right; "almost" still lets the child go on, without a red mark.
                if (kind === 'written') {
                  sfx('chime')
                  setSelected(question.correctId)
                } else if (kind === 'almost' && selected === null) setSelected('almost')
              }}
            />
          )}

          <div
            hidden={question.type === 'write'}
            className={cn('grid gap-2.5', question.kind === 'text' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-3')}
            role="group"
            aria-label={L('اختر الإجابة', 'Choose the answer')}
          >
            {question.options.map((option) => {
              const isSelected = selected === option.id
              return (
                <div key={option.id} className="relative min-w-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  aria-label={option.voice || option.label}
                  aria-pressed={isSelected}
                  onClick={() => choose(option)}
                  className={cn(
                    'focus-ring relative flex min-h-[108px] w-full flex-col items-center justify-center gap-1 rounded-[1.4rem] border p-2.5 pb-12 transition-all duration-500 ease-calm hover:-translate-y-0.5 hover:shadow-soft',
                    isSelected
                      ? 'border-skyDeep/35 bg-sky/45 ring-4 ring-skyDeep/20'
                      : 'border-ink/[0.05] bg-paper/80',
                  )}
                >
                  {option.illustration ? (
                    <Illustration name={option.illustration} className="h-16 w-16 sm:h-20 sm:w-20" />
                  ) : question.kind === 'text' ? (
                    <>
                      {option.emoji && <span className="text-4xl leading-none" aria-hidden="true">{option.emoji}</span>}
                      {(!noText || !option.emoji) && (
                        <span className="reading-text break-words text-center text-lg font-semibold text-ink sm:text-xl">{option.label}</span>
                      )}
                    </>
                  ) : (
                    <span className="font-display text-4xl font-semibold text-ink sm:text-5xl">
                      {OPTION_LETTER(option)}
                    </span>
                  )}
                  {!noText && option.illustration && (
                    <span className="reading-text text-base font-semibold text-ink">{option.label}</span>
                  )}
                  {isSelected && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-paper text-skyDeep shadow-soft">
                      <Check className="h-4 w-4" />
                    </span>
                  )}
                </motion.button>
                {/* A speaker on every answer: hear it without choosing it. */}
                <button
                  type="button"
                  aria-label={L(`استمع إلى الإجابة: ${option.voice || option.label}`, `Hear the answer: ${option.voice || option.label}`)}
                  onClick={() => {
                    sfx('soft')
                    say({ text: option.voice || option.label, icons: ['ear'], rate: slow ? 0.6 : undefined })
                  }}
                  className="focus-ring absolute bottom-2 left-1/2 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full bg-sky/60 text-inkSoft shadow-sm"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                </div>
              )
            })}
          </div>

          <div className="mt-auto flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-inkFaint">
              {answered
                ? L('يمكنك تغيير إجابتك قبل الانتقال.', 'You can change your answer before moving on.')
                : L('خذ وقتك. أجب ثم اضغط «التالي».', 'Take your time. Answer, then tap "Next".')}
            </p>
            <button
              type="button"
              onClick={next}
              disabled={!answered}
              className={cn(
                'focus-ring flex min-h-[72px] min-w-[140px] items-center justify-center gap-2 rounded-[1.4rem] px-5 text-sm font-bold transition-all duration-500',
                answered
                  ? 'bg-mint/70 text-mintDeep shadow-soft hover:-translate-y-0.5'
                  : 'bg-cream text-inkFaint',
              )}
            >
              {index + 1 >= total ? L('سلّم الامتحان', 'Hand in the exam') : L('التالي', 'Next')}
              <Sparkles className="h-5 w-5" />
            </button>
          </div>
        </section>
      </main>

      <VoiceAssistant
        intro={L('أنا معك في الامتحان. قل: أعد، أو ببطء، أو اضغط «اسمع الخيارات».', 'I am with you in the exam. Say: again, or slower, or tap "Hear the choices".')}
        onCommand={(command) => {
          if (command === 'repeat') {
            setReplayKey((value) => value + 1)
          } else if (command === 'slower') {
            setSlow(true)
            setReplayKey((value) => value + 1)
          } else if (command === 'options' || command === 'simpler') {
            hearOptions()
          } else if (command === 'confused') {
            say({
              text: `${coachLine('tryTogether')} ${question.instruction}`,
              icons: ['heart', 'ear'],
              tone: 'encourage',
            })
          }
        }}
      />
    </div>
  )
}

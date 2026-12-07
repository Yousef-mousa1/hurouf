import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Ear, Languages, RotateCcw, Sparkles, Volume2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { getCharacter } from '../../data/characters'
import { getActiveStudent } from '../../data/students'
import { saveAttempt } from '../../data/examResults'
import { getSpeechUrl, subscribeSpeechAudio, subscribeTts } from '../../services/tts'
import { canLipsync, talkFromAudio, talkFromText, useAvatarServer } from '../../services/avatarServer'
import { pick } from '../../i18n/useI18n'
import Character from '../art/Character'
import FaceTalker from '../avatar/FaceTalker'
import { cn } from '../../lib/utils'

const strip = (w) => w.replace(/[ً-ْٰـ]/g, '').replace(/[^\p{L}\p{N}]/gu, '')

/**
 * Talking-photo clips for slides (MuseTalk on the avatar server), kept in memory for this visit:
 * slide → Promise<object URL>. Lips are made for the same audio the app would play, so they match.
 */
const slideVideos = new Map()
function slideVideo(slide, character) {
  const voiceSource = character.voice.source
  const lang = character.fixedLang || 'ar'
  const key = `${character.id}|${slide.id}|${slide.text}`
  if (!slideVideos.has(key)) {
    const job = (async () => {
      const speech = await getSpeechUrl(slide.text, { lang, geminiCacheOnly: true, voiceSource, characterId: character.id })
      if (!speech && voiceSource === 'mentor') throw new Error('Mentor voice unavailable')
      const blob = speech?.url ? await talkFromAudio(await (await fetch(speech.url)).blob()) : await talkFromText(slide.text, lang)
      return URL.createObjectURL(blob)
    })()
    job.catch(() => slideVideos.delete(key))
    slideVideos.set(key, job)
  }
  return slideVideos.get(key)
}

/**
 * Follows the voice word by word. With an audio element (bank, Colab, local voice) the position
 * comes from audio.currentTime; with no audio it is estimated from the time since speech began.
 */
function useWordFollower(words, active, mediaRef) {
  const [index, setIndex] = useState(-1)
  const audioRef = useRef(null)
  const speaking = useRef(false)
  useEffect(() => {
    const offAudio = subscribeSpeechAudio((audio) => (audioRef.current = audio))
    const offTts = subscribeTts((state) => {
      speaking.current = state.speaking
      if (!state.speaking) audioRef.current = null
    })
    return () => {
      offAudio()
      offTts()
    }
  }, [])
  useEffect(() => {
    if (!active) {
      setIndex(-1)
      return undefined
    }
    // Where each word ends, as a share of all the letters.
    const lengths = words.map((w) => strip(w).length + 1)
    const total = lengths.reduce((a, b) => a + b, 0) || 1
    const ends = lengths.reduce((acc, n) => [...acc, (acc.at(-1) || 0) + n / total], [])
    const started = performance.now()
    const estimate = total * 85 + 400
    let frame = 0
    const tick = () => {
      const audio = mediaRef?.current || audioRef.current
      let share
      if (audio && audio.duration && Number.isFinite(audio.duration)) share = audio.currentTime / audio.duration
      else share = (performance.now() - started) / estimate
      setIndex(Math.min(words.length - 1, ends.findIndex((end) => share <= end)))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, words, mediaRef])
  return index
}

/**
 * Plays one lecture lesson: slides read aloud by the companion with the word being said lit up
 * and the key word marked, then a short check (1–2 questions) whose answers are saved for the
 * teacher (same results as exams). Arrows move at the child's own pace; nothing auto-advances.
 */
export default function LecturePlayer({ lecture, lesson, lang = 'ar', onExit }) {
  const { say, sfx, settings, stopSpeaking } = useApp()
  const L = (ar, en) => pick(lang, ar, en)
  const selected = getCharacter(settings.characterId)
  const character = selected.voice.source === 'mentor' ? selected : getCharacter(lecture.narrator || selected.id)
  const sayAsNarrator = (options) => say({ ...options, characterId: character.id })
  const [step, setStep] = useState(0) // slides, then the check
  const [reading, setReading] = useState(false)
  const [showEn, setShowEn] = useState(lang === 'en')
  const [answers, setAnswers] = useState({}) // questionId → optionId
  const [finished, setFinished] = useState(false)
  const started = useRef(Date.now())
  const slide = lesson.slides[step]
  const inCheck = step >= lesson.slides.length
  const words = useMemo(() => (slide ? slide.text.split(/\s+/).filter(Boolean) : []), [slide])
  const server = useAvatarServer()
  const [liveVideo, setLiveVideo] = useState('') // MuseTalk clip for this slide, when the server has one
  const [preparing, setPreparing] = useState(false)
  const videoRef = useRef(null)
  const current = useWordFollower(words, reading, videoRef)
  const key = slide ? strip(slide.keyword || '') : ''
  const clipUrl = liveVideo || (character.voice.source !== 'mentor' ? slide?.videoUrl : null)

  const read = async () => {
    if (!slide) return
    if (liveVideo && videoRef.current) {
      // "Read again" with a clip on screen: replay the clip, so lips and voice stay together.
      videoRef.current.currentTime = 0
      videoRef.current.play().catch(() => {})
      return
    }
    if (canLipsync(server)) {
      const at = slide
      setPreparing(true)
      try {
        const url = await slideVideo(at, character)
        if (lesson.slides[stepRef.current] !== at) return
        setPreparing(false)
        setLiveVideo(url)
        setReading(true)
        const next = lesson.slides[stepRef.current + 1]
        if (next) slideVideo(next, character).catch(() => {})
        return
      } catch (error) {
        console.warn('[lecture] lip-sync clip failed, reading aloud instead', error)
      } finally {
        setPreparing(false)
      }
      if (lesson.slides[stepRef.current] !== at) return
    }
    setReading(true)
    await sayAsNarrator({ text: slide.text, icons: ['ear', 'book'], tone: 'warm' })
    setReading(false)
  }

  const stepRef = useRef(step)
  stepRef.current = step
  useEffect(() => {
    setLiveVideo('')
    if (slide) read()
    else if (inCheck && lesson.check.length) sayAsNarrator({ text: L('سؤال صغير عن الدرس.', 'A small question about the lesson.'), icons: ['ear'] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  useEffect(() => () => stopSpeaking(), [stopSpeaking])

  const go = (delta) => {
    stopSpeaking()
    setReading(false)
    sfx('tap')
    setStep((s) => Math.max(0, Math.min(lesson.slides.length + (lesson.check.length ? 0 : -1), s + delta)))
  }

  const choose = (question, option) => {
    if (answers[question.id]) return
    sfx(option.id === question.correctId ? 'chime' : 'soft')
    setAnswers((a) => ({ ...a, [question.id]: option.id }))
    const right = question.options.find((o) => o.id === question.correctId)
    sayAsNarrator({
      text:
        option.id === question.correctId
          ? L('أحسنت! هذا صحيح.', 'Well done! That is right.')
          : L(`لنراجع معًا: الإجابة هي «${right.label}».`, `Let's look again: the answer is "${right.label}".`),
      icons: ['star'],
      tone: 'encourage',
    })
  }

  const finish = () => {
    const student = getActiveStudent()
    const list = lesson.check.map((q) => ({ questionId: q.id, prompt: q.question, type: 'lecture', correct: answers[q.id] === q.correctId, seconds: 0 }))
    saveAttempt({
      examId: `lecture:${lecture.id}:${lesson.id}`,
      examTitle: `${lecture.title} · ${lesson.title}`,
      studentId: student?.id || null,
      studentName: student?.name || '',
      seconds: Math.round((Date.now() - started.current) / 1000),
      correct: list.filter((a) => a.correct).length,
      total: list.length,
      answers: list,
    })
    sfx('stars')
    setFinished(true)
    sayAsNarrator({ text: L('أنهيت الدرس. أحسنت!', 'You finished the lesson. Well done!'), icons: ['star', 'heart'], tone: 'encourage' })
  }

  const allAnswered = lesson.check.every((q) => answers[q.id])

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
        {[...lesson.slides, ...(lesson.check.length ? [null] : [])].map((_, i) => (
          <span key={i} className={cn('h-2.5 rounded-full transition-all duration-500', i < step ? 'w-6 bg-mintDeep' : i === step ? 'w-6 bg-peachDeep' : 'w-2.5 bg-ink/10')} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.7fr_1.3fr]">
        <div className="soft-panel flex min-h-[200px] items-center justify-center p-4">
          {clipUrl ? (
            // The companion's photo reading this slide (MuseTalk on the avatar server), or a stored clip.
            <video
              key={clipUrl}
              ref={videoRef}
              src={clipUrl}
              autoPlay
              playsInline
              controls
              onPlay={() => setReading(true)}
              onEnded={() => setReading(false)}
              className="max-h-[300px] w-full rounded-[1.6rem]"
            />
          ) : preparing ? (
            <div className="flex flex-col items-center gap-2 text-center text-xs text-inkSoft">
              <div className="h-40 w-40">
                <Character character={character} expression="think" className="h-full w-full" />
              </div>
              {L('نجهّز الصورة وهي تتكلم…', 'Getting the talking photo ready…')}
            </div>
          ) : character.face?.type === 'sprite' ? (
            <FaceTalker face={character.face} characterId={character.id} alt={character.name} className="h-48 w-48" />
          ) : (
            <div className="h-48 w-48">
              <Character character={character} expression={reading ? 'happy' : 'think'} speaking={reading} className="h-full w-full" />
            </div>
          )}
        </div>

        <section className="soft-panel flex min-h-[320px] flex-col gap-4 p-5">
          {slide && (
            <>
              {slide.emoji && <span className="text-6xl leading-none" aria-hidden="true">{slide.emoji}</span>}
              <p className="reading-text flex flex-wrap gap-x-3 gap-y-2 text-3xl font-semibold leading-[1.9] text-ink sm:text-4xl" dir="rtl">
                {words.map((word, i) => {
                  const isKey = key && strip(word) === key
                  return (
                    <span
                      key={i}
                      className={cn(
                        'rounded-xl px-1.5 transition-colors duration-200',
                        i === current ? 'bg-sky/70' : isKey ? 'bg-sun/60' : '',
                        isKey && 'underline decoration-sunDeep decoration-4 underline-offset-8',
                      )}
                    >
                      {word}
                    </span>
                  )
                })}
              </p>
              {showEn && slide.en && (
                <p className="text-lg text-inkSoft" dir="ltr">
                  {slide.en}
                </p>
              )}
              <div className="mt-auto flex flex-wrap gap-2">
                <button type="button" onClick={read} className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-sky/55 px-5 text-sm font-bold text-inkSoft">
                  <Volume2 className="h-6 w-6" /> {L('اسمع مرة أخرى', 'Hear again')}
                </button>
                {slide.en && (
                  <button
                    type="button"
                    onClick={() => setShowEn((v) => !v)}
                    aria-pressed={showEn}
                    className={cn('focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] px-5 text-sm font-bold', showEn ? 'bg-lilac/50 text-ink' : 'bg-cream text-inkSoft')}
                  >
                    <Languages className="h-5 w-5" /> English
                  </button>
                )}
              </div>
            </>
          )}

          {inCheck && !finished && (
            <div className="flex flex-col gap-4">
              {lesson.check.map((q) => (
                <div key={q.id} className="flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => sayAsNarrator({ text: q.question, icons: ['ear'] })}
                      aria-label={L('استمع إلى السؤال', 'Hear the question')}
                      className="focus-ring flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[1.2rem] bg-sky/55 text-inkSoft"
                    >
                      <Ear className="h-6 w-6" />
                    </button>
                    <p className="reading-text text-xl font-semibold text-ink">{q.question}</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {q.options.map((o) => {
                      const picked = answers[q.id] === o.id
                      const shownRight = answers[q.id] && o.id === q.correctId
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => choose(q, o)}
                          className={cn(
                            'focus-ring min-h-[80px] rounded-[1.4rem] border px-3 text-lg font-semibold text-ink transition-colors',
                            shownRight ? 'border-mintDeep/30 bg-mint/60' : picked ? 'border-skyDeep/25 bg-sky/45' : 'border-ink/[0.06] bg-paper/85 hover:bg-cream',
                          )}
                        >
                          {o.label}
                          {shownRight && <Check className="ms-1 inline h-5 w-5 text-mintDeep" />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
              <button
                type="button"
                disabled={!allAnswered}
                onClick={finish}
                className="focus-ring min-h-[72px] rounded-[1.4rem] bg-mint/70 text-sm font-bold text-mintDeep disabled:opacity-50"
              >
                {L('أنهيت الدرس', 'Finish the lesson')}
              </button>
            </div>
          )}

          {finished && (
            <div className="flex flex-col items-center gap-3 text-center">
              <Sparkles className="h-12 w-12 text-sunDeep" />
              <p className="text-2xl font-bold text-ink">{L('أحسنت!', 'Well done!')}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({})
                    setFinished(false)
                    setStep(0)
                  }}
                  className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-cream px-5 text-sm font-bold text-inkSoft"
                >
                  <RotateCcw className="h-5 w-5" /> {L('من البداية', 'Start over')}
                </button>
                <button type="button" onClick={onExit} className="focus-ring min-h-[72px] rounded-[1.4rem] bg-mint/70 px-6 text-sm font-bold text-mintDeep">
                  {L('دروس أخرى', 'Other lessons')}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {!finished && (
        <div className="flex items-center justify-between gap-3" dir="rtl">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={step === 0}
            aria-label={L('السابق', 'Previous')}
            className="focus-ring flex h-[76px] w-[96px] items-center justify-center rounded-[1.6rem] bg-paper/85 text-inkSoft shadow-soft disabled:opacity-40"
          >
            <ArrowRight className="h-7 w-7" />
          </button>
          <span className="text-xs text-inkFaint">
            {inCheck ? L('سؤال الدرس', 'Lesson check') : L(`شريحة ${step + 1} من ${lesson.slides.length}`, `Slide ${step + 1} of ${lesson.slides.length}`)}
          </span>
          <button
            type="button"
            onClick={() => (inCheck || (!lesson.check.length && step === lesson.slides.length - 1) ? onExit() : go(1))}
            disabled={inCheck}
            aria-label={L('التالي', 'Next')}
            className="focus-ring flex h-[76px] w-[96px] items-center justify-center rounded-[1.6rem] bg-mint/70 text-mintDeep shadow-soft disabled:opacity-40"
          >
            <ArrowLeft className="h-7 w-7" />
          </button>
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Clapperboard, Download, Loader2, PartyPopper, RotateCcw, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { canMakeVideo, makeLectureVideo, primeVideoAudio } from '../../lib/lectureVideo'
import { getLectureVideo, saveLectureVideo } from '../../data/lectureVideos'
import { pick } from '../../i18n/useI18n'
import { cn } from '../../lib/utils'

const FUN_KEY = 'hurouf.funAnimations.v1'

/** Fun animations in the video: the saved choice, else on unless the device asks for reduced motion. */
function readFun() {
  try {
    const saved = localStorage.getItem(FUN_KEY)
    if (saved !== null) return saved === 'on'
  } catch {
    /* storage blocked */
  }
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

const ENGINE_NAMES = { elevenlabs: 'ElevenLabs', bank: ['بنك الأصوات', 'Voice bank'], gemini: 'Gemini', colab: 'Colab', local: 'Chatterbox' }

/**
 * The lecture's explainer video is assembled on this device.
 * Starts by itself right after a PDF becomes lessons (autoStart); kept in IndexedDB after that.
 */
export default function LectureVideoPanel({ lecture, lang, autoStart = false, selectedSpeaker }) {
  const { settings, sfx } = useApp()
  const speaker = selectedSpeaker || lecture.narrator
  const adam = speaker === 'adam'
  const L = (ar, en) => pick(lang, ar, en)
  const [video, setVideo] = useState(null) // stored record
  const [url, setUrl] = useState('')
  const [state, setState] = useState('loading') // loading | idle | making | ready | error
  const [progress, setProgress] = useState({ share: 0, label: '' })
  const [problem, setProblem] = useState('')
  const [fun, setFun] = useState(readFun)
  const toggleFun = () => {
    setFun((on) => {
      try {
        localStorage.setItem(FUN_KEY, on ? 'off' : 'on')
      } catch {
        /* storage blocked: keep it for this visit */
      }
      return !on
    })
  }
  const canvasRef = useRef(null)
  const abortRef = useRef(null)
  const started = useRef(false)

  useEffect(() => {
    let alive = true
    getLectureVideo(lecture.id, speaker)
      .then((stored) => stored || (!selectedSpeaker && getLectureVideo(lecture.id)))
      .then((stored) => {
        if (!alive) return
        if (stored?.blob) {
          setVideo(stored)
          setState('ready')
        } else setState('idle')
      })
    return () => {
      alive = false
      abortRef.current?.abort()
    }
  }, [lecture.id, speaker, selectedSpeaker])

  useEffect(() => {
    if (!video?.blob) return undefined
    const next = URL.createObjectURL(video.blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [video])

  const make = async () => {
    if (state === 'making') return
    primeVideoAudio()
    const controller = new AbortController()
    abortRef.current = controller
    setProblem('')
    setState('making')
    setProgress({ share: 0, label: '' })
    try {
      // Wait one frame so the preview canvas is on the page.
      await new Promise((r) => requestAnimationFrame(r))
      const out = await makeLectureVideo({ ...lecture, narrator: speaker }, {
        canvas: canvasRef.current || undefined,
        still: settings?.motion === false,
        fun,
        signal: controller.signal,
        onProgress: setProgress,
      })
      const record = await saveLectureVideo(lecture.id, out, speaker).catch(() => ({ lectureId: lecture.id, ...out }))
      setVideo(record)
      setState('ready')
      sfx?.('chime')
    } catch (error) {
      if (controller.signal.aborted) setState(video ? 'ready' : 'idle')
      else {
        setProblem(['adam-voice', 'mentor-voice'].includes(error.message)
          ? L('صوت الشخصية مش متاح حاليًا. جرّب تاني بعد ما تتأكد إن خدمة الصوت شغّالة.', 'The character’s voice is unavailable. Check the voice service and try again.')
          : L('لم يكتمل الفيديو هذه المرة. جرّب مرة أخرى.', 'The video did not finish this time. Try again.'))
        setState('error')
        console.warn('[lecture video]', error)
      }
    }
  }

  useEffect(() => {
    if (autoStart && state === 'idle' && !started.current && canMakeVideo()) {
      started.current = true
      make()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, state])

  if (!canMakeVideo()) return null

  const ext = (video?.mime || '').includes('mp4') ? 'mp4' : 'webm'
  const noVoice = video && video.voiced < video.slides
  const voiceNote = video?.voiceIssue === 'quota'
    ? L('حصة الصوت خلصت. تقدر تعيد عمل الفيديو لما الحصة تتجدد.', 'The voice quota is used up. You can remake the video after the quota resets.')
    : video?.voiceIssue === 'unavailable'
      ? L('صوت الشخصية مش متاح دلوقتي. تقدر تعيد عمل الفيديو لما يرجع الصوت.', 'The character’s voice is temporarily unavailable. You can remake the video once it returns.')
      : video?.voiceIssue === 'content'
        ? L('بعض النصوص ما اتبعتتش لخدمة الصوت.', 'Some text was omitted from voice generation.')
        : null

  return (
    <section className="soft-panel flex flex-col gap-3 p-4">
      <div className="flex items-center gap-2">
        <Clapperboard className="h-5 w-5 text-peachDeep" />
        <h3 className="text-base font-bold text-ink">{L('فيديو الشرح', 'Explainer video')}</h3>
        <span className="text-xs text-inkSoft">{adam ? L('آدم يشرح الصفحة', 'Adam explains the page') : L('نورا تشرح الدروس، مصنوع على هذا الجهاز', 'Nora explains the lessons, made on this device')}</span>
      </div>

      {state === 'making' && (
        <div className="flex flex-col items-center gap-3">
          <canvas ref={canvasRef} className="aspect-video w-full max-w-[640px] rounded-[1.4rem] border border-ink/[0.06] bg-cream" aria-label={L('الفيديو يُصنع الآن', 'The video is being made')} />
          <div className="h-3 w-full max-w-[640px] overflow-hidden rounded-full bg-ink/[0.06]">
            <div className="h-full rounded-full bg-mintDeep/70 transition-[width] duration-300" style={{ width: `${Math.round(progress.share * 100)}%` }} />
          </div>
          <div className="flex items-center gap-3 text-sm text-inkSoft">
            <Loader2 className={cn('h-4 w-4', settings?.motion !== false && 'animate-spin')} />
            {L(progress.label || 'نبدأ…', progress.label === 'نجهّز الصوت…' ? 'Preparing the voice…' : progress.label === 'نسجّل الفيديو…' ? 'Recording the video…' : 'Starting…')}
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.2rem] bg-cream px-4 text-sm font-bold text-inkSoft"
            >
              <X className="h-4 w-4" /> {L('إيقاف', 'Stop')}
            </button>
          </div>
        </div>
      )}

      {state === 'ready' && url && (
        <div className="flex flex-col items-center gap-3">
          <video src={url} controls playsInline className="aspect-video w-full max-w-[640px] rounded-[1.4rem] border border-ink/[0.06] bg-cream" />
          {noVoice && (
            <p className="text-center text-xs text-inkSoft">
              {video.voiced
                ? L(`بعض الشرائح بلا صوت بعد (${video.voiced} من ${video.slides} بصوت).`, `Some slides have no voice yet (${video.voiced} of ${video.slides} voiced).`)
                : L('الفيديو اتعمل من غير صوت. الكلمات بتتنور عشان تقراها.', 'This video was made without voice. Words are highlighted as you read.')}
              {voiceNote && <span className="mt-1 block">{voiceNote}</span>}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={url}
              download={`${lecture.title || 'lecture'}.${ext}`}
              className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-mint/60 px-5 text-sm font-bold text-mintDeep"
            >
              <Download className="h-5 w-5" /> {L('تحميل الفيديو', 'Download video')}
            </a>
            <button type="button" onClick={make} className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-cream px-5 text-sm font-bold text-inkSoft">
              <RotateCcw className="h-5 w-5" /> {L('اصنعه من جديد', 'Make it again')}
            </button>
          </div>
          {video?.engines?.length > 0 && (
            <p className="text-[11px] text-inkFaint">
              {L('الصوت من: ', 'Voice from: ')}
              {video.engines.map((e) => (Array.isArray(ENGINE_NAMES[e]) ? L(...ENGINE_NAMES[e]) : ENGINE_NAMES[e] || e)).join(L('، ', ', '))}
            </p>
          )}
        </div>
      )}

      {state !== 'making' && settings?.motion !== false && (
        <button
          type="button"
          onClick={toggleFun}
          aria-pressed={fun}
          className={cn(
            'focus-ring flex min-h-[72px] items-center justify-center gap-2 self-center rounded-[1.4rem] px-5 text-sm font-bold',
            fun ? 'bg-sun/45 text-ink' : 'bg-cream text-inkSoft',
          )}
        >
          <PartyPopper className="h-5 w-5" />
          {L('حركات مرحة', 'Fun animations')}: {fun ? L('شغّالة', 'on') : L('مقفولة', 'off')}
        </button>
      )}

      {(state === 'idle' || state === 'error') && (
        <div className="flex flex-col items-center gap-2">
          {problem && <p className="text-center text-sm text-inkSoft">{problem}</p>}
          <button type="button" onClick={make} className="focus-ring flex min-h-[72px] items-center gap-2 rounded-[1.4rem] bg-peach/55 px-6 text-sm font-bold text-ink">
            <Clapperboard className="h-5 w-5" /> {L('اصنع فيديو الشرح', 'Make the explainer video')}
          </button>
          <p className="text-center text-[11px] text-inkFaint">{L('يأخذ تقريبًا مدة الفيديو نفسه، والجهاز يبقى صامتًا أثناء الصنع.', 'Takes about as long as the video itself; the device stays quiet meanwhile.')}</p>
        </div>
      )}
    </section>
  )
}

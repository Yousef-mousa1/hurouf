import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Camera,
  Check,
  CircleAlert,
  Clapperboard,
  Link2,
  Loader2,
  Mic,
  Play,
  Square,
  Unplug,
  Upload,
  Volume2,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useI18n } from '../i18n/useI18n'
import {
  checkAvatarServer,
  cloneSpeech,
  connectAvatarServer,
  disconnectAvatarServer,
  playBlob,
  renderTalkingVideo,
  updateAvatarServer,
  uploadPhoto,
  uploadVoice,
  useAvatarServer,
} from '../services/avatarServer'
import { cn } from '../lib/utils'
import PhotoTalker from '../components/avatar/PhotoTalker'

const COPY = {
  ar: {
    title: 'أفاتار واقعي بصوتك',
    liveName: 'نورا',
    liveTitle: 'نورا بتتكلم على جهازك',
    liveHint: 'صورة حقيقية بتفتح بقها بأسنان حقيقية مع الصوت، وبترمش بالجفن كله، وراسها بتتحرك بهدوء. شغالة من غير سيرفر.',
    liveTryAr: 'اسمع نورا بالعربي',
    liveTryEn: 'اسمع نورا بالإنجليزي',
    liveLineAr: 'مرحبًا يا صديقي! أنا رفيقك، هيا نتعلّم الحروف معًا بهدوء.',
    liveLineEn: "I'm great when I see you! What shall we do today?",
    subtitle: 'صورة واحدة + تسجيل صوت قصير ← رفيق بيتكلم بشكل وصوت حقيقي.',
    back: 'رجوع',
    step1: 'اربط سيرفر الأفاتار',
    step1Hint: 'افتح colab/Hurouf_Avatar_Server_Colab.ipynb على Google Colab (T4 GPU)، شغّل الخلايا، وانسخ كود الربط.',
    codePlaceholder: 'https://....trycloudflare.com#الرمز',
    connect: 'اربط',
    connected: 'متصل',
    disconnect: 'افصل',
    recheck: 'افحص الاتصال',
    badCode: 'الكود مش صحيح. انسخ السطر كله من Colab.',
    offline: 'السيرفر مش بيرد. اتأكد إن Colab شغّال وشغّل الخلية 3 تاني.',
    step2: 'صورة الوجه',
    step2Hint: 'وجه واحد واضح في النص، إضاءة كويسة.',
    choosePhoto: 'اختار صورة',
    step3: 'الصوت',
    step3Hint: 'سجّل 10–20 ثانية بصوت طبيعي من غير دوشة، أو ارفع ملف صوت.',
    readThis: 'اقرأ الجملة دي بصوت عالي:',
    sample: 'أهلًا يا صديقي! أنا رفيقك في بيوند ليترز. يلا نتعلم الحروف سوا، ونلعب ونرسم ونغني. أنا فخور بيك جدًا.',
    record: 'سجّل',
    stop: 'وقّف',
    uploadAudio: 'ارفع ملف صوت',
    testVoice: 'اسمع الصوت المستنسخ',
    testLine: 'أهلًا! أنا رفيقك، وده صوتي الجديد.',
    consent: 'أنا ولي الأمر، وعندي إذن صاحب الصورة/الصوت إنها تُستخدم هنا.',
    needConsent: 'علّم على الموافقة الأول.',
    step4: 'فيديوهات الرفيق',
    step4Hint: 'كل جملة بتاخد 2–8 دقايق على Colab. بتتحفظ على الجهاز وبتشتغل حتى من غير السيرفر.',
    make: 'اعمل الفيديو',
    remake: 'اعمله تاني',
    custom: 'جملة من عندك',
    useVoice: 'الرفيق يرد بالصوت المستنسخ',
    useVoiceHint: 'لما الطفل يقول "هاي + الاسم"، الرد بيطلع بالصوت ده (محتاج السيرفر شغّال).',
    status: { queued: 'في الدور', voice: 'بيعمل الصوت', video: 'بيحرّك الوجه', encode: 'بيجهّز الفيديو', done: 'جاهز' },
    saved: 'اتحفظ',
    uploaded: 'اترفع',
    moments: {
      wake: { label: 'لما ينادي الاسم', text: 'أيوه؟ سامعك!' },
      greet: { label: 'الترحيب', text: 'أهلًا يا بطل! وحشتني. يلا نكمل رحلتنا سوا.' },
      praise: { label: 'التشجيع', text: 'برافو عليك! أنا فخور بيك جدًا.' },
      bye: { label: 'الوداع', text: 'شاطر النهارده! نشوفك بكرة يا صديقي.' },
    },
  },
  en: {
    title: 'Realistic avatar with your voice',
    liveName: 'Nora',
    liveTitle: 'Nora talks on your device',
    liveHint: 'A real photo that opens its mouth with real teeth as it speaks, blinks with the whole eyelid and moves its head gently. No server needed.',
    liveTryAr: 'Hear Nora in Arabic',
    liveTryEn: 'Hear Nora in English',
    liveLineAr: 'مرحبًا يا صديقي! أنا رفيقك، هيا نتعلّم الحروف معًا بهدوء.',
    liveLineEn: "I'm great when I see you! What shall we do today?",
    subtitle: 'One photo + a short voice recording → a buddy that looks and sounds real.',
    back: 'Back',
    step1: 'Connect the avatar server',
    step1Hint: 'Open colab/Hurouf_Avatar_Server_Colab.ipynb in Google Colab (T4 GPU), run the cells, and copy the connection code.',
    codePlaceholder: 'https://....trycloudflare.com#token',
    connect: 'Connect',
    connected: 'Connected',
    disconnect: 'Disconnect',
    recheck: 'Check connection',
    badCode: 'That code is not right. Copy the whole line from Colab.',
    offline: 'The server is not answering. Check Colab is running and run cell 3 again.',
    step2: 'Face photo',
    step2Hint: 'One clear face in the middle, good light.',
    choosePhoto: 'Choose a photo',
    step3: 'Voice',
    step3Hint: 'Record 10–20 seconds in a natural voice with no noise, or upload an audio file.',
    readThis: 'Read this sentence out loud:',
    sample: 'Hello my friend! I am your buddy in Beyond Letters. Let us learn letters together, and play, draw and sing. I am very proud of you.',
    record: 'Record',
    stop: 'Stop',
    uploadAudio: 'Upload audio',
    testVoice: 'Hear the cloned voice',
    testLine: 'Hi! I am your buddy, and this is my new voice.',
    consent: 'I am the parent, and I have permission from the owner of this photo/voice.',
    needConsent: 'Tick the consent box first.',
    step4: 'Buddy videos',
    step4Hint: 'Each sentence takes 2–8 minutes on Colab. Videos are saved on this device and work without the server.',
    make: 'Make video',
    remake: 'Make again',
    custom: 'Your own sentence',
    useVoice: 'Buddy answers in the cloned voice',
    useVoiceHint: 'When the child says "Hey + name", the reply uses this voice (needs the server running).',
    status: { queued: 'Waiting', voice: 'Making the voice', video: 'Animating the face', encode: 'Preparing the video', done: 'Ready' },
    saved: 'Saved',
    uploaded: 'Uploaded',
    moments: {
      wake: { label: 'When called', text: 'Yes? I am listening!' },
      greet: { label: 'Greeting', text: 'Hello champion! I missed you. Let us continue our journey.' },
      praise: { label: 'Praise', text: 'Well done! I am so proud of you.' },
      bye: { label: 'Goodbye', text: 'Great work today! See you tomorrow, my friend.' },
    },
  },
}

const MOMENTS = ['wake', 'greet', 'praise', 'bye']

function makeThumb(file) {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 192
        const canvas = document.createElement('canvas')
        const scale = Math.max(size / img.width, size / img.height)
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale)
        resolve(canvas.toDataURL('image/jpeg', 0.8))
      }
      img.onerror = () => resolve(null)
      img.src = reader.result
    }
    reader.onerror = () => resolve(null)
    reader.readAsDataURL(file)
  })
}

function Card({ step, title, hint, done, children, disabled }) {
  return (
    <section
      className={cn(
        'rounded-[2rem] border border-ink/[0.06] bg-paper/85 p-4 shadow-soft sm:p-6',
        disabled && 'pointer-events-none opacity-50',
      )}
      aria-disabled={disabled || undefined}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold',
            done ? 'bg-mint text-mintDeep' : 'bg-cream text-inkSoft',
          )}
        >
          {done ? <Check className="h-4 w-4" /> : step}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-ink sm:text-lg">{title}</h2>
          {hint && <p className="mt-1 text-xs leading-relaxed text-inkSoft sm:text-sm">{hint}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

const btn =
  'focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50'

export default function AvatarLive({ onBack }) {
  const { sfx, say, settings, avatar, clips, saveAvatarClip, bindMomentClip, setVideoAvatar, logDecision } = useApp()
  const { lang } = useI18n()
  const c = COPY[lang] || COPY.ar
  const server = useAvatarServer()
  const connected = server.status === 'ok' && server.url

  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(null) // connect | photo | voice | test
  const [error, setError] = useState(null)
  const [consent, setConsent] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [jobs, setJobs] = useState({}) // moment → { status, elapsed, error }
  const [texts, setTexts] = useState(() => Object.fromEntries(MOMENTS.map((m) => [m, c.moments[m].text])))
  const [customText, setCustomText] = useState('')
  const [preview, setPreview] = useState(null)
  const recorderRef = useRef(null)
  const timerRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => {
    setTexts(Object.fromEntries(MOMENTS.map((m) => [m, c.moments[m].text])))
  }, [c])

  useEffect(() => {
    if (server.url) checkAvatarServer().catch(() => {})
    // Created here (not in useRef) so React's dev double-mount does not leave it aborted.
    const controller = new AbortController()
    abortRef.current = controller
    return () => {
      controller.abort()
      clearInterval(timerRef.current)
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fail = (err, fallback) => {
    const message = err?.message === 'bad-code' ? c.badCode : err?.name === 'AbortError' || err instanceof TypeError ? c.offline : err?.message || fallback
    setError(message)
  }

  const connect = async () => {
    setError(null)
    setBusy('connect')
    try {
      await connectAvatarServer(code)
      setCode('')
      sfx('chime')
    } catch (err) {
      fail(err, c.offline)
    } finally {
      setBusy(null)
    }
  }

  const onPhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!consent) {
      setError(c.needConsent)
      return
    }
    setError(null)
    setBusy('photo')
    try {
      const thumb = await makeThumb(file)
      await uploadPhoto(file, thumb)
      sfx('pop')
    } catch (err) {
      fail(err, c.offline)
    } finally {
      setBusy(null)
    }
  }

  const sendVoice = async (blob, name) => {
    setError(null)
    setBusy('voice')
    try {
      await uploadVoice(blob, name)
      sfx('pop')
    } catch (err) {
      fail(err, c.offline)
    } finally {
      setBusy(null)
    }
  }

  const startRecording = async () => {
    if (!consent) {
      setError(c.needConsent)
      return
    }
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const recorder = new MediaRecorder(stream)
      const chunks = []
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        clearInterval(timerRef.current)
        setRecording(false)
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
        if (blob.size) sendVoice(blob, recorder.mimeType?.includes('mp4') ? 'voice.m4a' : 'voice.webm')
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
      setRecordSeconds(0)
      const started = Date.now()
      timerRef.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - started) / 1000)
        setRecordSeconds(seconds)
        if (seconds >= 25 && recorder.state === 'recording') recorder.stop()
      }, 250)
    } catch {
      setError(lang === 'en' ? 'Microphone permission is needed.' : 'محتاجين إذن الميكروفون.')
    }
  }

  const onAudioFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!consent) {
      setError(c.needConsent)
      return
    }
    sendVoice(file, file.name)
  }

  const testVoice = async () => {
    setError(null)
    setBusy('test')
    try {
      const audio = await cloneSpeech(c.testLine, lang, { timeoutMs: 60000 })
      await playBlob(audio)
    } catch (err) {
      fail(err, c.offline)
    } finally {
      setBusy(null)
    }
  }

  const makeVideo = async (key, text) => {
    if (!text?.trim()) return
    setError(null)
    setJobs((prev) => ({ ...prev, [key]: { status: 'queued', elapsed: 0 } }))
    try {
      const blob = await renderTalkingVideo(text.trim(), lang, {
        signal: abortRef.current?.signal,
        onStatus: (job) => setJobs((prev) => ({ ...prev, [key]: job })),
      })
      const label = c.moments[key]?.label || c.custom
      const file = new File([blob], `${label}.mp4`, { type: 'video/mp4' })
      const clip = await saveAvatarClip(file, { name: `${label}: ${text.trim().slice(0, 40)}` })
      if (MOMENTS.includes(key)) bindMomentClip(key, clip.id)
      if (!avatar?.videoClipId || key === 'greet') setVideoAvatar(clip.id)
      setPreview(clip.url)
      setJobs((prev) => ({ ...prev, [key]: { status: 'done' } }))
      logDecision('companion', lang === 'en' ? `Made a realistic talking video: "${text.trim()}"` : `عمل فيديو واقعي بيقول: «${text.trim()}»`, { source: 'avatar-server' })
      sfx('chime')
    } catch (err) {
      if (err?.message === 'cancelled') return
      setJobs((prev) => ({ ...prev, [key]: { status: 'error', error: err?.message } }))
      fail(err, c.offline)
    }
  }

  const momentClip = (key) => {
    const id = avatar?.momentClips?.[key]
    return id ? clips.find((clip) => clip.id === id) : null
  }

  const jobLabel = (job) => {
    if (!job) return null
    if (job.status === 'error') return job.error
    const label = c.status[job.status] || job.status
    const position = job.position > 1 ? ` (${job.position})` : ''
    const time = job.elapsed ? ` · ${Math.floor(job.elapsed / 60)}:${String(Math.floor(job.elapsed % 60)).padStart(2, '0')}` : ''
    return label + position + time
  }

  const anyRunning = Object.values(jobs).some((job) => job && !['done', 'error'].includes(job.status))

  return (
    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-4xl flex-col gap-4 px-3 pb-32 pt-3 sm:px-6 sm:pb-12">
      <header className="flex items-center gap-3">
        <button
          type="button"
          aria-label={c.back}
          onClick={() => {
            sfx('soft')
            onBack?.()
          }}
          className="focus-ring flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[1.5rem] border border-ink/[0.05] bg-paper/85 text-inkSoft shadow-soft hover:bg-paper"
        >
          <ArrowRight className="h-6 w-6 ltr:rotate-180" />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">{c.title}</h1>
          <p className="mt-0.5 text-xs text-inkSoft sm:text-sm">{c.subtitle}</p>
        </div>
      </header>

      <section className="flex flex-col items-center gap-4 rounded-[2rem] border border-ink/[0.05] bg-paper/75 p-4 shadow-sm sm:flex-row sm:items-center">
        <PhotoTalker face="/avatars/nora/" still={settings?.motion === false} alt={c.liveName} className="w-full max-w-[280px] shadow-soft" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">{c.liveTitle}</h2>
            <p className="mt-1 text-xs leading-relaxed text-inkSoft sm:text-sm">{c.liveHint}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => say({ text: c.liveLineAr, icons: ['chat'], tone: 'warm' })}
              className={cn(btn, 'min-h-[72px] bg-peach/70 text-ink')}
            >
              <Volume2 className="h-5 w-5" /> {c.liveTryAr}
            </button>
            <button
              type="button"
              onClick={() => say({ text: c.liveLineEn, icons: ['chat'], tone: 'warm' })}
              className={cn(btn, 'min-h-[72px] bg-sky/60 text-ink')}
            >
              <Volume2 className="h-5 w-5" /> {c.liveTryEn}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          className="flex items-start gap-2 rounded-[1.3rem] border border-coralDeep/20 bg-coral/20 px-4 py-3 text-sm font-semibold text-ink"
        >
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-coralDeep" /> <span className="min-w-0 break-words">{error}</span>
        </motion.p>
      )}

      <Card step={1} title={c.step1} hint={connected ? null : c.step1Hint} done={connected}>
        {connected ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-mint/60 px-4 py-2 text-sm font-bold text-mintDeep">
              <Link2 className="h-4 w-4" /> {c.connected}
              {server.gpu && <span className="font-medium">· {server.gpu}</span>}
            </span>
            <button type="button" onClick={() => checkAvatarServer().catch((err) => fail(err, c.offline))} className={cn(btn, 'bg-cream text-inkSoft')}>
              {c.recheck}
            </button>
            <button type="button" onClick={disconnectAvatarServer} className={cn(btn, 'bg-cream text-inkSoft')}>
              <Unplug className="h-4 w-4" /> {c.disconnect}
            </button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault()
              connect()
            }}
          >
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder={c.codePlaceholder}
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              className="focus-ring min-h-[48px] min-w-0 flex-1 rounded-full border border-ink/10 bg-cream/60 px-4 text-sm"
              aria-label={c.step1}
            />
            <button type="submit" disabled={!code.trim() || busy === 'connect'} className={cn(btn, 'bg-tealDeep text-paper')}>
              {busy === 'connect' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} {c.connect}
            </button>
          </form>
        )}
      </Card>

      <label className="flex cursor-pointer items-start gap-3 rounded-[1.5rem] border border-ink/[0.06] bg-paper/70 px-4 py-3 text-sm text-inkSoft">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-tealDeep" />
        <span>{c.consent}</span>
      </label>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Card step={2} title={c.step2} hint={c.step2Hint} done={Boolean(server.avatarId)} disabled={!connected}>
          <div className="flex items-center gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] bg-cream">
              {server.photoThumb ? (
                <img src={server.photoThumb} alt="" className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-8 w-8 text-inkFaint" />
              )}
            </div>
            <label className={cn(btn, 'cursor-pointer bg-peach/70 text-ink', busy === 'photo' && 'opacity-60')}>
              {busy === 'photo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {server.avatarId ? c.uploaded : c.choosePhoto}
              <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} disabled={busy === 'photo'} />
            </label>
          </div>
        </Card>

        <Card step={3} title={c.step3} hint={c.step3Hint} done={Boolean(server.voiceId)} disabled={!connected}>
          <p className="text-xs font-semibold text-inkSoft">{c.readThis}</p>
          <p className="mt-1 rounded-[1.2rem] bg-cream/70 px-3 py-2 text-sm leading-relaxed text-ink">{c.sample}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {recording ? (
              <button type="button" onClick={() => recorderRef.current?.stop()} className={cn(btn, 'bg-coral text-ink')}>
                <Square className="h-4 w-4" /> {c.stop} · {recordSeconds}s
              </button>
            ) : (
              <button type="button" onClick={startRecording} disabled={busy === 'voice'} className={cn(btn, 'bg-coral/70 text-ink')}>
                {busy === 'voice' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />} {c.record}
              </button>
            )}
            <label className={cn(btn, 'cursor-pointer bg-cream text-inkSoft')}>
              <Upload className="h-4 w-4" /> {c.uploadAudio}
              <input type="file" accept="audio/*" className="sr-only" onChange={onAudioFile} />
            </label>
            {server.voiceId && (
              <button type="button" onClick={testVoice} disabled={busy === 'test'} className={cn(btn, 'bg-mint/70 text-mintDeep')}>
                {busy === 'test' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Volume2 className="h-4 w-4" />} {c.testVoice}
              </button>
            )}
          </div>
          {server.voiceId && server.voiceSeconds && (
            <p className="mt-2 text-xs text-inkFaint">
              {c.uploaded} · {server.voiceSeconds}s
            </p>
          )}
        </Card>
      </div>

      <Card step={4} title={c.step4} hint={c.step4Hint} disabled={!connected || !server.voiceId || !server.avatarId}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
          {MOMENTS.map((key) => {
            const job = jobs[key]
            const running = job && !['done', 'error'].includes(job.status)
            const existing = momentClip(key)
            return (
              <div key={key} className="rounded-[1.5rem] border border-ink/[0.06] bg-cream/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">{c.moments[key].label}</span>
                  {existing && !running && (
                    <button
                      type="button"
                      onClick={() => setPreview(existing.url)}
                      className="focus-ring inline-flex items-center gap-1 rounded-full bg-paper px-3 py-1 text-xs font-bold text-tealDeep"
                    >
                      <Play className="h-3.5 w-3.5" /> {c.saved}
                    </button>
                  )}
                </div>
                <textarea
                  value={texts[key]}
                  onChange={(e) => setTexts((prev) => ({ ...prev, [key]: e.target.value }))}
                  rows={2}
                  maxLength={400}
                  className="focus-ring mt-2 w-full resize-none rounded-[1rem] border border-ink/10 bg-paper/80 px-3 py-2 text-sm"
                  aria-label={c.moments[key].label}
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={running} onClick={() => makeVideo(key, texts[key])} className={cn(btn, 'min-h-[40px] bg-tealDeep px-4 text-paper')}>
                    {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clapperboard className="h-4 w-4" />}
                    {existing ? c.remake : c.make}
                  </button>
                  {job && <span className={cn('text-xs font-semibold', job.status === 'error' ? 'text-coralDeep' : 'text-inkSoft')}>{jobLabel(job)}</span>}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder={c.custom}
            maxLength={400}
            className="focus-ring min-h-[48px] min-w-0 flex-1 rounded-full border border-ink/10 bg-cream/60 px-4 text-sm"
            aria-label={c.custom}
          />
          <button
            type="button"
            disabled={!customText.trim() || (jobs.custom && !['done', 'error'].includes(jobs.custom.status))}
            onClick={() => makeVideo('custom', customText)}
            className={cn(btn, 'bg-tealDeep text-paper')}
          >
            <Clapperboard className="h-4 w-4" /> {c.make}
          </button>
        </div>
        {jobs.custom && <p className="mt-1 text-xs font-semibold text-inkSoft">{jobLabel(jobs.custom)}</p>}

        {preview && (
          <video key={preview} src={preview} controls autoPlay playsInline className="mx-auto mt-4 max-h-[420px] w-full max-w-sm rounded-[1.6rem] bg-ink/5 shadow-soft" />
        )}
        {anyRunning && <p className="mt-3 text-xs text-inkFaint">{c.step4Hint}</p>}
      </Card>

      <label className="flex cursor-pointer items-start gap-3 rounded-[1.5rem] border border-ink/[0.06] bg-paper/80 px-4 py-3">
        <input
          type="checkbox"
          checked={server.useVoice}
          onChange={(e) => updateAvatarServer({ useVoice: e.target.checked })}
          className="mt-1 h-5 w-5 shrink-0 accent-tealDeep"
        />
        <span>
          <span className="block text-sm font-bold text-ink">{c.useVoice}</span>
          <span className="block text-xs text-inkSoft">{c.useVoiceHint}</span>
        </span>
      </label>
    </div>
  )
}

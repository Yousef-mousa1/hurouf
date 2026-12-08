import { useEffect, useMemo, useRef, useState } from 'react'
import { chooseCharacter } from '../lib/chooseCharacter'
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Bot,
  Cat,
  Check,
  Clapperboard,
  Download,
  Film,
  Heart,
  ImagePlus,
  Loader2,
  Lock,
  Mic,
  Play,
  Shield,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserRound,
  Users,
  Volume2,
  Waves,
  Zap,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { CHARACTERS, getCharacter } from '../data/characters'
import { VOICE_ENGINES, VOICE_PREVIEW_LINE, VOICE_STYLES, getVoiceEngine } from '../data/voices'
import Character from '../components/art/Character'
import TalkingAvatar from '../components/avatar/TalkingAvatar'
import { useAudioRecorder } from '../hooks/useAudioRecorder'
import { blobToDataUrl, fileToAvatarDataUrl } from '../lib/image'
import { findMouth } from '../lib/findMouth'
import { localTtsAvailable, downloadLocalWav } from '../services/localTts'
import { clamp, cn } from '../lib/utils'

const RELATIONSHIPS = ['ماما', 'بابا', 'أخي', 'أختي', 'جدّي', 'جدّتي', 'معلّمي', 'صديقي']

const SAMPLE_LINES = {
  ماما: 'أنا ماما. سأقرأ معك بهدوء، ولا داعي للعجلة.',
  بابا: 'أنا بابا. أنا فخور بك. خذ وقتك، وسنصل معاً.',
  أخي: 'أنا أخوك. هيا نلعب بالحروف ونتعلم معاً.',
  أختي: 'أنا أختك. سأساعدك خطوة صغيرة كل مرة.',
  'جدّي': 'أنا جدّك. عندي حكايات كثيرة، ونبدأ بحرف واحد.',
  'جدّتي': 'أنا جدّتك. تعال نقرأ بهدوء وحب.',
  'معلّمي': 'أنا معلّمك. كل سؤال تجربة، وكل محاولة نجاح.',
  صديقي: 'أنا صديقك. سنتعلم ونضحك معاً.',
}

const FALLBACK_LINE = 'أهلاً! أنا رفيقك. هل نتعلّم الحروف معاً بهدوء؟'

const VOICE_ICONS = {
  smile: Smile,
  book: BookOpen,
  shield: Shield,
  cat: Cat,
  bot: Bot,
  heart: Heart,
  wave: Waves,
  sparkles: Sparkles,
  zap: Zap,
  volume: Volume2,
}

const ENGINE_ICONS = {
  sparkles: Sparkles,
  zap: Zap,
  volume: Volume2,
}

const TABS = [
  { id: 'characters', label: 'شخصية', icon: Users },
  { id: 'family', label: 'من عائلتك', icon: UserRound },
  { id: 'video', label: 'فيديو واقعي', icon: Clapperboard },
  { id: 'voice', label: 'الصوت', icon: AudioLines },
]

export default function AvatarStudio({ onBack }) {
  const {
    avatar,
    settings,
    character,
    updateAvatar,
    updateSettings,
    say,
    sfx,
    stopSpeaking,
    speaking,
    clips,
    videoClip,
    videoRequest,
    videoStopSignal,
    videoPlaying,
    startVideo,
    pauseVideo,
    endVideo,
    handleVideoBlocked,
    playAvatarClip,
    stopVideo,
    saveAvatarClip,
    deleteAvatarClip,
    setVideoAvatar,
    bindMomentClip,
  } = useApp()

  const [tab, setTab] = useState(
    avatar.videoClipId ? 'video' : avatar.type === 'photo' ? 'family' : 'characters',
  )
  const [draftPhoto, setDraftPhoto] = useState(avatar.type === 'photo' ? avatar.photo : null)
  const [relationship, setRelationship] = useState(avatar.relationship || '')
  const [mouth, setMouth] = useState(avatar.mouth || { x: 50, y: 64, size: 13 })
  const [draftVoice, setDraftVoice] = useState(avatar.voiceStyle || 'natural')
  const [draftEngine, setDraftEngine] = useState(getVoiceEngine(avatar.voiceEngine).id)
  const [consent, setConsent] = useState(avatar.type === 'photo')
  const [photoError, setPhotoError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [localVoice, setLocalVoice] = useState(null)
  const [savedFlash, setSavedFlash] = useState(false)
  const [clipPlaying, setClipPlaying] = useState(false)
  const [level, setLevel] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [videoPreviewId, setVideoPreviewId] = useState(avatar.videoClipId || null)
  const [videoBusy, setVideoBusy] = useState(false)
  const [videoError, setVideoError] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [lineText, setLineText] = useState(FALLBACK_LINE)

  const fileRef = useRef(null)
  const videoFileRef = useRef(null)
  const audioRef = useRef(null)
  const audioCtxRef = useRef(null)
  const rafRef = useRef(0)
  const flashTimerRef = useRef(null)
  const confirmTimerRef = useRef(null)

  const recorder = useAudioRecorder({ maxSeconds: 12 })

  const photo = draftPhoto || (avatar.type === 'photo' ? avatar.photo : null)
  const isPhoto = Boolean(photo)
  const previewAvatar = useMemo(
    () =>
      isPhoto
        ? { ...avatar, type: 'photo', photo, mouth, relationship }
        : { ...avatar, type: 'character' },
    [avatar, isPhoto, photo, mouth, relationship],
  )
  const previewName = isPhoto ? relationship || 'شخص تحبه' : character.name
  const sampleLine = isPhoto
    ? SAMPLE_LINES[relationship] || FALLBACK_LINE
    : character.lines.greet
  const previewVideoClip = useMemo(() => {
    const chosen = videoPreviewId ? clips.find((clip) => clip.id === videoPreviewId) : null
    return chosen || videoClip || null
  }, [videoPreviewId, clips, videoClip])

  useEffect(() => {
    let alive = true
    localTtsAvailable().then((value) => {
      if (alive) setLocalVoice(value)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (recorder.status !== 'recording') {
      setElapsed(0)
      return undefined
    }
    const started = Date.now()
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 180)
    return () => clearInterval(timer)
  }, [recorder.status])

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
      stopClip()
      stopVideo()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const flashSaved = () => {
    setSavedFlash(true)
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    flashTimerRef.current = setTimeout(() => setSavedFlash(false), 2200)
  }

  const previewVoice = () => {
    sfx('soft')
    say({ text: sampleLine, icons: ['wave', 'ear'], styleId: draftVoice, engine: draftEngine, hold: 1200 })
  }

  const applyCharacter = (item) => {
    sfx('pop')
    chooseCharacter({ updateSettings, updateAvatar, stopSpeaking }, item.id)
    setDraftPhoto(null)
    setRelationship('')
    setConsent(false)
    flashSaved()
    say({ text: item.lines.pickMe, icons: ['smile'], characterId: item.id, styleId: draftVoice, engine: draftEngine })
  }

  const pickPhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!String(file.type || '').startsWith('image/')) {
      setPhotoError('اختر صورة (JPG أو PNG أو WEBP).')
      return
    }
    setPhotoError(null)
    setBusy(true)
    try {
      const dataUrl = await fileToAvatarDataUrl(file)
      setDraftPhoto(dataUrl)
      setConsent(false)
      setTab('family')
      // Start the mouth on the face, not the chest; the child or parent can still drag it.
      findMouth(dataUrl).then((found) => {
        if (found) setMouth((previous) => ({ ...previous, ...found }))
      })
    } catch {
      setPhotoError('تعذّر قراءة الصورة. جرّب صورة أخرى واضحة.')
    } finally {
      setBusy(false)
    }
  }

  const savePhoto = () => {
    if (!photo || !consent) return
    updateAvatar({
      type: 'photo',
      photo,
      relationship: relationship || 'شخص تحبه',
      mouth,
      voiceStyle: draftVoice,
      voiceEngine: draftEngine,
    })
    flashSaved()
    sfx('chime')
    say({
      text: SAMPLE_LINES[relationship] || FALLBACK_LINE,
      icons: ['heart', 'smile'],
      styleId: draftVoice,
      engine: draftEngine,
      hold: 1400,
    })
  }

  const removePhoto = () => {
    setDraftPhoto(null)
    setConsent(false)
    setRelationship('')
    setPhotoError(null)
    if (avatar.type === 'photo') updateAvatar({ type: 'character', photo: null, relationship: '' })
  }

  const chooseVoice = (style) => {
    sfx('tap')
    setDraftVoice(style.id)
    updateAvatar({ voiceStyle: style.id })
    say({ text: style.tagline, icons: ['ear'], styleId: style.id, engine: draftEngine })
  }

  const chooseEngine = (engine) => {
    sfx('tap')
    setDraftEngine(engine.id)
    updateAvatar({ voiceEngine: engine.id })
    say({
      text: VOICE_PREVIEW_LINE,
      icons: ['ear', 'wave'],
      styleId: draftVoice,
      engine: engine.id,
      hold: 1200,
    })
  }

  const stopClip = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
    if (audioRef.current) {
      audioRef.current.onended = null
      audioRef.current.onerror = null
      try {
        audioRef.current.pause()
      } catch {
        /* no-op */
      }
      audioRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setClipPlaying(false)
    setLevel(null)
  }

  const playClip = async (url) => {
    if (!url) return
    const wasPlaying = audioRef.current && clipPlaying
    stopClip()
    stopVideo()
    if (wasPlaying) return

    const audio = new Audio(url)
    audioRef.current = audio
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (Ctx) {
        const context = new Ctx()
        audioCtxRef.current = context
        const source = context.createMediaElementSource(audio)
        const analyser = context.createAnalyser()
        analyser.fftSize = 512
        source.connect(analyser)
        analyser.connect(context.destination)
        const data = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          analyser.getByteTimeDomainData(data)
          let sum = 0
          for (let index = 0; index < data.length; index++) {
            const value = (data[index] - 128) / 128
            sum += value * value
          }
          setLevel(clamp(Math.sqrt(sum / data.length) * 4, 0, 1))
          rafRef.current = requestAnimationFrame(tick)
        }
        tick()
      }
      audio.onended = stopClip
      audio.onerror = stopClip
      await audio.play()
      setClipPlaying(true)
    } catch {
      stopClip()
    }
  }

  const saveOwnVoice = async () => {
    const clip = recorder.clip
    if (!clip) return
    try {
      const dataUrl = await blobToDataUrl(clip.blob)
      updateAvatar({
        ownVoice: { dataUrl, mime: clip.blob.type, seconds: Math.round(clip.seconds) },
      })
      flashSaved()
      sfx('chime')
      say({ text: 'حفظت صوتك على هذا الجهاز. سأستخدمه عندما تطلبه.', icons: ['mic', 'heart'] })
    } catch {
      setPhotoError('تعذّر حفظ التسجيل. جرّب تسجيلاً أقصر.')
    }
  }

  const removeOwnVoice = () => {
    updateAvatar({ ownVoice: null })
    stopClip()
  }

  const flashVideoError = (message) => {
    setVideoError(message)
    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
    confirmTimerRef.current = setTimeout(() => setVideoError(null), 5000)
  }

  const pickVideo = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!String(file.type || '').startsWith('video/')) {
      flashVideoError('اختر ملف فيديو بصيغة MP4.')
      return
    }
    setVideoError(null)
    setVideoBusy(true)
    try {
      const clip = await saveAvatarClip(file, { name: file.name.replace(/\.[^.]+$/, '') })
      if (!avatar.videoClipId) setVideoAvatar(clip.id)
      if (!avatar.momentClips?.greet) bindMomentClip('greet', clip.id)
      setVideoPreviewId(clip.id)
      setTab('video')
      flashSaved()
      sfx('chime')
    } catch (error) {
      setVideoError(error?.message || 'تعذّر حفظ الفيديو. جرّب ملفًا أصغر.')
    } finally {
      setVideoBusy(false)
    }
  }

  const downloadColabVoice = async () => {
    const text = lineText.trim()
    if (!text) {
      flashVideoError('اكتب جملة قصيرة أولًا.')
      return
    }
    setVideoError(null)
    try {
      const blob = await downloadLocalWav(text, {
        style: avatar.voiceStyle || 'natural',
        rate: 0.86,
        filename: 'hurouf-greeting.wav',
      })
      if (!blob) {
        flashVideoError('الصوت المحلي غير متاح. شغّل التطبيق عبر npm run dev على macOS.')
        return
      }
      sfx('chime')
      say({ text: 'نزّلت صوتك العربي. ارفعه مع الصورة في كولاب.', icons: ['ear', 'check'] })
    } catch {
      flashVideoError('تعذّر تنزيل الصوت. حاول مرة أخرى.')
    }
  }

  const previewVideo = (clip) => {    if (!clip) return
    sfx('soft')
    if (videoPreviewId !== clip.id) setVideoPreviewId(clip.id)
    playAvatarClip(clip)
  }

  const useVideoAsAvatar = (clip) => {
    if (!clip) return
    setVideoAvatar(clip.id)
    setVideoPreviewId(clip.id)
    flashSaved()
    sfx('chime')
    say({ text: 'صار هذا الفيديو وجه رفيقك. اضغط زر التشغيل لتراه يتكلم.', icons: ['sparkles', 'heart'] })
  }

  const toggleMomentClip = (moment, clip) => {
    if (!clip) return
    sfx('tap')
    const bound = avatar.momentClips?.[moment] === clip.id
    bindMomentClip(moment, bound ? null : clip.id)
  }

  const requestDeleteVideo = async (clip) => {
    if (!clip) return
    if (confirmDeleteId !== clip.id) {
      setConfirmDeleteId(clip.id)
      sfx('tap')
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
      confirmTimerRef.current = setTimeout(() => setConfirmDeleteId(null), 3500)
      return
    }
    setConfirmDeleteId(null)
    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current)
    if (videoPreviewId === clip.id) setVideoPreviewId(null)
    try {
      await deleteAvatarClip(clip.id)
      flashSaved()
      sfx('soft')
    } catch {
      flashVideoError('تعذّر حذف الفيديو. حاول مرة أخرى.')
    }
  }

  const dragMouth = (event) => {
    if (!dragging) return
    const container = event.currentTarget.parentElement
    if (!container) return
    const rect = container.getBoundingClientRect()
    const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 8, 92)
    const y = clamp(((event.clientY - rect.top) / rect.height) * 100, 8, 92)
    setMouth((previous) => ({ ...previous, x: Math.round(x), y: Math.round(y) }))
  }

  const recording = recorder.status === 'recording'
  const ownVoice = avatar.ownVoice
  const activeCharacter = settings.characterId

  return (
    <div className="relative mx-auto min-h-[100svh] w-full max-w-6xl px-3 pb-10 pt-3 sm:px-6">
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="رجوع"
          onClick={() => {
            stopClip()
            stopVideo()
            say({ text: 'رفيقك محفوظ. نعود إلى الرحلة.', icons: ['heart'] })
            onBack?.()
          }}
          className="focus-ring flex h-[72px] w-[72px] items-center justify-center rounded-[1.6rem] border border-ink/[0.06] bg-paper/85 text-ink shadow-soft transition-all duration-500 ease-calm hover:-translate-y-0.5"
        >
          <ArrowRight className="h-7 w-7" strokeWidth={1.9} />
        </button>
        <div className="min-w-0 text-center">
          <h1 className="flex items-center justify-center gap-2 text-xl font-bold text-ink sm:text-2xl">
            <Sparkles className="h-5 w-5 text-peachDeep" />
            رفيقك الخاص
          </h1>
          <p className="mt-0.5 text-[11px] font-medium text-inkFaint">
            شخصية كرتونية أو صورة من عائلتك — كل شيء على جهازك
          </p>
        </div>
        <span className="h-[72px] w-[72px]" aria-hidden="true" />
      </header>

      <div className="mt-3 grid gap-3 lg:grid-cols-[0.9fr_1.1fr] lg:gap-5">
        {/* ------------------------------------------------------------ preview */}
        <section className="soft-panel relative flex flex-col items-center p-4 sm:p-5">
          <div className="flex w-full items-center justify-between">
            <span className="rounded-full bg-mint/60 px-3 py-1 text-[10px] font-bold text-mintDeep">
              معاينة حيّة
            </span>
            <span className="flex items-center gap-1 text-[10px] font-semibold text-inkFaint">
              <span className={cn('h-2 w-2 rounded-full', localVoice ? 'bg-mintDeep' : 'bg-sunDeep')} />
              {localVoice === null ? 'نجهّز الصوت…' : localVoice ? 'صوت عربي محلي' : 'صوت المتصفح'}
            </span>
          </div>

          <div className="relative mt-3 w-full max-w-[330px]">
            <div className="relative aspect-square">
              <div
                className="absolute inset-3 rounded-[46%]"
                style={{
                  backgroundImage: `radial-gradient(120% 100% at 30% 20%, ${character.palette.base}55, transparent 62%), radial-gradient(120% 100% at 70% 85%, #D5E8CB, transparent 68%)`,
                }}
                aria-hidden="true"
              />

              <TalkingAvatar
                avatar={previewAvatar}
                character={character}
                alt={previewName}
                speaking={speaking || clipPlaying}
                level={clipPlaying ? level : null}
                className="relative z-10"
                videoClip={previewVideoClip}
                videoRequest={videoRequest}
                videoStopSignal={videoStopSignal}
                onVideoStarted={startVideo}
                onVideoPaused={pauseVideo}
                onVideoEnded={endVideo}
                onVideoBlocked={handleVideoBlocked}
              />

              {tab === 'family' && isPhoto && !previewVideoClip && (
                <div className="pointer-events-none absolute inset-0 z-20">
                  <button
                    type="button"
                    aria-label="اسحب الدائرة إلى فم الصورة"
                    onPointerDown={(event) => {
                      event.stopPropagation()
                      try {
                        event.currentTarget.setPointerCapture(event.pointerId)
                      } catch {
                        /* no-op */
                      }
                      setDragging(true)
                    }}
                    onPointerMove={dragMouth}
                    onPointerUp={(event) => {
                      setDragging(false)
                      try {
                        event.currentTarget.releasePointerCapture(event.pointerId)
                      } catch {
                        /* no-op */
                      }
                    }}
                    onPointerCancel={() => setDragging(false)}
                    style={{
                      left: `${mouth.x}%`,
                      top: `${mouth.y}%`,
                      touchAction: 'none',
                    }}
                    className="pointer-events-auto absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-paper bg-coralDeep/85 text-paper shadow-lift"
                  >
                    <Mic className="h-5 w-5" strokeWidth={1.9} />
                  </button>
                </div>
              )}
            </div>

            {tab === 'family' && isPhoto && !previewVideoClip && (
              <p className="mt-1 text-center text-[11px] font-medium text-inkFaint">
                اسحب الدائرة إلى فم الصورة لتتحرك مع الصوت
              </p>
            )}
          </div>

          <p className="mt-2 text-center text-xl font-bold text-ink">{previewName}</p>
          <p className="text-center text-[11px] font-medium text-inkSoft">
            {previewVideoClip
              ? 'فيديو واقعي — يتكلم بصوته الحقيقي، ويبقى على جهازك'
              : isPhoto
                ? 'صورة من عائلتك — تبقى على هذا الجهاز'
                : character.tagline}
          </p>

          <div className="mt-3 flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={previewVoice}
              className="focus-ring flex min-h-[64px] items-center justify-center gap-2 rounded-[1.3rem] border border-mintDeep/20 bg-mint/45 px-4 text-sm font-bold text-ink transition-all duration-500 hover:bg-mint/60"
            >
              <Volume2 className="h-5 w-5 text-mintDeep" />
              اسمع الرفيق
            </button>

            {ownVoice?.dataUrl && (
              <button
                type="button"
                onClick={() => playClip(ownVoice.dataUrl)}
                className="focus-ring flex min-h-[56px] items-center justify-center gap-2 rounded-[1.3rem] border border-ink/[0.06] bg-cream/70 px-4 text-xs font-semibold text-inkSoft transition-all duration-500 hover:bg-cream"
              >
                {clipPlaying ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                صوتك المسجّل
              </button>
            )}
          </div>

          {savedFlash && (
            <span className="star-pop absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-mintDeep px-4 py-2 text-xs font-bold text-paper shadow-lift">
              <Check className="h-4 w-4" />
              تم الحفظ
            </span>
          )}
        </section>

        {/* ------------------------------------------------------------ controls */}
        <section className="soft-panel overflow-hidden">
          <div className="flex gap-1.5 border-b border-ink/[0.06] p-2.5" role="tablist" aria-label="أنواع الرفيق">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    sfx('tap')
                    setTab(id)
                  }}
                  className={cn(
                    'focus-ring flex min-h-[60px] flex-1 items-center justify-center gap-1.5 rounded-[1.2rem] px-2 text-xs font-bold transition-all duration-500',
                    active ? 'bg-paper text-ink shadow-soft' : 'text-inkFaint hover:bg-paper/60',
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                  {label}
                </button>
              )
            })}
          </div>

          <div className="no-scrollbar max-h-[62vh] overflow-y-auto p-3 sm:p-4 lg:max-h-[68vh]">
            {tab === 'characters' && (
              <div>
                <p className="mb-3 text-xs leading-relaxed text-inkSoft">
                  شخصيات أصلية مرسومة داخل التطبيق — بلا صور جاهزة وبلا حقوق محفوظة لأحد.
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="radiogroup" aria-label="اختر شخصية">
                  {CHARACTERS.map((item) => {
                    const active = avatar.type === 'character' && activeCharacter === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => applyCharacter(item)}
                        className={cn(
                          'focus-ring relative flex flex-col items-center rounded-[1.5rem] border p-2 transition-all duration-500 ease-calm hover:-translate-y-0.5',
                          active
                            ? 'border-mintDeep/25 bg-mint/35 shadow-soft'
                            : 'border-ink/[0.05] bg-cream/50 hover:bg-paper',
                        )}
                      >
                        <Character
                          character={item}
                          expression={active ? 'encourage' : 'happy'}
                          className="h-20 w-20"
                        />
                        <span className="text-xs font-bold text-ink">{item.name}</span>
                        <span className="mt-0.5 text-center text-[9px] leading-tight text-inkFaint">
                          {item.tagline}
                        </span>
                        {active && (
                          <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-paper text-mintDeep shadow-sm">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="focus-ring mt-3 flex w-full items-center gap-3 rounded-[1.4rem] border border-dashed border-skyDeep/30 bg-sky/20 p-3 text-right transition-all duration-500 hover:bg-sky/30"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[1rem] bg-paper text-skyDeep">
                    {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-ink">عندي صورة كرتون أحبها</span>
                    <span className="mt-0.5 block text-[11px] text-inkSoft">
                      ارفعها وسنحوّلها إلى رفيق يتكلم
                    </span>
                  </span>
                </button>
              </div>
            )}

            {tab === 'family' && (
              <div className="space-y-3">
                {!photo ? (
                  <div className="rounded-[1.5rem] border border-dashed border-peachDeep/30 bg-peach/20 p-4 text-center">
                    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.3rem] bg-paper text-peachDeep">
                      <Upload className="h-8 w-8" strokeWidth={1.7} />
                    </span>
                    <p className="mt-3 text-base font-bold text-ink">ارفع صورة ماما أو بابا أو شخص تحبه</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">
                      صورة واحدة واضحة للوجه تكفي. الصورة تُعالَج وتُحفظ على جهازك فقط، ولا تُرسَل إلى أي خادم.
                    </p>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="focus-ring mt-3 inline-flex min-h-[64px] items-center gap-2 rounded-[1.3rem] bg-paper px-5 text-sm font-bold text-ink shadow-soft transition-all duration-500 hover:-translate-y-0.5"
                    >
                      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5 text-peachDeep" />}
                      اختر صورة
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 rounded-[1.3rem] border border-ink/[0.06] bg-cream/60 p-2">
                      <img src={photo} alt="" className="h-14 w-14 rounded-[0.9rem] object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-ink">الصورة جاهزة</p>
                        <p className="text-[10px] text-inkSoft">اسحب الدائرة في المعاينة لتحديد الفم بدقة</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="focus-ring rounded-full px-3 py-2 text-[11px] font-bold text-skyDeep hover:bg-paper"
                      >
                        تغيير
                      </button>
                      <button
                        type="button"
                        aria-label="إزالة الصورة"
                        onClick={removePhoto}
                        className="focus-ring flex h-11 w-11 items-center justify-center rounded-full text-coralDeep hover:bg-paper"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>

                    <div>
                      <p className="mb-1.5 text-xs font-bold text-ink">من هذه الصورة؟</p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {RELATIONSHIPS.map((name) => {
                          const active = relationship === name
                          return (
                            <button
                              key={name}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                sfx('tap')
                                setRelationship(name)
                                say({ text: SAMPLE_LINES[name], icons: ['heart'], styleId: draftVoice, engine: draftEngine })
                              }}
                              className={cn(
                                'focus-ring min-h-[52px] rounded-[1rem] border px-1 text-[11px] font-bold transition-all duration-500',
                                active
                                  ? 'border-peachDeep/30 bg-peach/50 text-ink'
                                  : 'border-ink/[0.06] bg-paper/70 text-inkSoft hover:bg-paper',
                              )}
                            >
                              {name}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-[1.2rem] bg-cream/60 px-3 py-2">
                      <span className="text-[11px] font-bold text-inkSoft">حجم الفم</span>
                      <input
                        type="range"
                        className="calm-range"
                        min={7}
                        max={22}
                        step={1}
                        value={mouth.size}
                        aria-label="حجم الفم"
                        onChange={(event) =>
                          setMouth((previous) => ({ ...previous, size: Number(event.target.value) }))
                        }
                      />
                      <span className="w-7 text-center text-[11px] font-bold text-ink">{mouth.size}</span>
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-[1.2rem] border border-ink/[0.06] bg-paper/70 p-3">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                        className="mt-0.5 h-6 w-6 shrink-0 accent-mintDeep"
                      />
                      <span className="text-[11px] leading-relaxed text-inkSoft">
                        أوافق على استخدام هذه الصورة داخل التطبيق على هذا الجهاز فقط. يمكنني حذفها في أي وقت.
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={!consent}
                      onClick={savePhoto}
                      className="focus-ring flex min-h-[68px] w-full items-center justify-center gap-2 rounded-[1.3rem] bg-mint/70 text-sm font-bold text-ink shadow-soft transition-all duration-500 hover:bg-mint disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Check className="h-5 w-5 text-mintDeep" />
                      استخدم هذه الصورة
                    </button>
                  </>
                )}

                {photoError && (
                  <p className="rounded-[1rem] bg-coral/20 px-3 py-2 text-[11px] font-semibold text-coralDeep">
                    {photoError}
                  </p>
                )}
              </div>
            )}

            {tab === 'video' && (
              <div className="space-y-3">
                <div className="rounded-[1.5rem] border border-skyDeep/20 bg-sky/20 p-3">
                  <p className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Clapperboard className="h-5 w-5 text-skyDeep" strokeWidth={1.8} />
                    رفيق واقعي من Colab
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">
                    حوّل صورة وجه + صوتًا عربيًا إلى فيديو تتحرك فيه الشفاه، على GPU مجاني من
                    Google Colab. ثم ارفع ملف <span dir="ltr">MP4</span> هنا. لا يُرسل الفيديو إلى أي
                    خادم، ويبقى على جهازك.
                  </p>
                  <button
                    type="button"
                    onClick={() => videoFileRef.current?.click()}
                    disabled={videoBusy}
                    className="focus-ring mt-2.5 flex min-h-[64px] w-full items-center justify-center gap-2 rounded-[1.2rem] bg-paper text-sm font-bold text-ink shadow-soft transition-all duration-500 hover:-translate-y-0.5 disabled:opacity-60"
                  >
                    {videoBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin text-skyDeep" />
                    ) : (
                      <Upload className="h-5 w-5 text-skyDeep" />
                    )}
                    {videoBusy ? 'نحفظ الفيديو…' : 'ارفع فيديو MP4'}
                  </button>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-inkFaint">
                    النوتبوك داخل المشروع:{' '}
                    <span dir="ltr" className="font-semibold">colab/Hurouf_Talking_Avatar_Colab.ipynb</span>
                    {' '}· الحد ٨٠ ميجابايت
                  </p>

                  <div className="mt-3 rounded-[1.1rem] border border-ink/[0.06] bg-paper/70 p-2.5">
                    <label htmlFor="colab-line" className="text-[11px] font-bold text-ink">
                      جملة الفيديو — نزّلها صوتًا للكولاب
                    </label>
                    <textarea
                      id="colab-line"
                      dir="rtl"
                      rows={2}
                      value={lineText}
                      onChange={(event) => setLineText(event.target.value)}
                      maxLength={220}
                      className="focus-ring mt-1.5 w-full resize-none rounded-[0.9rem] border border-ink/[0.08] bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink"
                    />
                    <button
                      type="button"
                      onClick={downloadColabVoice}
                      className="focus-ring mt-2 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[1rem] bg-cream text-xs font-bold text-inkSoft transition-colors hover:bg-sky/40 hover:text-ink"
                    >
                      <Download className="h-4 w-4 text-skyDeep" />
                      نزّل الصوت WAV للكولاب
                    </button>
                    <p className="mt-1 text-[10px] leading-relaxed text-inkFaint">
                      {localVoice === false
                        ? 'الصوت المحلي غير متاح هنا — شغّل npm run dev على macOS لتنزيل WAV عربي.'
                        : 'نفس الصوت الذي يسمعه طفلك داخل التطبيق، بلا إنترنت.'}
                    </p>
                  </div>
                </div>

                {videoError && (
                  <p className="rounded-[1rem] bg-coral/20 px-3 py-2 text-[11px] font-semibold text-coralDeep">
                    {videoError}
                  </p>
                )}

                {clips.length === 0 ? (
                  <div className="rounded-[1.5rem] border border-dashed border-ink/15 bg-cream/50 p-5 text-center">
                    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.3rem] bg-paper text-inkSoft">
                      <Film className="h-8 w-8" strokeWidth={1.6} />
                    </span>
                    <p className="mt-3 text-sm font-bold text-ink">لا يوجد فيديو بعد</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-inkSoft">
                      شغّل النوتبوك على Colab، حمّل الفيديو، ثم ارجع هنا وارفعه. سيظهر مكان الشخصية
                      ويتكلم بصوته الحقيقي.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {clips.map((clip) => {
                      const isAvatar = avatar.videoClipId === clip.id
                      const greetBound = avatar.momentClips?.greet === clip.id
                      const praiseBound = avatar.momentClips?.praise === clip.id
                      const clipActive = videoRequest?.clip?.id === clip.id && videoPlaying
                      const pendingDelete = confirmDeleteId === clip.id
                      return (
                        <div
                          key={clip.id}
                          className={cn(
                            'rounded-[1.3rem] border p-2.5 transition-all duration-500',
                            isAvatar
                              ? 'border-mintDeep/30 bg-mint/25 shadow-soft'
                              : 'border-ink/[0.06] bg-paper/70',
                          )}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[1rem] bg-ink/[0.05] text-inkFaint">
                              <video
                                src={clip.url}
                                className="h-full w-full object-cover"
                                muted
                                playsInline
                                preload="metadata"
                              />
                              <span className="pointer-events-none absolute bottom-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink/55 text-paper">
                                <Clapperboard className="h-3 w-3" />
                              </span>
                            </span>

                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-1.5 truncate text-xs font-bold text-ink">
                                {clip.name}
                                {isAvatar && <Check className="h-3.5 w-3.5 shrink-0 text-mintDeep" />}
                              </p>
                              <p className="text-[10px] text-inkFaint">
                                {clip.source === 'builtin'
                                  ? 'مرفق مع التطبيق'
                                  : `${(clip.size / (1024 * 1024)).toFixed(1)} ميجابايت`}
                                {isAvatar ? ' · رفيقك الحالي' : ''}
                              </p>

                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => previewVideo(clip)}
                                  className="focus-ring flex min-h-[44px] items-center gap-1 rounded-full bg-cream px-3 text-[11px] font-bold text-inkSoft transition-colors hover:bg-sky/40 hover:text-ink"
                                >
                                  {clipActive ? (
                                    <Square className="h-3.5 w-3.5" />
                                  ) : (
                                    <Play className="h-3.5 w-3.5" />
                                  )}
                                  معاينة
                                </button>
                                <button
                                  type="button"
                                  onClick={() => useVideoAsAvatar(clip)}
                                  className={cn(
                                    'focus-ring flex min-h-[44px] items-center gap-1 rounded-full px-3 text-[11px] font-bold transition-colors',
                                    isAvatar
                                      ? 'bg-mint/60 text-mintDeep'
                                      : 'bg-cream text-inkSoft hover:bg-mint/30 hover:text-ink',
                                  )}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  {isAvatar ? 'رفيقي الحالي' : 'اجعله رفيقي'}
                                </button>
                              </div>
                            </div>

                            {clip.source === 'local' && (
                              <button
                                type="button"
                                onClick={() => requestDeleteVideo(clip)}
                                aria-label={pendingDelete ? 'تأكيد حذف الفيديو' : 'حذف الفيديو'}
                                className={cn(
                                  'focus-ring flex h-10 shrink-0 items-center justify-center rounded-full px-2 text-coralDeep transition-colors hover:bg-coral/20',
                                  pendingDelete && 'bg-coral/25',
                                )}
                              >
                                {pendingDelete ? (
                                  <span className="text-[10px] font-bold">تأكيد؟</span>
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </button>
                            )}
                          </div>

                          <div className="mt-2 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleMomentClip('greet', clip)}
                              aria-pressed={greetBound}
                              className={cn(
                                'focus-ring flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[0.9rem] border text-[10px] font-bold transition-colors',
                                greetBound
                                  ? 'border-mintDeep/25 bg-mint/40 text-mintDeep'
                                  : 'border-ink/[0.06] bg-cream/60 text-inkSoft hover:bg-paper',
                              )}
                            >
                              {greetBound && <Check className="h-3 w-3" />}
                              فيديو الترحيب
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleMomentClip('praise', clip)}
                              aria-pressed={praiseBound}
                              className={cn(
                                'focus-ring flex min-h-[44px] flex-1 items-center justify-center gap-1 rounded-[0.9rem] border text-[10px] font-bold transition-colors',
                                praiseBound
                                  ? 'border-peachDeep/25 bg-peach/40 text-peachDeep'
                                  : 'border-ink/[0.06] bg-cream/60 text-inkSoft hover:bg-paper',
                              )}
                            >
                              {praiseBound && <Check className="h-3 w-3" />}
                              فيديو التشجيع
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <p className="flex items-start gap-2 text-[10px] leading-relaxed text-inkFaint">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  أثناء تشغيل الفيديو يُغلق الميكروفون تلقائيًا حتى لا يسمع الرفيق نفسه. فيديو
                  «الترحيب» يعمل عند فتح التطبيق بدل الصوت الآلي.
                </p>
              </div>
            )}

            {tab === 'voice' && (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-xs font-bold text-ink">
                  <Volume2 className="h-4 w-4 text-coralDeep" /> صوت الرفيق
                </p>
                <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="صوت الرفيق">
                  {VOICE_ENGINES.map((engine) => {
                    const Icon = ENGINE_ICONS[engine.icon] || Sparkles
                    const active = draftEngine === engine.id
                    return (
                      <button
                        key={engine.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`صوت ${engine.name}: ${engine.tagline}`}
                        onClick={() => chooseEngine(engine)}
                        className={cn(
                          'focus-ring flex min-h-[100px] flex-col items-center justify-center gap-1.5 rounded-[1.3rem] border p-2.5 text-center transition-all duration-500',
                          active
                            ? 'border-coralDeep/25 bg-coral/25 shadow-soft'
                            : 'border-ink/[0.05] bg-paper/60 hover:bg-paper',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-10 w-10 items-center justify-center rounded-full',
                            active ? 'bg-paper text-coralDeep' : 'bg-cream text-inkFaint',
                          )}
                        >
                          <Icon className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <span className="block text-xs font-bold text-ink">{engine.name}</span>
                        <span className="block text-[9px] leading-tight text-inkFaint">{engine.tagline}</span>
                        <span className={cn('flex items-center gap-1 text-[9px] font-semibold', active ? 'text-coralDeep' : 'text-inkFaint')}>
                          {active ? <Check className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                          {active ? 'مختار' : 'استمع'}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <p className="rounded-[1.2rem] bg-cream/60 px-3 py-2 text-[11px] leading-relaxed text-inkSoft">
                  {getVoiceEngine(draftEngine).note}
                  {localVoice
                    ? ' كل الأصوات تعمل على هذا الجهاز بلا إنترنت وبلا حساب.'
                    : ' لو تعذّر الصوت المحلي سيُستخدم صوت المتصفح تلقائيًا.'}
                </p>

                <p className="flex items-center gap-2 text-xs font-bold text-ink">
                  <Waves className="h-4 w-4 text-skyDeep" /> مزاج الصوت
                </p>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="نمط الصوت">
                  {VOICE_STYLES.map((style) => {
                    const Icon = VOICE_ICONS[style.icon] || Smile
                    const active = draftVoice === style.id
                    return (
                      <button
                        key={style.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => chooseVoice(style)}
                        className={cn(
                          'focus-ring flex items-start gap-2 rounded-[1.2rem] border p-2.5 text-right transition-all duration-500',
                          active
                            ? 'border-skyDeep/25 bg-sky/45 shadow-soft'
                            : 'border-ink/[0.05] bg-paper/60 hover:bg-paper',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                            active ? 'bg-paper text-skyDeep' : 'bg-cream text-inkFaint',
                          )}
                        >
                          <Icon className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-ink">{style.name}</span>
                          <span className="mt-0.5 block text-[9px] leading-tight text-inkFaint">{style.tagline}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="rounded-[1.3rem] border border-ink/[0.06] bg-paper/70 p-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-ink">
                    <Mic className="h-4 w-4 text-coralDeep" />
                    صوتك أنت
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-inkSoft">
                    سجّل جملة بصوتك (حتى ١٢ ثانية). لن يستنسخ التطبيق صوتك في جمل جديدة؛ بل يشغّل
                    تسجيلك مع حركة الفم. التسجيل يبقى على جهازك.
                  </p>

                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => (recording ? recorder.stop() : recorder.start())}
                      className={cn(
                        'focus-ring flex min-h-[56px] flex-1 items-center justify-center gap-2 rounded-[1.1rem] text-xs font-bold transition-all duration-500',
                        recording
                          ? 'bg-coral/60 text-ink'
                          : 'bg-coral/35 text-ink hover:bg-coral/50',
                      )}
                    >
                      {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      {recording ? `أوقف (${Math.ceil(elapsed)}ث)` : 'سجّل صوتي'}
                    </button>

                    {recorder.clip && (
                      <button
                        type="button"
                        onClick={() => playClip(recorder.clip.url)}
                        className="focus-ring flex h-[56px] w-[56px] items-center justify-center rounded-[1.1rem] bg-paper text-skyDeep shadow-sm"
                        aria-label="اسمع التسجيل"
                      >
                        {clipPlaying ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                    )}

                    {recorder.clip && (
                      <button
                        type="button"
                        onClick={saveOwnVoice}
                        className="focus-ring flex h-[56px] w-[56px] items-center justify-center rounded-[1.1rem] bg-mint/60 text-mintDeep shadow-sm"
                        aria-label="احفظ التسجيل"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {recorder.error && (
                    <p className="mt-2 text-[10px] font-semibold text-coralDeep">{recorder.error}</p>
                  )}

                  {ownVoice?.dataUrl && (
                    <div className="mt-2 flex items-center gap-2 rounded-[1rem] bg-mint/25 px-2.5 py-2">
                      <span className="text-[10px] font-bold text-inkSoft">
                        تسجيل محفوظ · {ownVoice.seconds || 0} ث
                      </span>
                      <span className="flex-1" />
                      <button
                        type="button"
                        onClick={() => playClip(ownVoice.dataUrl)}
                        className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-paper text-mintDeep"
                        aria-label="اسمع الصوت المحفوظ"
                      >
                        {clipPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={removeOwnVoice}
                        className="focus-ring flex h-9 w-9 items-center justify-center rounded-full bg-paper text-coralDeep"
                        aria-label="احذف الصوت المحفوظ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="flex items-start gap-2 text-[10px] leading-relaxed text-inkFaint">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  لا نرفع الصور ولا التسجيلات. كل شيء يعمل داخل هذا الجهاز.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={pickPhoto}
        aria-hidden="true"
        tabIndex={-1}
      />
      <input
        ref={videoFileRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/*"
        className="hidden"
        onChange={pickVideo}
        aria-hidden="true"
        tabIndex={-1}
      />
    </div>
  )
}

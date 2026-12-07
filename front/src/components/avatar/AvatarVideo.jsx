import { useEffect, useRef, useState } from 'react'
import { Loader2, Pause, Play } from 'lucide-react'
import { cn } from '../../lib/utils'

const REQUEST_MAX_AGE_MS = 5000

async function playVideo(video, onRejected) {
  try {
    await video.play()
  } catch (error) {
    if (error.name !== 'AbortError' && video.isConnected && video.paused && !video.error) {
      onRejected()
    }
  }
}

/**
 * A generated MP4 carries both the moving face and the tutor's voice.
 */
export default function AvatarVideo({ clip, ...props }) {
  if (!clip?.url) return null

  return <AvatarVideoPlayer key={`${clip.id}:${clip.url}`} clip={clip} {...props} />
}

function AvatarVideoPlayer({
  clip,
  request,
  stopSignal = 0,
  poster,
  lang = 'ar',
  className,
  rounded = 'rounded-[2.6rem]',
  showBadge = true,
  muted = false,
  onStarted,
  onPaused,
  onEnded,
  onBlocked,
}) {
  const videoRef = useRef(null)
  const callbacksRef = useRef({ onBlocked, onPaused })
  const activeRef = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [playRejected, setPlayRejected] = useState(false)
  const requestClipId = request?.clip?.id
  const requestNonce = request?.nonce
  const requestedAt = request?.at
  const clipId = clip.id
  const isEnglish = lang === 'en'
  const playLabel = isEnglish ? 'Play buddy video' : 'شاهد الرفيق يتكلم'
  const pauseLabel = isEnglish ? 'Pause buddy video' : 'أوقف فيديو الرفيق مؤقتًا'

  useEffect(() => {
    callbacksRef.current = { onBlocked, onPaused }
  }, [onBlocked, onPaused])

  useEffect(() => {
    const video = videoRef.current
    return () => {
      video.pause()
      if (activeRef.current) {
        activeRef.current = false
        callbacksRef.current.onPaused?.()
      }
    }
  }, [])

  useEffect(() => {
    if (!stopSignal) return
    const video = videoRef.current
    video.pause()
    video.currentTime = 0
    if (activeRef.current) {
      activeRef.current = false
      setPlaying(false)
      callbacksRef.current.onPaused?.()
    }
  }, [stopSignal])

  useEffect(() => {
    if (requestClipId == null || requestClipId !== clipId) return
    if (requestedAt && Date.now() - requestedAt > REQUEST_MAX_AGE_MS) return

    const video = videoRef.current
    video.currentTime = 0
    setPlayRejected(false)
    playVideo(video, () => {
      setPlayRejected(true)
      callbacksRef.current.onBlocked?.(clipId)
    })
  }, [clipId, requestClipId, requestNonce, requestedAt])

  const toggle = () => {
    const video = videoRef.current
    if (video.paused) {
      setPlayRejected(false)
      playVideo(video, () => setPlayRejected(true))
    } else {
      video.pause()
    }
  }

  return (
    <div
      className={cn(
        'avatar-video relative aspect-square w-full overflow-hidden border border-ink/[0.07] bg-ink/[0.04] shadow-soft',
        rounded,
        className,
      )}
    >
      <video
        ref={videoRef}
        src={clip.url}
        poster={poster}
        playsInline
        preload="metadata"
        muted={muted}
        className={cn('h-full w-full object-cover', failed && 'opacity-0')}
        onPlay={({ currentTarget: video }) => {
          if (video.paused || activeRef.current) return
          activeRef.current = true
          setPlaying(true)
          onStarted?.()
        }}
        onPause={({ currentTarget: video }) => {
          if (!video.paused || video.ended || video.error || !activeRef.current) return
          activeRef.current = false
          setPlaying(false)
          onPaused?.()
        }}
        onEnded={() => {
          activeRef.current = false
          setPlaying(false)
          onEnded?.(clipId)
        }}
        onLoadedMetadata={() => setLoading(false)}
        onError={() => {
          activeRef.current = false
          setPlaying(false)
          setFailed(true)
          onEnded?.(clipId)
        }}
      />

      {loading && !failed && !playRejected && (
        <span role="status" className="pointer-events-none absolute inset-0 flex items-start justify-center bg-cream/50 pt-4 text-inkSoft">
          <Loader2 aria-hidden="true" className="h-6 w-6 motion-safe:animate-spin" />
          <span className="sr-only">{isEnglish ? 'Loading video' : 'جارٍ تحميل الفيديو'}</span>
        </span>
      )}

      {failed && (
        <span role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center bg-cream/85 p-4 text-center text-[11px] font-semibold text-inkSoft">
          {isEnglish ? 'This video could not play. Try another MP4.' : 'تعذّر تشغيل الفيديو. جرّب ملفًا آخر بصيغة MP4.'}
        </span>
      )}

      {!failed && (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? pauseLabel : playLabel}
          className="group absolute inset-0 grid place-items-center rounded-[inherit] outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-skyDeep"
        >
          {!playing && showBadge && (
            <span className="avatar-video__play flex h-[84px] w-[84px] items-center justify-center rounded-full border border-paper/60 bg-paper/85 text-ink shadow-lift backdrop-blur-sm motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.04]">
              <Play aria-hidden="true" className="ml-1 h-9 w-9" fill="currentColor" strokeWidth={0} />
            </span>
          )}
        </button>
      )}

      {playRejected && !playing && !failed && (
        <span role="status" className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl bg-paper/90 px-3 py-2 text-center text-xs font-semibold text-inkSoft">
          {isEnglish ? 'Select the video to try again.' : 'اضغط على الفيديو لتجربة تشغيله مرة أخرى.'}
        </span>
      )}

      {playing && (
        <span className="avatar-video__live pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink/55 px-3 py-1 text-[10px] font-bold text-paper backdrop-blur-sm">
          <Pause aria-hidden="true" className="h-3 w-3" />
          <span aria-hidden="true" className="avatar-video__dot h-1.5 w-1.5 rounded-full bg-coral" />
          {isEnglish ? 'Speaking now' : 'يتكلم الآن'}
        </span>
      )}

      <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-paper/20" aria-hidden="true" />
    </div>
  )
}

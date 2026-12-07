import { useEffect, useRef } from 'react'
import { drawTimedMouth } from '../../lib/adamLessonVoice'
import { subscribeSpeechAudio, subscribeTts } from '../../services/tts'
import { cn } from '../../lib/utils'
import PhotoTalker from './PhotoTalker'

const SIZE = 420

function SpriteTalker({ face, characterId, className, alt, rounded }) {
  const portraitRef = useRef(null)
  const canvasRef = useRef(null)
  const crop = face.crop

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    const atlas = new Image()
    atlas.src = face.atlas
    const width = SIZE / (crop?.width ?? 1)
    const x = -(crop?.x ?? 0) * width
    const y = -(crop?.y ?? 0) * width
    let frame = 0

    const clear = () => {
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, SIZE, SIZE)
      canvas.dataset.mouthFrame = '0'
    }

    const offAudio = subscribeSpeechAudio((audio, metadata) => {
      clear()
      if (metadata?.characterId !== characterId || !metadata.timeline?.length) return
      const paint = () => {
        const image = portraitRef.current
        if (audio.paused || audio.ended) {
          clear()
          return
        }
        if (image?.naturalWidth && atlas.naturalWidth) {
          ctx.clearRect(0, 0, SIZE, SIZE)
          ctx.drawImage(image, x, y, width, width)
          const index = drawTimedMouth(ctx, atlas, metadata.timeline, audio.currentTime, x, y, width, width)
          canvas.dataset.mouthFrame = String(index)
        }
        frame = requestAnimationFrame(paint)
      }
      frame = requestAnimationFrame(paint)
    })
    const offState = subscribeTts(({ speaking }) => {
      if (!speaking) clear()
    })
    return () => {
      offAudio()
      offState()
      clear()
    }
  }, [characterId, crop, face.atlas])

  const width = 100 / (crop?.width ?? 1)
  return (
    <div className={cn('relative aspect-square overflow-hidden bg-cream', rounded, className)}>
      <img
        ref={portraitRef}
        src={face.image || face.photo}
        alt={alt}
        draggable={false}
        className="absolute max-w-none select-none object-cover"
        style={{ width: `${width}%`, height: `${width}%`, left: `${-(crop?.x ?? 0) * width}%`, top: `${-(crop?.y ?? 0) * width}%` }}
      />
      <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-hidden="true" data-mouth-frame="0"
        className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  )
}

export default function FaceTalker({ face, characterId, still = false, className, alt = '', rounded = 'rounded-[2rem]' }) {
  if (face?.type === 'photo-talker') return <PhotoTalker face={face.path} still={still} className={className} alt={alt} />
  if (face?.type === 'sprite') return <SpriteTalker face={face} characterId={characterId} className={className} alt={alt} rounded={rounded} />
  return null
}

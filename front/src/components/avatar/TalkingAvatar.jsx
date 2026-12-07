import { useState } from 'react'
import Character from '../art/Character'
import AvatarVideo from './AvatarVideo'
import FaceTalker from './FaceTalker'
import { useI18n, pick } from '../../i18n/useI18n'
import { clamp, cn } from '../../lib/utils'

const DEFAULT_MOUTH = { x: 50, y: 64, size: 13 }
// Below this audio level the mouth stays closed, so breath and room noise do not flap it.
const NOISE_GATE = 0.06

/** Keeps a stored mouth position inside the photo, even if saved data is old or broken. */
function safeMouth(mouth) {
  const num = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback)
  return {
    x: clamp(num(mouth?.x, DEFAULT_MOUTH.x), 0, 100),
    y: clamp(num(mouth?.y, DEFAULT_MOUTH.y), 0, 100),
    size: clamp(num(mouth?.size, DEFAULT_MOUTH.size), 4, 40),
  }
}

/** Maps a 0..1 audio level to the mouth's vertical scale, with a gate for near-silence. */
function mouthScale(level) {
  const value = clamp(level, 0, 1)
  if (value < NOISE_GATE) return 0.3
  return 0.3 + ((value - NOISE_GATE) / (1 - NOISE_GATE)) * 0.85
}

/**
 * One avatar component for three worlds:
 *  - an original SVG character (cat / robot / dino / hero)
 *  - a photo of someone the child knows, animated in the browser (no API, no upload)
 *  - a real neural clip (MP4 rendered offline on Colab), which carries its own voice
 *
 * The photo version bobs gently and opens a small mouth while the tutor speaks. When a
 * real audio level is available (the child's own recording) the mouth follows the sound.
 * If the photo cannot be loaded, the chosen character is shown instead.
 */
export default function TalkingAvatar({
  avatar,
  character,
  expression = 'happy',
  wave = false,
  speaking = false,
  level = null,
  className,
  imgClassName,
  alt,
  rounded = 'rounded-[2.6rem]',
  videoClip = null,
  videoRequest = null,
  videoStopSignal = 0,
  onVideoStarted,
  onVideoPaused,
  onVideoEnded,
  onVideoBlocked,
}) {
  const { lang } = useI18n()
  const [failedPhoto, setFailedPhoto] = useState(null)
  const photo = avatar?.type === 'photo' ? avatar.photo : null
  const isPhoto = Boolean(photo) && failedPhoto !== photo

  if (videoClip?.url) {
    return (
      <AvatarVideo
        clip={videoClip}
        request={videoRequest}
        stopSignal={videoStopSignal}
        poster={isPhoto ? photo : undefined}
        lang={lang}
        rounded={rounded}
        className={className}
        onStarted={onVideoStarted}
        onPaused={onVideoPaused}
        onEnded={onVideoEnded}
        onBlocked={onVideoBlocked}
      />
    )
  }

  if (character?.face?.type === 'sprite' && (!isPhoto || photo === character.face.photo)) {
    return <FaceTalker face={character.face} characterId={character.id} className={className}
      alt={alt || character.name} rounded={rounded} />
  }

  if (!isPhoto) {
    return (
      <Character
        character={character}
        expression={expression}
        wave={wave}
        speaking={speaking}
        className={className}
      />
    )
  }

  const mouth = safeMouth(avatar.mouth)
  const measured = typeof level === 'number' && Number.isFinite(level)
  const levelScale = measured ? mouthScale(level) : undefined

  return (
    <div
      className={cn(
        'photo-avatar relative aspect-square w-full overflow-hidden border border-ink/[0.07] bg-cream shadow-soft',
        rounded,
        speaking && 'is-speaking',
        className,
      )}
    >
      <div className={cn('photo-avatar__bob h-full w-full', speaking && 'is-talking')}>
        <img
          src={photo}
          alt={alt || pick(lang, 'صورة الرفيق', 'Your buddy')}
          className={cn('h-full w-full select-none object-cover', imgClassName)}
          draggable={false}
          decoding="async"
          onError={() => setFailedPhoto(photo)}
        />
      </div>

      <span className="photo-avatar__shade" aria-hidden="true" />

      <span
        className={cn(
          'photo-mouth',
          speaking && !measured && 'is-talking',
          measured && 'is-measured',
        )}
        style={{
          left: `${mouth.x}%`,
          top: `${mouth.y}%`,
          width: `${mouth.size}%`,
          '--mouth-scale': levelScale,
        }}
        aria-hidden="true"
      >
        <span className="photo-mouth__inner" />
      </span>

      {speaking && <span className="photo-avatar__ring" aria-hidden="true" />}
    </div>
  )
}

import { useApp } from '../../context/AppContext'
import TalkingAvatar from '../avatar/TalkingAvatar'
import SpeechBubble from './SpeechBubble'
import { cn } from '../../lib/utils'

/**
 * The tutor's stage: a calm aura, slow decorative shapes, original character art,
 * and an icon-only speech bubble. It never contains UI text.
 */
export default function CharacterStage({
  expression = 'happy',
  wave = false,
  className,
  characterClassName,
  bubbleSide = 'bottom',
  compactBubble = false,
  showBubble = true,
  listening = false,
}) {
  const {
    character,
    theme,
    bubble,
    speaking,
    avatar,
    avatarName,
    videoClip,
    videoRequest,
    videoStopSignal,
    startVideo,
    pauseVideo,
    endVideo,
    handleVideoBlocked,
  } = useApp()
  const stageClip = videoRequest?.clip || videoClip

  return (
    <div className={cn('relative flex min-h-0 flex-col items-center justify-end', className)}>
      {showBubble && bubble && (
        <div className="relative z-30 mb-1 flex min-h-[64px] items-end justify-center px-2">
          <SpeechBubble compact={compactBubble} side={bubbleSide} />
        </div>
      )}

      <div className={cn('relative aspect-square w-full max-w-[400px]', characterClassName)}>
        <div
          className="absolute inset-4 overflow-hidden rounded-[46%] border border-ink/[0.04]"
          style={{
            backgroundImage: `radial-gradient(120% 100% at 30% 20%, ${character.palette.base}55, transparent 62%), radial-gradient(120% 100% at 70% 85%, ${theme.soft}, transparent 68%)`,
          }}
        />
        <span
          className="pulse-soft absolute right-3 top-8 h-3 w-3 rounded-full"
          style={{ backgroundColor: character.palette.accessory }}
          aria-hidden="true"
        />
        <span
          className="float-slow absolute left-2 top-1/4 h-2.5 w-2.5 rounded-full opacity-70"
          style={{ backgroundColor: theme.accent }}
          aria-hidden="true"
        />
        <span
          className="float-slower absolute bottom-12 right-3 h-4 w-4 rounded-full opacity-50"
          style={{ backgroundColor: character.palette.inner }}
          aria-hidden="true"
        />
        <svg
          viewBox="0 0 40 40"
          className="float-slow absolute left-4 top-10 h-9 w-9 text-inkFaint/35"
          aria-hidden="true"
        >
          <path d="M20 4l2.4 10.6L33 20l-10.6 5.4L20 36l-2.4-10.6L7 20l10.6-5.4z" fill="currentColor" />
        </svg>

        <TalkingAvatar
          avatar={avatar}
          character={character}
          alt={avatarName}
          expression={expression}
          wave={wave}
          speaking={listening ? false : speaking}
          className="relative z-10 drop-shadow-[0_22px_30px_rgba(70,80,70,0.12)]"
          videoClip={stageClip}
          videoRequest={videoRequest}
          videoStopSignal={videoStopSignal}
          onVideoStarted={startVideo}
          onVideoPaused={pauseVideo}
          onVideoEnded={endVideo}
          onVideoBlocked={handleVideoBlocked}
        />

        {listening && (
          <div className="absolute inset-x-0 bottom-2 z-20 flex justify-center">
            <span className="flex items-center gap-1.5 rounded-full border border-white/30 bg-tealDeep/15 px-4 py-2 backdrop-blur-sm">
              <EarPulse />
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function EarPulse() {
  return (
    <span className="relative flex h-7 w-7 items-center justify-center" aria-hidden="true">
      <span className="absolute inset-0 rounded-full bg-tealDeep/20" />
      <span className="absolute inset-0 rounded-full border border-tealDeep/25" style={{ transform: 'scale(1.35)' }} />
      <span className="relative h-2.5 w-2.5 rounded-full bg-tealDeep" />
    </span>
  )
}

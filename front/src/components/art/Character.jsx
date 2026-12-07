import { useId, useState } from 'react'
import { cn } from '../../lib/utils'
import { useI18n } from '../../i18n/useI18n'

/**
 * Original character artwork, fully inline SVG.
 * Swap or add characters by extending data/characters.js and the switch below.
 *
 * Props:
 *  - character: config from data/characters.js (palette + kind)
 *  - expression: 'happy' | 'encourage' | 'think' | 'calm'
 *  - talking: mouth sync while the tutor speaks
 *  - wave: gentle waving arm (home / onboarding)
 *  - speaking: alias for talking (kept for readability in screens)
 */
export default function Character({
  character,
  expression = 'happy',
  talking = false,
  speaking = false,
  wave = false,
  className,
}) {
  const { lang } = useI18n()
  const T = (ar, en) => (lang === 'en' ? en : ar)
  const isTalking = talking || speaking
  const palette = character?.palette || {}
  const [failedImage, setFailedImage] = useState(null)
  const imageFailed = character?.image && failedImage === character.image
  // Picture characters (Blender / Kenney) fall back to an original SVG if the file is missing.
  const kind = character?.kind === 'image' && imageFailed ? character.fallbackKind || 'cat' : character?.kind || 'cat'
  const uid = useId().replace(/:/g, '')

  if (kind === 'image') {
    return (
      <span
        role="img"
        aria-label={character?.name ? T(`الشخصية ${character.name}`, `Character ${character.nameEn || character.name}`) : T('شخصية المعلم', 'Tutor character')}
        className={cn('character-art relative inline-flex h-full w-full items-end justify-center', isTalking && 'is-talking', className)}
      >
        <span className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,#FFFBF2_0%,transparent_70%)]" aria-hidden="true" />
        <img
          src={character.image}
          alt=""
          draggable={false}
          onError={() => setFailedImage(character.image)}
          className={cn(
            'relative h-full w-full select-none object-contain drop-shadow-[0_6px_10px_rgba(60,50,40,0.18)] transition-transform duration-300',
            isTalking ? 'animate-[talkBob_0.42s_ease-in-out_infinite]' : wave ? 'animate-[talkBob_2.4s_ease-in-out_infinite]' : '',
          )}
        />
      </span>
    )
  }

  return (
    <svg
      viewBox="0 0 240 240"
      role="img"
      aria-label={character?.name ? T(`الشخصية ${character.name}`, `Character ${character.nameEn || character.name}`) : T('شخصية المعلم', 'Tutor character')}
      className={cn('character-art h-full w-full', isTalking && 'is-talking', className)}
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="48%" r="55%">
          <stop offset="0%" stopColor="#FFFBF2" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#FFFBF2" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.base} />
          <stop offset="100%" stopColor={palette.shade} />
        </linearGradient>
      </defs>
      <circle cx="120" cy="128" r="96" fill={`url(#${uid}-glow)`} />
      {(kind === 'cat' || kind === 'bunny') && (
        <Cat character={character} expression={expression} wave={wave} uid={uid} bunny={kind === 'bunny'} />
      )}
      {kind === 'robot' && (
        <Robot character={character} expression={expression} wave={wave} uid={uid} />
      )}
      {kind === 'dino' && (
        <Dino character={character} expression={expression} wave={wave} uid={uid} />
      )}
      {kind === 'hero' && (
        <Hero character={character} expression={expression} wave={wave} uid={uid} />
      )}
    </svg>
  )
}

/* ------------------------------------------------------------------ cat */

function Cat({ character, expression, wave, uid, bunny = false }) {
  const p = character.palette
  const closedEyes = expression === 'calm'
  const thinking = expression === 'think'
  return (
    <g className="character-idle">
      {bunny ? (
        <circle cx="176" cy="184" r="15" fill={p.belly} stroke={p.shade} strokeWidth="3" className="character-tail" />
      ) : (
        <path
          d="M172 186c28 0 34-32 17-44"
          fill="none"
          stroke={p.shade}
          strokeWidth="18"
          strokeLinecap="round"
          className="character-tail"
        />
      )}
      <ellipse cx="120" cy="206" rx="64" ry="12" fill="#E8DECF" opacity="0.45" />
      <ellipse cx="120" cy="170" rx="57" ry="45" fill={`url(#${uid}-body)`} />
      <ellipse cx="120" cy="181" rx="36" ry="29" fill={p.belly} />
      <ellipse cx="88" cy="208" rx="17" ry="9" fill={p.base} />
      <ellipse cx="152" cy="208" rx="17" ry="9" fill={p.base} />
      <ellipse cx="169" cy="139" rx="9" ry="12" fill={p.shade} />

      {bunny ? (
        // Long rabbit ears, so the drawing reads as a bunny and not a cat.
        <g>
          <ellipse cx="96" cy="34" rx="15" ry="32" fill={p.base} transform="rotate(-12 96 34)" />
          <ellipse cx="144" cy="34" rx="15" ry="32" fill={p.base} transform="rotate(12 144 34)" />
          <ellipse cx="96" cy="36" rx="7" ry="23" fill={p.inner} transform="rotate(-12 96 36)" />
          <ellipse cx="144" cy="36" rx="7" ry="23" fill={p.inner} transform="rotate(12 144 36)" />
        </g>
      ) : (
        <g>
          <path d="M71 62C60 42 55 23 63 20c8-3 25 15 38 30z" fill={p.base} />
          <path d="M169 62c11-20 16-39 8-42-8-3-25 15-38 30z" fill={p.base} />
          <path d="M72 55C66 41 63 31 67 29c4-2 14 10 22 20z" fill={p.inner} />
          <path d="M168 55c6-14 9-24 5-26-4-2-14 10-22 20z" fill={p.inner} />
        </g>
      )}

      <circle cx="120" cy="94" r="60" fill={p.base} />
      <path d="M85 78c3-8 9-13 17-15M155 78c-3-8-9-13-17-15" stroke={p.inner} strokeWidth="4" strokeLinecap="round" opacity="0.35" />
      <path d="M104 53c4-7 9-10 15-10M137 53c-4-7-9-10-15-10" stroke={p.accent} strokeWidth="4" strokeLinecap="round" opacity="0.35" />

      <ellipse cx="99" cy="113" rx="20" ry="15" fill={p.belly} />
      <ellipse cx="141" cy="113" rx="20" ry="15" fill={p.belly} />
      <ellipse cx="87" cy="119" rx="9" ry="5.5" fill={p.cheek} opacity="0.55" />
      <ellipse cx="153" cy="119" rx="9" ry="5.5" fill={p.cheek} opacity="0.55" />

      {closedEyes ? (
        <g>
          <path d="M84 92c6-7 14-7 20 0" stroke={p.line} strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M136 92c6-7 14-7 20 0" stroke={p.line} strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      ) : (
        <g className="character-blink">
          <ellipse cx="94" cy="91" rx="13" ry="16" fill="#FFFBF2" />
          <ellipse cx="146" cy="91" rx="13" ry="16" fill="#FFFBF2" />
          {thinking ? (
            <>
              <circle cx="96" cy="87" r="7" fill={p.iris} />
              <circle cx="144" cy="87" r="7" fill={p.iris} />
              <circle cx="98" cy="84" r="2.6" fill="#FFFBF2" />
              <circle cx="146" cy="84" r="2.6" fill="#FFFBF2" />
            </>
          ) : (
            <>
              <circle cx="95" cy="92" r="8.5" fill={p.iris} />
              <circle cx="145" cy="92" r="8.5" fill={p.iris} />
              <circle cx="98" cy="88" r="3" fill="#FFFBF2" />
              <circle cx="148" cy="88" r="3" fill="#FFFBF2" />
              <circle cx="92" cy="96" r="1.6" fill="#FFFBF2" opacity="0.8" />
              <circle cx="142" cy="96" r="1.6" fill="#FFFBF2" opacity="0.8" />
            </>
          )}
        </g>
      )}

      <path d="M120 104c-4 0-7 2-7 5 0 3 4 6 7 6s7-3 7-6c0-3-3-5-7-5z" fill={p.accent} />
      <path d="M120 114v4" stroke={p.line} strokeWidth="2.5" strokeLinecap="round" />
      <g className="mouth-closed">
        <path
          d={thinking ? 'M111 124c4 2 8 2 13 0' : 'M107 123c5 7 14 7 21 0'}
          stroke={p.line}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      {bunny && (
        <g className="mouth-closed">
          <rect x="114" y="125" width="5.5" height="7" rx="1.5" fill="#FFFBF2" stroke={p.line} strokeWidth="1.2" />
          <rect x="120" y="125" width="5.5" height="7" rx="1.5" fill="#FFFBF2" stroke={p.line} strokeWidth="1.2" />
        </g>
      )}
      <g className="mouth-open">
        <ellipse cx="119" cy="128" rx="10" ry="8" fill="#8A554B" />
        <ellipse cx="119" cy="132" rx="6" ry="4" fill="#EFA5A0" opacity="0.9" />
      </g>
      <path d="M85 112l-19-4M86 120l-20 3M154 112l19-4M153 120l20 3" stroke={p.line} strokeWidth="2" strokeLinecap="round" opacity="0.5" />

      <path d="M80 154c-15 5-23 17-19 30" fill="none" stroke={p.shade} strokeWidth="15" strokeLinecap="round" />
      <circle cx="60" cy="186" r="10" fill={p.base} />
      <g className={cn(wave && 'character-wave')} style={{ transformOrigin: '170px 160px' }}>
        <path d="M160 160c15-1 25-13 29-28" fill="none" stroke={p.shade} strokeWidth="15" strokeLinecap="round" />
        <circle cx="190" cy="127" r="11" fill={p.base} />
        <path d="M184 127h12M187 132h6" stroke={p.inner} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      </g>

      <path d="M120 143l-16 8 16 13 16-13z" fill={p.accessory} opacity="0.95" />
      <path d="M120 164l-4 8 4 7 4-7z" fill={p.accent} opacity="0.8" />
      <circle cx="180" cy="70" r="5" fill={p.accessory} />
      <path d="M180 64v12M174 70h12" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
    </g>
  )
}

/* ---------------------------------------------------------------- robot */

function Robot({ character, expression, wave, uid }) {
  const p = character.palette
  const calm = expression === 'calm'
  const thinking = expression === 'think'
  return (
    <g className="character-idle">
      <ellipse cx="120" cy="209" rx="62" ry="11" fill="#E8DECF" opacity="0.45" />
      <path d="M120 58V35" stroke={p.line} strokeWidth="4" strokeLinecap="round" />
      <circle cx="120" cy="29" r="8" fill={p.accessory} />
      <circle cx="120" cy="29" r="3.5" fill="#FFFBF2" opacity="0.8" />

      <rect x="58" y="126" width="124" height="76" rx="30" fill={`url(#${uid}-body)`} />
      <rect x="78" y="145" width="84" height="38" rx="16" fill={p.glow} opacity="0.55" />
      <path d="M120 155c6-8 18-2 15 7-2 6-10 10-15 14-5-4-13-8-15-14-3-9 9-15 15-7z" fill={p.inner} />
      <rect x="72" y="188" width="34" height="15" rx="7" fill={p.shade} />
      <rect x="134" y="188" width="34" height="15" rx="7" fill={p.shade} />
      <rect x="82" y="201" width="26" height="8" rx="4" fill={p.line} opacity="0.5" />
      <rect x="132" y="201" width="26" height="8" rx="4" fill={p.line} opacity="0.5" />

      <rect x="60" y="52" width="120" height="82" rx="28" fill={p.base} />
      <rect x="74" y="64" width="92" height="58" rx="20" fill={p.screen} />
      <circle cx="61" cy="91" r="9" fill={p.shade} />
      <circle cx="179" cy="91" r="9" fill={p.shade} />
      <circle cx="61" cy="91" r="3" fill={p.accessory} />
      <circle cx="179" cy="91" r="3" fill={p.accessory} />

      <g className="character-blink">
        {calm ? (
          <path d="M88 93c6-4 12-4 18 0M134 93c6-4 12-4 18 0" stroke={p.glow} strokeWidth="4" strokeLinecap="round" fill="none" />
        ) : (
          <>
            <rect x="87" y="82" width="19" height="21" rx="9" fill={p.glow} />
            <rect x="134" y="82" width="19" height="21" rx="9" fill={p.glow} />
            <circle cx={thinking ? 99 : 96.5} cy={thinking ? 88 : 92.5} r="4.2" fill={p.screen} />
            <circle cx={thinking ? 146 : 143.5} cy={thinking ? 88 : 92.5} r="4.2" fill={p.screen} />
            <circle cx={thinking ? 100 : 98} cy={thinking ? 87 : 90.5} r="1.3" fill="#FFFBF2" />
            <circle cx={thinking ? 147 : 145} cy={thinking ? 87 : 90.5} r="1.3" fill="#FFFBF2" />
          </>
        )}
      </g>

      <path
        d={thinking ? 'M108 112h24' : expression === 'encourage' ? 'M106 109c8 8 20 8 28 0' : 'M109 111c7 5 15 5 22 0'}
        stroke={p.glow}
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
        className="mouth-closed"
      />
      <g className="mouth-open">
        <rect x="108" y="105" width="24" height="13" rx="6" fill={p.glow} />
        <rect x="111" y="112" width="18" height="4" rx="2" fill={p.shade} />
      </g>

      <g className={cn(wave && 'character-wave')} style={{ transformOrigin: '166px 145px' }}>
        <path d="M169 148c15 0 24-11 27-25" fill="none" stroke={p.shade} strokeWidth="14" strokeLinecap="round" />
        <circle cx="196" cy="119" r="11" fill={p.base} />
        <circle cx="196" cy="119" r="4" fill={p.accessory} />
      </g>
      <path d="M72 152c-13 5-19 16-17 28" fill="none" stroke={p.shade} strokeWidth="14" strokeLinecap="round" />
      <circle cx="55" cy="184" r="10" fill={p.base} />

      <rect x="94" y="44" width="52" height="10" rx="5" fill={p.shade} />
      <circle cx="100" cy="38" r="2.5" fill={p.accent} />
      <circle cx="140" cy="38" r="2.5" fill={p.accent} />
      <g opacity="0.8">
        <circle cx="182" cy="60" r="3" fill={p.accessory} />
        <circle cx="190" cy="68" r="2" fill={p.accessory} />
      </g>
    </g>
  )
}

/* ----------------------------------------------------------------- dino */

function Dino({ character, expression, wave, uid }) {
  const p = character.palette
  const calm = expression === 'calm'
  const thinking = expression === 'think'
  return (
    <g className="character-idle">
      <path d="M171 176c27-1 38-23 25-37-6-7-15-8-21-4" fill="none" stroke={p.shade} strokeWidth="20" strokeLinecap="round" className="character-tail" />
      <ellipse cx="121" cy="209" rx="64" ry="11" fill="#E8DECF" opacity="0.45" />

      <path d="M78 152c-11 4-17 16-9 27 7 9 23 8 29-3z" fill={p.shade} />
      <path d="M163 152c11 4 17 16 9 27-7 9-23 8-29-3z" fill={p.shade} />
      <path d="M90 200h-24c-9 0-13-10-6-16l20-14zM150 200h24c9 0 13-10 6-16l-20-14z" fill={p.shade} />

      <path d="M78 177c0-31 19-50 43-50s43 19 43 50c0 22-18 33-43 33s-43-11-43-33z" fill={`url(#${uid}-body)`} />
      <ellipse cx="121" cy="182" rx="28" ry="25" fill={p.belly} />

      <path d="M67 150c-12-5-15-15-9-23 5-7 15-8 22-2z" fill={p.shade} />
      <path d="M175 139c9-8 20-8 24 0 4 7-2 16-13 17z" fill={p.shade} />

      <path d="M56 114l-9-19 20 6zM68 88l-3-19 18 10zM92 70l3-18 13 14z" fill={p.accent} opacity="0.85" />
      <circle cx="104" cy="74" r="4" fill={p.accent} opacity="0.35" />
      <circle cx="145" cy="92" r="5" fill={p.accent} opacity="0.3" />

      <path d="M85 89c0-27 16-43 38-43 21 0 36 14 36 38 0 19-10 27-31 32-19 4-43-1-43-27z" fill={p.base} />
      <path d="M87 94c-10-3-15-12-12-21 4-10 15-13 25-8 6 3 9 9 8 15z" fill={p.base} />
      <ellipse cx="117" cy="112" rx="37" ry="21" fill={p.belly} />
      <ellipse cx="96" cy="103" rx="2.6" ry="3.4" fill={p.line} opacity="0.65" />
      <ellipse cx="130" cy="104" rx="2.6" ry="3.4" fill={p.line} opacity="0.65" />
      <circle cx="86" cy="98" r="6" fill={p.cheek} opacity="0.45" />
      <circle cx="139" cy="99" r="6" fill={p.cheek} opacity="0.45" />

      <g className="character-blink">
        {calm ? (
          <path d="M99 71c6-5 13-5 19 0" stroke={p.line} strokeWidth="4" strokeLinecap="round" fill="none" />
        ) : (
          <>
            <ellipse cx="111" cy="71" rx="12" ry="14" fill="#FFFBF2" />
            <circle cx={thinking ? 114 : 112} cy={thinking ? 67 : 72} r="7.5" fill={p.iris} />
            <circle cx={thinking ? 116 : 114} cy={thinking ? 65 : 69} r="2.7" fill="#FFFBF2" />
            <path d="M100 53c5-4 12-4 16 0" stroke={p.line} strokeWidth="3.5" strokeLinecap="round" opacity="0.6" />
          </>
        )}
      </g>

      <path d="M142 58c6-3 12-2 16 3" stroke={p.shade} strokeWidth="5" strokeLinecap="round" />
      <g className="mouth-closed">
        <path
          d={thinking ? 'M102 125h14' : 'M98 121c9 8 20 8 28 0'}
          stroke={p.line}
          strokeWidth="3.4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <g className="mouth-open">
        <ellipse cx="112" cy="124" rx="13" ry="9" fill="#7A5548" />
        <ellipse cx="112" cy="128" rx="8" ry="4" fill="#EFA5A0" />
      </g>

      <g className={cn(wave && 'character-wave')} style={{ transformOrigin: '78px 152px' }}>
        <path d="M77 155c-6 13-14 20-26 24" fill="none" stroke={p.shade} strokeWidth="12" strokeLinecap="round" />
        <circle cx="46" cy="181" r="9" fill={p.base} />
      </g>
      <path d="M168 160c8 8 9 17 5 25" fill="none" stroke={p.shade} strokeWidth="12" strokeLinecap="round" />
      <circle cx="170" cy="189" r="8" fill={p.base} />

      <path d="M92 62c2-9 9-14 17-15" stroke={p.belly} strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      <circle cx="172" cy="53" r="3" fill={p.accent} opacity="0.7" />
      <circle cx="183" cy="62" r="2" fill={p.accent} opacity="0.5" />
    </g>
  )
}

/* ----------------------------------------------------------------- hero */

function Hero({ character, expression, wave, uid }) {
  const p = character.palette
  const skin = '#F2C9A5'
  const hair = '#5A4A42'
  const calm = expression === 'calm'
  const thinking = expression === 'think'
  return (
    <g className="character-idle">
      <path
        d="M83 143c-14 9-21 36-9 62 22 8 70 11 97-3 9-24 2-49-11-59z"
        fill={p.cape}
        className="character-cape"
      />
      <ellipse cx="120" cy="211" rx="63" ry="10" fill="#E8DECF" opacity="0.45" />

      <rect x="98" y="180" width="18" height="28" rx="8" fill={p.line} opacity="0.8" />
      <rect x="124" y="180" width="18" height="28" rx="8" fill={p.line} opacity="0.8" />
      <path d="M92 204h26c4 0 5 6 0 7H92c-6 0-6-7 0-7zM122 204h26c5 0 4 7 0 7h-26c-5 0-4-7 0-7z" fill={p.accessory} />

      <path d="M86 144c0-19 15-34 34-34s34 15 34 34v34c0 12-10 20-34 20s-34-8-34-20z" fill={`url(#${uid}-body)`} />
      <path d="M86 163h68v18H86z" fill={p.accessory} />
      <rect x="106" y="160" width="28" height="26" rx="6" fill={p.accent} />
      <path d="M120 166l3.6 7.4 8.4 1.2-6 5.8 1.4 8.2-7.4-3.9-7.4 3.9 1.4-8.2-6-5.8 8.4-1.2z" fill="#F6E4A4" />

      <path d="M85 150c-14 4-21 18-17 32" fill="none" stroke={p.base} strokeWidth="16" strokeLinecap="round" />
      <circle cx="66" cy="184" r="11" fill={skin} />

      <g className={cn(wave && 'character-wave')} style={{ transformOrigin: '157px 151px' }}>
        <path d="M160 151c16-2 25-14 28-28" fill="none" stroke={p.base} strokeWidth="16" strokeLinecap="round" />
        <circle cx="190" cy="120" r="11" fill={skin} />
      </g>

      <circle cx="120" cy="89" r="48" fill={skin} />
      <path d="M74 88c-3-29 16-49 46-49 26 0 45 16 46 40-13-3-22-10-29-20-8 13-24 21-46 23-7 1-12 3-17 6z" fill={hair} />
      <path d="M75 82c-9-4-11 6-5 10M164 78c8-3 10 5 5 9" fill="none" stroke={hair} strokeWidth="10" strokeLinecap="round" />
      <circle cx="88" cy="104" r="6" fill={p.cheek} opacity="0.45" />
      <circle cx="152" cy="104" r="6" fill={p.cheek} opacity="0.45" />

      <path d="M80 82c8-8 23-9 33-2l-2 20H80zM160 82c-8-8-23-9-33-2l2 20h31z" fill={p.mask} />
      <path d="M84 81c7-4 17-3 23 2l-2 14c-7 1-15 0-21-3zM156 81c-7-4-17-3-23 2l2 14c7 1 15 0 21-3z" fill="#FFFBF2" opacity="0.95" />

      <g className="character-blink">
        {calm ? (
          <path d="M91 90c6-5 12-5 18 0M131 90c6-5 12-5 18 0" stroke={p.iris} strokeWidth="3.4" strokeLinecap="round" fill="none" />
        ) : (
          <>
            <circle cx={thinking ? 103 : 100} cy={thinking ? 86 : 90} r="5" fill={p.iris} />
            <circle cx={thinking ? 139 : 136} cy={thinking ? 86 : 90} r="5" fill={p.iris} />
            <circle cx={thinking ? 105 : 102} cy={thinking ? 84 : 88} r="1.6" fill="#FFFBF2" />
            <circle cx={thinking ? 141 : 138} cy={thinking ? 84 : 88} r="1.6" fill="#FFFBF2" />
          </>
        )}
      </g>
      <path d="M120 91v8" stroke="#D9A77D" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path d="M120 108c-2-4-5-6-8-6" stroke={p.line} strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.5" />

      <g className="mouth-closed">
        <path
          d={thinking ? 'M109 113c4 1 8 1 12 0' : 'M104 112c7 8 17 8 24 0'}
          stroke={p.line}
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <g className="mouth-open">
        <ellipse cx="116" cy="116" rx="10" ry="7.5" fill="#83534B" />
        <ellipse cx="116" cy="120" rx="6" ry="3.2" fill="#EFA5A0" />
      </g>

      <path d="M67 60c-20 3-27 22-18 34 5-4 7-11 9-19z" fill={p.cape} opacity="0.85" />
      <circle cx="180" cy="58" r="4" fill={p.accessory} />
      <path d="M176 54l4 8 4-8" fill={p.accent} opacity="0.7" />
    </g>
  )
}

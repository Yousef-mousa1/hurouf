import { useId } from 'react'
import { cn } from '../../lib/utils'

/**
 * Original, hand-drawn SVG illustrations. No external assets and no emoji:
 * illustrations stay consistent across fonts and devices.
 */
const SCENES = {
  duck: { bg: '#E3EFF3', blob: '#C9E1EE', accent: '#6E9FB8' },
  apple: { bg: '#F8EBE1', blob: '#F8D9B8', accent: '#C86F5C' },
  bee: { bg: '#FAF2D8', blob: '#F6E4A4', accent: '#C4A04A' },
  honey: { bg: '#F9EED6', blob: '#F6E4A4', accent: '#C9893F' },
  tree: { bg: '#EAF3E2', blob: '#D5E8CB', accent: '#6D9E78' },
  moon: { bg: '#EEEAF5', blob: '#DED0EC', accent: '#8D77A6' },
  water: { bg: '#E4F1F6', blob: '#C9E1EE', accent: '#6E9FB8' },
  door: { bg: '#F7EDE1', blob: '#F8D9B8', accent: '#C98A5B' },
  crown: { bg: '#FAF2DA', blob: '#F6E4A4', accent: '#C4A04A' },
  flower: { bg: '#F9EBEF', blob: '#F6E3DE', accent: '#C86F5C' },
  sun: { bg: '#FBF3DA', blob: '#F6E4A4', accent: '#C4A04A' },
  book: { bg: '#F1EDF7', blob: '#DED0EC', accent: '#8D77A6' },
  fish: { bg: '#E4F1F6', blob: '#C9E1EE', accent: '#C86F5C' },
  house: { bg: '#F8EFE4', blob: '#F8D9B8', accent: '#C98A5B' },
  star: { bg: '#FAF2DA', blob: '#F6E4A4', accent: '#C4A04A' },
  cat: { bg: '#F8ECE0', blob: '#F8D9B8', accent: '#C98A5B' },
  balloon: { bg: '#F3EEF8', blob: '#DED0EC', accent: '#8D77A6' },
  cloud: { bg: '#E9F1F5', blob: '#C9E1EE', accent: '#6E9FB8' },
}

export default function Illustration({ name = 'star', className, rounded = 'rounded-[1.7rem]', muted = false }) {
  const scene = SCENES[name] || SCENES.star
  const clipId = useId().replace(/:/g, '')
  return (
    <div
      aria-hidden="true"
      className={cn('relative flex items-center justify-center overflow-hidden', rounded, className)}
      style={{ backgroundColor: scene.bg }}
    >
      <div
        className="absolute -left-6 -top-7 h-24 w-24 rounded-full opacity-70"
        style={{ backgroundColor: scene.blob }}
      />
      <div
        className="absolute -bottom-8 -right-6 h-20 w-20 rounded-full opacity-50"
        style={{ backgroundColor: scene.blob }}
      />
      <span
        className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full opacity-70"
        style={{ backgroundColor: scene.accent }}
      />
      <span
        className="absolute right-7 top-5 h-1.5 w-1.5 rounded-full opacity-50"
        style={{ backgroundColor: scene.accent }}
      />
      <svg
        viewBox="0 0 120 120"
        className={cn('relative z-10 h-[86%] w-[86%]', muted && 'opacity-80')}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id={clipId}>
            <ellipse cx="62" cy="67" rx="25" ry="19" transform="rotate(-12 62 67)" />
          </clipPath>
        </defs>
        {name === 'duck' && <Duck />}
        {name === 'apple' && <Apple />}
        {name === 'bee' && <Bee clipId={clipId} />}
        {name === 'honey' && <Honey />}
        {name === 'tree' && <Tree />}
        {name === 'moon' && <Moon />}
        {name === 'water' && <Water />}
        {name === 'door' && <Door />}
        {name === 'crown' && <Crown />}
        {name === 'flower' && <Flower />}
        {name === 'sun' && <Sun />}
        {name === 'book' && <Book />}
        {name === 'fish' && <Fish />}
        {name === 'house' && <House />}
        {name === 'cat' && <CatFace />}
        {name === 'balloon' && <Balloon />}
        {name === 'cloud' && <Cloud />}
        {(!name || name === 'star') && <StarArt />}
      </svg>
    </div>
  )
}

const Duck = () => (
  <g>
    <path d="M22 88c8-5 18-5 26 0s18 5 26 0 18-5 26 0" stroke="#8DBACD" strokeWidth="3" strokeLinecap="round" />
    <path d="M30 97c8-5 18-5 26 0s18 5 26 0 18-5 26 0" stroke="#BFDCEA" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="59" cy="77" rx="31" ry="20" fill="#F3DE9B" />
    <path d="M34 75c4-10 16-14 26-9 3 13-9 21-22 18z" fill="#E9CD7E" />
    <circle cx="74" cy="47" r="18" fill="#F6E4A4" />
    <path d="M90 47c8-2 12 2 13 5-2 4-8 6-14 4z" fill="#E8A47F" />
    <circle cx="80" cy="43" r="2.7" fill="#4F5F57" />
    <circle cx="81" cy="42" r="1" fill="#FFFBF2" />
    <path d="M70 30c2-4 6-5 9-3" stroke="#E9CD7E" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="66" cy="56" r="4.5" fill="#EFA798" opacity="0.55" />
    <path d="M51 61c6-4 11-4 16 0" stroke="#D9B85B" strokeWidth="2.4" strokeLinecap="round" />
  </g>
)

const Apple = () => (
  <g>
    <path d="M60 34c-2-8 2-15 9-18 2 7-2 14-9 18z" fill="#6D9E78" />
    <path d="M60 36c0-6 1-11 4-15" stroke="#8A6A4F" strokeWidth="4" strokeLinecap="round" />
    <path
      d="M60 35c10-8 30-3 32 17 2 22-14 40-31 40S28 75 30 53c1-14 11-20 21-18 3-1 5-1 9 0z"
      fill="#E99A87"
    />
    <path d="M45 54c2-8 9-13 17-14" stroke="#F6C1B1" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
    <ellipse cx="51" cy="39" rx="7" ry="5" fill="#F6C1B1" opacity="0.6" />
    <path d="M57 76c4-3 8-3 12 0" stroke="#B56554" strokeWidth="3" strokeLinecap="round" />
  </g>
)

const Bee = ({ clipId }) => (
  <g>
    <path d="M46 72c-8-14 4-28 16-20-1 11-8 18-16 20z" fill="#DCEFF5" opacity="0.95" />
    <path d="M74 66c4-16 20-20 26-10 4 11-8 21-26 10z" fill="#DCEFF5" opacity="0.85" />
    <path d="M48 38c-4-7-2-12 3-14M82 35c5-6 4-12 0-15" stroke="#6B5B3E" strokeWidth="3" strokeLinecap="round" />
    <circle cx="50" cy="24" r="3" fill="#C4A04A" />
    <circle cx="84" cy="20" r="3" fill="#C4A04A" />
    <ellipse cx="62" cy="67" rx="26" ry="20" transform="rotate(-12 62 67)" fill="#F6E4A4" />
    <g clipPath={`url(#${clipId})`}>
      <path d="M45 49c8 20 20 28 38 25v-10c-14 1-24-6-30-19z" fill="#5D5744" />
      <path d="M50 66c10 14 20 18 32 15v-9c-12 1-20-3-25-12z" fill="#5D5744" />
      <path d="M63 82c10 2 18 0 24-4v-8c-9 4-16 5-24 3z" fill="#5D5744" opacity="0.8" />
    </g>
    <circle cx="72" cy="59" r="2.6" fill="#FFFBF2" />
    <circle cx="72" cy="59" r="1.3" fill="#4F4A3B" />
    <circle cx="56" cy="55" r="2.6" fill="#FFFBF2" />
    <circle cx="56" cy="55" r="1.3" fill="#4F4A3B" />
    <path d="M57 71c4 4 9 4 13 0" stroke="#8B7643" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="61" cy="65" r="4" fill="#EFA798" opacity="0.5" />
    <path d="M31 78l-7 5M92 77l7 6" stroke="#C4A04A" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
  </g>
)

const Honey = () => (
  <g>
    <path d="M36 66h48v26c0 8-6 14-14 14H50c-8 0-14-6-14-14z" fill="#EBB765" />
    <path d="M36 66h48v10H36z" fill="#F6D48F" />
    <path d="M41 48h38l-3 18H44z" fill="#F6E4A4" />
    <rect x="38" y="40" width="44" height="10" rx="5" fill="#C9893F" />
    <path d="M52 86c4-6 12-6 16 0 3 5-2 11-8 11s-11-6-8-11z" fill="#FFF6DC" />
    <path d="M57 82l3-6 3 6" stroke="#C9893F" strokeWidth="2" strokeLinecap="round" />
    <path d="M83 63c6 1 8 5 5 9" stroke="#EBB765" strokeWidth="4" strokeLinecap="round" />
    <path d="M31 32l5-8M92 38l8-3M37 24l-1 7" stroke="#C4A04A" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
    <path d="M30 106h58" stroke="#DFC58F" strokeWidth="3" strokeLinecap="round" />
  </g>
)

const Tree = () => (
  <g>
    <path d="M57 72c-2 14-4 24-8 33h24c-5-9-7-19-8-33z" fill="#A97B56" />
    <path d="M60 94c-8-4-14-2-20 4M61 103c8-5 15-3 20 3" stroke="#8B664A" strokeWidth="4" strokeLinecap="round" />
    <circle cx="43" cy="52" r="22" fill="#9AC48E" />
    <circle cx="76" cy="48" r="25" fill="#86B77B" />
    <circle cx="62" cy="31" r="19" fill="#AAD1A0" />
    <circle cx="53" cy="45" r="19" fill="#B9DAAE" />
    <circle cx="38" cy="78" r="10" fill="#B9DAAE" />
    <circle cx="87" cy="74" r="11" fill="#9AC48E" />
    <circle cx="44" cy="45" r="3.2" fill="#E99A87" />
    <circle cx="80" cy="56" r="3.2" fill="#E99A87" />
    <circle cx="66" cy="36" r="3.2" fill="#E99A87" />
    <path d="M31 106h60" stroke="#C9B79C" strokeWidth="3" strokeLinecap="round" />
  </g>
)

const Moon = () => (
  <g>
    <path
      d="M78 23a38 38 0 1 0 18 67A34 34 0 0 1 78 23z"
      fill="#F6E4A4"
    />
    <circle cx="78" cy="41" r="14" fill="#EFD586" opacity="0.45" />
    <circle cx="88" cy="72" r="6" fill="#EFD586" opacity="0.4" />
    <path d="M37 30l2.5 6 6 2.5-6 2.5L37 47l-2.5-6-6-2.5 6-2.5z" fill="#C4A04A" />
    <path d="M92 84l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#C4A04A" opacity="0.8" />
    <circle cx="29" cy="76" r="2.2" fill="#C4A04A" opacity="0.6" />
  </g>
)

const Water = () => (
  <g>
    <path d="M22 58c10-8 22-8 32 0s22 8 32 0 20-7 26-1" stroke="#8DBACD" strokeWidth="5" strokeLinecap="round" />
    <path d="M22 72c10-8 22-8 32 0s22 8 32 0 20-7 26-1" stroke="#6E9FB8" strokeWidth="5" strokeLinecap="round" />
    <path d="M22 86c10-8 22-8 32 0s22 8 32 0 20-7 26-1" stroke="#BFDCEA" strokeWidth="5" strokeLinecap="round" />
    <path d="M60 20c6 8 12 16 12 23a12 12 0 0 1-24 0c0-7 6-15 12-23z" fill="#C9E1EE" />
    <path d="M56 40c0-4 2-8 4-11" stroke="#FFFBF2" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
    <circle cx="90" cy="33" r="4" fill="#C9E1EE" opacity="0.8" />
    <circle cx="32" cy="30" r="2.6" fill="#C9E1EE" opacity="0.7" />
  </g>
)

const Door = () => (
  <g>
    <rect x="34" y="31" width="52" height="76" rx="8" fill="#E9C49D" />
    <path d="M34 47c0-16 8-24 26-24s26 8 26 24v60H34z" fill="#C98A5B" />
    <path d="M44 50c0-11 6-17 16-17s16 6 16 17v51H44z" fill="#D9A474" />
    <rect x="50" y="43" width="20" height="26" rx="5" fill="#E9C49D" opacity="0.65" />
    <rect x="50" y="76" width="20" height="20" rx="5" fill="#E9C49D" opacity="0.65" />
    <circle cx="71" cy="70" r="3.4" fill="#F6E4A4" />
    <path d="M24 107h72" stroke="#C9B79C" strokeWidth="5" strokeLinecap="round" />
    <path d="M88 32v44" stroke="#B77D52" strokeWidth="2" opacity="0.4" />
  </g>
)

const Crown = () => (
  <g>
    <path d="M29 76l4-42 22 18 17-27 17 27 22-18 4 42z" fill="#F6E4A4" />
    <path d="M28 76h64l-4 14c-17 5-39 5-56 0z" fill="#EDCB6F" />
    <circle cx="33" cy="33" r="4" fill="#E99A87" />
    <circle cx="60" cy="23" r="4.5" fill="#9AC48E" />
    <circle cx="88" cy="33" r="4" fill="#8DBACD" />
    <circle cx="48" cy="84" r="4" fill="#E99A87" />
    <circle cx="78" cy="84" r="4" fill="#8DBACD" />
    <circle cx="63" cy="84" r="4" fill="#9AC48E" />
    <path d="M31 68h57" stroke="#C4A04A" strokeWidth="2" opacity="0.5" />
    <path d="M36 99c7 3 15 4 24 4s17-1 24-4" stroke="#C4A04A" strokeWidth="2" opacity="0.4" />
  </g>
)

const Flower = () => (
  <g>
    <path d="M60 62v44" stroke="#6D9E78" strokeWidth="5" strokeLinecap="round" />
    <path d="M59 80c-9-7-17-6-23 1 5 8 14 10 23 4z" fill="#9AC48E" />
    <path d="M61 90c9-7 17-6 23 1-5 8-14 10-23 4z" fill="#AAD1A0" />
    <g>
      <ellipse cx="60" cy="29" rx="11" ry="15" fill="#F3B7A4" />
      <ellipse cx="60" cy="61" rx="11" ry="15" fill="#F3B7A4" />
      <ellipse cx="29" cy="45" rx="15" ry="11" fill="#EFA798" />
      <ellipse cx="91" cy="45" rx="15" ry="11" fill="#EFA798" />
      <ellipse cx="38" cy="25" rx="12" ry="12" fill="#F6C1B1" />
      <ellipse cx="82" cy="25" rx="12" ry="12" fill="#F6C1B1" />
      <ellipse cx="38" cy="66" rx="12" ry="12" fill="#F6C1B1" />
      <ellipse cx="82" cy="66" rx="12" ry="12" fill="#F6C1B1" />
    </g>
    <circle cx="60" cy="45" r="14" fill="#F6E4A4" />
    <circle cx="55" cy="43" r="1.8" fill="#8B7643" />
    <circle cx="65" cy="43" r="1.8" fill="#8B7643" />
    <path d="M56 49c3 2 5 2 8 0" stroke="#8B7643" strokeWidth="2" strokeLinecap="round" />
  </g>
)

const Sun = () => (
  <g>
    <g stroke="#EDCB6F" strokeWidth="4.5" strokeLinecap="round">
      <path d="M60 13v10M60 97v10M13 60h10M97 60h10M27 27l7 7M86 86l7 7M93 27l-7 7M34 86l-7 7" />
    </g>
    <circle cx="60" cy="60" r="29" fill="#F6E4A4" />
    <circle cx="51" cy="57" r="2.6" fill="#7C6838" />
    <circle cx="69" cy="57" r="2.6" fill="#7C6838" />
    <path d="M52 67c5 6 11 6 16 0" stroke="#B99A4F" strokeWidth="3" strokeLinecap="round" />
    <circle cx="45" cy="66" r="4.5" fill="#EFA798" opacity="0.55" />
    <circle cx="75" cy="66" r="4.5" fill="#EFA798" opacity="0.55" />
  </g>
)

const Book = () => (
  <g>
    <path d="M57 37c-10-6-24-7-33-4v54c9-3 23-2 33 4z" fill="#E9E1F3" />
    <path d="M63 37c10-6 24-7 33-4v54c-9-3-23-2-33 4z" fill="#F1ECF7" />
    <path d="M60 40v51" stroke="#B7A6C9" strokeWidth="3" strokeLinecap="round" />
    <path d="M33 49c7 0 14 2 18 5M33 61c7 0 14 2 18 5M33 73c7 0 14 2 18 5" stroke="#B7A6C9" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M69 54c5-3 12-4 18-3M69 66c5-3 12-4 18-3" stroke="#B7A6C9" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M86 36v18l-6-5-6 5V36" fill="#EFA798" />
    <path d="M30 94c16-5 44-5 60 0v7c-16-5-44-5-60 0z" fill="#DED0EC" />
  </g>
)

const Fish = () => (
  <g>
    <path d="M34 59c-9-10-15-7-17-3 4 8 10 12 17 7z" fill="#EFA798" />
    <ellipse cx="66" cy="61" rx="31" ry="21" fill="#F3B7A4" />
    <path d="M66 40c8-8 19-6 21 3-7 4-14 4-21 0z" fill="#EFA798" />
    <circle cx="82" cy="55" r="3" fill="#4F5F57" />
    <circle cx="83" cy="54" r="1.2" fill="#FFFBF2" />
    <path d="M56 62c6 5 12 5 18 0" stroke="#C86F5C" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M50 44c5-4 12-4 17-1" stroke="#FFF6DC" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
    <circle cx="98" cy="35" r="4" fill="#C9E1EE" />
    <circle cx="104" cy="24" r="2.6" fill="#C9E1EE" opacity="0.8" />
    <path d="M20 82c10-5 18-5 26 0s18 5 26 0" stroke="#BFDCEA" strokeWidth="3" strokeLinecap="round" />
    <path d="M32 93c9-4 17-4 24 0s17 4 24 0" stroke="#DDEBF3" strokeWidth="3" strokeLinecap="round" />
  </g>
)

const House = () => (
  <g>
    <path d="M25 57L60 25l35 32v45H25z" fill="#FBEEDD" />
    <path d="M20 57l40-36 40 36" stroke="#C98A5B" strokeWidth="8" strokeLinecap="round" />
    <rect x="49" y="70" width="22" height="32" rx="4" fill="#C98A5B" />
    <circle cx="66" cy="87" r="2.4" fill="#F6E4A4" />
    <rect x="31" y="70" width="12" height="13" rx="3" fill="#C9E1EE" />
    <rect x="77" y="70" width="12" height="13" rx="3" fill="#C9E1EE" />
    <path d="M37 76h2M83 76h2" stroke="#8DBACD" strokeWidth="3" strokeLinecap="round" />
    <path d="M74 38v-9h8v16" fill="#C98A5B" />
    <path d="M18 102h84" stroke="#C9B79C" strokeWidth="4" strokeLinecap="round" />
  </g>
)

const CatFace = () => (
  <g>
    <path d="M38 44L31 20c-1-4 3-7 6-5l21 16zM82 44l7-24c1-4-3-7-6-5L62 31z" fill="#F5D3AD" />
    <path d="M38 40l-4-15c-1-2 1-4 3-3l13 10zM82 40l4-15c1-2-1-4-3-3L70 32z" fill="#F3B7A4" />
    <circle cx="60" cy="60" r="34" fill="#F5D3AD" />
    <ellipse cx="48" cy="64" rx="3" ry="4" fill="#4F5F57" />
    <ellipse cx="72" cy="64" rx="3" ry="4" fill="#4F5F57" />
    <path d="M54 55c2-3 5-3 7 0M60 55c2-3 5-3 7 0" stroke="#7A5A43" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    <path d="M60 68l-5 4h10z" fill="#E8A47F" />
    <path d="M60 72v3M60 75c-3 4-7 3-9 0M60 75c3 4 7 3 9 0" stroke="#7A5A43" strokeWidth="2" strokeLinecap="round" />
    <path d="M27 64l-12-3M27 71l-12 2M93 64l12-3M93 71l12 2" stroke="#C9B79C" strokeWidth="2" strokeLinecap="round" />
    <circle cx="41" cy="75" r="5.5" fill="#EFA798" opacity="0.5" />
    <circle cx="79" cy="75" r="5.5" fill="#EFA798" opacity="0.5" />
    <path d="M55 32c3-3 7-3 10 0M60 29v6" stroke="#D08A5D" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
  </g>
)

const Balloon = () => (
  <g>
    <path d="M60 74c-2 10 6 13 3 22" stroke="#B7A6C9" strokeWidth="2" strokeLinecap="round" />
    <path d="M60 70c-19 0-29-15-29-30 0-16 13-28 29-28s29 12 29 28c0 15-10 30-29 30z" fill="#DED0EC" />
    <path d="M48 55l-2 6 6 2 2-6z" fill="#B7A6C9" />
    <path d="M52 29c6-5 14-6 20-3" stroke="#F1EAF7" strokeWidth="4" strokeLinecap="round" />
    <circle cx="89" cy="88" r="2.4" fill="#C9E1EE" />
    <circle cx="37" cy="86" r="3.2" fill="#F6E4A4" />
    <path d="M45 92l2 4M85 98l1.5 3" stroke="#DED0EC" strokeWidth="2.4" strokeLinecap="round" />
  </g>
)

const Cloud = () => (
  <g>
    <path d="M33 74c-10 0-17-7-17-16s8-16 17-15c2-13 13-22 26-22 12 0 22 7 25 18 10-2 18 5 18 14 0 10-8 17-18 17z" fill="#E9F1F5" />
    <path d="M60 96c0-5 4-9 9-9s9 4 9 9" stroke="#8DBACD" strokeWidth="2.6" strokeLinecap="round" />
    <ellipse cx="61" cy="76" rx="3.4" ry="5" fill="#6E9FB8" opacity="0.75" />
    <ellipse cx="80" cy="76" rx="3.4" ry="5" fill="#6E9FB8" opacity="0.75" />
    <circle cx="48" cy="71" r="4" fill="#EFA798" opacity="0.45" />
    <circle cx="91" cy="71" r="4" fill="#EFA798" opacity="0.45" />
    <path d="M36 90l-3 7M52 93l-3 7M70 93l-3 7M86 90l-3 7" stroke="#8DBACD" strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
  </g>
)

const StarArt = () => (
  <g>
    <path
      d="M60 16l11.8 24.2L98 44.5 78 64l4.7 26.3L60 77.8 37.3 90.3 42 64 22 44.5l26.2-4.3z"
      fill="#F6E4A4"
      stroke="#EDCB6F"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <circle cx="51" cy="56" r="2.8" fill="#7C6838" />
    <circle cx="69" cy="56" r="2.8" fill="#7C6838" />
    <path d="M53 65c4 4 10 4 14 0" stroke="#B99A4F" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="44" cy="63" r="4" fill="#EFA798" opacity="0.55" />
    <circle cx="76" cy="63" r="4" fill="#EFA798" opacity="0.55" />
  </g>
)

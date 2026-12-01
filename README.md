# حروف — Hurouf

An Arabic-first, tablet-first learning prototype for children (5–12) with dyslexia and ADHD.
A calm animated tutor speaks, models, and coaches through six short lesson stages — with no
"wrong" messages, huge touch targets, and an adult dashboard that explains every agent decision.

> Prototype status: all AI, speech, PDF parsing, illustrations, and camera signals are **mocked
> locally**. Every mock lives behind a service function so it can be swapped for a real provider
> without touching the UI.

**Live demo:** https://hurouf-psi.vercel.app — **Repository:** https://github.com/Yousef-mousa1/hurouf

---

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production bundle in dist/
npm run preview   # preview the production build
```

Requirements: Node 18+, a modern browser. The UI is RTL Arabic and designed for tablets in
landscape, but it adapts down to phones and up to desktop.

Optional `.env.local`:

```bash
VITE_API_BASE_URL=http://localhost:8000
```

When set, `SERVICE_CONFIG.useMock` becomes `false`; the mock services stay intact as fallbacks.

---

## What is in the prototype

### Child journey
1. **Onboarding** — pick a tutor character, pastel theme, text size, and reading mode.
2. **Home / journey map** — one big "next lesson" card, visual path, upload entry, calm break.
3. **Upload** — drop a PDF (or try the demo file); a mock analyzer streams progress and returns a
   plan: illustrations, slow audio, simplified sentences, syllable splits.
4. **Lesson** — six reusable stages plus three letter games.
5. **Break** — breathing pacer and a tap-the-clouds mini activity.
6. **Parent / teacher dashboard** — progress, learner profile, Perception summary, agent contract,
   filterable decision log, privacy switches, reset.

### The six lesson stages
| Stage | Interaction | Dyslexia support |
| --- | --- | --- |
| Phonological awareness | Tap each syllable to hear it | Colored syllable blocks, slow replay |
| Phonics + tracing | Hear the letter, trace it with a finger | Enlarged confusable dots (ب ت ث), dotted guide |
| Decoding / blending | Play the syllable merge animation | Highlight follows the voice, syllable colors |
| Spelling tiles | Build the word from tiles | Tap-to-place fallback (no drag required) |
| Fluency karaoke | Read along, word-by-word highlight | Modes: normal / one word / one line / no text |
| Comprehension | Pick the picture that answers the question | Illustration-first answers |

Letter games: **Dots game** (1/2/3 dots), **similar-letter pairs** (ج ح خ، د ذ، ر ز، ع غ),
**odd letter out**. Static lessons are always open so a demo can jump anywhere.

### ADHD support
- Visual 5–10 minute calm timer per session (`CalmTimer`) with a break prompt.
- One task per screen, progress dots, instant non-judgmental feedback.
- Idle detection, repeated-mistake adaptation (after two slips: simplify; after three: hint).
- Freeze-motion toggle (stops character idle, transitions, and decorative motion globally).
- Optional soft sounds only; every control can be muted.

### Zero-text child UI
Outside lessons and the adult area, the child surface is icon/illustration-first:
- buttons are icon-only with `aria-label` and spoken labels on hover/focus/tap,
- the tutor's speech bubble shows **icons**, with the sentence in screen-reader-only text,
- reading text only appears in the lesson content, and the "no text" reading mode removes it,
- the parent area is the only place with dense text.

---

## Architecture

```
src/
  App.jsx                 screen routing, theme aura, global settings + parent gate
  context/AppContext.jsx  single source of truth: settings, progress, decisions,
                          perception, speech/bubble, simulation, device toggles
  screens/                Onboarding, Home, Upload, Lesson, Break, Dashboard
  components/
    art/                  original SVG characters, illustrations, confusable dots
    stages/               six lesson stages, tracing canvas, help card, dots game
    games/                pair game, odd-letter game
    ui/                   IconButton, SpeechBubble, CharacterStage, CalmTimer,
                          Progress, TopBar, SettingsSheet
    voice/                VoiceAssistant (always-available big mic)
    perception/           CameraMonitor (visible indicator), ParentGate
    dashboard/            SimulatePanel
  data/                   characters, themes, lessons, letters, seed data
  hooks/                  useLocalStorage, useIdle
  lib/                    cn/delay/clamp helpers, WebAudio sfx
  services/               all mock integrations (see below)
  index.css               design tokens, animations, freeze-motion, reading text
```

**State** is persisted in `localStorage` (`hurouf:settings`, `hurouf:progress`,
`hurouf:decisions`, `hurouf:analysis`, `hurouf:perception`). Reset from the dashboard clears it
and reseeds the demo.

### Agent model (mocked, but explicit)
Each agent writes a human-readable entry to the shared decision log, which is visible in the
dashboard:

| Agent | Responsibility |
| --- | --- |
| `analyzer` | Reads the PDF, proposes illustrations, audio, simplification |
| `profiler` | Tracks confusable letters and repeated slips |
| `planner` | Chooses the next lesson and adjusts difficulty |
| `adapter` | Splits syllables, simplifies sentences, adds media |
| `tutor` | Re-explains calmly; never says "wrong" |
| `wellbeing` | Detects fatigue/distress and suggests a break |
| `perception` | Interprets voice requests and on-device attention estimates |

The **Perception Agent** summary is produced by `summarizeSignals(perception)` and consumed by the
planner/dashboard, so simulated or real signals visibly change the plan and the log.

---

## Services: mock → real

All integrations are plain functions. Swap the body, keep the signature.

| Service | File | Mock today | Real replacement |
| --- | --- | --- | --- |
| `tts.speak(text, { rate, pitch, lang, muted })` | `services/tts.js` | Browser `SpeechSynthesis` + timed fallback | Arabic neural TTS (Azure `ar-SA-ZariyahNeural`, ElevenLabs, Google) |
| `speechToText({ expected, lang })` | `services/stt.js` | Timed mock transcript | Whisper / Azure STT / on-device Web Speech |
| `generateImage(prompt)` | `services/generateImage.js` | Local SVG illustration key | Image-generation API or curated asset CDN |
| `splitSyllables(word)` | `services/splitSyllables.js` | Rule-based Arabic splitter | Same rules server-side, or a validated dictionary |
| `simplifyText(text, level)` | `services/simplifyText.js` | Sentence splitting + word swaps | LLM with a constrained child-safe prompt |
| `analyzePdf(file, onProgress)` | `services/contentAnalyzer.js` | Staged mock pipeline | PDF text extraction + LLM planner |
| `plan({ profile, signals, lesson })` | `services/planner.js` | Deterministic plan | Policy + LLM, same return shape |
| `evaluateWellbeing(...)` | `services/wellbeing.js` | Heuristics | Real session telemetry |
| `listenForCommand({ mockCommand })` | `services/perception.js` | Intent matching over mock transcripts | Real STT + intent classifier |
| `assessPronunciation({ words, transcript })` | `services/perception.js` | Per-word status from transcript | Forced alignment / phoneme scoring |
| `estimateAttention(...)` | `services/perception.js` | Simulated metrics | On-device face/pose model |

### Recipe: real TTS

```js
// services/tts.js
export async function speak(text, { rate = 0.85, pitch = 1, muted = false } = {}) {
  if (muted) return 'ended'
  const res = await apiPost('/tts', { text, rate, pitch, voice: 'ar-SA-ZariyahNeural' })
  const audio = new Audio(res.url)
  await audio.play()
  return new Promise((resolve) => {
    audio.onended = () => resolve('ended')
    audio.onerror = () => resolve('unsupported')
  })
}
```

### Recipe: real STT + pronunciation

```js
// services/stt.js
export async function speechToText({ lang = 'ar-SA' } = {}) {
  const audio = await recordShortClip()          // your recorder
  const form = new FormData()
  form.append('file', audio)
  form.append('language', lang)
  const res = await fetch(`${SERVICE_CONFIG.apiBaseUrl}/stt`, { method: 'POST', body: form })
  const data = await res.json()
  return { text: data.text, confidence: data.confidence, mock: false }
}
```

For pronunciation scoring, send the target words and the transcript to a forced-alignment
endpoint and return the same shape `assessPronunciation` already returns:
`{ score, results: [{ word, status: 'clear' | 'almost' }], flagged, hint, feedbackIcons }`.
The UI colors and icons already consume that shape.

### Recipe: real PDF analysis

Keep `analyzePdf(file, onProgress)` async and call `onProgress(percent, { label })` while working.
Return:

```js
{
  fileName, pages, words, lessonId,
  plan: [
    { type: 'image',    title, reason, illustration },
    { type: 'audio',    title, reason },
    { type: 'simplify', title, reason, before, after },
    { type: 'syllables',title, reason, words: [{ word, parts }] },
  ],
  lesson: { /* same shape as data/lessons.js */ },
}
```

The upload screen and dashboard render whatever plan items you return.

---

## Perception layer & privacy

- **Microphone is always one big tap away.** Commands: "لم أفهم" (confused), "أعد" (repeat),
  "ببطء" (slower), "اشرح بالصورة" (explain differently). The tutor responds with a different
  method: syllables, a picture, or slower audio.
- **Pronunciation feedback is never "wrong".** Words are marked *clear* (check icon) or *almost*
  (ear icon + "نسمعها معاً"). No red X, no score shown to the child.
- **Camera is parent-gated and simulated.** When enabled, a visible "on device" indicator appears
  in the child UI. The prototype opens no real camera; the dashboard shows mocked attention,
  frustration, and reading-position metrics.
- **No storage or upload of audio/video** in the mock. The UI says so in the parent area and in the
  camera/voice panels.
- **Parent switches**: microphone and camera can be turned off independently. Turning them off
  removes their indicators and disables the related actions immediately.
- **Simulate child state** (adults only): focused / distracted / frustrated / confused. The
  Perception Agent summary changes, the Planner adjusts the session, and a decision is logged.
  This is the fastest way to demo adaptive behavior.
- **Parent gate** is press-and-hold, not a PIN, so a child tapping around does not enter the adult
  area.

Real implementation notes: run face/pose and speech models on-device (e.g. MediaPipe / WebGPU),
keep frames in memory only, send only aggregate scores if anything leaves the device, and make
every signal auditable in the log.

---

## Extending

### Add a tutor character

Edit `src/data/characters.js`: give the character a name, palette, `voice: { rate, pitch, lang }`,
personality lines, and a `kind` used by `src/components/art/Character.jsx`. No other file needs to
change; onboarding, header, settings, speech bubbles, and dashboard pick it up.

### Add a lesson

Append an object to `LESSONS` in `src/data/lessons.js`:

```js
{
  id: 'my_lesson',
  title: 'عنوان قصير',
  subtitle: 'وصف صغير',
  focus: 'م',
  visual: { type: 'illustration', key: 'moon' },
  color: 'sky',
  stages: [
    { kind: 'phonological', word: 'مَرْحَبًا', illustration: 'star', voice: '...' },
    { kind: 'phonics', letter: 'م', sound: 'مْ', word: 'مَوْز', illustration: 'apple', voice: '...' },
    // decoding, spelling, fluency, comprehension, dots, pairs, odd
  ],
}
```

Add a journey node in `JOURNEY` (`{ lessonId, label, hint }`) if it should appear on the map.
Uploaded lessons are appended automatically and marked `fromUpload`.

### Add a reading mode or theme

`src/data/themes.js` holds `THEMES`, `TEXT_SCALES`, and `READING_MODES`. The lesson stages already
consume `readingMode` (`normal | word | line | none`) and `textScale` is applied at the app root.

### Change the lesson flow

`src/screens/Lesson.jsx` owns stage index, mistakes, hints, simplification, replay, and completion.
Reusable stage components receive a shared prop bag (`stage`, `readingMode`, `slow`, `replayKey`,
`hint`, `simplified`, `onComplete`, `onMistake`, `onMood`) so a new stage only needs to call
`onComplete()` when the child is ready.

---

## Design decisions

- **Original artwork only**: characters and illustrations are hand-built SVG, no emoji/Lottie.
- **Calm palette**: cream, soft blue, mint, peach, lilac; no pure white or black.
- **Touch**: primary controls are 72–112 px; one action per screen.
- **Arabic type**: Readex Pro for body/UI, Tajawal for display where useful; large sizes, wide
  word spacing, 1.8–2 line height. Broad letter-spacing is intentionally avoided so cursive joins
  stay correct.
- **Motion**: slow, soft easing; a single freeze-motion switch disables decorative movement.
- **Errors**: never red "wrong" states. A slip triggers a hint, a picture, or a slower replay.
- **Accessibility**: semantic buttons, `aria-label` on every icon control, `aria-live` for speech,
  keyboard-operable parent gate, visible focus rings.

## Known prototype limits

- Speech, STT, PDF analysis, images, and camera metrics are mocked; the camera is never opened.
- The Arabic syllable splitter is heuristic; real content should be validated by a linguist.
- Progress and logs live in `localStorage`; there is no account or sync.
- The bundle is a single-page demo; real deployment should code-split the dashboard and add
  error boundaries.

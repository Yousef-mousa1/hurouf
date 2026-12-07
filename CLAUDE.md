# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Hurouf (حروف): an Arabic-first, tablet-first React prototype for children aged 5–12 with dyslexia and ADHD. It is plain JavaScript/JSX (no TypeScript) built with Vite, Tailwind and Framer Motion. Most AI features are local mocks that sit behind service functions. The UI is RTL Arabic by default, and an English mode switches the page to LTR.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173 (host: true, so it is reachable from a tablet on the LAN)
npm run build     # outputs to dist/
npm run preview   # serves the build; the /api/agent and /local-tts middlewares run here too
```

The repo has no test runner, linter or formatter. To check a change, run `npm run build` and test it in the app (Chrome is needed for the wake word).

Optional `.env.local` settings:

- `ANTHROPIC_API_KEY`: used by the server-side orchestrator. Without it, `/api/agent` returns 503 and the frontend uses the local rule-based brain.
- `HUROUF_AGENT=off`: turns the server agent off.
- `VITE_API_BASE_URL`: points services at a real backend and sets `SERVICE_CONFIG.useMock` to false.

## Architecture

### The Vite server is the backend

The repo has no separate server. `vite.config.js` loads every env var (not only `VITE_*`) and passes them to two middleware plugins in `scripts/`. These run under both `vite dev` and `vite preview`, but **not** in the static Vercel deploy, so every feature that depends on them must still work without them:

- `scripts/agentPlugin.js` serves `POST /api/agent`. It makes one Claude call (`@anthropic-ai/sdk`, `messages.parse` with a zod `Decision` schema) that picks the agent (`companion|planner|tutor|wellbeing`), writes the reply in the character's voice, and chooses one action (`navigate` to a screen or `command` repeat/slower/simpler/confused). The child-safety rules live in its system prompt. The API key never reaches the browser.
- `scripts/localTtsPlugin.js` serves `POST /local-tts`, which renders Arabic speech offline. It tries the Piper worker first (`engine/piper_worker.py` with the venv at `engine/.venv`), then falls back to macOS `say -v Majed` and `afconvert`. If neither is available it returns 501.

### Companion / agent flow

`components/voice/AlwaysOnCompanion.jsx` (mounted in `App.jsx` on every child screen) uses `services/wakeWord.js` (continuous Web Speech recognition that listens for "hey/هاي + character name"). It then calls `agents/orchestrator.js#handleUtterance`, which tries `/api/agent` and falls back to `agents/localBrain.js` (bilingual keyword rules). Both paths return **the same shape**: `{ agent, reply, action, reason, source }`. When you add a screen or command, update all of these together: the zod enums in `agentPlugin.js`, the system prompt, `SCREENS`/`KNOWN_SCREENS` in `localBrain.js`, `COMMANDS` in `orchestrator.js`, and the screen map in `App.jsx`. Each decision is written to the parent-visible decision log, together with a reason.

### Speech output priority (`services/tts.js`)

1. The pre-rendered Chatterbox phrase bank (`public/audio/bank/manifest.json` plus WAV files, via `services/voiceBank.js`). Matching normalizes harakat, tatweel and alef/yaa/taa-marbuta forms, so it also works in static builds.
2. `/local-tts` (Piper, then Majed).
3. Browser `SpeechSynthesis`.

Voice "styles" (`data/voices.js`) are pitch/rate presets and must never imitate a real person. New bank lines are generated in `colab/Hurouf_Chatterbox_Arabic_Voice_Colab.ipynb` and then listed in the manifest. The XTTS-v2 weights (`engine/xtts_worker.py`) are licensed for non-commercial use only.

### State and navigation

- The app has no router. `App.jsx` holds `screen` in `useState` and renders a `screens` map (onboarding, home, lesson, upload, avatar, exam, writing, focus, break, dashboard). The dashboard sits behind a press-and-hold `ParentGate`.
- `context/AppContext.jsx` is the single store. It holds settings, progress, decisions, analysis and perception, and persists them through `useLocalStorage` under the keys `hurouf.<name>.v1`. The README lists older `hurouf:` keys, which are out of date.
- `services/` holds mock integrations behind stable signatures (see the README section "Services: mock → real" for the return shapes the UI expects). `services/config.js` is the mock/real switch. The `services/index.js` barrel re-exports them.
- Lesson content is static data in `src/data/` (lessons, letters, exams, writing, characters, themes). Character images in `public/characters/` are optional, and an SVG drawing replaces any missing image.

### i18n

`src/i18n/strings.js` is a plain dictionary. `useI18n()` returns `{ lang, dir, t, setLang }`, and `useDocumentLanguage()` sets `<html lang dir>`. Use `pick(lang, ar, en)` for data objects that have both Arabic and English fields. Arabic lesson content is still spoken with an Arabic voice in English mode. Several screens (lesson, exam, dashboard) are still Arabic-only.

## Product rules (from docs/ROADMAP.md, non-negotiable)

- No "wrong" feedback, red X or error sound for the child. Feedback is gentle and corrective, and pronunciation results are only `clear` or `almost`.
- Touch targets are at least 72px. Interactions must not depend on text, and instructions are spoken.
- Privacy: features are parent-gated, no audio or video is stored or uploaded, and the camera is simulated with a visible indicator. The companion must never ask for personal information.
- No pressure timers. The global freeze-motion setting must stop all decorative motion. `CalmTimer` (the 5–10 minute session timer that suggests a break) is the only session timer.
- All characters and voices must be original or permissively licensed (credits in `public/characters/CREDITS.md`).
- Do not call a feature "ready" until it works end-to-end.

## Docs

- `docs/BUILD_LOG.md` (Egyptian Arabic): what each build part added, the tools used and the files involved. Add an entry when you finish a part.
- `docs/ROADMAP.md`: the target architecture (router, backend, Postgres) and the vertical-slice plan.
- `engine/README.md` and `colab/README.md`: setup for the local and GPU voice/avatar pipelines.

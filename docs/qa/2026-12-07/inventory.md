# Hurouf: inventory (2026-12-07)

Branch `feat/agentic-companion`, local only (nothing pushed). Environment variables are listed by name only, never with values.

## 1. npm packages (installed versions)

| Package | Version | What it is for |
| --- | --- | --- |
| react / react-dom | 18.3.1 | The UI |
| framer-motion | 11.18.2 | Gentle motion (it stops when motion is frozen) |
| lucide-react | 0.468.0 | Icons |
| pdfjs-dist | 4.8.69 | Reading PDF text and rendering pages (page picker, exam PDFs) |
| tesseract.js / tesseract.js-core | 7.0.0 | OCR in the browser for scanned pages (Arabic/English) |
| @tesseract.js-data/ara, /eng | 1.0.0 | OCR language data, served locally at /ocr-v7 |
| @anthropic-ai/sdk | 1.17.0 | Server-side agent (/api/agent) when a Claude key is set |
| zod | 4.6.7 | The agent's `Decision` schema |
| vite | 5.4.21 | Dev server, build and preview. Its middlewares are the backend |
| @vitejs/plugin-react | 4.7.0 | JSX/React refresh |
| tailwindcss / postcss / autoprefixer | 3.4.19 / 8.5.34 / 10.7.1 | Styles |

npm scripts:
- `dev` (vite)
- `build` (vite build → dist/)
- `preview` (vite preview)
- `voice:setup` (bash scripts/setup_chatterbox.sh)

There is no test runner and no linter.

## 2. Vite plugins (`scripts/`). These run under `vite dev` and `vite preview`, not on the static deploy.

| File | Route | What it does |
| --- | --- | --- |
| agentPlugin.js | POST /api/agent, /api/exam-from-file, /api/lecture-from-file | One LLM call that picks an agent, writes the reply and chooses one action. Providers: Claude, then Gemini Flash (free tier), then 503, after which the browser uses localBrain. Names and numbers are removed before sending. It also reads exams from PDFs and photos. |
| elevenlabsPlugin.js | /eleven-tts | ElevenLabs `eleven_multilingual_v2`, Jessica (EN) / Roger (AR), cached on disk. **Today it answers 503 "quota exceeded".** |
| geminiTts.js (used by the plugins) | /gemini-tts | Gemini speech on the free tier, cached in `.gemini-tts/` |
| chatterboxPlugin.js | /chatterbox-tts | Local Chatterbox (CPU) worker, cached on disk |
| ocrAssetsPlugin.js | /ocr-v7/* | Serves the tesseract worker, core and language data offline |
| mentorPlugin.js | /mentor/*, /adam-lesson-voice | Serves Adam and Noura, their comparison media, and the voice, chat and transcription routes from `mentor/` in Dyslexia. The lesson voice uses the same handler. |
| record_bank.mjs | (CLI) | Records bank lines through a Chatterbox server (`HUROUF_SERVER`), with `--max-rank` and `--songs` |
| setup_chatterbox.sh | (CLI) | Sets up the local Chatterbox venv |

Note: CLAUDE.md still mentions `scripts/localTtsPlugin.js` (/local-tts, Piper/Majed). That plugin is no longer in vite.config.js. It was removed in 543e8bd.

## 3. Server and notebooks (GPU, optional)

| Part | Models | License / terms |
| --- | --- | --- |
| server/avatar_server.py (Colab/Kaggle, through a cloudflared tunnel) | Chatterbox (voice), MuseTalk v1.5 (live lip-sync), SoulX-FlashHead 1.3B (photo → talking video) | Chatterbox: MIT (Resemble AI). MuseTalk: MIT code, weights released for any use per the worker notes. Its helper models (Whisper MIT, sd-vae, DWPose, face-parse) each have their own licence. SoulX-FlashHead: check the model card before any commercial use (not verified here). |
| server/musetalk_worker.py | MuseTalk + Whisper (audio features) | Whisper: MIT |
| server/chatterbox_worker.py | Chatterbox | MIT |
| colab/Hurouf_Avatar_Server_Colab.ipynb, _Kaggle.ipynb | All of the above | Kaggle is OFF until the coordinator says otherwise |
| colab/Hurouf_Chatterbox_Arabic_Voice_Colab.ipynb | Chatterbox Arabic bank lines | MIT |
| colab/Hurouf_Talking_Avatar_Colab.ipynb | Photo + WAV → MP4 | As above |
| engine/xtts_worker.py (old) | XTTS-v2 | Coqui Public Model License: **non-commercial only** |
| tesseract (browser) | ara/eng traineddata | Apache-2.0 |
| ElevenLabs | Jessica/Roger premade voices | ElevenLabs terms of service (paid API; free tier quota is now used up) |
| Gemini (agent, TTS, exam/lecture reading) | Flash / Flash-Lite / TTS models | Google API terms. On the free tier Google may use the data to improve its products, so no child PII is sent. |

Characters and images:
- Bunny and Sintel: CC BY 3.0, Blender Foundation.
- Sami and Bibo: CC0, Kenney.
- The PNG files are not in the repo, so the app draws SVG fallbacks.
- Adam photo: source HeyGen, kept by the owner's choice. Use outside HeyGen videos may be limited by HeyGen's terms. It is credited in CREDITS.md and in Settings.

## 4. Screen map (`App.jsx`, no router)

`onboarding`, `home`, `lesson`, `upload` (book page → lesson + video), `avatar` (buddy studio), `avatarLive` (realistic avatar, needs the GPU server), `teacher` (PIN), `examAdmin`, `exam`, `writing` (28 letters), `focus`, `break`, `dashboard` (behind press-and-hold).

From Settings, selecting Adam or Nora exposes the link to the mentor on the same server, at `/mentor/`.

## 5. Data flows

### Voice order (`services/tts.js`)
1. ElevenLabs, when its key is set and the quota allows.
2. The pre-recorded bank (`public/audio/bank`, 1317 lines: 417 ElevenLabs, 754 Chatterbox, 146 older Chatterbox).
3. Gemini TTS.
4. Chatterbox on the Colab/Kaggle server.
5. Chatterbox on this computer.
6. Otherwise, text only with a calm pause.

There is no browser speech. The 28 letter chants (84 lines) are not in the bank yet, so they are spoken by local Chatterbox and take a few seconds per line.

### Wake word
Web Speech recognition listens for «hey/هاي + name», fuzzy (edit distance). The orchestrator sends the utterance to /api/agent (Claude → Gemini), with localBrain as the fallback. The reply comes back as `{agent, reply, action, reason, source}`, is spoken with a caption, and is written to the decision log.

### Avatar pipeline
- **Cartoon buddy:** SVG character.
- **Family photo:** in-browser talking photo. A mouth marker is placed by hand, and the mouth moves with the voice.
- **Nora on device:** a real photo with teeth, blink and head sway, and no server.
- **Realistic:** the avatar server (tunnel) runs MuseTalk/SoulX on the GPU and returns MP4 clips saved in IndexedDB.

### Lecture pipeline
1. A PDF goes into the page picker (pdf.js text layer, or tesseract OCR in ara / eng / ara+eng). The text can be corrected.
2. The page heading becomes the title.
3. `lectureFromText` splits sentences into slides, and 5 slides make a lesson. It adds a check question only when the answer is certain.
4. Adam's voice comes through /adam-lesson-voice (ElevenLabs + timing). The canvas video uses a phoneme mouth, word highlight and the fun animations, and is recorded with MediaRecorder into IndexedDB.
5. Nora's lectures are the older Gemini-narrated path. /api/lecture-from-file is no longer called from Upload.

### Exam pipeline
- **Teacher:** sets a PIN (SHA-256 hash in localStorage), then creates an exam by typing it or importing CSV/JSON (parsed on the device) or a PDF/photo (/api/exam-from-file, Gemini). Every import goes through the editor preview.
- **Child:** the exam is read aloud by touch. The attempt is saved, and the teacher sees it under Results with a CSV export (UTF-8 BOM).

### localStorage keys
- `hurouf.settings.v1`, `hurouf.progress.v1`, `hurouf.decisions.v1`, `hurouf.analysis.v1`, `hurouf.perception.v1`
- `hurouf.lectures.v1`, `hurouf.customExams.v1`, `hurouf.examAttempts.v1`, `hurouf.students.v1`, `hurouf.teacherPin.v1`
- `hurouf.focusGames.v1`, `hurouf.avatarServer.v1`, `hurouf.clips.v1`, `hurouf.funAnimations.v1`
- Plus a sessionStorage flag that unlocks the teacher pages.
- Videos are kept in IndexedDB.

## 6. Environment variable names (no values)

- `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`
- `ELEVENLABS_API_KEY`, `ELEVENLABS_MODEL`, `ELEVENLABS_VOICE_AR`, `ELEVENLABS_VOICE_EN`
- `HUROUF_AGENT`, `HUROUF_ELEVEN`, `HUROUF_SERVER`, `HUROUF_TOKEN`, `HUROUF_DATA`
- `VITE_API_BASE_URL`, `MENTOR_ELEVENLABS_API_KEY`, `HUROUF_ENABLE_VOICE`, `OLLAMA_MODEL`
- `CHATTERBOX_DEVICE`, `CHATTERBOX_PYTHON`, `CHATTERBOX_WORKER`
- `MUSETALK_REPO`, `MUSETALK_PYTHON`, `MUSETALK_WORKER`, `MUSETALK_BATCH`, `MUSETALK_FPS`
- `FLASHHEAD_REPO`, `FLASHHEAD_CKPT`

## 7. git log --oneline

```
d8778d0 QA fixes: simple-JSON exam import, Egyptian 'tired' words for the break
375a4d9 Book page lessons: a page heading becomes the lesson title, OCR defaults to Arabic for Arabic books, Adam credit
9547b9e Lecture video: gentle fun animations (narrator pops in and says hi, word pop with sparkles, letter balloon, confetti ending) with a saved on/off toggle
fc6eeda Book page lessons with Adam: PDF page picker, in-browser Arabic/English OCR, Adam's narrated video
5b91b0d Voice bank: 289 more Chatterbox lines (most-heard screens), recorded on the Kaggle server
a1af7ea Lip-sync: even photo sizes for MuseTalk's encoder
2b10d6d Kaggle notebook: Chatterbox in its own Python 3.11 venv (uv), without Kaggle's PYTHONPATH
a419fb5 Avatar server notebooks: install mmpose without chumpy (no longer builds; SMPL only)
149b534 Avatar server notebooks: install pip into the MuseTalk venv and mmcv from OpenMMLab's wheel index (mim failed in a uv venv)
eb3b321 Kaggle copy of the avatar server notebook (creates /content first)
a4087cd Build log: bilingual site, MuseTalk live lip-sync, and the day's tools and structure report
aa88557 MuseTalk live lip-sync: server /talk and /talk/audio; avatar videos and lecture slides use it, with fallbacks
9b7d568 Bilingual site: every child, parent and teacher screen in English with LTR; Arabic lesson content stays Arabic
999d62e Lecture video: Nora explains each lecture in a video made in the browser, with free Gemini narration
49f34a8 Lectures: a PDF becomes short narrated lessons with word highlight and a gentle check
3fce5f3 Teacher dashboard: PIN, question types, CSV/JSON/PDF/photo exam upload, students and assignments, results with CSV export
5de5949 Companion: Gemini free tier as the second provider after Claude, with names and numbers removed before sending
a8e4a48 Focus games: find the letter, memory pairs and listen-and-tap, with results in the parent dashboard
1c92d39 Letter chants: a hint when a line is not recorded yet; the bank recorder can record the chants (--songs) and use local Chatterbox (--engine local)
a0074fb Letters: real tracing with checkpoints for all 28 letters, and a chant for each letter
60f94f5 Voice bank: Chatterbox recordings for missing lines (partial run, Colab tunnel dropped)
0131b6f ElevenLabs: when the quota is used up, report not ready for 30 minutes so the app falls back at once
03297bc Bank recorder: Chatterbox only fills lines with no recording
9395b05 Voice bank: 417 lines in ElevenLabs (Jessica / Roger), 146 Chatterbox lines kept
7be9ee4 Bank recorder: most-heard sentences first
18718f4 ElevenLabs: back to Jessica (EN) and Roger (AR)
b1a6393 ElevenLabs: chosen library voices (EN yj30vwTGJxSHezdAGsv9, AR UR972wNGq3zluze0LoIp) with Jessica/Roger fallback on a free plan
a1d1342 ElevenLabs: test voice per request (allow-listed); note library voices need a paid plan
3b7dab9 Nora talking photo: real teeth, full-eyelid blink, head sway, mouth follows the voice; English text uses the English voice
85c28a8 Voice labels say ElevenLabs (Jessica / Roger); recorder can fill the bank from ElevenLabs; 315 Chatterbox lines as offline fallback
b008071 ElevenLabs voices (Jessica EN, Roger AR) via /eleven-tts; bank recorder; English lines in the bank
bcf4d16 Voice worker skips non-JSON lines; notebook always pins setuptools<81
5b9787b Wake on "hey" alone; looser name match right after hey
90019eb Colab voice first; cap local CPU wait; Intel Macs use CPU
5288fa9 Run Chatterbox locally: /chatterbox-tts dev endpoint with disk cache
543e8bd Chatterbox is the only voice: remove Piper, Majed, XTTS and browser speech
4ae23de feat: exams admin page and read-aloud answers
416aaeb fix: one tab owns the mic, back off when the mic is busy, keep listening after a reply
46c11ef feat: realistic avatar from a photo and a cloned voice (XTTS-v2 + SoulX-FlashHead on a Colab GPU server)
c26c121 fix: companion answers out loud when called, looser wake phrase, visible listening state
7d5a1cb feat: always-on companion with wake word, agent orchestrator, Blender/Kenney characters, Arabic/English UI
c840265 wip: avatar studio, local voice engine, colab notebooks, roadmap
3b4d347 docs: add live demo and repository links
b3c6559 Hurouf: Arabic learning prototype for dyslexia and ADHD
```

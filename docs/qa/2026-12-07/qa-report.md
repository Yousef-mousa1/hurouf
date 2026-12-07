# Hurouf QA, 2026-12-07

Tested in Chrome on `vite preview` at http://localhost:4174, with the voice mentor at :4173. Fixes from this pass:
- 9547b9e: fun animations
- 375a4d9: OCR language, page heading, Adam credit
- d8778d0: JSON exam import, Egyptian "tired" words

All QA test data was removed afterwards: exams, the student, attempts, the focus result, the teacher PIN and the injected lectures.

| # | Item | Result | What I saw | Screenshot / why |
| --- | --- | --- | --- | --- |
| 1a | Wake word «hey/هاي + name», fuzzy | Works (logic) | "هاي باني افتح الدرس", "hey bunnie open the lesson", "hi bonny" and "هاى بانى" all match. "baby what" does not. | The live microphone can't be driven from automation. Needs a person to say it once in Chrome. |
| 1b | Companion replies (LLM) | Works | /api/agent → Gemini (gemini-3.6-flash). EN "I want to play a game" → focus. AR "أنا تعبان" → break, with a kind reply. | |
| 1c | Local brain fallback | Works (fixed) | "انا تعبان" used to fall into the generic reply. It now goes to the break. | d8778d0 |
| 1d | Voices | Partly | Bank lines play (m4a 206). /chatterbox-tts and /gemini-tts return audio. **/eleven-tts → 503 "quota exceeded"**, so new sentences use Gemini/Chatterbox and not Jessica/Roger. Adam's voice via the mentor works. | ElevenLabs quota is used up |
| 1e | Child voice recording | Not tested | The «سجّل صوتي» button is there, up to 12 s, kept on the device. | Needs microphone permission from a person |
| 1f | Avatar from a photo (PhotoTalker) | Partly | The photo loads, «اسمع الرفيق» plays a bank line. The mouth marker starts on the chest and must be dragged to the mouth by hand. | buddy-family-photo.jpg |
| 1g | Nora on device (realistic screen) | Works | «اسمع نورا بالعربي» plays a bank line; a small mouth movement is visible. | realistic-avatar-nora.jpg, nora-on-device-frame.png |
| 1h | MuseTalk / SoulX | Needs GPU server | The screen asks to connect the avatar server. Kaggle is OFF. | |
| 2a | Teacher PIN | Works | First run sets a PIN, then the pages open. The unlock lasts for the browser session. | |
| 2b | Create exam: JSON import | Works (fixed) | The app's own simple JSON template used to import with **0 questions**. Now 3/3. | d8778d0 |
| 2c | Create exam: CSV | Works | 4 of 5 rows ready. Row 5 problems are shown in a gentle note before saving. | teacher-csv-import-problems.jpg |
| 2d | Create exam: photo via Gemini | Works | A canvas photo with 3 Arabic questions → 3 ready questions with emoji, true/false read correctly. | teacher-image-exam-gemini.jpg |
| 2e | Students, results, CSV export | Works | The attempt shows under the student with per-question accuracy. CSV is `hurouf-results-2026-12-07.csv` with a UTF-8 BOM. | exam-result.jpg |
| 2f | Tap to hear | Works | «Hear the answer: ت» plays a bank clip. | |
| 2g | Exam review mark | Note | A wrong answer shows a soft ✕ (cream, not red) in the review list. Worth checking against "no red X". | exam-result.jpg |
| 3a | PDF → lessons + quiz | Partly | Upload now goes page by page (page picker). /api/lecture-from-file is no longer called. A one-page lesson usually gets **no check question**, because the safe wrong options come from other lessons. | By design of the on-device splitter |
| 3b | Adam page lesson | Works | Text layer correct. OCR is now Arabic by default for an Arabic book even in English UI. The page heading becomes the title (fixed). The video has the mouth, highlight and fun animations. | lecture-adam-*.png |
| 3c | Nora lecture video | Works | 0:23 with sparkles on the highlighted word and the confetti ending. | lecture-nora-*.png |
| 3d | OCR quality | Partly | Arabic OCR of the sample page misses the title and garbles line 1 («زرعتث سلمى بد ره»). Lines 2–3 are correct. The editor lets you fix it before Adam reads. | tesseract limits on small Arabic text |
| 4a | Tracing, 28 letters | Works | All 28 have strokes. Tracing ب along the path is accepted and asks for the dot. | writing-trace-baa.jpg |
| 4b | Letter songs with audio | Partly | 28 chants (84 lines) are **not in the bank yet**. They are spoken by local Chatterbox: «The voice is getting ready…» for several seconds per line. The app also tries the dead Kaggle tunnel URL saved in settings first. | writing-chant.jpg. The 224 song lines are waiting for the GPU server |
| 5 | Focus games → parent dashboard | Works | "Find the letter" 12/12, then the dashboard "Today's plan" tab shows plays, accuracy, streak and average time. | focus-find-result.jpg, parent-dashboard-focus-results.jpg |
| 6a | AR/EN on every screen | Partly | All 9 home cards switch dir and language. **«Your own buddy» stays Arabic in English mode.** In the studio's realistic-video tab there is a typo «ارجعم» and a stale hint «شغّل npm run dev على macOS». The calm timer's aria-label is Arabic in English mode. | AvatarStudio.jsx is the other session's uncommitted file, so I left it alone. CalmTimer is off-limits. |
| 6b | Calm lesson timer and break timer | Unchanged | Not touched (git diff clean for them). | |
| 6c | Home «Talk to Adam/Noura» link | Works | Shown on localhost and opens the mentor (:4173 answers 200). | |
| 6d | Console errors | Works | None during the whole pass. | |
| 6e | Character images | Note | `public/characters/*.png` are not in the repo, so Bunny/Sintel/Sami/Bibo show SVG drawings. Bunny's drawing looks like a cat. | buddy-characters.jpg |
| 6f | Credits | Works (fixed) | Adam's HeyGen line is in CREDITS.md and in Settings → Character credits. | settings-credits-adam.jpg |

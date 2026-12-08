/**
 * Record illustrated reading slides and synchronized narration on this device.
 * MediaRecorder runs in real time; audio goes into the video, not the speakers.
 */
import { getCharacter } from '../data/characters'
import { getSpeechUrl } from '../services/tts'
import { drawMouthLevel, drawTimedMouth, getMentorLessonSpeech } from './adamLessonVoice'

const W = 1280
const H = 720
const FPS = 30
const RATE = 0.92 // narration a little slower for young readers
const FACE = '/avatars/nora/'
const VOICE_LEAD = 0.15
const FONT = "'Readex Pro', 'Tajawal', system-ui, sans-serif"
const C = {
  bg: '#fbf6ec',
  panel: '#fffdf8',
  ink: '#2b2a33',
  soft: '#6b6875',
  sky: 'rgba(158, 205, 232, 0.75)',
  sun: 'rgba(250, 214, 120, 0.6)',
  sunDeep: '#d99a1e',
  mint: '#7fb99b',
  peach: '#e79a6f',
}

let sharedContext = null
/** Call from a click (file chosen, button pressed) so the recording's audio is allowed to run. */
export function primeVideoAudio() {
  try {
    sharedContext = sharedContext || new (window.AudioContext || window.webkitAudioContext)()
    if (sharedContext.state === 'suspended') sharedContext.resume().catch(() => {})
  } catch {
    sharedContext = null
  }
  return sharedContext
}

export function canMakeVideo() {
  return typeof window !== 'undefined' && 'MediaRecorder' in window && typeof HTMLCanvasElement.prototype.captureStream === 'function'
}

function pickMime() {
  const options = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
  return options.find((m) => MediaRecorder.isTypeSupported?.(m)) || ''
}

const loadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3)
/** Overshoots a little before settling: a soft "pop". */
const easeBack = (x) => {
  const k = clamp01(x) - 1
  return 1 + 2.2 * k * k * k + 1.2 * k * k
}
/** Same number in, same number out: animations are drawn from time t, so the recording is repeatable. */
const rand = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}
const FUN_COLORS = ['#f2b880', '#9ecde8', '#a8d8b9', '#f6d57a', '#e9a9c0', '#c3b5e8']

function drawStar(ctx, cx, cy, r, color, alpha = 1, points = 5) {
  if (alpha <= 0.01 || r <= 0.5) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? r * 0.46 : r
    const a = (Math.PI * i) / points - Math.PI / 2
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/** A small cartoon cat that peeks into the frame: drawn from shapes, original to Hurouf. */
function drawCat(ctx, cx, cy, r, mood = 'open') {
  ctx.save()
  ctx.fillStyle = '#f2b880'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + side * r * 0.85, cy - r * 0.35)
    ctx.lineTo(cx + side * r * 0.7, cy - r * 1.25)
    ctx.lineTo(cx + side * r * 0.15, cy - r * 0.85)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(cx, cy, r, r * 0.88, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fbe3cc'
  ctx.beginPath()
  ctx.ellipse(cx, cy + r * 0.32, r * 0.55, r * 0.38, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#2b2a33'
  ctx.fillStyle = '#2b2a33'
  ctx.lineWidth = Math.max(2, r * 0.07)
  ctx.lineCap = 'round'
  const eye = (ex, kind) => {
    if (kind === 'wink' || kind === 'happy') {
      ctx.beginPath()
      ctx.arc(ex, cy - r * 0.12, r * 0.13, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(ex, cy - r * 0.12, r * 0.11, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  eye(cx - r * 0.36, mood === 'happy' ? 'happy' : 'open')
  eye(cx + r * 0.36, mood === 'open' ? 'open' : mood === 'wink' ? 'wink' : 'happy')
  ctx.fillStyle = '#e07a7a'
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.09, cy + r * 0.12)
  ctx.lineTo(cx + r * 0.09, cy + r * 0.12)
  ctx.lineTo(cx, cy + r * 0.22)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx - r * 0.1, cy + r * 0.3, r * 0.1, 0, Math.PI)
  ctx.arc(cx + r * 0.1, cy + r * 0.3, r * 0.1, 0, Math.PI)
  ctx.stroke()
  ctx.lineWidth = Math.max(1, r * 0.035)
  for (const side of [-1, 1]) {
    for (const dy of [0.18, 0.32]) {
      ctx.beginPath()
      ctx.moveTo(cx + side * r * 0.35, cy + r * dy)
      ctx.lineTo(cx + side * r * 0.95, cy + r * (dy - 0.08 + (dy - 0.25) * 0.6))
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** A rounded speech bubble that pops in with scale k, with its tail pointing down-right. */
function drawBubble(ctx, x, y, w, h, text, k, rtl, size = 28) {
  if (k <= 0.01) return
  ctx.save()
  ctx.globalAlpha = clamp01(k)
  ctx.translate(x + w, y + h)
  ctx.scale(k, k)
  ctx.translate(-(x + w), -(y + h))
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = 'rgba(43,42,51,0.12)'
  ctx.shadowBlur = 12
  roundRect(ctx, x, y, w, h, h / 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.beginPath()
  ctx.moveTo(x + w - 34, y + h - 4)
  ctx.lineTo(x + w - 6, y + h + 18)
  ctx.lineTo(x + w - 14, y + h - 6)
  ctx.fill()
  ctx.fillStyle = '#2b2a33'
  ctx.font = `700 ${size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.direction = rtl ? 'rtl' : 'ltr'
  ctx.fillText(text, x + w / 2, y + h / 2 + 2)
  ctx.restore()
}

const REACTIONS = {
  ar: ['😄 حلو!', '🤩 واو!', '👏 برافو!', '😎 سهلة!', '🥳 كمان!'],
  en: ['😄 Nice!', '🤩 Wow!', '👏 Bravo!', '😎 Easy!', '🥳 More!'],
}

const strip = (w) => w.replace(/[ً-ْٰـ]/g, '').replace(/[^\p{L}\p{N}]/gu, '')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Lays the words out right to left in lines that fit `width`. */
function layoutWords(ctx, words, width, size) {
  ctx.font = `600 ${size}px ${FONT}`
  const gap = size * 0.38
  const lines = [[]]
  let used = 0
  for (const word of words) {
    const w = ctx.measureText(word).width
    if (used + w > width && lines.at(-1).length) {
      lines.push([])
      used = 0
    }
    lines.at(-1).push({ word, w })
    used += w + gap
  }
  return { lines, gap }
}

const lessonCount = (n) => (n === 1 ? 'درس واحد' : n === 2 ? 'درسان' : n <= 10 ? `${n} دروس` : `${n} درسًا`)

/** Builds the list of scenes: a title card, then each lesson's title and slides. */
function buildScenes(lecture, lessons, fun) {
  const scenes = [{ kind: 'title', text: lecture.title, sub: lessonCount(lessons.length) }]
  let n = 0
  lessons.forEach((lesson, li) => {
    scenes.push({ kind: 'lesson', text: lesson.title, sub: `الدرس ${li + 1}`, lessonIndex: li })
    lesson.slides.forEach((slide, si) => scenes.push({ kind: 'slide', slide, lesson, lessonIndex: li, slideIndex: si, n: n++ }))
  })
  if (fun) {
    // A happy ending in the lecture's own language.
    const sample = [lecture.title, ...lessons.flatMap((l) => l.slides.map((x) => x.text))].join(' ')
    const ar = /\p{Script=Arabic}/u.test(sample)
    scenes.push({ kind: 'outro', text: ar ? 'أحسنت!' : 'Great job!', sub: ar ? 'قرأنا الصفحة سوا' : 'We read it together' })
  }
  return scenes
}

function nearbyPause(samples, expected, radius, min, max) {
  const center = Math.min(max, Math.max(min, expected))
  const first = Math.max(min, center - radius)
  const last = Math.min(max, center + radius)
  let best = center
  let score = Infinity
  for (let at = first; at <= last; at += 128) {
    let energy = 0
    for (let i = Math.max(0, at - 192); i < Math.min(samples.length, at + 192); i += 8) {
      energy += Math.abs(samples[i])
    }
    const cost = energy + Math.abs(at - center) / radius * 0.3
    if (cost >= score) continue
    score = cost
    best = at
  }
  return best
}

async function prepareGeminiNarration(ctx, slides, speaker, signal) {
  const text = slides.map(({ slide }) => slide.text.trim().replace(/([^.!؟?])$/, '$1.')).join(' <short pause> ')
  const response = await fetch('/gemini-tts', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, speaker, approved: true }),
    signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(65000)]),
  })
  if (!response.ok) throw new Error(response.status === 400 ? 'gemini-narration-content' : 'gemini-narration')
  const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
  if (buffer.duration < slides.length * 0.12) throw new Error('gemini-narration-too-short')
  const samples = buffer.getChannelData(0)
  const weights = slides.map(({ slide }) => strip(slide.text).length + 4)
  const sum = weights.reduce((total, value) => total + value, 0)
  const radius = Math.round(buffer.sampleRate * 0.65)
  const minLength = Math.min(Math.round(buffer.sampleRate * 0.4), Math.floor(buffer.length / slides.length))
  let consumedWeight = 0
  let start = 0
  for (const [index, scene] of slides.entries()) {
    consumedWeight += weights[index]
    const remaining = slides.length - index - 1
    const end = remaining ? nearbyPause(samples, Math.round(buffer.length * consumedWeight / sum), radius,
      start + minLength, buffer.length - minLength * remaining) : buffer.length
    const segment = ctx.createBuffer(buffer.numberOfChannels, end - start, buffer.sampleRate)
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      segment.copyToChannel(buffer.getChannelData(channel).subarray(start, end), channel)
    }
    Object.assign(scene, {
      voiced: true, voiceSec: segment.duration / RATE,
      timeline: null, words: null, buffer: segment, engine: 'gemini',
    })
    start = end
  }
}

/**
 * @param {object} lecture  from data/lectures.js
 * @param {{ lessonIds?: string[], canvas?: HTMLCanvasElement, still?: boolean,
 *           fun?: boolean, onProgress?: (p: { share: number, label: string }) => void, signal?: AbortSignal }} options
 *   fun: soft, purposeful motion (Adam pops in and waves, the lit word pops with a few sparkles,
 *   a letter balloon drifts along the bottom now and then, confetti and "Great job!" at the end).
 *   Nothing moves behind the words being read, and nothing flashes. Off when `still` is set.
 * @returns {Promise<{ blob: Blob, mime: string, seconds: number, voiced: number, slides: number, engines: string[] }>}
 */
export async function makeLectureVideo(lecture, options = {}) {
  const { onProgress, signal, still = false } = options
  const fun = options.fun !== false && !still
  if (!canMakeVideo()) throw new Error('unsupported')
  const lessons = options.lessonIds ? lecture.lessons.filter((l) => options.lessonIds.includes(l.id)) : lecture.lessons
  const speaker = getCharacter(lecture.narrator)
  const timedFace = speaker.voice.source === 'mentor' ? speaker.face : null
  const scenes = buildScenes(lecture, lessons, fun)
  // The lecture's own language (its words, not the file name) for the hello and the ending.
  const contentAr = /\p{Script=Arabic}/u.test([lecture.title, ...lessons.flatMap((l) => l.slides.map((x) => x.text))].join(' '))
  const slideCount = scenes.filter((s) => s.kind === 'slide').length
  const report = (share, label) => onProgress?.({ share: Math.max(0, Math.min(1, share)), label })

  // 1. One voice per lesson (all its slides read in one go), prepared before recording so the
  //    recording is smooth. One request per lesson keeps within the free daily voice quota.
  //    Each slide then gets its part of the lesson's voice by its share of the letters.
  const ctxAudio = primeVideoAudio()
  if (!ctxAudio) throw new Error('no audio context')
  if (ctxAudio.state === 'suspended') await Promise.race([ctxAudio.resume().catch(() => {}), wait(800)])
  if (timedFace && ctxAudio.state !== 'running') throw new Error('adam-audio-clock')
  const engines = new Set()
  let voiceIssue = null
  let restrictedSlides = false
  let mentorError = null
  const geminiSlides = []
  for (const [li, lesson] of lessons.entries()) {
    if (signal?.aborted) throw new Error('cancelled')
    report((li / lessons.length) * 0.35, 'نجهّز الصوت…')
    const slides = scenes.filter((s) => s.kind === 'slide' && s.lessonIndex === li)
    if (timedFace) {
      const needsTranslation = slides.some(({ slide }) => /\p{Script=Arabic}/u.test(slide.text) !== (speaker.fixedLang === 'ar'))
      if (!mentorError && !needsTranslation) {
        for (const scene of slides) {
          const line = scene.slide.text.trim().replace(/([^.!؟?])$/, '$1.')
          const lang = speaker.fixedLang
          const keyword = scene.slide.keyword
          const prompt = keyword ? (lang === 'ar' ? ` ركّز معايا على كلمة ${keyword}.` : ` Look at the word ${keyword}.`) : ''
          try {
            const speech = await getMentorLessonSpeech(ctxAudio, line + prompt, lang, signal, speaker.id)
            Object.assign(scene, speech, { voiced: true, voiceSec: speech.buffer.duration / RATE, engine: 'elevenlabs' })
          } catch (error) {
            if (signal?.aborted) throw error
            if (error.message === 'mentor-content') {
              scene.restricted = true
              restrictedSlides = true
              continue
            }
            mentorError = error.message
            break
          }
        }
      }
      if (mentorError || needsTranslation) {
        geminiSlides.push(...slides.filter(scene => !scene.restricted))
      }
      continue
    }
    const text = slides.map((s) => s.slide.text.trim().replace(/([^.!؟?،:])$/, '$1.')).join(' ')
    let buffer = null
    try {
      // A short per-minute wait is worth it; a daily cap is not (the video goes on without voice).
      const status = await fetch('/gemini-tts', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
      if (status?.coolingDown && status.retryInMs < 70000) await wait(status.retryInMs + 500)
      const got = await getSpeechUrl(text, { lang: 'ar', signal })
      if (got) {
        const data = await fetch(got.url).then((r) => r.arrayBuffer())
        buffer = await ctxAudio.decodeAudioData(data)
        engines.add(got.engine)
      }
    } catch {
      buffer = null
    }
    if (!buffer) continue
    const weights = slides.map((s) => strip(s.slide.text).length + 4)
    const sum = weights.reduce((a, b) => a + b, 0)
    const seconds = buffer.duration / RATE
    slides.forEach((s, i) => {
      s.voiced = true
      s.voiceSec = (seconds * weights[i]) / sum
    })
    slides[0].buffer = buffer // played from the lesson's first slide
  }
  const batches = []
  let batchSize = 0
  for (const scene of geminiSlides) {
    const size = scene.slide.text.length + 16
    if (!batches.length || batchSize + size > 1200) {
      batches.push([])
      batchSize = 0
    }
    batches.at(-1).push(scene)
    batchSize += size
  }
  for (const batch of batches) {
    try {
      await prepareGeminiNarration(ctxAudio, batch, speaker.id, signal)
    } catch (error) {
      if (signal?.aborted) throw error
      if (error.message === 'gemini-narration-content') {
        restrictedSlides = true
        continue
      }
      voiceIssue = mentorError === 'mentor-quota' ? 'quota' : 'unavailable'
      break
    }
  }
  for (const scene of scenes) if (scene.engine) engines.add(scene.engine)
  let voiced = scenes.filter((s) => s.voiced).length

  // 2. Pictures.
  const [base, mouthOpen, eyesClosed, face, sourceImage] = await Promise.all(
    timedFace ? [
      loadImage(timedFace.image || timedFace.photo), loadImage(timedFace.atlas), null, null,
      lecture.sourcePage?.image ? loadImage(lecture.sourcePage.image) : null,
    ] : [
      loadImage(`${FACE}base.jpg`),
      loadImage(`${FACE}mouth_open.png`),
      loadImage(`${FACE}eyes_closed.png`),
      fetch(`${FACE}face.json`).then((r) => r.json()).catch(() => null),
      null,
    ],
  )
  if (timedFace && (!base || !mouthOpen)) throw new Error('adam-images')
  if (document.fonts?.load) await Promise.all([document.fonts.load(`600 40px ${FONT}`), document.fonts.load(`700 52px ${FONT}`)]).catch(() => {})

  // 3. Canvas, audio graph and recorder.
  const canvas = options.canvas || document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const destination = ctxAudio.createMediaStreamDestination()
  const analyser = ctxAudio.createAnalyser()
  analyser.fftSize = 512
  analyser.smoothingTimeConstant = 0.4
  analyser.connect(destination)
  const level = new Uint8Array(analyser.fftSize)

  const stream = new MediaStream([...canvas.captureStream(FPS).getVideoTracks(), ...destination.stream.getAudioTracks()])
  const mime = pickMime()
  const recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 2_500_000 })
  const chunks = []
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)

  // Timeline: each scene's start and length on the AudioContext clock.
  const PAD = 0.6
  // With fun on, a short pause after each sentence leaves room for the narrator's little reaction.
  const padFor = (s) => (fun && s.kind === 'slide' ? 1.3 : PAD)
  const durations = scenes.map((s, i) => {
    if (s.voiced) return s.voiceSec + (!timedFace && scenes[i + 1]?.voiced && !(fun && s.kind === 'slide') ? 0 : padFor(s))
    if (s.kind === 'slide') return Math.min(9, 1.4 + strip(s.slide.text).length * 0.09) + padFor(s)
    if (s.kind === 'outro') return 3.4
    return 2.6
  })
  const total = durations.reduce((a, b) => a + b, 0) + 1.2

  let mouth = 0
  const blinkAt = []
  for (let t = 2.2; t < total; t += 3 + Math.random() * 2.5) blinkAt.push(t)

  const drawAvatar = (t, talking, timeline, voiceTime, anim = {}) => {
    const box = { x: W - 64 - 420, y: 150, w: 420, h: 420 }
    ctx.save()
    // Pop in at the start and hop at the end: the whole card moves, the face stays steady inside.
    const cx = box.x + box.w / 2
    const cy = box.y + box.h / 2
    ctx.translate(cx, cy + (anim.hop || 0))
    if (anim.rot) ctx.rotate(anim.rot)
    ctx.scale((anim.scale ?? 1) * (anim.sx ?? 1), (anim.scale ?? 1) * (anim.sy ?? 1))
    ctx.translate(-cx, -cy)
    if (anim.alpha !== undefined) ctx.globalAlpha = anim.alpha
    roundRect(ctx, box.x, box.y, box.w, box.h, 48)
    ctx.fillStyle = C.panel
    ctx.fill()
    ctx.clip()
    if (base) {
      const sway = still ? 0 : Math.sin(t * 0.9) * 4
      const nod = still ? 0 : Math.sin(t * 1.3) * 3 + (talking ? mouth * 3 : 0)
      // Crop Adam's original portrait edges while keeping mouth coordinates in the same frame.
      const crop = timedFace?.crop
      const scale = box.w / (base.width * (crop?.width ?? 1))
      const x = box.x + sway - base.width * scale * (crop?.x ?? 0)
      const y = box.y + nod - base.height * scale * (crop?.y ?? 0)
      const w = base.width * scale
      const h = base.height * scale
      if (anim.tilt || anim.breathe) {
        // A small head tilt on questions and slow breathing; the mouth is drawn in the same frame.
        ctx.translate(cx, box.y + box.h * 0.8)
        ctx.rotate(anim.tilt || 0)
        ctx.scale(1 + (anim.breathe || 0), 1 + (anim.breathe || 0))
        ctx.translate(-cx, -(box.y + box.h * 0.8))
      }
      ctx.drawImage(base, x, y, w, h)
      const part = (img, rect, alpha) => {
        if (!img || !rect || alpha <= 0.02) return
        ctx.globalAlpha = Math.min(1, alpha)
        ctx.drawImage(img, x + rect.x * w, y + rect.y * h, rect.w * w, rect.h * h)
        ctx.globalAlpha = 1
      }
      if (timedFace) {
        if (talking && timeline) drawTimedMouth(ctx, mouthOpen, timeline, voiceTime, x, y, w, h)
        else if (talking) drawMouthLevel(ctx, mouthOpen, mouth, x, y, w, h)
      } else {
        part(mouthOpen, face?.parts?.mouth_open, mouth * 1.6)
        if (!still && blinkAt.some((b) => t >= b && t < b + 0.14)) part(eyesClosed, face?.parts?.eyes_closed, 1)
      }
    }
    ctx.restore()
  }

  const pop = { scene: -1, word: -1, at: -10 } // when the lit word last changed

  const drawFrame = (t) => {
    // Scene at time t.
    let start = 0
    let i = 0
    while (i < scenes.length - 1 && t >= start + durations[i]) {
      start += durations[i]
      i += 1
    }
    const scene = scenes[i]
    const local = t - start

    analyser.getByteTimeDomainData(level)
    let peak = 0
    for (let k = 0; k < level.length; k++) peak = Math.max(peak, Math.abs(level[k] - 128))
    const target = Math.min(1, Math.max(0, (peak - 4) / 40))
    mouth += (target - mouth) * 0.45

    ctx.fillStyle = C.bg
    ctx.fillRect(0, 0, W, H)
    ctx.direction = 'rtl'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'

    // Header: lecture · lesson
    ctx.fillStyle = C.soft
    ctx.font = `500 26px ${FONT}`
    const head = scene.lesson ? `${lecture.title} · ${scene.lesson.title}` : lecture.title
    ctx.fillText(head, W - 64, 92)

    const speechLen = scene.voiced ? scene.voiceSec : durations[i] - padFor(scene)
    const voiceTime = (local - VOICE_LEAD) * RATE
    const talking = scene.voiced && (scene.timeline ? voiceTime >= 0 && voiceTime < scene.buffer.duration : local < speechLen)
    const anim = {}
    if (fun) {
      const appear = clamp01(t / 0.7)
      anim.scale = 0.82 + 0.18 * easeBack(appear)
      anim.alpha = 0.35 + 0.65 * easeOut(appear * 1.6)
      anim.breathe = Math.sin(t * 1.6) * 0.006
      if (scene.kind === 'slide' && /[?؟]\s*$/.test(scene.slide.text)) anim.tilt = -0.045 * easeOut(local / 0.5)
      if (scene.kind === 'outro') {
        anim.hop = -Math.abs(Math.sin(local * Math.PI * 2.2)) * 22 * Math.max(0, 1 - local / 1.6)
        // A little happy dance: side to side, slowing down.
        anim.rot = Math.sin(local * 6) * 0.05 * Math.max(0, 1 - local / 2.6)
      }
      if ((scene.kind === 'slide' || scene.kind === 'lesson') && t > 1 && local < 0.6) {
        // Boing: a soft squash and stretch when a new sentence starts.
        const q = Math.sin((local / 0.6) * Math.PI * 3) * 0.045 * (1 - local / 0.6)
        anim.sx = 1 + q
        anim.sy = 1 - q
      }
      if (scene.kind === 'slide' && local > speechLen) {
        // A happy little hop with the reaction after the sentence.
        const q = clamp01((local - speechLen) / 0.5)
        anim.hop = -Math.sin(q * Math.PI) * 12
      }
    }
    drawAvatar(t, talking, scene.timeline, voiceTime, anim)
    if (timedFace) {
      ctx.fillStyle = C.ink
      ctx.font = `600 30px ${FONT}`
      ctx.fillText(speaker.name, W - 84, 621)
    }

    const panel = { x: 64, y: 150, w: W - 64 * 2 - 420 - 40, h: 420 }
    ctx.save()
    roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 48)
    ctx.fillStyle = C.panel
    ctx.fill()
    ctx.restore()

    if (scene.kind === 'title' && sourceImage) {
      const scale = 340 / sourceImage.height
      const w = Math.min(272, sourceImage.width * scale)
      const h = w * sourceImage.height / sourceImage.width
      ctx.drawImage(sourceImage, panel.x + 38, panel.y + (panel.h - h) / 2, w, h)
      const titleWidth = panel.w - w - 100
      ctx.fillStyle = C.peach
      ctx.font = `600 28px ${FONT}`
      ctx.fillText(`صفحة ${lecture.sourcePage.number}`, panel.x + panel.w - 36, panel.y + 170, titleWidth)
      ctx.fillStyle = C.ink
      ctx.font = `700 48px ${FONT}`
      ctx.fillText(scene.text, panel.x + panel.w - 36, panel.y + 250, titleWidth)
    } else if (scene.kind === 'outro') {
      // Soft confetti falling inside the panel, behind the one big happy word (nothing to read under it).
      ctx.save()
      roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 48)
      ctx.clip()
      for (let k = 0; k < 34; k++) {
        const fall = 55 + rand(k) * 70
        const px = panel.x + rand(k + 50) * panel.w + Math.sin(local * 1.4 + k) * 14
        const py = panel.y - 30 - rand(k + 90) * 160 + local * fall
        ctx.globalAlpha = 0.85 * easeOut(local / 0.3)
        ctx.fillStyle = FUN_COLORS[k % FUN_COLORS.length]
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(local * (0.6 + rand(k + 7)) + k)
        ctx.fillRect(-5, -8, 10, 16)
        ctx.restore()
      }
      ctx.restore()
      const k = easeBack(local / 0.45)
      ctx.save()
      ctx.textAlign = 'center'
      ctx.translate(panel.x + panel.w / 2, panel.y + 210)
      ctx.scale(Math.max(0.01, k), Math.max(0.01, k))
      ctx.fillStyle = C.ink
      ctx.font = `700 76px ${FONT}`
      ctx.fillText(scene.text, 0, 0, panel.w - 80)
      ctx.restore()
      ctx.textAlign = 'center'
      ctx.globalAlpha = easeOut((local - 0.5) / 0.4)
      ctx.fillStyle = C.peach
      ctx.font = `600 32px ${FONT}`
      ctx.fillText(scene.sub, panel.x + panel.w / 2, panel.y + 290, panel.w - 80)
      ctx.globalAlpha = 1
    } else if (scene.kind !== 'slide') {
      ctx.textAlign = 'center'
      ctx.fillStyle = C.peach
      ctx.font = `600 30px ${FONT}`
      ctx.fillText(scene.sub, panel.x + panel.w / 2, panel.y + 150)
      ctx.fillStyle = C.ink
      ctx.font = `700 56px ${FONT}`
      ctx.fillText(scene.text, panel.x + panel.w / 2, panel.y + 240, panel.w - 80)
    } else {
      const { slide } = scene
      const words = slide.text.split(/\s+/).filter(Boolean)
      const lengths = words.map((w) => strip(w).length + 1)
      const sum = lengths.reduce((a, b) => a + b, 0) || 1
      const ends = lengths.reduce((acc, n) => [...acc, (acc.at(-1) || 0) + n / sum], [])
      const share = local / speechLen
      const current = scene.words && scene.voiced
        ? scene.words.slice(0, words.length).findIndex((word) => word.start <= voiceTime && voiceTime <= word.end)
        : share > 1 ? -1 : ends.findIndex((end) => share <= end)
      const key = strip(slide.keyword || '')
      if (current !== -1 && (pop.scene !== i || pop.word !== current)) Object.assign(pop, { scene: i, word: current, at: t })

      let size = 50
      let layout = layoutWords(ctx, words, panel.w - 96, size)
      while (layout.lines.length > 4 && size > 34) {
        size -= 4
        layout = layoutWords(ctx, words, panel.w - 96, size)
      }
      const lineH = size * 1.9
      let y = panel.y + panel.h / 2 - ((layout.lines.length - 1) * lineH) / 2 + size * 0.35
      let n = 0
      ctx.textAlign = 'left'
      ctx.direction = 'ltr' // positions are computed by hand, right to left; each word draws itself
      for (const line of layout.lines) {
        let x = panel.x + panel.w - 48
        for (const { word, w } of line) {
          const left = x - w
          const isKey = key && strip(word) === key
          if (n === current || isKey) {
            ctx.fillStyle = n === current ? C.sky : C.sun
            // The word that lights up pops in softly, then stays still while it is read.
            const grow = n === current && fun ? 1 + 0.14 * (1 - easeOut((t - pop.at) / 0.22)) : 1
            const bw = (w + 20) * grow
            const bh = size * 1.45 * grow
            roundRect(ctx, left + w / 2 - bw / 2, y - size * 0.325 - bh / 2, bw, bh, 16)
            ctx.fill()
            if (n === current && fun && t - pop.at < 0.6) {
              const q = (t - pop.at) / 0.6
              for (let s2 = 0; s2 < 3; s2++) {
                drawStar(ctx, left + w * (0.15 + 0.35 * s2), y - size * 1.12 - q * 10, 6 + 2 * (s2 % 2), FUN_COLORS[(s2 + n) % FUN_COLORS.length], 1 - q, 4)
              }
            }
          }
          ctx.fillStyle = C.ink
          ctx.font = `600 ${size}px ${FONT}`
          ctx.save()
          ctx.direction = /\p{Script=Arabic}/u.test(word) ? 'rtl' : 'ltr'
          ctx.textAlign = 'right'
          ctx.fillText(word, x, y)
          ctx.restore()
          if (isKey) {
            ctx.fillStyle = C.sunDeep
            ctx.fillRect(left, y + size * 0.3, w, 5)
          }
          x = left - layout.gap
          n += 1
        }
        y += lineH
      }
      ctx.direction = 'rtl'
      ctx.textAlign = 'right'
      if (slide.en) {
        ctx.fillStyle = C.soft
        ctx.font = `400 24px ${FONT}`
        ctx.save()
        ctx.direction = 'ltr'
        ctx.textAlign = 'center'
        ctx.fillText(slide.en, panel.x + panel.w / 2, panel.y + panel.h - 36, panel.w - 80)
        ctx.restore()
      }
    }

    // Progress dots for the slides, and a quiet note when a slide has no voice.
    const dotsY = H - 70
    const dots = slideCount
    const step = Math.min(26, (W - 200) / Math.max(dots, 1))
    let k = 0
    let x0 = W / 2 + ((dots - 1) * step) / 2
    for (const s of scenes) {
      if (s.kind !== 'slide') continue
      const at = scenes.indexOf(s)
      ctx.fillStyle = at < i ? C.mint : at === i ? C.peach : 'rgba(43,42,51,0.12)'
      ctx.beginPath()
      ctx.arc(x0 - k * step, dotsY, at === i ? 8 : 6, 0, Math.PI * 2)
      ctx.fill()
      k += 1
    }
    if (fun && scene.kind === 'slide' && scene.n % 3 === 2 && local > 0.4 && local < 7.4) {
      // Now and then a letter balloon drifts along the bottom edge, under the panel, away from the words.
      const q = (local - 0.4) / 7
      const bx = 40 + q * 560
      const by = 612 + Math.sin(local * 2.2) * 5
      const letter = (strip(scene.slide.keyword || scene.slide.text)[0] || 'ح')
      ctx.save()
      ctx.globalAlpha = Math.min(easeOut(q * 6), easeOut((1 - q) * 6))
      ctx.strokeStyle = 'rgba(43,42,51,0.25)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(bx, by + 24)
      ctx.quadraticCurveTo(bx - 6, by + 34, bx + 2, by + 42)
      ctx.stroke()
      ctx.fillStyle = FUN_COLORS[scene.n % FUN_COLORS.length]
      ctx.beginPath()
      ctx.ellipse(bx, by, 20, 24, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = C.ink
      ctx.font = `700 24px ${FONT}`
      ctx.textAlign = 'center'
      ctx.fillText(letter, bx, by + 8)
      ctx.restore()
    }

    // On top of everything: the hello bubble and the end star.
    if (fun && scene.kind === 'title' && local > 0.4 && local < 2.5) {
      // A friendly wave: a small speech bubble by the face.
      const k = Math.min(easeBack((local - 0.4) / 0.35), easeOut((2.5 - local) / 0.3))
      const bx = W - 64 - 420 - 10
      const by = 170 + Math.sin(local * 5) * 3
      ctx.save()
      ctx.globalAlpha = clamp01(k)
      ctx.translate(bx, by)
      ctx.scale(k, k)
      ctx.fillStyle = '#ffffff'
      roundRect(ctx, -150, -6, 150, 64, 28)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(-26, 52)
      ctx.lineTo(4, 74)
      ctx.lineTo(-6, 48)
      ctx.fill()
      ctx.fillStyle = C.ink
      ctx.font = `700 30px ${FONT}`
      ctx.textAlign = 'center'
      ctx.direction = contentAr ? 'rtl' : 'ltr'
      ctx.fillText(contentAr ? 'أهلًا! 👋' : 'Hi! 👋', -75, 38)
      ctx.restore()
      ctx.textAlign = 'right'
    }
    if (fun && scene.kind === 'outro') {
      const k = easeBack((local - 0.3) / 0.5)
      drawStar(ctx, W - 64 - 420 + 34, 186, 34 * clamp01(k) + 4 * Math.sin(local * 3) * clamp01(k), C.sunDeep, clamp01(k))
    }
    if (fun) {
      // Jokes live on the narrator's card only, never over the words being read.
      const card = { x: W - 64 - 420, y: 150, w: 420, h: 420 }
      const lang = contentAr ? 'ar' : 'en'
      const question = scene.kind === 'slide' && /[?؟]\s*$/.test(scene.slide.text)
      if (scene.kind === 'slide' && !question && local > speechLen + 0.05) {
        // The narrator reacts to the sentence: "😄 Nice!", "🤩 Wow!" ...
        const q = local - speechLen - 0.05
        const left = durations[i] - local
        const k = Math.min(easeBack(q / 0.3), easeOut(left / 0.2))
        drawBubble(ctx, card.x + 16, card.y + 16, 178, 60, REACTIONS[lang][scene.n % REACTIONS[lang].length], k, contentAr)
      }
      if (question && local < speechLen) {
        // A thinking bubble bobs while a question is read.
        const k = Math.min(easeBack((local - 0.3) / 0.35), easeOut((speechLen - local) / 0.3))
        drawBubble(ctx, card.x + 16, card.y + 16 + Math.sin(local * 2.4) * 4, 84, 60, '🤔', k, contentAr, 32)
      }
      const peek = scene.kind === 'outro'
        ? { from: 0.5, to: 99, mood: local > 1.2 ? 'happy' : 'open' }
        : scene.kind === 'slide' && scene.n % 3 === 0 && durations[i] > 3.4
          ? { from: 0.4, to: Math.min(3.2, durations[i] - 0.5), mood: local > 1.5 && local < 1.9 ? 'wink' : 'open' }
          : null
      if (peek && local > peek.from) {
        // Peekaboo: a cat pops up from the bottom of the card, winks, and ducks back down.
        const up = easeBack((local - peek.from) / 0.45)
        const down = peek.to < 99 ? easeOut((peek.to - local) / 0.35) : 1
        const rise = clamp01(Math.min(up, down)) + (up > 1 ? up - 1 : 0)
        ctx.save()
        roundRect(ctx, card.x, card.y, card.w, card.h, 48)
        ctx.clip()
        const r = 46
        const tilt = Math.sin(local * 3.2) * 0.08
        ctx.translate(card.x + 78, card.y + card.h + r * 1.1 - rise * r * 2)
        ctx.rotate(tilt)
        drawCat(ctx, 0, 0, r, peek.mood)
        ctx.restore()
      }
    }

    ctx.fillStyle = C.soft
    ctx.font = `500 22px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(scene.kind === 'slide' && !scene.voiced ? 'بدون صوت لهذه الشريحة بعد · Beyond Letters' : 'Beyond Letters', W - 64, H - 30)
  }

  // 4. Play: schedule every voice on the audio clock, draw frames, record.
  // Audio blocked by the browser (no click yet): record silently on the page clock rather than stall.
  const audioClock = ctxAudio.state === 'running'
  if (!audioClock) {
    voiced = 0
    scenes.forEach((s) => {
      s.buffer = null
      s.voiced = false
    })
  }
  const pageStart = performance.now() / 1000
  drawFrame(0)
  recorder.start(500)
  const t0 = ctxAudio.currentTime + 0.25
  let at = 0
  const sources = []
  scenes.forEach((scene, i) => {
    if (scene.buffer && audioClock) {
      const source = ctxAudio.createBufferSource()
      source.buffer = scene.buffer
      source.playbackRate.value = RATE
      source.connect(analyser)
      source.start(t0 + at + VOICE_LEAD)
      sources.push(source)
    }
    at += durations[i]
  })

  try {
    await new Promise((resolve, reject) => {
      const loop = () => {
        try {
          const t = audioClock ? Math.max(0, ctxAudio.currentTime - t0) : Math.max(0, performance.now() / 1000 - pageStart - 0.25)
          drawFrame(t)
          report(0.35 + (t / total) * 0.65, 'نسجّل الفيديو…')
          if (t >= total || signal?.aborted) {
            clearInterval(timer)
            resolve()
          }
        } catch (error) {
          clearInterval(timer)
          reject(error)
        }
      }
      // setInterval keeps drawing even if the tab is in the background (rAF would pause).
      const timer = setInterval(loop, 1000 / FPS)
    })
  } finally {
    sources.forEach((s) => {
      try {
        s.stop()
      } catch {
        /* already ended */
      }
    })
    await wait(300)
    if (recorder.state !== 'inactive') await new Promise((resolve) => {
      recorder.onstop = resolve
      recorder.stop()
    })
    stream.getTracks().forEach((track) => track.stop())
    analyser.disconnect()
  }
  if (signal?.aborted) throw new Error('cancelled')
  const type = (recorder.mimeType || mime || 'video/webm').split(';')[0]
  report(1, 'جاهز')
  return {
    blob: new Blob(chunks, { type }), mime: type, seconds: Math.round(total), voiced, slides: slideCount,
    engines: [...engines], voiceIssue: voiceIssue || (restrictedSlides ? 'content' : null),
  }
}

/**
 * The app's voices use cloud or local speech. The named companion can use device speech as a last resort.
 *
 * 0. ElevenLabs (scripts/elevenlabsPlugin.js): Jessica for English, Roger for Arabic, only
 *    when ELEVENLABS_API_KEY is set on the dev server. Each sentence is cached on disk.
 * 1. The studio bank (public/audio/bank): Chatterbox lines rendered ahead of time, Arabic
 *    and English (scripts/record_bank.mjs). Static files: offline, no server needed.
 * 1b. Gemini speech (free tier, scripts/geminiTts.js) when GEMINI_API_KEY is set: any
 *    sentence in a few seconds, saved on disk. Lecture text goes here.
 * 2. The Chatterbox server on Colab when it is connected: fast on its GPU, and the only
 *    place the child's recorded voice is used.
 * 3. Chatterbox on this computer (scripts/chatterboxPlugin.js, `npm run voice:setup` once):
 *    any sentence, slower on a CPU. Each sentence is saved to disk after the first time.
 *    (When Colab is not connected, this one is tried first.)
 * 4. Otherwise the line stays as text on screen, silent, with a calm reading pause.
 */
import { fetchTimedMentorSpeech } from '../lib/adamLessonVoice'
import { clamp, delay } from '../lib/utils'
import { getVoiceStyle } from '../data/voices'
import { getBankAudio } from './voiceBank'
import { getAvatarServer, isServerReady, serverSpeech } from './avatarServer'

const listeners = new Set()
let currentAudio = null
let currentUtterance = null
let waitTimer = null
let currentResolve = null
let token = 0
let pendingAbort = null
let state = { speaking: false, available: true, engine: 'chatterbox' }

const serverCache = new Map()
const MAX_CACHE = 40

const notify = () => listeners.forEach((fn) => fn(state))

// The <audio> element that is speaking right now, for lip-sync (components/avatar/PhotoTalker).
const audioListeners = new Set()
let currentSpeech = null
export function subscribeSpeechAudio(listener) {
  audioListeners.add(listener)
  if (currentSpeech) listener(currentSpeech.audio, currentSpeech.metadata)
  return () => audioListeners.delete(listener)
}
const announceAudio = (audio, metadata) => {
  currentSpeech = { audio, metadata }
  audioListeners.forEach((fn) => fn(audio, metadata))
}

export function subscribeTts(listener) {
  listeners.add(listener)
  listener(state)
  return () => listeners.delete(listener)
}

export function getTtsState() {
  return state
}

function setSpeaking(value) {
  if (state.speaking === value) return
  state = { ...state, speaking: value }
  notify()
}

function clearTimer() {
  if (waitTimer) clearTimeout(waitTimer)
  waitTimer = null
}

/** Kept for older callers: Chatterbox always reads Arabic. */
export function hasArabicVoice() {
  return true
}

function estimateDuration(text = '', rate = 1) {
  // Arabic ≈ 70–100 ms per character at normal speed. Always leave time to read the icons.
  return clamp((text.length * 92) / Math.max(rate, 0.5), 1200, 12000)
}

/** Stop everything and resolve the pending promise with `cancelled`. */
export function cancel() {
  token += 1
  pendingAbort?.abort()
  pendingAbort = null
  settle('cancelled')
}

function settle(reason) {
  clearTimer()
  currentSpeech = null
  if (currentUtterance) {
    currentUtterance.onstart = null
    currentUtterance.onend = null
    currentUtterance.onerror = null
    currentUtterance = null
    window.speechSynthesis.cancel()
  }
  if (currentAudio) {
    currentAudio.onended = null
    currentAudio.onerror = null
    try {
      currentAudio.pause()
      currentAudio.currentTime = 0
    } catch {
      /* no-op */
    }
    currentAudio = null
  }
  setSpeaking(false)
  const resolve = currentResolve
  currentResolve = null
  if (resolve) resolve(reason)
}

function playDeviceSpeech(text, lang, rate, done, pitch = 1) {
  const synthesis = window.speechSynthesis
  if (!synthesis || !window.SpeechSynthesisUtterance) return false
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US'
  const voices = synthesis.getVoices().filter(voice => voice.localService && voice.lang.toLowerCase().startsWith(lang))
  const voice = voices.find(item => item.lang.toLowerCase() === locale.toLowerCase()) || voices[0]
  if (!voice) return false
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.lang = voice.lang
  utterance.rate = rate
  utterance.pitch = pitch
  utterance.onstart = () => {
    clearTimer()
    setSpeaking(true)
    waitTimer = setTimeout(() => done('silent'), estimateDuration(text, rate) * 3)
  }
  utterance.onend = () => done('ended')
  utterance.onerror = () => done('silent')
  currentUtterance = utterance
  waitTimer = setTimeout(() => done('silent'), 3000)
  synthesis.speak(utterance)
  return true
}

/** Plays a URL. Resolves true when it started, false when it could not play. */
async function playUrl(url, done, { playbackRate = 1, preservePitch = true, metadata } = {}) {
  const audio = new Audio(url)
  currentAudio = audio
  audio.preload = 'auto'
  audio.volume = 0.95
  try {
    audio.preservesPitch = preservePitch
    audio.mozPreservesPitch = preservePitch
    audio.webkitPreservesPitch = preservePitch
    if (Number.isFinite(playbackRate) && playbackRate > 0) audio.playbackRate = playbackRate
  } catch {
    /* older browsers ignore this */
  }
  return new Promise((resolve) => {
    let started = false
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null
      done('ended')
    }
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null
      if (!started) resolve(false)
      else done('ended')
    }
    audio
      .play()
      .then(() => {
        if (currentAudio !== audio) return resolve(false)
        started = true
        setSpeaking(true)
        announceAudio(audio, metadata)
        resolve(true)
      })
      .catch(() => {
        if (currentAudio === audio) currentAudio = null
        resolve(false)
      })
  })
}

// ---- ElevenLabs (Jessica in English, Roger in Arabic) through the dev server
let elevenStatus = null
let elevenCheckedAt = 0

export function checkEleven(force = false) {
  if (!force && elevenStatus && Date.now() - elevenCheckedAt < 60000) return elevenStatus
  elevenCheckedAt = Date.now()
  elevenStatus = Promise.race([
    fetch('/eleven-tts', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
  ])
  return elevenStatus
}

if (typeof window !== 'undefined') checkEleven()

const elevenCache = new Map()

async function getElevenAudio(text, lang, signal) {
  const status = await checkEleven()
  if (!status?.ready) return null
  const key = `${lang}|${text}`
  if (elevenCache.has(key)) return elevenCache.get(key)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort)
  try {
    const response = await fetch('/eleven-tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
      signal: controller.signal,
    })
    if (!response.ok || !(response.headers.get('content-type') || '').startsWith('audio/')) return null
    const blob = await response.blob()
    if (!blob.size) return null
    const url = URL.createObjectURL(blob)
    elevenCache.set(key, url)
    if (elevenCache.size > MAX_CACHE) {
      const [oldKey, oldUrl] = elevenCache.entries().next().value
      elevenCache.delete(oldKey)
      URL.revokeObjectURL(oldUrl)
    }
    return url
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

// ---- Gemini speech (free tier) through the dev server: any sentence in a few seconds.
let geminiStatus = null
let geminiCheckedAt = 0

export function checkGeminiTts(force = false) {
  if (!force && geminiStatus && Date.now() - geminiCheckedAt < 60000) return geminiStatus
  geminiCheckedAt = Date.now()
  geminiStatus = Promise.race([
    fetch('/gemini-tts', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
  ])
  return geminiStatus
}

const geminiCache = new Map()

async function getGeminiAudio(text, lang, signal, waitMs = 15000, cacheOnly = false, speaker) {
  const key = `${speaker || ''}|${lang}|${text}`
  if (geminiCache.has(key)) return geminiCache.get(key)
  if (!speaker) {
    const status = await checkGeminiTts()
    if (!status?.available || (!cacheOnly && (status.coolingDown || status.allSpent))) return null
  }
  if (signal?.aborted) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), waitMs)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort)
  try {
    const response = await fetch('/gemini-tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, cacheOnly, ...(speaker && { speaker, approved: true }) }),
      signal: controller.signal,
    })
    if (!response.ok || !(response.headers.get('content-type') || '').startsWith('audio/')) {
      if (speaker && response.status === 400) throw new Error('companion-narration-blocked')
      if (response.status === 503 || response.status === 502) checkGeminiTts(true)
      return null
    }
    const blob = await response.blob()
    if (!blob.size) return null
    const url = URL.createObjectURL(blob)
    geminiCache.set(key, url)
    if (geminiCache.size > MAX_CACHE) {
      const [oldKey, oldUrl] = geminiCache.entries().next().value
      geminiCache.delete(oldKey)
      URL.revokeObjectURL(oldUrl)
    }
    return url
  } catch (error) {
    if (error.message === 'companion-narration-blocked') throw error
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

// ---- local Chatterbox (this computer)
let localStatus = null
let localCheckedAt = 0

/** Asks the dev server whether local Chatterbox is installed; also wakes the model. */
export function checkLocalChatterbox(force = false) {
  if (!force && localStatus && Date.now() - localCheckedAt < 20000) return localStatus
  localCheckedAt = Date.now()
  localStatus = Promise.race([
    fetch('/chatterbox-tts', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
  ])
  return localStatus
}

if (typeof window !== 'undefined') checkLocalChatterbox()

const localCache = new Map()
const LOCAL_WAIT_MS = 4000

async function getLocalAudio(text, lang, signal) {
  const status = await checkLocalChatterbox()
  if (!status?.installed || (status.error && !status.loading && !status.ready)) return null
  const key = `${lang}|${text}`
  if (localCache.has(key)) return localCache.get(key)
  const controller = new AbortController()
  // On a CPU a new sentence can take minutes. Never hold the lesson for it: wait a few
  // seconds (enough for a saved sentence), then go on silently. If generation already
  // started, the server finishes and saves it, so the next time it plays at once.
  const timer = setTimeout(() => controller.abort(), LOCAL_WAIT_MS)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort)
  try {
    const response = await fetch('/chatterbox-tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang }),
      signal: controller.signal,
    })
    if (!response.ok || !(response.headers.get('content-type') || '').startsWith('audio/')) {
      checkLocalChatterbox(true)
      return null
    }
    const blob = await response.blob()
    if (!blob.size) return null
    const url = URL.createObjectURL(blob)
    localCache.set(key, url)
    if (localCache.size > MAX_CACHE) {
      const [oldKey, oldUrl] = localCache.entries().next().value
      localCache.delete(oldKey)
      URL.revokeObjectURL(oldUrl)
    }
    return url
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

const mentorCache = new Map()
let mentorDownUntil = 0
let mentorQuotaUntil = 0

/** Speech from the local mentor (/adam-lesson-voice). Skipped for a minute after a failure. */
async function getMentorAudio(text, lang, signal, speaker) {
  if (!speaker && Date.now() < mentorDownUntil) return null
  const key = `${speaker || 'auto'}|${lang}|${text}`
  if (mentorCache.has(key)) return mentorCache.get(key)
  if (Date.now() < mentorQuotaUntil) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), speaker ? 16000 : 6000)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  try {
    if (signal?.aborted) return null
    let blob
    let timeline
    if (speaker) {
      const speech = await fetchTimedMentorSpeech(text, lang, controller.signal, speaker)
      blob = new Blob([speech.bytes], { type: 'audio/mpeg' })
      timeline = speech.timeline
    } else {
      const response = await fetch('/adam-lesson-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, approved: true }),
        signal: controller.signal,
      })
      if (!response.ok || !(response.headers.get('content-type') || '').startsWith('audio/')) {
        mentorDownUntil = Date.now() + 60000
        return null
      }
      blob = await response.blob()
    }
    if (!blob.size || controller.signal.aborted) return null
    const speech = { url: URL.createObjectURL(blob), timeline }
    mentorCache.set(key, speech)
    if (mentorCache.size > MAX_CACHE) {
      const [oldKey, oldSpeech] = mentorCache.entries().next().value
      mentorCache.delete(oldKey)
      URL.revokeObjectURL(oldSpeech.url)
    }
    return speech
  } catch (error) {
    if (error.message === 'mentor-quota') mentorQuotaUntil = Date.now() + 60000
    if (!speaker && !signal?.aborted) mentorDownUntil = Date.now() + 60000
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

async function getServerAudio(text, lang) {
  const server = getAvatarServer()
  if (!isServerReady(server)) return null
  const voiceId = server.useVoice && server.voiceId ? server.voiceId : null
  const key = `${voiceId || 'default'}|${lang}|${text}`
  if (serverCache.has(key)) return serverCache.get(key)
  const blob = await serverSpeech(text, lang, { voiceId, timeoutMs: 30000 })
  if (!blob?.size) return null
  const url = URL.createObjectURL(blob)
  serverCache.set(key, url)
  if (serverCache.size > MAX_CACHE) {
    const [oldKey, oldUrl] = serverCache.entries().next().value
    serverCache.delete(oldKey)
    URL.revokeObjectURL(oldUrl)
  }
  return url
}

/**
 * @param {string} text Sentence to speak.
 * @param {{ rate?: number, lang?: string, muted?: boolean, styleId?: string }} options
 * @returns {Promise<'ended'|'cancelled'|'silent'>} `silent` = no Chatterbox audio was available,
 *   the text stayed on screen for a reading pause.
 */
export function speak(text, options = {}) {
  const style = getVoiceStyle(options.styleId)
  const rate = options.rate ?? style.rate ?? 0.85
  // Arabic text is always read in Arabic, even in the English interface.
  const requestedLang = options.lang || 'ar-SA'
  // Arabic letters → Arabic voice; only Latin letters → English voice, whatever the UI language.
  const hasArabic = /[؀-ۿ]/.test(text || '')
  const onlyLatin = !hasArabic && /[A-Za-z]/.test(text || '')
  const isArabic = hasArabic || (!onlyLatin && !/^en/i.test(requestedLang))
  const requiresMentor = options.voiceSource === 'mentor'
  const lang = isArabic ? 'ar' : 'en'
  const muted = options.muted ?? false

  cancel()
  if (!text) return Promise.resolve('ended')

  return new Promise((resolve) => {
    currentResolve = resolve
    const myToken = token
    let settled = false
    const alive = () => myToken === token && !settled
    const controller = new AbortController()
    pendingAbort = controller

    const done = (reason) => {
      if (!alive()) return
      settled = true
      settle(reason)
    }

    const silentPause = (reason) => {
      if (!alive()) return
      setSpeaking(false)
      waitTimer = setTimeout(() => done(reason), estimateDuration(text, rate))
    }

    if (muted) {
      // Sound is off: keep timing so the speech bubble still has a calm rhythm.
      silentPause('ended')
      return
    }

    const playbackRate = clamp(rate / 0.86, 0.75, 1.25)

    const begin = async () => {
      // Recorded letter sounds and prompts must play immediately, even when cloud TTS is busy.
      if (options.voiceProfile && (!options.companionReply || options.acknowledgement)) {
        const clip = await getBankAudio(text, lang)
        if (!alive()) return
        if (clip && (await playUrl(clip, done, {
          playbackRate: clamp(playbackRate * (options.pitch ?? 1), 0.65, 1.45),
          preservePitch: false,
          metadata: { characterId: options.characterId },
        }))) return
        if (!alive()) return
      }
      if (requiresMentor) {
        const speaker = options.characterId || (/^en/i.test(requestedLang) ? 'nora' : 'adam')
        const speech = await getMentorAudio(text, lang, controller.signal, speaker)
        if (alive() && speech && (await playUrl(speech.url, done, {
          playbackRate,
          metadata: { characterId: options.characterId, timeline: speech.timeline },
        }))) return
        if (alive()) {
          const replyLang = speaker === 'nora' ? 'en' : 'ar'
          try {
            const alternate = await getGeminiAudio(text, replyLang, controller.signal, 15000, false, speaker)
            if (alive() && alternate && (await playUrl(alternate, done, { playbackRate, metadata: { characterId: speaker } }))) return
            if (alive() && playDeviceSpeech(text, replyLang, rate, done)) return
          } catch {
            // A refused narration stays as text instead of being sent to another voice.
          }
        }
        silentPause('silent')
        return
      }

      if (options.voiceProfile) {
        try {
          const voice = await getGeminiAudio(text, lang, controller.signal, 24000, false, options.voiceProfile)
          if (alive() && voice && (await playUrl(voice, done, {
            playbackRate,
            metadata: { characterId: options.characterId },
          }))) return
          if (alive() && playDeviceSpeech(text, lang, rate, done, options.pitch)) return
        } catch {
          // Keep refused text out of other speech services.
        }
        silentPause('silent')
        return
      }

      // 0. ElevenLabs when the dev server has a key: the chosen voices, Jessica and Roger.
      let elevenUrl = null
      try {
        elevenUrl = await getElevenAudio(text, lang, controller.signal)
      } catch {
        elevenUrl = null
      }
      if (!alive()) return
      if (elevenUrl && (await playUrl(elevenUrl, done, { playbackRate }))) return
      if (!alive()) return

      // 1. Pre-rendered Chatterbox lines (Arabic and English).
      let bankUrl = null
      try {
        bankUrl = await getBankAudio(text, lang)
      } catch {
        bankUrl = null
      }
      if (!alive()) return
      if (bankUrl && (await playUrl(bankUrl, done, { playbackRate }))) return
      if (!alive()) return

      // 1b. Gemini speech (free tier), only sentences a lecture video already made: the free
      //     quota is about 10 sentences a day per model, kept for lecture videos.
      // (Skipped when Colab is connected with the child's own chosen voice.)
      //     A new sentence (the companion's own reply) is made live when ElevenLabs is not
      //     available: it takes about 2 seconds, and otherwise the companion would stay silent.
      const ownVoice = isServerReady(getAvatarServer()) && getAvatarServer()?.useVoice
      let geminiUrl = null
      try {
        if (!ownVoice) geminiUrl = await getGeminiAudio(text, lang, controller.signal, options.live === false ? 4000 : 9000, options.live === false)
      } catch {
        geminiUrl = null
      }
      if (!alive()) return
      if (geminiUrl && (await playUrl(geminiUrl, done, { playbackRate }))) return
      if (!alive()) return

      // 1c. The voice-mentor app on this computer (ElevenLabs with its own key), when it runs.
      let mentorUrl = null
      try {
        if (!ownVoice) mentorUrl = (await getMentorAudio(text, lang, controller.signal))?.url
      } catch {
        mentorUrl = null
      }
      if (!alive()) return
      if (mentorUrl && (await playUrl(mentorUrl, done, { playbackRate }))) return
      if (!alive()) return

      // 2–3. Colab's GPU is much faster, so when it is connected it goes first and this
      // computer is the backup; otherwise this computer first.
      const tryLocal = async () => {
        let url = null
        try {
          url = await getLocalAudio(text, lang, controller.signal)
        } catch {
          url = null
        }
        return alive() && Boolean(url) && (await playUrl(url, done, { playbackRate }))
      }
      const tryServer = async () => {
        let url = null
        try {
          url = await getServerAudio(text, lang)
        } catch {
          url = null
        }
        return alive() && Boolean(url) && (await playUrl(url, done, { playbackRate }))
      }
      const order = isServerReady(getAvatarServer()) ? [tryServer, tryLocal] : [tryLocal, tryServer]
      for (const attempt of order) {
        if (await attempt()) return
        if (!alive()) return
      }

      // 4. No Chatterbox audio: text only.
      silentPause('silent')
    }

    begin()
  })
}

/**
 * The audio URL for a sentence without playing it (the lecture video renderer records it).
 * Same order as speak(); local Chatterbox gets a longer wait here because nothing is
 * waiting on screen. Returns { url, engine } or null.
 */
export async function getSpeechUrl(text, { lang = 'ar', signal, geminiCacheOnly = false, voiceSource, characterId } = {}) {
  if (voiceSource === 'mentor') {
    if (signal?.aborted) return null
    const fallback = /^en/i.test(lang) ? 'en' : 'ar'
    const contentLang = /\p{Script=Arabic}/u.test(text) ? 'ar' : /[A-Za-z]/.test(text) ? 'en' : fallback
    const speech = await getMentorAudio(text, contentLang, signal, characterId || (fallback === 'en' ? 'nora' : 'adam'))
    return speech ? { url: speech.url, engine: 'elevenlabs' } : null
  }
  const hasArabic = /[؀-ۿ]/.test(text || '')
  const l = hasArabic ? 'ar' : lang === 'en' ? 'en' : 'ar'
  const attempts = [
    ['elevenlabs', () => getElevenAudio(text, l, signal)],
    ['bank', () => getBankAudio(text, l)],
    ['gemini', () => getGeminiAudio(text, l, signal, geminiCacheOnly ? 4000 : 40000, geminiCacheOnly)],
    ['colab', () => getServerAudio(text, l)],
    ['local', () => getLocalAudio(text, l, signal)],
  ]
  for (const [engine, get] of attempts) {
    if (signal?.aborted) return null
    try {
      const url = await get()
      if (url) return { url, engine }
    } catch {
      /* try the next one */
    }
  }
  return null
}

/** Small helper for sequences (karaoke reading) that should keep one voice. */
export async function speakSequence(items, options = {}) {
  const { onItemStart, onItemEnd, gap = 220, ...rest } = options
  for (let i = 0; i < items.length; i++) {
    if (options.signal?.cancelled) break
    onItemStart?.(items[i], i)
    const reason = await speak(typeof items[i] === 'string' ? items[i] : items[i].text, rest)
    onItemEnd?.(items[i], i)
    if (reason === 'cancelled') break
    if (i < items.length - 1) await delay(gap)
  }
}

export async function speakAloud(text, options) {
  // Convenience wrapper used by screens that don't care about the promise.
  return speak(text, options)
}

export const tts = { speak, cancel, subscribe: subscribeTts, getState: getTtsState, hasArabicVoice }
export default tts

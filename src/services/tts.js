/**
 * tts() — Arabic text-to-speech.
 *
 * Mock/placeholder: the browser's SpeechSynthesis API with an Arabic voice when available.
 * Real: replace the body of speak() with a request to your Arabic TTS provider
 * (ElevenLabs, Azure Neural TTS `ar-SA-ZariyahNeural`, Google WaveNet, etc.),
 * then play the returned audio URL with an <audio> element and resolve on `ended`.
 */
import { clamp, delay } from '../lib/utils'

const listeners = new Set()
let voicesLoaded = false
let arabicVoice = null
let currentUtterance = null
let fallbackTimer = null
let currentResolve = null
let state = { speaking: false, available: false }

const notify = () => listeners.forEach((fn) => fn(state))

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

function refreshVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const voices = window.speechSynthesis.getVoices() || []
  arabicVoice =
    voices.find((v) => /^ar[-_]/i.test(v.lang) && /sa|eg|ae|jo|ps/i.test(v.lang)) ||
    voices.find((v) => /^ar/i.test(v.lang)) ||
    null
  state = { ...state, available: voices.length > 0, arabicVoice: arabicVoice?.name || null }
  notify()
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices()
  window.speechSynthesis.onvoiceschanged = refreshVoices
}

export function hasArabicVoice() {
  return Boolean(arabicVoice)
}

function estimateDuration(text = '', rate = 1) {
  // Arabic ≈ 70–100 ms per character at normal speed. Always leave time to read the icons.
  return clamp((text.length * 92) / Math.max(rate, 0.5), 1200, 12000)
}

export function cancel() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      /* no-op */
    }
  }
  if (fallbackTimer) clearTimeout(fallbackTimer)
  fallbackTimer = null
  currentUtterance = null
  setSpeaking(false)
  if (currentResolve) {
    const resolve = currentResolve
    currentResolve = null
    resolve('cancelled')
  }
}

/**
 * @param {string} text Arabic sentence to speak.
 * @param {{ pitch?: number, rate?: number, lang?: string, muted?: boolean, voiceId?: string }} options
 * @returns {Promise<'ended'|'cancelled'|'unsupported'>}
 */
export function speak(text, options = {}) {
  const { pitch = 1, rate = 0.85, lang = 'ar-SA', muted = false } = options
  cancel()
  if (!text) return Promise.resolve('ended')

  return new Promise((resolve) => {
    currentResolve = resolve
    const finish = (reason) => {
      if (fallbackTimer) clearTimeout(fallbackTimer)
      fallbackTimer = null
      currentUtterance = null
      setSpeaking(false)
      const done = currentResolve
      currentResolve = null
      if (done) done(reason)
    }

    if (muted) {
      // Sound is off: keep timing so the speech bubble still has a calm rhythm.
      setSpeaking(false)
      fallbackTimer = setTimeout(() => finish('ended'), estimateDuration(text, rate))
      return
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      fallbackTimer = setTimeout(() => finish('unsupported'), estimateDuration(text, rate))
      return
    }

    try {
      window.speechSynthesis.cancel()
      const utterance = new window.SpeechSynthesisUtterance(text)
      utterance.lang = lang
      utterance.rate = rate
      utterance.pitch = pitch
      utterance.volume = 0.95
      if (arabicVoice) utterance.voice = arabicVoice
      utterance.onstart = () => setSpeaking(true)
      utterance.onend = () => finish('ended')
      utterance.onerror = () => finish('unsupported')
      currentUtterance = utterance
      window.speechSynthesis.speak(utterance)
      // Some browsers delay `onstart`; animate the mouth right away for a lively tutor.
      setSpeaking(true)
      fallbackTimer = setTimeout(() => finish('ended'), estimateDuration(text, rate) + 2200)
    } catch {
      setSpeaking(false)
      fallbackTimer = setTimeout(() => finish('unsupported'), estimateDuration(text, rate))
    }
  })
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

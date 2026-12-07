/**
 * speechToText() — child read-aloud capture.
 *
 * Mock: returns a friendly, slightly imperfect transcript after a short "listening" delay.
 * Real: stream MediaRecorder audio to Whisper / your STT endpoint and return the transcript.
 * The UI only consumes { text, confidence, matched }, so swapping this is safe.
 */
import { delay } from '../lib/utils'
import { SERVICE_CONFIG, apiPost } from './config'

const MOCK_READINGS = [
  { text: 'بَطَّة', confidence: 0.92, matched: true },
  { text: 'بَطَة', confidence: 0.78, matched: true },
  { text: 'بَطَّة تسبح', confidence: 0.86, matched: true },
]

export async function speechToText({ expected = '', mockIndex = 0, useMock = SERVICE_CONFIG.useMock } = {}) {
  await delay(900 + Math.random() * 700)
  if (!useMock) {
    // Example: audio Blob already captured by the caller would be uploaded here.
    return apiPost('/stt', { expected, language: 'ar' })
  }
  const sample = MOCK_READINGS[mockIndex % MOCK_READINGS.length]
  return { ...sample, expected, mock: true }
}

/** Optional real capture helper — scans for words the child actually read. */
export async function listenOnce({ lang = 'ar-SA', timeoutMs = 4500 } = {}) {
  const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
  if (!Recognition) return speechToText({})
  return new Promise((resolve) => {
    const recognition = new Recognition()
    recognition.lang = lang
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript || ''
      const confidence = event.results?.[0]?.[0]?.confidence || 0.5
      resolve({ text, confidence, matched: true, mock: false })
    }
    recognition.onerror = () => resolve(speechToText({}))
    recognition.onend = () => resolve(speechToText({}))
    recognition.start()
    setTimeout(() => {
      try {
        recognition.stop()
      } catch {
        /* no-op */
      }
    }, timeoutMs)
  })
}

export const stt = { speechToText, listenOnce }
export default stt

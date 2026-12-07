/**
 * Client for the realistic avatar server (server/avatar_server.py, run from
 * colab/Hurouf_Avatar_Server_Colab.ipynb on a Colab GPU).
 *
 *   photo + recorded voice  →  Chatterbox (the app's only voice)  →  SoulX-FlashHead talking video
 *
 * The parent pastes one "connection code" (https://xxx.trycloudflare.com#TOKEN). The token
 * travels in a header, never in a URL. Generated videos are saved on this device (IndexedDB,
 * through AppContext.saveAvatarClip), so they keep working after the Colab session ends.
 */
import { useEffect, useState } from 'react'
import { evenImageFile } from '../lib/evenImage'

const KEY = 'hurouf.avatarServer.v1'

const DEFAULTS = {
  url: '',
  token: '',
  status: 'off', // off | ok | error
  gpu: null,
  voiceId: null,
  voiceSeconds: null,
  avatarId: null,
  photoThumb: null, // small data URL, only for the preview on this device
  useVoice: true, // the companion answers in the cloned voice
  lipsync: false, // server has MuseTalk loaded (fast /talk and /talk/audio)
}

let config = read()
const listeners = new Set()

function read() {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function getAvatarServer() {
  return config
}

export function updateAvatarServer(patch) {
  config = { ...config, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(config))
  } catch {
    /* storage full: keep it in memory */
  }
  listeners.forEach((fn) => fn(config))
  return config
}

export function useAvatarServer() {
  const [value, setValue] = useState(config)
  useEffect(() => {
    listeners.add(setValue)
    setValue(config)
    return () => listeners.delete(setValue)
  }, [])
  return value
}

/** "https://abc.trycloudflare.com#TOKEN" (or the two parts on separate lines) → { url, token } */
export function parseConnectionCode(code = '') {
  const text = String(code).trim()
  const match = text.match(/(https?:\/\/[^\s#]+)\s*[#\s]\s*([A-Za-z0-9_-]{8,})/)
  if (!match) return null
  return { url: match[1].replace(/\/+$/, ''), token: match[2] }
}

export function isServerReady(cfg = config) {
  return Boolean(cfg.url && cfg.token && cfg.status === 'ok')
}

async function call(path, { method = 'GET', json, form, timeoutMs = 30000, signal, as = 'json', cfg = config } = {}) {
  if (!cfg.url || !cfg.token) throw new Error('not-connected')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort)
  try {
    const response = await fetch(`${cfg.url}${path}`, {
      method,
      headers: { 'X-Hurouf-Token': cfg.token, ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body: json ? JSON.stringify(json) : form,
      signal: controller.signal,
    })
    if (!response.ok) {
      let detail = `HTTP ${response.status}`
      try {
        detail = (await response.json()).detail || detail
      } catch {
        /* not JSON */
      }
      const error = new Error(detail)
      error.status = response.status
      throw error
    }
    return as === 'blob' ? response.blob() : response.json()
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

export async function connectAvatarServer(code) {
  const parsed = parseConnectionCode(code)
  if (!parsed) throw new Error('bad-code')
  const health = await call('/health', { cfg: parsed, timeoutMs: 15000 })
  updateAvatarServer({ ...parsed, status: 'ok', gpu: health.gpu || null, lipsync: Boolean(health.lipsync_ready) })
  return health
}

export async function checkAvatarServer() {
  try {
    const health = await call('/health', { timeoutMs: 10000 })
    updateAvatarServer({ status: 'ok', gpu: health.gpu || null, lipsync: Boolean(health.lipsync_ready) })
    return health
  } catch (error) {
    if (config.url) updateAvatarServer({ status: 'error' })
    throw error
  }
}

export function disconnectAvatarServer() {
  updateAvatarServer({ url: '', token: '', status: 'off', gpu: null, voiceId: null, avatarId: null, lipsync: false })
}

export async function uploadVoice(blob, filename = 'voice.webm') {
  const form = new FormData()
  form.append('file', blob, filename)
  const result = await call('/voices', { method: 'POST', form, timeoutMs: 60000 })
  updateAvatarServer({ voiceId: result.voice_id, voiceSeconds: result.seconds })
  return result
}

export async function uploadPhoto(file, thumb) {
  const photo = await evenImageFile(file) // the lip-sync encoder needs an even width and height
  const form = new FormData()
  form.append('file', photo, photo.name || 'photo.jpg')
  const result = await call('/avatars', { method: 'POST', form, timeoutMs: 60000 })
  updateAvatarServer({ avatarId: result.avatar_id, photoThumb: thumb || null })
  return result
}

/**
 * Chatterbox speech for one sentence: in the recorded voice when one is uploaded and turned
 * on, otherwise in Chatterbox's own default voice. Seconds on a T4.
 */
export function serverSpeech(text, lang = 'ar', { voiceId, timeoutMs = 25000, signal } = {}) {
  return call('/tts', {
    method: 'POST',
    json: { text, lang, voice_id: voiceId || null },
    as: 'blob',
    timeoutMs,
    signal,
  })
}

/** Speech in the recorded (cloned) voice only. */
export function cloneSpeech(text, lang = 'ar', options = {}) {
  if (!config.voiceId) return Promise.reject(new Error('no-voice'))
  return serverSpeech(text, lang, { ...options, voiceId: config.voiceId })
}

/** True when the server can move the photo's lips in seconds (MuseTalk loaded) and a photo is up. */
export function canLipsync(cfg = config) {
  return isServerReady(cfg) && Boolean(cfg.lipsync && cfg.avatarId)
}

/**
 * Lips for speech the app already has (bank, ElevenLabs, Gemini, Chatterbox audio): MuseTalk moves
 * the photo's mouth to this exact sound, so the face and the voice match. Returns an MP4 Blob.
 */
export function talkFromAudio(audioBlob, { signal, timeoutMs = 90000 } = {}) {
  if (!config.avatarId) return Promise.reject(new Error('no-photo'))
  const form = new FormData()
  form.append('avatar_id', config.avatarId)
  form.append('file', audioBlob, audioBlob.type.includes('mpeg') ? 'speech.mp3' : 'speech.wav')
  return call('/talk/audio', { method: 'POST', form, as: 'blob', timeoutMs, signal })
}

/** Speech (Chatterbox, cloned voice when there is one) and moving lips in one call. MP4 Blob. */
export function talkFromText(text, lang = 'ar', { signal, timeoutMs = 90000 } = {}) {
  if (!config.avatarId) return Promise.reject(new Error('no-photo'))
  return call('/talk', {
    method: 'POST',
    json: { text, lang, voice_id: config.useVoice ? config.voiceId || null : null, avatar_id: config.avatarId },
    as: 'blob',
    timeoutMs,
    signal,
  })
}

/**
 * Talking video for one sentence. With MuseTalk on the server: the cloned voice through /talk,
 * or else the app's own voice for this line through /talk/audio (seconds). Without it, or if
 * those fail: queues a SoulX job and polls until the MP4 is ready (minutes).
 * onStatus({ status: queued|voice|video|encode|done, position, elapsed })
 */
export async function renderTalkingVideo(text, lang = 'ar', { onStatus, signal } = {}) {
  if (!config.avatarId) throw new Error('no-photo')
  if (canLipsync()) {
    try {
      onStatus?.({ status: 'video' })
      if (config.voiceId && config.useVoice) return await talkFromText(text, lang, { signal })
      const { getSpeechUrl } = await import('./tts')
      const speech = await getSpeechUrl(text, { lang, signal, geminiCacheOnly: true })
      if (speech?.url) {
        const audio = await (await fetch(speech.url)).blob()
        return await talkFromAudio(audio, { signal })
      }
      return await talkFromText(text, lang, { signal })
    } catch (error) {
      if (signal?.aborted) throw error
      console.warn('[avatar] fast lip-sync failed, using the slower video job', error)
    }
  }
  const { job_id: jobId } = await call('/videos', {
    method: 'POST',
    json: { text, lang, voice_id: config.voiceId || null, avatar_id: config.avatarId },
    signal,
  })
  const started = Date.now()
  while (true) {
    if (signal?.aborted) throw new Error('cancelled')
    if (Date.now() - started > 20 * 60 * 1000) throw new Error('timeout')
    await new Promise((resolve) => setTimeout(resolve, 3000))
    let job
    try {
      job = await call(`/jobs/${jobId}`, { timeoutMs: 15000, signal })
    } catch (error) {
      // The tunnel blips now and then; keep polling unless the server says the job is gone.
      if (error.status === 404 || error.status === 401) throw error
      continue
    }
    onStatus?.(job)
    if (job.status === 'error') throw new Error(job.error || 'render-failed')
    if (job.status === 'done') {
      return call(`/jobs/${jobId}/video`, { as: 'blob', timeoutMs: 120000, signal })
    }
  }
}

/** Plays an audio Blob; resolves when it ends (or fails to play). */
export function playBlob(blob, { onStart } = {}) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    const done = (reason) => {
      URL.revokeObjectURL(url)
      resolve(reason)
    }
    audio.onended = () => done('ended')
    audio.onerror = () => done('error')
    audio
      .play()
      .then(() => onStart?.(audio))
      .catch(() => done('blocked'))
  })
}

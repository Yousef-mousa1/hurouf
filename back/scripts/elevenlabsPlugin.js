/**
 * ElevenLabs voice: POST /eleven-tts inside `vite dev` / `vite preview`.
 *
 * Jessica speaks English and Roger speaks Arabic (ElevenLabs default voices, model
 * eleven_multilingual_v2). The API key stays on this server (ELEVENLABS_API_KEY in
 * .env.local) and never reaches the browser. Every sentence is saved to
 * .elevenlabs/cache/, so each one is paid for once and then plays at once.
 *
 *   GET  /eleven-tts               → { ready, voices: { en, ar }, error }
 *   POST /eleven-tts {text, lang}  → audio/mpeg
 *
 * Optional: ELEVENLABS_VOICE_EN / ELEVENLABS_VOICE_AR (voice ids or names),
 * ELEVENLABS_MODEL (default eleven_multilingual_v2), HUROUF_ELEVEN=off.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CACHE = join(ROOT, '.elevenlabs', 'cache')
const API = 'https://api.elevenlabs.io/v1'
const MAX_TEXT = 400
// Known ids of the default voices; looked up by name first in case they change.
const KNOWN = { jessica: 'cgSgspJ2msm6clMCkdW9', roger: 'CwhRBWXzGAHq8TQ4Fs17', jessa: 'yj30vwTGJxSHezdAGsv9', library2: 'UR972wNGq3zluze0LoIp' }
// Voices a request may pick for a side-by-side test (POST {voice}); anything else is ignored.
const TRY = new Set(Object.values(KNOWN))

function normalize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
}

function sendJson(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(data))
}

function readBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 16 * 1024) rejectBody(new Error('too large'))
      else chunks.push(chunk)
    })
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')))
    req.on('error', rejectBody)
  })
}

export default function elevenlabsPlugin(env = {}) {
  const key = env.ELEVENLABS_API_KEY || process.env.ELEVENLABS_API_KEY
  const off = (env.HUROUF_ELEVEN || process.env.HUROUF_ELEVEN) === 'off'
  const model = env.ELEVENLABS_MODEL || 'eleven_multilingual_v2'
  // Voice Library voices (English yj30vwTGJxSHezdAGsv9, Arabic UR972wNGq3zluze0LoIp were
  // tried) only work through the API on a paid plan; on HTTP 402 a voice falls back to the
  // default voice for its language.
  // Chosen for now: the default voices Jessica (English) and Roger (Arabic). The library
  // voices above can be set with ELEVENLABS_VOICE_EN / _AR once the plan is paid.
  const wanted = { en: env.ELEVENLABS_VOICE_EN || 'Jessica', ar: env.ELEVENLABS_VOICE_AR || 'Roger' }
  const FALLBACK = { en: KNOWN.jessica, ar: KNOWN.roger }
  const blocked = new Map() // voice id → time it was refused for the plan
  const BLOCK_MS = 10 * 60 * 1000 // try the chosen voice again after 10 minutes (plan may change)
  const isBlocked = (id) => blocked.has(id) && Date.now() - blocked.get(id) < BLOCK_MS
  // Out of characters: stop calling ElevenLabs for a while so the app falls back at once.
  let quotaOutAt = 0
  const QUOTA_MS = 30 * 60 * 1000
  const quotaOut = () => Date.now() - quotaOutAt < QUOTA_MS
  let voices = null // { en: id, ar: id }
  let lastError = null
  const inflight = new Map()

  async function resolveVoices() {
    if (voices) return voices
    const out = {}
    let list = []
    try {
      const response = await fetch(`${API}/voices`, { headers: { 'xi-api-key': key } })
      if (response.ok) list = (await response.json()).voices || []
      else lastError = `voices ${response.status}`
    } catch (error) {
      lastError = String(error.message || error)
    }
    for (const lang of ['en', 'ar']) {
      const want = wanted[lang]
      const byId = list.find((v) => v.voice_id === want)
      const byName = list.find((v) => String(v.name || '').toLowerCase().split(/[\s-]/)[0] === want.toLowerCase())
      out[lang] = byId?.voice_id || byName?.voice_id || KNOWN[want.toLowerCase()] || want
    }
    voices = out
    return out
  }

  async function synthesize(text, lang, file, voiceId) {
    const ids = await resolveVoices()
    const response = await fetch(`${API}/text-to-speech/${voiceId || ids[lang]}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.2, use_speaker_boost: true },
      }),
      signal: AbortSignal.timeout(60000),
    })
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 200)
      lastError = `ElevenLabs ${response.status} ${detail}`
      const error = new Error(lastError)
      error.planRequired = response.status === 402 || /paid_plan_required|library voices/i.test(detail)
      if (/quota_exceeded|credits remaining/i.test(detail)) quotaOutAt = Date.now()
      throw error
    }
    const audio = Buffer.from(await response.arrayBuffer())
    if (!audio.length) throw new Error('empty audio')
    writeFileSync(`${file}.part`, audio)
    renameSync(`${file}.part`, file)
    lastError = null
    return file
  }

  async function handle(req, res) {
    if (req.method === 'GET') {
      if (!key || off) return sendJson(res, 200, { ready: false, error: off ? 'off' : 'no key' })
      if (quotaOut()) return sendJson(res, 200, { ready: false, error: 'quota exceeded', retryInMinutes: Math.ceil((QUOTA_MS - (Date.now() - quotaOutAt)) / 60000) })
      const ids = await resolveVoices()
      const using = Object.fromEntries(Object.entries(ids).map(([lang, id]) => [lang, isBlocked(id) ? FALLBACK[lang] : id]))
      const needsPlan = Object.keys(ids).filter((lang) => isBlocked(ids[lang]))
      return sendJson(res, 200, { ready: true, voices: using, chosen: ids, needsPaidPlan: needsPlan, model, error: lastError })
    }
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'method' })
    if (!key || off) return sendJson(res, 503, { error: off ? 'off' : 'ELEVENLABS_API_KEY is not set in .env.local' })

    let payload
    try {
      payload = JSON.parse(await readBody(req))
    } catch {
      return sendJson(res, 400, { error: 'bad json' })
    }
    const text = String(payload?.text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
    if (!text) return sendJson(res, 400, { error: 'text required' })
    const lang = String(payload?.lang || 'ar').startsWith('en') ? 'en' : 'ar'
    const ids = await resolveVoices()
    const picked = TRY.has(payload?.voice) ? payload.voice : ids[lang]
    const strict = TRY.has(payload?.voice) // a test of one voice never falls back
    mkdirSync(CACHE, { recursive: true })

    const render = async (voiceId) => {
      const id = createHash('sha1').update(`${model}|${voiceId}|${lang}|${normalize(text)}`).digest('hex').slice(0, 20)
      const file = join(CACHE, `${id}.mp3`)
      if (!existsSync(file) || statSync(file).size === 0) {
        if (!inflight.has(id)) inflight.set(id, synthesize(text, lang, file, voiceId).finally(() => inflight.delete(id)))
        await inflight.get(id)
      }
      return file
    }
    try {
      let file
      let used = picked
      if (quotaOut()) {
        const id = createHash('sha1').update(`${model}|${used}|${lang}|${normalize(text)}`).digest('hex').slice(0, 20)
        const cached = join(CACHE, `${id}.mp3`)
        if (!existsSync(cached)) return sendJson(res, 503, { error: 'quota exceeded' })
      }
      if (!strict && isBlocked(picked)) used = FALLBACK[lang]
      try {
        file = await render(used)
      } catch (error) {
        if (strict || !error.planRequired || used === FALLBACK[lang]) throw error
        blocked.set(used, Date.now())
        used = FALLBACK[lang]
        file = await render(used)
      }
      res.statusCode = 200
      res.setHeader('X-Voice-Id', used)
      res.setHeader('Content-Type', 'audio/mpeg')
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      res.end(readFileSync(file))
    } catch (error) {
      sendJson(res, 503, { error: String(error.message || error).slice(0, 300) })
    }
  }

  const mount = (server) => {
    server.middlewares.use('/eleven-tts', (req, res) => {
      handle(req, res).catch((error) => sendJson(res, 500, { error: String(error) }))
    })
  }
  return { name: 'hurouf-elevenlabs', configureServer: mount, configurePreviewServer: mount }
}

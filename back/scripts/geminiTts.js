/**
 * Gemini speech (free tier): POST /gemini-tts {text, lang} → audio/wav.
 *
 * Used for lecture narration, whose sentences come from the teacher's PDF and so are never
 * in the pre-recorded bank. The key stays on this server. Each sentence is saved in
 * .gemini-tts/ (git-ignored), so it is generated once. The text sent is lesson text only;
 * lectureFromFile already removed student names before the lesson was written.
 *
 * Google documents two request shapes; the classic generateContent one is tried first and
 * the Interactions one second. Whichever works is remembered.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CACHE = join(process.env.VERCEL ? tmpdir() : ROOT, '.gemini-tts')
const API = 'https://generativelanguage.googleapis.com/v1beta'
const MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts']
const VOICE = 'Sulafat' // "warm" in Google's voice list
// A style line before the text gets read aloud by the model, so the text goes alone;
// the app slows playback a little instead.
const STYLE = { ar: '', en: '' }
const RATE = 24000

let lastError = null
let working = null // { model, shape }
const skip = new Set()
let coolUntil = 0 // per-minute limit: everything waits
const spentUntil = new Map() // per-day limit of one model: that model rests, the next one is tried

const normalize = (text) => String(text || '').replace(/\s+/g, ' ').trim()

function wavFromPcm(pcm, rate = RATE) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

function toWav(base64, mime = '') {
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.subarray(0, 4).toString() === 'RIFF') return bytes
  const rate = Number(/rate=(\d+)/.exec(mime)?.[1]) || RATE
  return wavFromPcm(bytes, rate)
}

async function post(url, key, body, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    const json = await response.json().catch(() => ({}))
    return { status: response.status, json }
  } finally {
    clearTimeout(timer)
  }
}

const SHAPES = {
  async generate(model, key, text, lang) {
    const { status, json } = await post(
      `${API}/models/${model}:generateContent`,
      key,
      {
        contents: [{ role: 'user', parts: [{ text: STYLE[lang] ? `${STYLE[lang]} ${text}` : text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
        },
      },
      40000,
    )
    const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
    return { status, json, wav: part ? toWav(part.inlineData.data, part.inlineData.mimeType) : null }
  },
  async interactions(model, key, text, lang) {
    const { status, json } = await post(
      `${API}/interactions`,
      key,
      {
        model,
        input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice: VOICE }] },
      },
      40000,
    )
    const steps = json?.steps || json?.outputs || []
    let audio = null
    for (const step of steps) for (const c of step?.content || []) if (c?.type === 'audio' && c.data) audio = c
    if (!audio && json?.output_audio?.data) audio = json.output_audio
    return { status, json, wav: audio ? toWav(audio.data, audio.mime_type || audio.mimeType) : null }
  },
}

async function synthesize(key, text, lang) {
  const now = Date.now()
  const usable = (m) => !skip.has(m) && !((spentUntil.get(m) || 0) > now)
  const tries = [
    ...(working && usable(working.model) ? [working] : []),
    ...MODELS.filter(usable).flatMap((model) => [
      { model, shape: 'generate' },
      { model, shape: 'interactions' },
    ]),
  ].filter((t, i, all) => all.findIndex((o) => o.model === t.model && o.shape === t.shape) === i)
  for (const t of tries) {
    if ((spentUntil.get(t.model) || 0) > Date.now()) continue
    try {
      const { status, json, wav } = await SHAPES[t.shape](t.model, key, text, lang)
      if (wav?.length > 1000) {
        working = t
        lastError = null
        return wav
      }
      lastError = `${t.model}/${t.shape}: ${status} ${String(json?.error?.message || '').slice(0, 160)}`
      if (status === 429) {
        // Free tier: a few requests a minute, and a daily cap. Wait as long as Google says.
        const details = json?.error?.details || []
        const retry = details.find((d) => String(d['@type']).includes('RetryInfo'))?.retryDelay
        const quota = details.find((d) => String(d['@type']).includes('QuotaFailure'))?.violations?.[0]
        const seconds = Number.parseFloat(retry) || 60
        lastError = `${t.model}: 429 ${quota?.quotaId || ''} limit ${quota?.quotaValue || '?'}; retry in ${Math.round(seconds)}s`
        if (/PerDay/i.test(quota?.quotaId || '')) {
          spentUntil.set(t.model, Date.now() + seconds * 1000)
          if (working?.model === t.model) working = null
          continue
        }
        coolUntil = Date.now() + seconds * 1000
        return null
      }
      if (working) working = null
      if (status === 404 && t.shape === 'interactions') skip.add(t.model)
    } catch (error) {
      lastError = `${t.model}/${t.shape}: ${error.name === 'AbortError' ? 'timeout' : error.message}`
    }
  }
  return null
}

export function geminiTtsMiddleware(key) {
  return async (req, res, next) => {
    if (!req.url?.startsWith('/gemini-tts')) return next()
    const json = (status, body) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify(body))
    }
    if (req.method === 'GET') {
      const now = Date.now()
      const spent = MODELS.filter((m) => (spentUntil.get(m) || 0) > now)
      return json(200, { available: Boolean(key), working, lastError, coolingDown: now < coolUntil, retryInMs: Math.max(0, coolUntil - now), spentToday: spent, allSpent: spent.length === MODELS.length })
    }
    if (req.method !== 'POST') return next()
    if (!key) return json(503, { error: 'no key' })
    let body
    try {
      body = req.body
      if (body === undefined) {
        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
      }
      if (!body || typeof body !== 'object') throw Error('Expected JSON object')
    } catch {
      return json(400, { error: 'bad json' })
    }
    const text = normalize(body.text).slice(0, 2000)
    const lang = body.lang === 'en' ? 'en' : 'ar'
    if (!text) return json(400, { error: 'text required' })

    mkdirSync(CACHE, { recursive: true })
    const id = createHash('sha1').update(`${VOICE}|${lang}|${text}`).digest('hex').slice(0, 20)
    const file = join(CACHE, `${id}.wav`)
    let wav = existsSync(file) ? readFileSync(file) : null
    // cacheOnly: the live companion plays a sentence only if a lecture video already made it,
    // so the small free daily quota is kept for lecture videos.
    if (!wav && body.cacheOnly) return json(404, { error: 'not cached' })
    if (!wav) {
      if (Date.now() < coolUntil) return json(503, { error: 'cooling down', retryInMs: coolUntil - Date.now() })
      wav = await synthesize(key, text, lang)
      if (!wav) return json(502, { error: 'no audio', detail: lastError })
      writeFileSync(`${file}.tmp`, wav)
      renameSync(`${file}.tmp`, file)
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'audio/wav')
    res.setHeader('Cache-Control', 'no-store')
    res.end(wav)
  }
}

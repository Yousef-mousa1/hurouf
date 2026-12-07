/**
 * Local Chatterbox — POST /chatterbox-tts inside `vite dev` / `vite preview`.
 *
 * Runs ai/avatar/chatterbox_worker.py on this computer (its own Python venv in .chatterbox/),
 * so the app speaks every sentence in the Chatterbox voice without Colab or internet.
 * The model loads once and stays warm. Every sentence is saved to
 * .chatterbox/cache/, so it is generated only once and plays instantly afterwards.
 *
 *   GET  /chatterbox-tts               → { ready, loading, error, device }
 *   POST /chatterbox-tts {text, lang}  → audio/wav
 *
 * Setup (once):  npm run voice:setup
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const PYTHON = process.env.CHATTERBOX_PYTHON || join(ROOT, '.chatterbox', 'venv', 'bin', 'python')
const WORKER = join(ROOT, 'ai', 'avatar', 'chatterbox_worker.py')
const CACHE = join(ROOT, '.chatterbox', 'cache')
const MAX_TEXT = 400

function normalize(text = '') {
  return String(text)
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
}

class Worker {
  constructor() {
    this.child = null
    this.ready = false
    this.loading = false
    this.error = null
    this.device = null
    this.pending = new Map()
    this.queue = Promise.resolve()
    this.seq = 0
    this.buffer = ''
  }

  status() {
    return {
      installed: existsSync(PYTHON),
      ready: this.ready,
      loading: this.loading,
      error: this.error,
      device: this.device,
    }
  }

  start() {
    if (this.child || !existsSync(PYTHON)) return
    this.loading = true
    this.error = null
    const child = spawn(PYTHON, [WORKER], {
      cwd: ROOT,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTORCH_ENABLE_MPS_FALLBACK: '1', TOKENIZERS_PARALLELISM: 'false' },
    })
    this.child = child
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      this.buffer += chunk
      let index
      while ((index = this.buffer.indexOf('\n')) !== -1) {
        const line = this.buffer.slice(0, index).trim()
        this.buffer = this.buffer.slice(index + 1)
        if (line) this.onLine(line)
      }
    })
    child.stderr.on('data', (chunk) => {
      const text = String(chunk).trim()
      if (text && !/Warning|warn|it\/s|%\|/.test(text)) console.log(`[chatterbox] ${text.slice(0, 300)}`)
    })
    child.on('exit', (code) => {
      this.child = null
      this.ready = false
      this.loading = false
      if (!this.error) this.error = `worker stopped (${code})`
      for (const { reject } of this.pending.values()) reject(new Error(this.error))
      this.pending.clear()
    })
  }

  onLine(line) {
    let message
    try {
      message = JSON.parse(line)
    } catch {
      return
    }
    if ('ready' in message) {
      this.loading = false
      this.ready = Boolean(message.ready)
      this.device = message.device || null
      this.error = message.ready ? null : message.error || 'load failed'
      if (message.ready) console.log(`[chatterbox] ready on ${message.device} in ${message.load_seconds}s`)
      else console.log(`[chatterbox] ${this.error}`)
      return
    }
    const waiter = this.pending.get(message.id)
    if (!waiter) return
    this.pending.delete(message.id)
    if (message.ok) waiter.resolve(message)
    else waiter.reject(new Error(message.error || 'failed'))
  }

  async waitReady(timeoutMs = 10 * 60 * 1000) {
    this.start()
    const started = Date.now()
    while (!this.ready) {
      if (!this.child && !this.loading) throw new Error(this.error || 'not installed')
      if (Date.now() - started > timeoutMs) throw new Error('model is still loading')
      await new Promise((r) => setTimeout(r, 300))
    }
  }

  /** One sentence at a time: the model is not thread-safe. */
  synthesize(text, lang, out, isWanted = () => true) {
    const run = async () => {
      await this.waitReady()
      // The child already moved on: skip, so the current sentence is not stuck behind it.
      if (!isWanted()) throw new Error('cancelled')
      const id = `r${++this.seq}`
      const tmp = `${out}.part.wav`
      await new Promise((resolveJob, rejectJob) => {
        this.pending.set(id, { resolve: resolveJob, reject: rejectJob })
        this.child.stdin.write(`${JSON.stringify({ id, text, lang, ref: null, out: tmp })}\n`)
      })
      renameSync(tmp, out)
      return out
    }
    const job = this.queue.then(run, run)
    this.queue = job.catch(() => {})
    return job
  }
}

const worker = new Worker()
const inflight = new Map()
const waiting = new Map() // key → number of open requests for it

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

function sendJson(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(data))
}

async function handle(req, res) {
  if (req.method === 'GET') {
    // Asking for the status also wakes the model, so the first sentence is faster.
    worker.start()
    return sendJson(res, 200, worker.status())
  }
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'method' })

  let payload
  try {
    payload = JSON.parse(await readBody(req))
  } catch {
    return sendJson(res, 400, { error: 'bad json' })
  }
  const text = String(payload?.text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
  if (!text) return sendJson(res, 400, { error: 'text required' })
  const lang = String(payload?.lang || 'ar').startsWith('en') ? 'en' : 'ar'
  if (!existsSync(PYTHON)) return sendJson(res, 503, { error: 'not installed', hint: 'npm run voice:setup' })

  mkdirSync(CACHE, { recursive: true })
  const key = createHash('sha1').update(`${lang}|${normalize(text)}`).digest('hex').slice(0, 20)
  const file = join(CACHE, `${key}.wav`)

  try {
    if (!existsSync(file) || statSync(file).size === 0) {
      waiting.set(key, (waiting.get(key) || 0) + 1)
      let open = true
      res.on('close', () => {
        if (!open) return
        open = false
        waiting.set(key, Math.max(0, (waiting.get(key) || 1) - 1))
      })
      if (!inflight.has(key)) {
        inflight.set(
          key,
          worker
            .synthesize(text, lang, file, () => (waiting.get(key) || 0) > 0)
            .finally(() => inflight.delete(key)),
        )
      }
      try {
        await inflight.get(key)
      } finally {
        if (open) {
          open = false
          waiting.set(key, Math.max(0, (waiting.get(key) || 1) - 1))
        }
      }
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'audio/wav')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.end(readFileSync(file))
  } catch (error) {
    sendJson(res, 503, { error: String(error.message || error).slice(0, 300) })
  }
}

export default function chatterboxPlugin() {
  const mount = (server) => {
    server.middlewares.use('/chatterbox-tts', (req, res) => {
      handle(req, res).catch((error) => sendJson(res, 500, { error: String(error) }))
    })
  }
  return {
    name: 'hurouf-chatterbox',
    configureServer: mount,
    configurePreviewServer: mount,
  }
}

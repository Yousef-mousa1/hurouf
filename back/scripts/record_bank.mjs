#!/usr/bin/env node
/**
 * Records every fixed sentence of the app (ElevenLabs or Chatterbox), so it plays at once with
 * no server (also on Vercel). The sentences come from the source: every Arabic string, the
 * English UI strings and English sentences written in the code. Lines with ${...} change at
 * run time and are left to the live voice.
 *
 *   node back/scripts/record_bank.mjs --list               count the sentences, record nothing
 *   --max-rank 5                                      only the most-heard lines (0 companion … 5 data, 6 the rest)
 *   HUROUF_SERVER='https://x.trycloudflare.com#TOKEN' node back/scripts/record_bank.mjs   Chatterbox on Colab
 *   node back/scripts/record_bank.mjs --engine elevenlabs [--dev http://localhost:5174]   ElevenLabs
 *   node back/scripts/record_bank.mjs --engine local --songs   Chatterbox on this computer (/chatterbox-tts of
 *       the running dev server), only the letter chants, in letter order (ا ب ت …)
 *
 * HUROUF_SERVER is the link code from the Colab notebook (never stored in a file). ElevenLabs
 * goes through the running dev server (/eleven-tts), so the API key stays in .env.local.
 * The run can be stopped and started again: lines already recorded by the same engine are
 * skipped. An ElevenLabs line replaces the Chatterbox line for the same sentence.
 * Files are AAC (.m4a, made with macOS afconvert) to keep the bank small.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const BANK = join(ROOT, 'front', 'public', 'audio', 'bank')
const LINES_DIR = join(BANK, 'lines')
const MANIFEST = join(BANK, 'manifest.json')
const MAX_TEXT = 400

// Same normalization as src/services/voiceBank.js, so a line is matched however it is spelled.
export function normalizeLine(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (/\.(js|jsx)$/.test(name)) out.push(path)
  }
  return out
}

const LITERAL = /(["'`])((?:(?!\1)[^\\\n]|\\.)+?)\1/g
const ARABIC = /[ء-ي]/g
const unescape = (s) => s.replace(/\\n/g, ' ').replace(/\\(["'`\\])/g, '$1')

function looksArabicSentence(s) {
  if (s.includes('${') || /[[\]\\^$|{}<>=]/.test(s)) return false
  return (s.match(ARABIC) || []).length >= 2
}

function looksEnglishSentence(s) {
  if (s.includes('${') || ARABIC.test(s)) return false
  ARABIC.lastIndex = 0
  if (!/^[A-Z][A-Za-z0-9 ,.'’!?—–:;()\-]+$/.test(s)) return false
  return wordy(s)
}

// Real words, not SVG paths ("M60 16l11.8 ...") or codes ("en-US").
function wordy(s) {
  const words = s.trim().split(/\s+/).filter((w) => /^[A-Za-z’']{2,}[.,!?:;]*$/.test(w))
  const digits = (s.match(/\d/g) || []).length
  return words.length >= 2 && digits / s.length < 0.15
}

export function collectLines() {
  const found = new Map() // key → { text, lang }
  let rank = 9
  const add = (text, lang) => {
    const clean = unescape(text).replace(/\s+/g, ' ').trim()
    if (!clean || clean.length > MAX_TEXT) return
    const key = `${lang}|${normalizeLine(clean)}`
    if (!normalizeLine(clean) || found.has(key)) return
    found.set(key, { text: clean, lang, rank })
  }
  // Most-heard lines first, so a small voice quota covers what the child hears most:
  // the companion and characters, the home and lesson screens, then lesson content, then the rest.
  const RANKS = [
    [/data[\\/]characters\.js$/, 0],
    [/components[\\/]voice[\\/]/, 0],
    [/i18n[\\/]strings\.js$/, 1],
    [/data[\\/]voices\.js$/, 1],
    [/screens[\\/](Home|Lesson|Onboarding)/, 2],
    [/agents[\\/]/, 2],
    [/data[\\/](lessons|letters)\.js$/, 3],
    [/screens[\\/](Exam|Writing|Focus|Break)/, 4],
    [/data[\\/]/, 5],
  ]
  for (const file of walk(join(ROOT, 'front', 'src'))) {
    rank = (RANKS.find(([re]) => re.test(file)) || [null, 6])[1]
    const source = readFileSync(file, 'utf8')
    const isStrings = file.endsWith(join('i18n', 'strings.js'))
    let match
    LITERAL.lastIndex = 0
    while ((match = LITERAL.exec(source))) {
      const text = match[2]
      // Skip object keys ("home.title":) and imports.
      const after = source.slice(LITERAL.lastIndex, LITERAL.lastIndex + 2)
      if (/^\s*:/.test(after) && !/\s/.test(text)) continue
      if (looksArabicSentence(text)) add(text, 'ar')
      else if (looksEnglishSentence(text)) add(text, 'en')
      else if (isStrings && !/[{}]/.test(text) && /^[A-Za-z]{2,}/.test(text) && !/^[a-z]+(\.[a-zA-Z]+)+$/.test(text) && !/^\s*:/.test(after)) add(text, 'en')
    }
  }
  return [...found.values()].sort((a, b) => a.rank - b.rank)
}

function loadManifest() {
  try {
    return JSON.parse(readFileSync(MANIFEST, 'utf8'))
  } catch {
    return { engine: 'chatterbox', lines: [] }
  }
}

function saveManifest(manifest) {
  manifest.note =
    'Pre-rendered Chatterbox lines (Arabic and English). Recorded with back/scripts/record_bank.mjs on the Colab server; lang defaults to ar.'
  const tmp = `${MANIFEST}.tmp`
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`)
  renameSync(tmp, MANIFEST)
}

function parseServer(code) {
  const [url, token] = String(code || '').trim().split('#')
  if (!/^https:\/\//.test(url || '') || !token) throw new Error('Set HUROUF_SERVER to the Colab link code (https://...#TOKEN).')
  return { url: url.replace(/\/+$/, ''), token }
}

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name)
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const ENGINE_ARG = arg('--engine', 'chatterbox')
const ENGINE = ENGINE_ARG === 'elevenlabs' ? 'elevenlabs' : 'chatterbox'
const LOCAL = ENGINE_ARG === 'local' // Chatterbox on this computer: same voice, saved as engine "chatterbox"
const SONGS = process.argv.includes('--songs')

/** The letter chants (data/letterSongs.js) in letter order: Arabic lines and words first, then English. */
async function collectSongLines() {
  const { getLetterSong, SONG_LETTERS } = await import('../../front/src/data/letterSongs.js')
  const ar = []
  const en = []
  for (const letter of SONG_LETTERS) {
    const song = getLetterSong(letter)
    for (const line of song.lines) ar.push({ text: line.ar, lang: 'ar' })
    for (const word of song.words) ar.push({ text: word.word, lang: 'ar' })
    for (const line of song.lines) en.push({ text: line.en, lang: 'en' })
  }
  const seen = new Set()
  return [...ar, ...en].filter((l) => {
    const key = `${l.lang}|${normalizeLine(l.text)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
const DEV = arg('--dev', 'http://localhost:5174').replace(/\/+$/, '')

class OutOfCredits extends Error {}

async function record(server, line, out) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = LOCAL
        ? await fetch(`${DEV}/chatterbox-tts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: line.text, lang: line.lang }),
            signal: AbortSignal.timeout(20 * 60000),
          })
        : ENGINE === 'elevenlabs'
          ? await fetch(`${DEV}/eleven-tts`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: line.text, lang: line.lang }),
              signal: AbortSignal.timeout(90000),
            })
          : await fetch(`${server.url}/tts`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Hurouf-Token': server.token },
              body: JSON.stringify({ text: line.text, lang: line.lang }),
              signal: AbortSignal.timeout(180000),
            })
      if (!response.ok) {
        const detail = (await response.text().catch(() => '')).slice(0, 300)
        if (/quota|credits|401|insufficient|payment/i.test(detail)) throw new OutOfCredits(detail)
        throw new Error(`HTTP ${response.status} ${detail}`)
      }
      const wav = `${out}.src`
      writeFileSync(wav, Buffer.from(await response.arrayBuffer()))
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', '-c', '1', wav, `${out}.part.m4a`])
      unlinkSync(wav)
      renameSync(`${out}.part.m4a`, out)
      return true
    } catch (error) {
      if (error instanceof OutOfCredits) throw error
      console.log(`  retry ${attempt}: ${String(error.message || error).slice(0, 120)}`)
      await new Promise((r) => setTimeout(r, 5000 * attempt))
    }
  }
  return false
}

async function main() {
  const maxRank = Number(arg('--max-rank', 99)) // e.g. --max-rank 5: only the most-heard lines
  const lines = SONGS ? await collectSongLines() : collectLines().filter((l) => l.rank <= maxRank)
  const counts = lines.reduce((acc, l) => ((acc[l.lang] = (acc[l.lang] || 0) + 1), acc), {})
  console.log(`sentences: ${lines.length}`, counts)
  if (process.argv.includes('--list')) {
    if (process.argv.includes('--print')) for (const l of lines) console.log(l.lang, l.text)
    return
  }

  const server = ENGINE === 'chatterbox' && !LOCAL ? parseServer(process.env.HUROUF_SERVER) : null
  if (ENGINE === 'elevenlabs') {
    const status = await fetch(`${DEV}/eleven-tts`).then((r) => r.json()).catch(() => null)
    if (!status?.ready) throw new Error(`ElevenLabs is not ready on ${DEV}: ${status?.error || 'dev server not running'}`)
  }
  mkdirSync(LINES_DIR, { recursive: true })
  const manifest = loadManifest()
  const engineOf = (l) => l.engine || 'chatterbox'
  const have = new Set(
    // Chatterbox only fills gaps: it never replaces an ElevenLabs line.
    manifest.lines.filter((l) => ENGINE === 'chatterbox' || engineOf(l) === ENGINE).map((l) => `${l.lang || 'ar'}|${normalizeLine(l.text)}`),
  )
  const todo = lines.filter((l) => !have.has(`${l.lang}|${normalizeLine(l.text)}`))
  console.log(`already in the bank: ${lines.length - todo.length}, to record: ${todo.length}`)

  let done = 0
  let failed = 0
  const started = Date.now()
  for (const line of todo) {
    const key = `${line.lang}|${normalizeLine(line.text)}`
    const id = createHash('sha1').update(ENGINE === 'chatterbox' ? key : `${ENGINE}|${key}`).digest('hex').slice(0, 16)
    const out = join(LINES_DIR, `${id}.m4a`)
    let ok = false
    try {
      ok = existsSync(out) || (await record(server, line, out))
    } catch (error) {
      saveManifest(manifest)
      console.log(`STOPPED: out of ElevenLabs credits or key refused after ${done} lines. ${String(error.message).slice(0, 200)}`)
      process.exit(2)
    }
    if (ok) {
      // The new engine's line replaces any older line for the same sentence.
      manifest.lines = manifest.lines.filter((l) => {
        const same = `${l.lang || 'ar'}|${normalizeLine(l.text)}` === key
        if (same && l.file && join(BANK, l.file) !== out && existsSync(join(BANK, l.file))) unlinkSync(join(BANK, l.file))
        return !same
      })
      manifest.lines.push({ text: line.text, lang: line.lang, file: relative(BANK, out), engine: ENGINE })
      done += 1
      if (done % 10 === 0) saveManifest(manifest)
    } else failed += 1
    const per = (Date.now() - started) / Math.max(done + failed, 1) / 1000
    console.log(`[${done + failed}/${todo.length}] ${ok ? 'ok' : 'FAILED'} ${line.lang} ${line.text.slice(0, 50)}  (~${Math.round(((todo.length - done - failed) * per) / 60)} min left)`)
  }
  saveManifest(manifest)
  console.log(`finished: ${done} recorded, ${failed} failed`)
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})

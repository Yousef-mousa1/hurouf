/**
 * Server agent — POST /api/agent inside `vite dev` / `vite preview`.
 *
 * The orchestrator: one Claude call per sentence the child says. Claude reads the sentence and
 * a small context, picks which agent should handle it (companion, planner, tutor, wellbeing),
 * writes the reply in the character's voice, and chooses one app action. The answer is a
 * validated JSON object (structured outputs), so the frontend can act on it safely.
 *
 * Providers, in order: Claude (ANTHROPIC_API_KEY), then Google Gemini on its free tier
 * (GEMINI_API_KEY, a Flash model), then nothing: the endpoint answers 503 and the frontend
 * uses its local brain (canned bilingual replies). Keys stay in .env.local on this machine and
 * never reach the browser. Before text goes to the free tier, names, numbers and e-mail
 * addresses the child says are removed (see redact()).
 */
import { geminiTtsMiddleware } from './geminiTts.js'
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'

const MODEL = 'claude-opus-5-5'

const Decision = z.object({
  agent: z.enum(['companion', 'planner', 'tutor', 'wellbeing']),
  reply: z.string(),
  action: z.object({
    type: z.enum(['none', 'navigate', 'command']),
    to: z.enum(['home', 'lesson', 'exam', 'writing', 'focus', 'break', 'avatar', 'upload']).nullable(),
    command: z.enum(['repeat', 'slower', 'simpler', 'confused']).nullable(),
  }),
  reason: z.string(),
})

const SYSTEM = `You are the orchestrator of "Hurouf", a learning companion for children aged 5-12 with dyslexia and ADHD.
A child talks to their companion character by saying "hey + name". You receive what the child said and a short context.

Decide which agent handles it:
- companion: chat, feelings, jokes, questions about the world. Warm and short.
- planner: the child wants to learn, read, play, take a quiz, write/draw, or go somewhere in the app.
- tutor: the child did not understand, wants something repeated, slower, or explained with pictures.
- wellbeing: the child sounds tired, bored, upset, or frustrated.

Rules for "reply":
- Speak as the character named in the context, in the child's language (Egyptian Arabic when lang is "ar", simple English when lang is "en").
- At most 2 short sentences. Simple words. Never say "wrong" or anything shaming. Encourage effort.
- Never ask for personal information (full name, address, school, phone, photos).
- If the child mentions being hurt, scared at home, or in danger, gently tell them to talk to a trusted adult now, and use agent "wellbeing" with action "none".

Rules for "action":
- navigate: set "to" to one of home, lesson, exam, writing (draw/trace letters), focus (games), break, avatar (choose buddy/voice), upload (add a PDF). Set "command" to null.
- command: set "command" to repeat, slower, simpler (explain with pictures/syllables) or confused. Set "to" to null.
- none: both null.
Prefer the next lesson when the child just wants to learn. If the context lists struggling letters, the planner may mention practising one of them.

"reason": one short sentence for the parent explaining the decision, in the same language as the reply.`

// Gemini (free tier). Tried in order; a model the key cannot use (404/400) is skipped and
// remembered, so later calls go straight to one that works. GEMINI_MODEL overrides the list.
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3.6-flash', 'gemini-2.5-flash'] // fastest first
const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/models'

// The same decision as a JSON schema, for Gemini's structured output.
const DECISION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    agent: { type: 'STRING', enum: ['companion', 'planner', 'tutor', 'wellbeing'] },
    reply: { type: 'STRING' },
    action: {
      type: 'OBJECT',
      properties: {
        type: { type: 'STRING', enum: ['none', 'navigate', 'command'] },
        to: { type: 'STRING', enum: ['home', 'lesson', 'exam', 'writing', 'focus', 'break', 'avatar', 'upload'], nullable: true },
        command: { type: 'STRING', enum: ['repeat', 'slower', 'simpler', 'confused'], nullable: true },
      },
      required: ['type', 'to', 'command'],
    },
    reason: { type: 'STRING' },
  },
  required: ['agent', 'reply', 'action', 'reason'],
}

/**
 * Remove personal details before text leaves for a free-tier service: "my name is X" / "اسمي X",
 * a known child name from the context, e-mail addresses and long digit runs (phones, addresses).
 */
export function redact(text = '', names = []) {
  let out = String(text)
  for (const name of names.filter((n) => n && String(n).trim().length > 1)) {
    out = out.split(String(name).trim()).join('[name]')
  }
  return out
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/[0-9٠-٩][0-9٠-٩\s-]{4,}[0-9٠-٩]/g, '[number]')
    .replace(/(my name is|i am called|call me)\s+[A-Za-z\u0600-\u06FF]+/gi, '$1 [name]')
    .replace(/(اسمي|إسمي|انا اسمي|أنا اسمي|ينادونني)\s+[\u0600-\u06FF]+/g, '$1 [name]')
}

let geminiModel = null
const geminiSkip = new Set()

async function decideGemini({ text, lang, context, history }, geminiKey) {
  const names = [context?.childName, context?.studentName].filter(Boolean)
  const safeContext = { ...(context || {}) }
  delete safeContext.childName
  delete safeContext.studentName
  const contents = []
  for (const turn of history || []) {
    if (turn?.child) contents.push({ role: 'user', parts: [{ text: redact(String(turn.child).slice(0, 400), names) }] })
    if (turn?.reply) contents.push({ role: 'model', parts: [{ text: String(turn.reply).slice(0, 400) }] })
  }
  contents.push({
    role: 'user',
    parts: [{ text: `Context: ${JSON.stringify({ lang, ...safeContext }).slice(0, 1500)}\nThe child said: "${redact(String(text).slice(0, 500), names)}"` }],
  })
  const result = await geminiGenerate(geminiKey, {
    system: SYSTEM,
    contents,
    schema: DECISION_SCHEMA,
    maxTokens: 600,
    timeoutMs: 15000,
  })
  if (!result) return null
  let parsed = null
  try {
    parsed = Decision.parse(JSON.parse(result.text))
  } catch {
    parsed = null
  }
  if (!parsed) return null // blocked by safety or not valid: the local brain answers
  return { ...parsed, source: 'llm', provider: `gemini:${result.model}` }
}

/**
 * One Gemini generateContent call with structured JSON output. Tries the models in order:
 * an unknown model is skipped for good, a busy or slow one only this time. Returns
 * { text, model }, or null when the answer was blocked or empty. Throws on key/quota errors.
 */
async function geminiGenerate(geminiKey, { system, contents, schema, maxTokens = 600, timeoutMs = 15000, temperature = 0.6 }) {
  const models = geminiModel
    ? [geminiModel, ...GEMINI_MODELS.filter((m) => m !== geminiModel && !geminiSkip.has(m))]
    : (process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : GEMINI_MODELS).filter((m) => !geminiSkip.has(m))
  let lastError = null
  for (const model of models) {
    let response
    try {
      response = await fetch(`${GEMINI_API}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature, maxOutputTokens: maxTokens },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_LOW_AND_ABOVE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_LOW_AND_ABOVE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_LOW_AND_ABOVE' },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      // Too slow or network hiccup: try the next model.
      lastError = new Error(`gemini ${model}: ${error?.message || error}`)
      continue
    }
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      lastError = new Error(`gemini ${model} ${response.status} ${data?.error?.status || ''} ${String(data?.error?.message || '').slice(0, 200)}`)
      lastError.status = response.status
      // Unknown model for this key: try the next one. Key/quota problems: stop here.
      if (response.status === 404 || (response.status === 400 && /model/i.test(data?.error?.message || ''))) {
        geminiSkip.add(model)
        continue
      }
      // Busy model or its own rate limit: try the next model this time, without skipping it later.
      if (response.status === 503 || response.status === 429) {
        if (geminiModel === model) geminiModel = null
        continue
      }
      throw lastError
    }
    const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || ''
    if (!text) return null
    geminiModel = model
    return { text, model }
  }
  throw lastError || new Error('gemini: no model available')
}

// ---- exam from a PDF or a photo (teacher dashboard)
const EXAM_SYSTEM = `You turn a teacher's worksheet or exam (text extracted from a PDF, a PDF, or a photo) into a short exam for children aged 5-12 with dyslexia, for the app "Hurouf".
Return JSON: { "title": string, "questions": [ { "type", "question", "emoji", "answers", "correct" } ] }.
- type "choice": 2-4 short answers, "correct" is the number (1-4) of the right answer.
- type "truefalse": no answers, "correct" is "صح" or "خطأ" ("true"/"false" for English exams).
- type "listen": the question is read aloud only (e.g. "which letter do you hear first in ..."); 2-4 answers, "correct" is the number.
- type "write": the child writes one Arabic letter; no answers; "correct" is that single letter.
Keep the language of the document. Keep questions short and clear; split long ones. At most 20 questions.
"emoji": one fitting emoji or "". Never include names of students or any personal details; replace them with "".
If the document has no usable questions, return an empty questions list.`

const EXAM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING', enum: ['choice', 'truefalse', 'listen', 'write'] },
          question: { type: 'STRING' },
          emoji: { type: 'STRING' },
          answers: { type: 'ARRAY', items: { type: 'STRING' } },
          correct: { type: 'STRING' },
        },
        required: ['type', 'question', 'answers', 'correct'],
      },
    },
  },
  required: ['title', 'questions'],
}

// ---- lecture from a PDF (the "from your book" screen)
const LECTURE_SYSTEM = `You turn a school text (a chapter, a story, a lesson) into short lessons for children aged 5-12 with dyslexia and ADHD, for the app "Hurouf".
Return JSON: { "title": string, "lessons": [ { "title", "emoji", "slides": [ { "text", "keyword", "en", "emoji" } ], "check": [ { "question", "answers", "correct" } ] } ] }.
- 1 to 6 lessons, in the order of the text. Each lesson has 3 to 6 slides.
- Each slide "text": ONE very short sentence (at most 9 words), simple words, in the document's language. For Arabic, put full harakat (tashkeel) on hard or new words.
- "keyword": the one important word of the slide, copied exactly as it appears in "text".
- "en": a simple English translation of the slide (or "" if the document is in English).
- "emoji": one fitting emoji or "".
- "check": 1 or 2 easy questions about the lesson, each with 2-3 short answers; "correct" is the number (1-3) of the right answer.
- Keep the meaning faithful; leave out exercises, page numbers, headers and footers. Never include names of students or personal details.`

const LECTURE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    lessons: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          emoji: { type: 'STRING' },
          slides: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { text: { type: 'STRING' }, keyword: { type: 'STRING' }, en: { type: 'STRING' }, emoji: { type: 'STRING' } },
              required: ['text', 'keyword'],
            },
          },
          check: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: { question: { type: 'STRING' }, answers: { type: 'ARRAY', items: { type: 'STRING' } }, correct: { type: 'STRING' } },
              required: ['question', 'answers', 'correct'],
            },
          },
        },
        required: ['title', 'slides', 'check'],
      },
    },
  },
  required: ['title', 'lessons'],
}

async function lectureFromFile(body, geminiKey) {
  const names = (body.names || []).filter((n) => typeof n === 'string').slice(0, 200)
  const parts = []
  if (body.text && String(body.text).trim().length > 40) {
    parts.push({ text: `Document text:\n${redact(String(body.text).slice(0, 80000), names)}` })
  } else if (body.data && FILE_TYPES.has(body.mime)) {
    parts.push({ inlineData: { mimeType: body.mime, data: String(body.data) } })
    parts.push({ text: 'Make the lessons from this file.' })
  } else {
    return { error: 'empty' }
  }
  const result = await geminiGenerate(geminiKey, {
    system: LECTURE_SYSTEM,
    contents: [{ role: 'user', parts }],
    schema: LECTURE_SCHEMA,
    maxTokens: 8000,
    timeoutMs: 90000,
    temperature: 0.3,
  })
  if (!result) return { error: 'blocked' }
  return { lecture: JSON.parse(result.text), provider: `gemini:${result.model}` }
}

const FILE_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/heic'])

async function examFromFile(body, geminiKey) {
  const names = (body.names || []).filter((n) => typeof n === 'string').slice(0, 200)
  const parts = []
  if (body.text && String(body.text).trim().length > 20) {
    parts.push({ text: `Document text:\n${redact(String(body.text).slice(0, 60000), names)}` })
  } else if (body.data && FILE_TYPES.has(body.mime)) {
    parts.push({ inlineData: { mimeType: body.mime, data: String(body.data) } })
    parts.push({ text: 'Make the exam from this file.' })
  } else {
    return { error: 'empty' }
  }
  const result = await geminiGenerate(geminiKey, {
    system: EXAM_SYSTEM,
    contents: [{ role: 'user', parts }],
    schema: EXAM_SCHEMA,
    maxTokens: 4000,
    timeoutMs: 60000,
    temperature: 0.2,
  })
  if (!result) return { error: 'blocked' }
  const exam = JSON.parse(result.text)
  return { exam, provider: `gemini:${result.model}` }
}

let lastProviderError = null

let client = null
let clientKey = null

function getClient(apiKey) {
  if (client && clientKey === (apiKey || '')) return client
  client = apiKey ? new Anthropic({ apiKey }) : new Anthropic()
  clientKey = apiKey || ''
  return client
}

function readJson(req, limit = 32 * 1024) {
  if (req.body !== undefined) {
    const data = JSON.stringify(req.body)
    if (!req.body || typeof req.body !== 'object' || Buffer.byteLength(data) > limit) {
      return Promise.reject(new Error('bad JSON'))
    }
    return Promise.resolve(req.body)
  }
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

async function decide({ text, lang, context, history }, apiKey) {
  const anthropic = getClient(apiKey)
  const messages = []
  for (const turn of history || []) {
    if (turn?.child) messages.push({ role: 'user', content: String(turn.child).slice(0, 400) })
    if (turn?.reply) messages.push({ role: 'assistant', content: String(turn.reply).slice(0, 400) })
  }
  messages.push({
    role: 'user',
    content: `Context: ${JSON.stringify({ lang, ...context }).slice(0, 1500)}\nThe child said: "${String(text).slice(0, 500)}"`,
  })
  const response = await anthropic.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    system: SYSTEM,
    output_config: { effort: 'low', format: zodOutputFormat(Decision) },
    messages,
  })
  if (response.stop_reason === 'refusal' || !response.parsed_output) return null
  return { ...response.parsed_output, source: 'llm', provider: 'claude' }
}

export function createAgentMiddleware(env = {}) {
  const apiKey = env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || ''
  const geminiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || ''
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL
  const disabled = env.HUROUF_AGENT === 'off'

  return async (req, res, next) => {
    if (req.url === '/api/agent' && req.method === 'GET') {
      // Status for the parent screen: which provider answers, and the last error (no keys).
      return send(res, 200, {
        providers: [apiKey && 'claude', geminiKey && 'gemini'].filter(Boolean),
        geminiModel,
        lastError: lastProviderError,
      })
    }
    if ((req.url === '/api/exam-from-file' || req.url === '/api/lecture-from-file') && req.method === 'POST') {
      if (!geminiKey) return send(res, 503, { error: 'no provider key' })
      let body
      try {
        body = await readJson(req, 15 * 1024 * 1024)
      } catch {
        return send(res, 413, { error: 'file too large' })
      }
      try {
        const out = req.url === '/api/lecture-from-file' ? await lectureFromFile(body, geminiKey) : await examFromFile(body, geminiKey)
        return send(res, out.error ? 422 : 200, out)
      } catch (error) {
        lastProviderError = String(error?.message || error).slice(0, 300)
        return send(res, 503, { error: lastProviderError })
      }
    }
    if (req.url !== '/api/agent' || req.method !== 'POST') return next()
    if (disabled) return send(res, 503, { error: 'agent disabled' })
    let body
    try {
      body = await readJson(req)
    } catch {
      return send(res, 400, { error: 'bad request' })
    }
    if (!body.text || typeof body.text !== 'string') return send(res, 400, { error: 'text required' })
    // Claude first (when a key is set), then Gemini; any failure falls through.
    const providers = [apiKey && ((b) => decide(b, apiKey)), geminiKey && ((b) => decideGemini(b, geminiKey))].filter(Boolean)
    for (const provider of providers) {
      try {
        const decision = await provider(body)
        if (decision) {
          lastProviderError = null
          return send(res, 200, decision)
        }
      } catch (error) {
        // Missing credentials, network, rate limit: try the next provider, then the local brain.
        lastProviderError = String(error?.message || error).slice(0, 300)
        console.warn('[hurouf agent]', error?.status || '', lastProviderError)
      }
    }
    return send(res, 503, { error: providers.length ? 'agent unavailable' : 'no provider key' })
  }

}

export default function agentPlugin(env = {}) {
  const gemini = geminiTtsMiddleware(env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '')
  const middleware = createAgentMiddleware(env)
  return {
    name: 'hurouf-agent',
    configureServer(server) {
      server.middlewares.use(gemini)
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(gemini)
      server.middlewares.use(middleware)
    },
  }
}

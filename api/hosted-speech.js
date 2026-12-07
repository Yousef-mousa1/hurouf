import { resolve } from 'node:path'
import { env, pipeline } from '@huggingface/transformers'

const limit = 2_305_000
env.allowLocalModels = true
env.allowRemoteModels = false
env.localModelPath = resolve('dist/speech/models') + '/'
let recognizer

function respond(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

function samplesFromWav(bytes) {
  if (bytes.length < 44 || bytes.length > limit || bytes.toString('ascii', 0, 4) !== 'RIFF'
    || bytes.toString('ascii', 8, 16) !== 'WAVEfmt ' || bytes.toString('ascii', 36, 40) !== 'data'
    || bytes.readUInt16LE(20) !== 1 || bytes.readUInt16LE(22) !== 1 || bytes.readUInt16LE(34) !== 16) return null
  const rate = bytes.readUInt32LE(24)
  const count = (bytes.length - 44) / 2
  if (rate < 8000 || rate > 96000 || count > rate * 12 || !Number.isInteger(count)
    || bytes.readUInt32LE(40) !== bytes.length - 44 || count < 1) return null

  const ratio = rate / 16000
  const pcm = new Float32Array(Math.floor(count / ratio))
  let peak = 0
  for (let i = 0; i < pcm.length; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(count, Math.max(start + 1, Math.floor((i + 1) * ratio)))
    let sum = 0
    for (let j = start; j < end; j++) sum += bytes.readInt16LE(44 + j * 2)
    pcm[i] = sum / ((end - start) * 32768)
    peak = Math.max(peak, Math.abs(pcm[i]))
  }
  const gain = peak ? Math.min(8, 0.85 / peak) : 1
  return pcm.map(sample => sample * gain)
}

export default async function transcribe(req, res) {
  if (req.method !== 'POST') return respond(res, 405, { error: 'method' })
  if (req.headers['sec-fetch-site'] === 'cross-site') return respond(res, 403, { error: 'origin' })
  if (req.headers['content-type'] !== 'audio/wav') return respond(res, 415, { error: 'wav_required' })
  try {
    let bytes = req.body
    if (!Buffer.isBuffer(bytes)) {
      if (typeof bytes === 'string') bytes = Buffer.from(bytes)
      else {
        const chunks = []
        let length = 0
        for await (const chunk of req) {
          length += chunk.length
          if (length > limit) return respond(res, 413, { error: 'sample_too_long' })
          chunks.push(chunk)
        }
        bytes = Buffer.concat(chunks)
      }
    }
    const pcm = samplesFromWav(bytes)
    if (!pcm) return respond(res, 400, { error: 'invalid_recording' })
    const language = new URL(req.url, 'https://hurouf-psi.vercel.app').searchParams.get('lang') === 'en' ? 'en' : 'ar'
    recognizer ||= pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', { dtype: 'q8', device: 'cpu' })
      .catch(error => {
        recognizer = undefined
        throw error
      })
    const model = await recognizer
    const { text } = await model(pcm, { language, task: 'transcribe', max_new_tokens: 24 })
    return respond(res, 200, { text: text.trim() })
  } catch (error) {
    console.error('[hosted speech]', error.name, error.message)
    return respond(res, 503, { error: 'speech_unavailable' })
  }
}

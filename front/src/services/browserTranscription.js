let worker
let sequence = 0
let preparation
const pending = new Map()

function getWorker() {
  if (worker) return worker
  worker = new Worker('/speech/worker.js', { type: 'module' })
  worker.onmessage = ({ data }) => pending.get(data.id)?.(data.error, data.text)
  worker.onerror = () => {
    worker.terminate()
    worker = undefined
    for (const finish of pending.values()) finish('The speech worker stopped')
  }
  return worker
}

function request(audio, language, signal) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const activeWorker = getWorker()
    const id = ++sequence
    const timeout = setTimeout(() => finish('Speech recognition timed out'), audio ? 30_000 : 120_000)
    function finish(error, text) {
      clearTimeout(timeout)
      pending.delete(id)
      signal?.removeEventListener('abort', abort)
      if (error) reject(new Error(error))
      else resolve(text)
    }
    function abort() { finish('Speech recognition cancelled') }
    pending.set(id, finish)
    signal?.addEventListener('abort', abort, { once: true })
    activeWorker.postMessage({ id, audio, language }, audio ? [audio] : [])
  })
}

export function prepareBrowserSpeech() {
  preparation ||= request().catch(error => {
    preparation = undefined
    throw error
  })
  return preparation
}

export function transcribeInBrowser(audio, language, signal) {
  return request(audio, language, signal)
}

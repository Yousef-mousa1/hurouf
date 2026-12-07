import { createWorker, OEM, PSM } from 'tesseract.js'

/** Tesseract returns logical text order. Reversing Arabic output would scramble it. */
export async function recognizePage(canvas, { languages, signal, onProgress } = {}) {
  const assets = new URL(`${import.meta.env.BASE_URL}ocr-v7/`, window.location.href)
  const abort = new AbortController()
  let worker
  let fail
  const failed = new Promise((_, reject) => { fail = reject })
  const cancel = () => fail(new DOMException('OCR cancelled', 'AbortError'))
  const timeout = setTimeout(() => fail(new Error('OCR timed out')), 90000)
  signal?.addEventListener('abort', cancel, { signal: abort.signal })
  try {
    signal?.throwIfAborted()
    const starting = createWorker(languages, OEM.LSTM_ONLY, {
      workerPath: new URL('worker.min.js', assets).href,
      corePath: new URL('tesseract-core-lstm.wasm.js', assets).href,
      langPath: assets.href,
      cachePath: 'hurouf-ocr-v7',
      workerBlobURL: false,
      errorHandler: (error) => fail(new Error(String(error))),
      logger: ({ status, progress }) => {
        if (status === 'recognizing text') onProgress?.(Math.round(progress * 100))
      },
    })
    // If the page closes during startup, terminate the worker as soon as it is available.
    starting.then((started) => { if (abort.signal.aborted) void started.terminate() }).catch(() => {})
    worker = await Promise.race([starting, failed])
    const process = async () => {
      const mode = canvas.width > canvas.height * 2 ? PSM.SINGLE_BLOCK : PSM.AUTO
      await worker.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '300' })
      const { data } = await worker.recognize(canvas)
      return data.text.normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
        .replace(/^[ \t]+|[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim()
    }
    return await Promise.race([process(), failed])
  } finally {
    clearTimeout(timeout)
    abort.abort()
    if (worker) await worker.terminate()
  }
}

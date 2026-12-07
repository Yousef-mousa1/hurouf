/**
 * Reading uploaded files in the browser, before anything is sent anywhere.
 *
 * extractPdfText(file)  → the text of a PDF (pdf.js, first `maxPages` pages), '' for a scanned PDF
 * fileToBase64(file)    → base64 for files that must be sent as they are (photos, scanned PDFs)
 */
async function loadPdf(file) {
  const [pdfjs, worker, buffer] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    file.arrayBuffer(),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false })
  try {
    return { pdfjs, task, doc: await task.promise }
  } catch (error) {
    await task.destroy().catch(() => {})
    throw error
  }
}

export async function extractPdfText(file, maxPages = 30) {
  const { task, doc } = await loadPdf(file)
  try {
    const pages = []
    for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      pages.push(content.items.map((item) => item.str).join(' '))
    }
    return { text: pages.join('\n\n').replace(/[ \t]+/g, ' ').trim(), pages: doc.numPages }
  } finally {
    await task.destroy().catch(() => {})
  }
}

export async function fileToBase64(file) {
  const buffer = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let i = 0; i < buffer.length; i += 0x8000) binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000))
  return btoa(binary)
}

function pageText(items, position) {
  const lines = []
  for (const item of items) {
    if (!item.str?.trim()) continue
    const [, , , , x, y] = position(item.transform)
    let line = lines.at(-1)
    if (!line || Math.abs(line.y - y) > Math.max(2, item.height * .35)) {
      line = { y, runs: [] }
      lines.push(line)
    }
    line.runs.push({ x, text: item.str, dir: item.dir })
  }

  return lines.map(({ runs }) => {
    // PDF.js resolves the letters within a run. Separate RTL runs must still
    // be read from the right edge, regardless of their content-stream order.
    const rtl = runs.find(run => /\p{L}/u.test(run.text))?.dir === 'rtl'
    if (rtl) runs.sort((a, b) => b.x - a.x)
    return runs.map(run => run.text).join(' ').replace(/\s+([.!؟?،:؛…])/g, '$1')
  }).join('\n').normalize('NFKC').replace(/[ \t]+/g, ' ').trim()
}

/** Open a single document for page selection. Neither its bytes nor its preview leave the device. */
export async function openPdfPages(file) {
  const { pdfjs, task, doc } = await loadPdf(file)
  const scannedPages = new Map()
  return {
    count: doc.numPages,
    close: () => task.destroy(),
    async read(number, { forceOcr = false, ocrLanguage = 'ara', signal, onOcrProgress } = {}) {
      const cacheKey = `${number}:${ocrLanguage}`
      const scanned = scannedPages.get(cacheKey)
      if (scanned) return scanned
      const page = await doc.getPage(number)
      try {
        const content = await page.getTextContent()
        const size = page.getViewport({ scale: 1 })
        let text = pageText(content.items, transform => pdfjs.Util.transform(size.transform, transform))
        const ocr = forceOcr || !/\p{L}/u.test(text)
        const maxSide = Math.max(size.width, size.height)
        const scale = ocr ? Math.min(300 / 72, 3300 / maxSide) : Math.min(1, 480 / maxSide)
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const render = page.render({ canvasContext: canvas.getContext('2d'), viewport })
        const cancel = () => render.cancel()
        signal?.addEventListener('abort', cancel, { once: true })
        try {
          signal?.throwIfAborted()
          await render.promise
        } finally {
          signal?.removeEventListener('abort', cancel)
        }
        if (!ocr) return { number, text, image: canvas.toDataURL('image/jpeg', .68), ocr: false }

        onOcrProgress?.(0)
        const { recognizePage } = await import('./pageOcr')
        text = await recognizePage(canvas, {
          languages: ocrLanguage.split('+'),
          signal,
          onProgress: onOcrProgress,
        })
        const preview = document.createElement('canvas')
        const previewScale = Math.min(1, 480 / Math.max(canvas.width, canvas.height))
        preview.width = Math.ceil(canvas.width * previewScale)
        preview.height = Math.ceil(canvas.height * previewScale)
        preview.getContext('2d').drawImage(canvas, 0, 0, preview.width, preview.height)
        const result = { number, text, image: preview.toDataURL('image/jpeg', .68), ocr: true }
        if (text) scannedPages.set(cacheKey, result)
        return result
      } finally {
        page.cleanup()
      }
    },
  }
}

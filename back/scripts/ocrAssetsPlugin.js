import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const assets = {
  'worker.min.js': 'tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'ara.traineddata.gz': '@tesseract.js-data/ara/4.0.0_best_int/ara.traineddata.gz',
  'eng.traineddata.gz': '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
}

export default function ocrAssetsPlugin() {
  const directory = 'ocr-v7'
  const files = new Map(Object.entries(assets).map(([name, specifier]) => [
    `${directory}/${name}`, require.resolve(specifier),
  ]))

  return {
    name: 'local-ocr-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.split('?')[0].slice(1)
        const file = files.get(name)
        if (!file || !['GET', 'HEAD'].includes(req.method)) return next()
        res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/gzip')
        res.end(req.method === 'HEAD' ? undefined : readFileSync(file))
      })
    },
    generateBundle() {
      for (const [fileName, path] of files) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
      }
    },
  }
}

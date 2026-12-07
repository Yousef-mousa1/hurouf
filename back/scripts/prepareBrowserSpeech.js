import { createHash } from 'node:crypto'
import { cp, mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = resolve(root, 'dist/speech')
const name = 'onnx-community/whisper-tiny'
const revision = 'ff4177021cc41f7db950912b73ea4fdf7d01d8e7'
const files = {
  'config.json': null,
  'generation_config.json': null,
  'preprocessor_config.json': null,
  'tokenizer.json': null,
  'tokenizer_config.json': null,
  'onnx/encoder_model_quantized.onnx': '2af4a414ca47aa30f61246017e5fe82b0a8d229281d1255ba666a2a7f6b84d19',
  'onnx/decoder_model_merged_quantized.onnx': '25e807a962b6349356d0ea5d0dfe530b7e5bf0e2a484aeca0359d03143faddd3',
}

const runtime = resolve(output, 'runtime')
await mkdir(runtime, { recursive: true })
await Promise.all(['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'].map(file =>
  cp(resolve(root, 'node_modules/onnxruntime-web/dist', file), resolve(runtime, file)),
))

await Promise.all(Object.entries(files).map(async ([file, checksum]) => {
  const url = `https://huggingface.co/${name}/resolve/${revision}/${file}`
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw Error(`Unable to load ${file}: ${response.status}`)
  const data = Buffer.from(await response.arrayBuffer())
  if (checksum && createHash('sha256').update(data).digest('hex') !== checksum) {
    throw Error(`Checksum mismatch: ${file}`)
  }
  const destination = resolve(output, 'models', name, file)
  await mkdir(dirname(destination), { recursive: true })
  await writeFile(destination, data)
}))

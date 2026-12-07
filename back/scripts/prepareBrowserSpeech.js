import { createHash } from 'node:crypto'
import { cp, mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = resolve(root, 'dist/speech')
const name = 'onnx-community/whisper-base'
const revision = '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c'
const files = {
  'config.json': null,
  'generation_config.json': null,
  'preprocessor_config.json': null,
  'tokenizer.json': null,
  'tokenizer_config.json': null,
  'onnx/encoder_model_quantized.onnx': '5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46',
  'onnx/decoder_model_merged_quantized.onnx': 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b',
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

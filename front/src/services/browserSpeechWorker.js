import { env, pipeline } from '@huggingface/transformers'

env.allowRemoteModels = false
env.allowLocalModels = true
env.localModelPath = '/speech/models/'
env.backends.onnx.wasm.wasmPaths = '/speech/runtime/'
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated
  ? Math.min(4, self.navigator.hardwareConcurrency || 1)
  : 1

let recognizer
self.onmessage = async ({ data: { id, audio, language } }) => {
  try {
    recognizer ||= pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
      dtype: 'q8',
      device: 'wasm',
    })
    const transcribe = await recognizer
    let text
    if (audio) {
      const wav = new DataView(audio)
      const rate = wav.getUint32(24, true)
      const samples = new Int16Array(audio, 44)
      const outputRate = 16000
      const stride = rate / outputRate
      const pcm = new Float32Array(Math.floor(samples.length / stride))
      let peak = 0
      for (let i = 0; i < pcm.length; i++) {
        const start = Math.floor(i * stride)
        const end = Math.min(samples.length, Math.max(start + 1, Math.floor((i + 1) * stride)))
        let sum = 0
        for (let j = start; j < end; j++) sum += samples[j]
        pcm[i] = sum / ((end - start) * 32768)
        peak = Math.max(peak, Math.abs(pcm[i]))
      }
      const gain = peak ? Math.min(8, 0.85 / peak) : 1
      for (let i = 0; i < pcm.length; i++) pcm[i] *= gain
      const result = await transcribe(pcm, { language, task: 'transcribe', max_new_tokens: 24 })
      text = result.text.trim()
    }
    self.postMessage({ id, text })
  } catch (error) {
    recognizer = undefined
    self.postMessage({ id, error: error.message })
  }
}

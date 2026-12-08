import { openLocalMic } from './localMic.js'
import { prepareBrowserSpeech, transcribeInBrowser } from './browserTranscription.js'

export function localMicSupported() {
  return typeof window !== 'undefined' && Boolean(
    navigator.mediaDevices?.getUserMedia && window.AudioContext && window.AudioWorkletNode,
  )
}

let localAvailability
export function transcriptionConfig() {
  if (!localMicSupported()) return Promise.resolve({})
  localAvailability ||= fetch('/mentor/api/config', { signal: AbortSignal.timeout(3500) })
    .then(async (response) => response.ok ? response.json() : {})
    .catch(() => {
      localAvailability = undefined
      return {}
    })
  return localAvailability
}

/** Adapts on-device capture to the events consumed by the wake-word listener. */
export class PlatformRecognition {
  constructor(config = {}) {
    this.config = config
  }

  start() {
    this.stopped = false
    void this.connect()
  }

  async connect() {
    const { localTranscription, browserTranscription, hostedTranscription } = this.config
    if (!localTranscription && !browserTranscription && !hostedTranscription) {
      if (!this.stopped) this.startBrowser()
      return
    }
    if (this.stopped) return
    const useBrowserModel = !localTranscription && !hostedTranscription && browserTranscription
    this.multilingual = useBrowserModel || hostedTranscription
    if (useBrowserModel) {
      this.onpreparing?.()
      try {
        await prepareBrowserSpeech()
      } catch (error) {
        console.warn('[companion] Speech setup failed:', error.message)
        this.fail('local-transcription')
        return
      }
    }
    if (this.stopped) return
    try {
      const microphone = await openLocalMic({
        worklet: '/mentor/mic-worklet.js',
        endpoint: '/mentor/api/transcribe',
        transcribe: useBrowserModel ? transcribeInBrowser : undefined,
      })
      if (this.stopped) {
        microphone.close()
        return
      }
      this.microphone = microphone
      this.listenMicrophone()
    } catch (error) {
      this.fail(error.name === 'NotAllowedError' || error.name === 'SecurityError' ? 'not-allowed' : 'audio-capture')
    }
  }

  listenMicrophone() {
    this.microphone.listen(
      this.lang.startsWith('en') ? 'en' : 'ar',
      (transcript) => {
        if (this.stopped || this.capturePaused) return true
        const result = Object.assign([{ transcript }], { isFinal: true })
        this.onresult?.({ resultIndex: 0, results: [result] })
        return this.stopped || this.capturePaused
      },
      (error) => {
        console.warn('[companion] Speech decoding failed:', error?.message)
        this.fail(this.config.hostedTranscription ? 'network' : 'local-transcription')
      },
      () => this.onspeechstart?.(),
    )
    this.onstart?.()
  }

  pauseCapture() {
    if (!this.microphone) return false
    this.capturePaused = true
    this.microphone.pause()
    return true
  }

  resumeCapture() {
    if (!this.capturePaused || !this.microphone) return false
    this.capturePaused = false
    this.listenMicrophone()
    return true
  }

  startBrowser() {
    const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!BrowserRecognition) {
      this.fail('audio-capture')
      return
    }
    try {
      const browser = new BrowserRecognition()
      this.browser = browser
      for (const setting of ['lang', 'continuous', 'interimResults', 'maxAlternatives']) browser[setting] = this[setting]
      for (const event of ['start', 'speechstart', 'result', 'error', 'end']) {
        browser['on' + event] = (detail) => {
          if (!this.stopped) this['on' + event]?.(detail)
        }
      }
      browser.start()
    } catch {
      this.fail('audio-capture')
    }
  }

  fail(error) {
    if (this.stopped) return
    this.abort()
    this.onerror?.({ error })
    this.onend?.()
  }

  abort() {
    this.stopped = true
    this.microphone?.close()
    this.microphone = null
    this.browser?.abort()
    this.browser = null
  }
}

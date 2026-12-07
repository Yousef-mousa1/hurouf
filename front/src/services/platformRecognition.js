import { openLocalMic } from './localMic.js'

export function localMicSupported() {
  return typeof window !== 'undefined' && Boolean(
    navigator.mediaDevices?.getUserMedia && window.AudioContext && window.AudioWorkletNode,
  )
}

let localAvailability
function hasLocalTranscription() {
  if (!localMicSupported()) return Promise.resolve(false)
  localAvailability ||= fetch('/mentor/api/config', { signal: AbortSignal.timeout(3500) })
    .then(async (response) => response.ok && Boolean((await response.json()).localTranscription))
    .catch(() => false)
  return localAvailability
}

/** Adapts on-device capture to the events consumed by the wake-word listener. */
export class PlatformRecognition {
  start() {
    this.stopped = false
    void this.connect()
  }

  async connect() {
    if (!await hasLocalTranscription()) {
      if (!this.stopped) this.startBrowser()
      return
    }
    if (this.stopped) return
    try {
      const microphone = await openLocalMic({
        worklet: '/mentor/mic-worklet.js',
        endpoint: '/mentor/api/transcribe',
      })
      if (this.stopped) {
        microphone.close()
        return
      }
      this.microphone = microphone
      microphone.listen(
        this.lang.startsWith('en') ? 'en' : 'ar',
        (transcript) => {
          if (this.stopped) return true
          const result = Object.assign([{ transcript }], { isFinal: true })
          this.onresult?.({ resultIndex: 0, results: [result] })
          // Keep the same session alive between utterances unless a callback paused it.
          return this.stopped
        },
        () => this.fail('local-transcription'),
        () => this.onspeechstart?.(),
      )
      this.onstart?.()
    } catch (error) {
      this.fail(error.name === 'NotAllowedError' || error.name === 'SecurityError' ? 'not-allowed' : 'audio-capture')
    }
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

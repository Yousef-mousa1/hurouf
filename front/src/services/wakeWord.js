import { localMicSupported, PlatformRecognition } from './platformRecognition.js'
import { findWakePhrase } from './wakePhrase.js'

export { findWakePhrase, normalize } from './wakePhrase.js'

export function wakeWordSupported() {
  return typeof window !== 'undefined' && Boolean(localMicSupported() || window.SpeechRecognition || window.webkitSpeechRecognition)
}

/**
 * createWakeListener({ names, lang, onWake, onAwait, onUtterance, onHeard, onState, onError })
 * Returns { start, stop, pause, resume, wake, setNames, setLang, getState }.
 * States: 'off' | 'listening' | 'awaiting' | 'paused' | 'unsupported' | 'denied' | 'error'
 * `lang` may be one language or a list (['ar-EG', 'en-US']): Chrome hears one language per
 * session, so while waiting for a name the listener takes turns between them; once woken it
 * keeps the language the name was heard in for the child's request.
 *   onWake(name, lang) the normalized name that was called, or null for a tap
 *   onAwait()         the name was heard alone: the companion should answer "yes?"
 *   onUtterance(text, lang) the child's request, with the recognizer language that heard it
 *   onHeard(text)     the accepted transcript or an empty caption for ignored speech
 *   onError(code)     'network' | 'audio-capture' | 'not-allowed' | ...
 */
export function createWakeListener({
  names = [],
  lang = 'ar-EG',
  getConfig,
  onWake,
  onAwait,
  onUtterance,
  onHeard,
  onSpeechStart,
  onState,
  onError,
} = {}) {
  const Recognition = wakeWordSupported() ? PlatformRecognition : null
  let recognition = null
  let wanted = false
  let paused = false
  let state = 'off'
  let awaitTimer = null
  let restartTimer = null
  let currentNames = names
  let langs = Array.isArray(lang) ? lang.filter(Boolean) : [lang]
  let langIndex = 0
  let currentLang = langs[0] || 'ar-EG'
  let lastResultAt = 0
  let rotateTimer = null
  let failures = 0
  let quickEnds = 0
  let sessionStart = 0
  let heardSomething = false
  let hearing = false
  let resumeAwaiting = false

  const setState = (next) => {
    if (state === next) return
    state = next
    onState?.(next)
  }

  const clearAwait = () => {
    if (awaitTimer) clearTimeout(awaitTimer)
    awaitTimer = null
  }

  const deliver = (text) => {
    clearAwait()
    setState('listening')
    if (text && text.trim()) onUtterance?.(text.trim(), currentLang)
  }

  const enterAwaiting = (announce = true) => {
    setState('awaiting')
    clearAwait()
    // A name on its own or a tap permits one request after the acknowledgement.
    awaitTimer = setTimeout(() => setState('listening'), 30000)
    if (announce) onAwait?.()
  }

  const handleResult = (event) => {
    hearing = false
    failures = 0
    quickEnds = 0
    heardSomething = true
    lastResultAt = Date.now()
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i]
      const transcript = result[0]?.transcript || ''
      if (!result.isFinal) continue
      const wake = findWakePhrase(transcript, currentNames)
      if (wake.matched) {
        onHeard?.(transcript.trim(), true)
        onWake?.(wake.name, currentLang)
        if (wake.rest) deliver(wake.rest)
        else enterAwaiting()
        return
      }
      if (state === 'awaiting' && transcript.trim()) {
        onHeard?.(transcript.trim(), true)
        deliver(transcript)
        return
      }
      onHeard?.('', true)
    }
  }

  const scheduleRestart = (ms) => {
    if (restartTimer) clearTimeout(restartTimer)
    restartTimer = setTimeout(() => {
      restartTimer = null
      begin()
    }, ms)
  }

  const build = () => {
    const rec = new Recognition(getConfig?.())
    rec.lang = currentLang
    rec.continuous = true
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = handleResult
    rec.onspeechstart = () => {
      hearing = true
      onSpeechStart?.()
    }
    rec.onstart = () => {
      if (state === 'error' || state === 'preparing') setState('listening')
    }
    rec.onpreparing = () => {
      if (state === 'listening') setState('preparing')
    }
    rec.onerror = (event) => {
      const code = event.error
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        wanted = false
        setState('denied')
        onError?.(code)
        return
      }
      if (code === 'network' || code === 'audio-capture' || code === 'local-transcription') {
        failures += 1
        setState('error')
        onError?.(code)
      }
      // 'no-speech' and 'aborted' are normal: onend restarts us.
    }
    rec.onend = () => {
      recognition = null
      hearing = false
      // A session that ends at once without hearing anything usually means another tab or
      // app holds the microphone. Back off instead of fighting it in a tight loop.
      if (!heardSomething && Date.now() - sessionStart < 1500) quickEnds += 1
      else quickEnds = 0
      if (wanted && !paused) {
        // Back off when the recognizer keeps failing (no internet, no microphone).
        const backoff = failures ? Math.min(1000 * 2 ** failures, 15000) : quickEnds > 2 ? Math.min(400 * quickEnds, 5000) : 250
        scheduleRestart(backoff)
      } else if (!wanted && state !== 'denied' && state !== 'unsupported') setState('off')
    }
    return rec
  }

  // While waiting for a name, take turns between the languages every few seconds, but never
  // in the middle of something being said.
  const rotate = () => {
    rotateTimer = null
    if (langs.length > 1 && wanted && !paused && !hearing && !recognition?.multilingual
      && state === 'listening' && Date.now() - lastResultAt > 1500) {
      langIndex = (langIndex + 1) % langs.length
      currentLang = langs[langIndex]
      if (recognition) {
        halt()
        begin()
        return
      }
    }
    if (wanted && !paused && langs.length > 1) rotateTimer = setTimeout(rotate, 6000)
  }

  function begin() {
    if (langs.length > 1 && !rotateTimer && wanted && !paused) rotateTimer = setTimeout(rotate, 6000)
    if (!wanted || paused) return
    if (recognition) {
      recognition.resumeCapture()
      return
    }
    try {
      recognition = build()
      sessionStart = Date.now()
      heardSomething = false
      recognition.start()
      if (state !== 'awaiting' && state !== 'error') setState('listening')
    } catch {
      recognition = null
      scheduleRestart(1000)
    }
  }

  const halt = () => {
    hearing = false
    if (restartTimer) clearTimeout(restartTimer)
    restartTimer = null
    if (rotateTimer) clearTimeout(rotateTimer)
    rotateTimer = null
    if (recognition) {
      try {
        recognition.onend = null
        recognition.abort()
      } catch {
        /* no-op */
      }
      recognition = null
    }
  }

  return {
    start() {
      if (!Recognition) {
        setState('unsupported')
        return
      }
      wanted = true
      paused = false
      failures = 0
      if (state === 'denied' || state === 'off') setState('listening')
      begin()
    },
    stop() {
      wanted = false
      resumeAwaiting = false
      clearAwait()
      halt()
      setState('off')
    },
    /** Pause while the companion itself is talking, so it does not hear its own voice. */
    pause({ keepCapture = false } = {}) {
      if (!wanted) return
      if (paused) {
        if (!keepCapture) halt()
        return
      }
      paused = true
      resumeAwaiting = state === 'awaiting'
      clearAwait()
      if (!keepCapture || !recognition?.pauseCapture()) halt()
      setState('paused')
    },
    resume() {
      if (!wanted || !paused) return
      paused = false
      // If the companion just answered "yes?", keep waiting for the child's request.
      if (resumeAwaiting) enterAwaiting(false)
      else setState('listening')
      resumeAwaiting = false
      // A short gap so the recognizer does not catch the tail of the companion's own voice.
      scheduleRestart(160)
    },
    resetConversation() {
      resumeAwaiting = false
      clearAwait()
      if (state === 'awaiting') setState('listening')
    },
    /** Tap-to-talk: act as if the name was just called. */
    wake() {
      if (!Recognition) return
      if (!wanted) {
        wanted = true
        failures = 0
      }
      onWake?.(null, currentLang)
      if (paused) {
        resumeAwaiting = true
        onAwait?.()
        return
      }
      enterAwaiting()
      begin()
    },
    setNames(next) {
      currentNames = next
    },
    setLang(next) {
      const list = (Array.isArray(next) ? next : [next]).filter(Boolean)
      if (!list.length || list.join() === langs.join()) return
      langs = list
      langIndex = 0
      currentLang = langs[0]
      if (recognition) {
        recognition.lang = currentLang
        if (recognition.multilingual) return
        halt()
        begin()
      }
    },
    /** Feeds a typed transcript through the same path as speech (tests, and typing to the buddy). */
    simulate(transcript, lang) {
      if (lang) currentLang = lang
      handleResult({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal: true })] })
    },
    getState: () => state,
    isAwaiting: () => state === 'awaiting' || resumeAwaiting,
  }
}

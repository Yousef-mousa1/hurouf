import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { PlatformRecognition } from '../front/src/services/platformRecognition.js'
import { createWakeListener, findWakePhrase } from '../front/src/services/wakeWord.js'

const names = ['Noura', 'Nora', 'نورا', 'نورة', 'Adam', 'آدم', 'Big Buck']

test('requires an explicit name instead of reacting to conversation nearby', () => {
  for (const text of ['hey', 'هاي', 'اهلا يا ماما', 'يلا نلعب', 'I saw Nora today', 'hey Normal', 'يا عالم', 'ازيك']) {
    assert.equal(findWakePhrase(text, names).matched, false, text)
  }
})

test('accepts direct calls in Arabic and English and keeps the request', () => {
  const cases = [
    ['إزيك نورا؟', 'نورا', 'إزيك'],
    ['نورا، يلا نلعب', 'نورا', 'يلا نلعب'],
    ['هاي نورا هاتي مثال', 'نورا', 'هاتي مثال'],
    ['يادم اقرأ كلمة باب', 'ادم', 'اقرأ كلمة باب'],
    ['يأدام اقرأ كلمة باب', 'ادم', 'اقرأ كلمة باب'],
    ['اقرأ كلمة باب يا آدم', 'ادم', 'اقرأ كلمة باب'],
    ['Hey Noura, read the word door.', 'noura', 'read the word door.'],
    ['Big Buck, hello!', 'big buck', 'hello!'],
  ]
  for (const [text, name, rest] of cases) {
    assert.deepEqual(findWakePhrase(text, names), { matched: true, name, rest })
  }
})

test('only a name on its own permits one subsequent unnamed request', () => {
  const requests = []
  let acknowledgements = 0
  const listener = createWakeListener({
    names,
    onAwait: () => acknowledgements++,
    onUtterance: text => requests.push(text),
  })
  try {
    listener.simulate('يلا نلعب')
    listener.simulate('نورا، يلا نلعب')
    listener.simulate('Give me another example.')
    listener.simulate('هاي')
    listener.simulate('يا آدم')
    listener.simulate('اقرأ كلمة باب')
    listener.simulate('اديني مثال تاني')
    assert.equal(acknowledgements, 1)
    assert.deepEqual(requests, ['يلا نلعب', 'اقرأ كلمة باب'])
  } finally {
    listener.stop()
  }
})


test('keeps the microphone ready for one request after the acknowledgement', async (t) => {
  const previousWindow = globalThis.window
  globalThis.window = { SpeechRecognition: function SpeechRecognition() {} }
  t.after(() => { globalThis.window = previousWindow })
  let current
  let pauses = 0
  let resumes = 0
  const starts = t.mock.method(PlatformRecognition.prototype, 'start', function () { current = this })
  t.mock.method(PlatformRecognition.prototype, 'pauseCapture', () => { pauses++; return true })
  t.mock.method(PlatformRecognition.prototype, 'resumeCapture', () => { resumes++; return true })
  const requests = []
  const listener = createWakeListener({
    names,
    onAwait: () => listener.pause({ keepCapture: true }),
    onUtterance: text => requests.push(text),
  })
  const hear = transcript => current.onresult({
    resultIndex: 0,
    results: [Object.assign([{ transcript }], { isFinal: true })],
  })
  try {
    listener.start()
    hear('Hey Noura')
    assert.equal(listener.getState(), 'paused')
    assert.equal(pauses, 1)
    listener.resume()
    await wait(210)
    assert.equal(listener.getState(), 'awaiting')
    assert.equal(starts.mock.callCount(), 1)
    assert.equal(resumes, 1)
    hear('Read the word door.')
    hear('Open the lesson.')
    assert.deepEqual(requests, ['Read the word door.'])
  } finally {
    listener.stop()
  }
})

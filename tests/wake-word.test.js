import assert from 'node:assert/strict'
import { test } from 'node:test'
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

const WORD = /[\p{L}\p{M}\p{N}]+/gu

export function normalize(text = '') {
  return text
    .toLowerCase()
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const CALLS = new Set(['يا', 'هاي', 'هلا', 'هلو', 'اهلا', 'مرحبا', 'hey', 'hi', 'hello'])
const GREETINGS = new Set(['ازيك', 'ازيكم', 'عامل ايه', 'عامله ايه', 'how are you'])

/** Match an explicit address to a character and return the remaining request. */
export function findWakePhrase(transcript, names = []) {
  const tokens = [...transcript.matchAll(WORD)]
  const words = tokens.map(([word]) => normalize(word))
  const aliases = [...new Set(names.filter(Boolean).map(normalize))]
    .filter(Boolean)
    .sort((left, right) => right.length - left.length)

  for (let i = 0; i < words.length; i++) {
    const previous = words[i - 1]
    const before = words.slice(0, i).join(' ')
    const greeting = GREETINGS.has(before)
    const startsWithCall = i === 1 && CALLS.has(previous)
    const vocative = previous === 'يا'
    const joinedVocative = words[i].startsWith('يا') && words[i].length > 2
    if (i !== 0 && !greeting && !startsWithCall && !vocative && !joinedVocative) continue

    for (const name of aliases) {
      const parts = name.split(' ')
      const heard = words.slice(i, i + parts.length)
      const adamWithVocative = name === 'ادم' && heard[0] === 'يادام'
      const joinedName = joinedVocative
        && (heard[0] === 'يا' + parts[0] || heard[0] === 'يا' + parts[0].replace(/^ا/u, '') || adamWithVocative)
      const matches = (heard[0] === parts[0] || joinedName)
        && parts.slice(1).every((part, index) => heard[index + 1] === part)
      if (!matches || (i > 0 && !greeting && !startsWithCall && !vocative && !joinedName)) continue

      const next = tokens[i + parts.length]
      const cut = startsWithCall || (vocative && before === 'يا') ? 0 : tokens[vocative ? i - 1 : i].index
      const prefix = transcript.slice(0, cut).replace(/[\s،,:.!?؟]+$/u, '')
      const suffix = next ? transcript.slice(next.index).trim() : ''
      const rest = greeting && suffix ? suffix : [prefix, suffix].filter(Boolean).join(' ')
      return { matched: true, name, rest }
    }
  }
  return { matched: false }
}

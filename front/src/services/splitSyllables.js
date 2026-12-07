/**
 * splitSyllables() — Content Adapter helper.
 *
 * Arabic syllabification is non-trivial. This mock uses a curated dictionary for the demo
 * vocabulary, then a cautious fallback around long vowels and shadda. The output shape is
 * stable: [{ text, sound }] so a real morphological service can replace it transparently.
 */
import { apiPost } from './config'
import { SERVICE_CONFIG } from './config'

const DICTIONARY = {
  'بَطَّة': ['بَطْ', 'طَة'],
  'تُفَّاح': ['تُفْ', 'فَاح'],
  'تُفَّاحَة': ['تُفْ', 'فَا', 'حَة'],
  'بَاب': ['بَا', 'ب'],
  'تَاج': ['تَا', 'ج'],
  'نَحْلَة': ['نَحْ', 'لَة'],
  'عَسَل': ['عَ', 'سَل'],
  'رَحِيق': ['رَ', 'حِيق'],
  'زُهُور': ['زُ', 'هُور'],
  'مَدْرَسَة': ['مَدْ', 'رَ', 'سَة'],
  'شَمْس': ['شَمْس'],
  'قَمَر': ['قَ', 'مَر'],
  'حَدِيقَة': ['حَ', 'دِي', 'قَة'],
  'بِرْكَة': ['بِرْ', 'كَة'],
  'الحديقة': ['الْ', 'حَ', 'دِي', 'قَة'],
  'دَرْس': ['دَرْس'],
  'حَرْف': ['حَرْف'],
  'صَدِيق': ['صَ', 'دِيق'],
}

const ARABIC_MARKS = /[\u064B-\u0652\u0670\u0640]/g

export function splitSyllables(word = '') {
  const clean = word.trim()
  if (!clean) return []
  if (DICTIONARY[clean]) return DICTIONARY[clean].map((text) => ({ text, sound: text }))

  // Fallback: keep the shadda with its consonant, and break after long vowels.
  const chunks = []
  let current = ''
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i]
    current += char
    const next = clean[i + 1] || ''
    const isLongVowel = /[اويى]/.test(char)
    const nextIsMark = /[\u064B-\u0652]/.test(next)
    if ((isLongVowel || char === 'ة') && !nextIsMark) {
      chunks.push(current)
      current = ''
    }
  }
  if (current) chunks.push(current)
  if (chunks.length <= 1) return [{ text: clean, sound: clean }]
  return chunks.map((text) => ({ text, sound: text }))
}

/** Async version for parity with a future API. */
export async function splitSyllablesAsync(word) {
  if (!SERVICE_CONFIG.useMock) return apiPost('/syllables', { word, dialect: 'ar-SA' })
  return splitSyllables(word)
}

/** Strip diacritics for display-optional contexts. */
export function bareLetters(word = '') {
  return word.replace(ARABIC_MARKS, '')
}

export const syllables = { splitSyllables, splitSyllablesAsync, bareLetters }
export default syllables

/**
 * simplifyText() — Content Adapter.
 *
 * Mock: rule-based shortening that keeps meaning and splits long sentences.
 * Real: send text + child's reading profile to your LLM, asking for CEFR-A1 Arabic,
 * short lines, no idioms, and a list of words that need audio.
 */
import { delay } from '../lib/utils'
import { SERVICE_CONFIG, apiPost } from './config'

const EXAMPLES = {
  'تجمع النحلة الصغيرة الرحيق من الأزهار الملونة في الحديقة الواسعة.': [
    'النحلة تجمع الرحيق.',
    'الأزهار ملونة.',
    'الحديقة واسعة.',
  ],
}

export async function simplifyText(text = '', { maxWords = 9, useMock = SERVICE_CONFIG.useMock } = {}) {
  if (!useMock) return apiPost('/simplify', { text, maxWords, readingLevel: 'A1' })
  await delay(500)

  if (EXAMPLES[text]) {
    return {
      original: text,
      simplified: EXAMPLES[text].join(' '),
      lines: EXAMPLES[text],
      readingLevel: 'A1',
      mock: true,
    }
  }

  const sentences = text
    .split(/(?<=[.!؟])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const lines = []
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/)
    if (words.length <= maxWords) {
      lines.push(sentence)
      continue
    }
    for (let i = 0; i < words.length; i += maxWords) {
      lines.push(words.slice(i, i + maxWords).join(' '))
    }
  }

  return {
    original: text,
    simplified: lines.join(' '),
    lines,
    readingLevel: 'A1',
    removed: Math.max(0, text.split(/\s+/).length - lines.join(' ').split(/\s+/).length),
    mock: true,
  }
}

export const simplify = { simplifyText }
export default simplify

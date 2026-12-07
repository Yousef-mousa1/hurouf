/**
 * Pre-rendered voice bank: Chatterbox Multilingual, Arabic and English
 * (recorded with scripts/record_bank.mjs; a line without "lang" is Arabic).
 *
 * The best voice is produced offline on Colab, then stored as small WAV files in
 * `public/audio/bank`. Static files are served by every build (including Vercel), so the
 * nicest voice keeps working with no server, no API and no internet.
 *
 * Matching is forgiving: diacritics, tatweel, punctuation and spacing are ignored so the
 * same sentence matches even if one place wrote it with different harakat.
 */
const BASE = `${import.meta.env.BASE_URL || '/'}audio/bank/`

let manifestPromise = null

export function normalizeArabic(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // harakat + tatweel
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function loadManifest() {
  if (manifestPromise) return manifestPromise
  manifestPromise = fetch(`${BASE}manifest.json`, { cache: 'no-cache' })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null)
    .then((data) => {
      const map = new Map()
      for (const line of data?.lines || []) {
        if (!line?.text || !line?.file) continue
        map.set(`${line.lang || 'ar'}|${normalizeArabic(line.text)}`, `${BASE}${line.file}`)
      }
      return map
    })
  return manifestPromise
}

/** @returns {Promise<string|null>} a static audio URL, or null when the line isn't banked. */
export async function getBankAudio(text, lang = 'ar') {
  if (!text) return null
  const map = await loadManifest()
  return map.get(`${lang === 'en' ? 'en' : 'ar'}|${normalizeArabic(text)}`) || null
}

export default { getBankAudio, normalizeArabic }

/**
 * generateImage() — illustration generation placeholder.
 *
 * Mock: resolves to one of the app's local SVG illustration keys after a realistic delay.
 * Real: POST the prompt to your image model (e.g. an image-gen endpoint or a curated
 * illustration retrieval service), store the asset, and return its URL.
 */
import { delay } from '../lib/utils'
import { SERVICE_CONFIG, apiPost } from './config'

const FALLBACK_ILLUSTRATIONS = ['duck', 'apple', 'bee', 'tree', 'honey', 'flower', 'fish', 'moon']

function pickIllustration(prompt = '') {
  const p = prompt.toLowerCase()
  if (p.includes('بطة') || p.includes('duck')) return 'duck'
  if (p.includes('نحل') || p.includes('bee')) return 'bee'
  if (p.includes('عسل') || p.includes('honey')) return 'honey'
  if (p.includes('تفاح') || p.includes('apple')) return 'apple'
  if (p.includes('شجر') || p.includes('tree')) return 'tree'
  if (p.includes('قمر') || p.includes('moon')) return 'moon'
  return FALLBACK_ILLUSTRATIONS[Math.floor(Math.random() * FALLBACK_ILLUSTRATIONS.length)]
}

export async function generateImage(prompt, { useMock = SERVICE_CONFIG.useMock } = {}) {
  if (!useMock) return apiPost('/images', { prompt, style: 'soft pastel children illustration' })
  await delay(650)
  const illustration = pickIllustration(prompt)
  return {
    id: `img_${illustration}`,
    url: null,
    illustration,
    prompt,
    provider: 'local-svg-mock',
    mock: true,
  }
}

export const imageService = { generateImage }
export default imageService

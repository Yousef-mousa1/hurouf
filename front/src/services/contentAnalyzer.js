/**
 * Content Analyzer agent.
 * Reads an uploaded PDF (mock metadata), proposes images/audio/simplification and
 * assembles a first lesson. The parent dashboard receives the same `plan` it returns here.
 */
import { delay } from '../lib/utils'
import { generateImage } from './generateImage'
import { simplifyText } from './simplifyText'
import { splitSyllables } from './splitSyllables'
import { buildLessonFromFile } from '../data/lessons'

const STEPS = [
  { id: 'extract', label: 'استخراج النص من الصفحات', icon: 'file' },
  { id: 'scan', label: 'فحص طول الجمل وصعوبة الكلمات', icon: 'scan' },
  { id: 'images', label: 'توليد صور للكلمات المجردة', icon: 'image' },
  { id: 'audio', label: 'تجهيز نطق بطيء ومقاطع صوتية', icon: 'ear' },
  { id: 'simplify', label: 'تبسيط الجمل وتقسيم الكلمات', icon: 'wand' },
  { id: 'plan', label: 'بناء مسار الدرس', icon: 'path' },
]

export async function analyzePdf(fileMeta = {}, onProgress = () => {}) {
  const fileName = fileMeta.name || 'كتاب جديد.pdf'
  const steps = []

  for (let i = 0; i < STEPS.length; i++) {
    await delay(520 + Math.random() * 280)
    steps.push({ ...STEPS[i], done: true, at: new Date().toISOString() })
    onProgress(Math.round(((i + 1) / STEPS.length) * 100), STEPS[i])
  }

  const [beeImage, honeyImage, simplified] = await Promise.all([
    generateImage('نحلة لطيفة بألوان مائية هادئة'),
    generateImage('جرة عسل ذهبية على طاولة خشبية'),
    simplifyText('تجمع النحلة الصغيرة الرحيق من الأزهار الملونة في الحديقة الواسعة.'),
  ])

  const syllables = ['نَحْلَة', 'عَسَل', 'رَحِيق', 'زُهُور'].map((word) => ({
    word,
    parts: splitSyllables(word).map((s) => s.text),
  }))

  const plan = [
    {
      type: 'image',
      title: 'رسم صورة نحلة وعسل',
      reason: 'الكلمات المجردة تُفهم أفضل بصرياً، والصورة تسبق النص.',
      illustration: beeImage.illustration,
      secondaryEyebrow: honeyImage.illustration,
    },
    {
      type: 'audio',
      title: 'تسجيل نطق بطيء للفقرة الثانية',
      reason: 'جملة طويلة فيها تشكيل كثيف؛ الصوت يسبق القراءة.',
      illustration: 'ear',
    },
    {
      type: 'simplify',
      title: 'تبسيط 3 جمل طويلة',
      reason: 'متوسط الكلمات في الجملة أعلى من مستوى الطفل الحالي.',
      before: simplified.original,
      after: simplified.simplified,
      lines: simplified.lines,
    },
    {
      type: 'syllables',
      title: 'تقسيم 8 كلمات إلى مقاطع',
      reason: 'تدريب الوعي الصوتي قبل القراءة، مع ألوان للمقاطع.',
      words: syllables,
      illustration: 'ear',
    },
  ]

  return {
    fileName,
    pages: Math.max(2, Math.round((fileMeta.size || 400000) / 110000)),
    words: 428,
    at: new Date().toISOString(),
    steps,
    plan,
    lessonId: 'uploaded_bee',
    lesson: buildLessonFromFile(fileName),
    mock: true,
  }
}

export const analyzer = { analyzePdf }
export default analyzer

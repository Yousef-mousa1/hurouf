/**
 * Turning a document's text into short lessons on this device: no model, no key, no network.
 *
 * Used when /api/lecture-from-file is not available (no Gemini/Claude key, or a static deploy).
 * It returns the same shape the endpoint returns, so normalizeLecture cleans both paths the
 * same way. The rules are plain and predictable, which is what we want: a sentence is one
 * slide, five slides make a short lesson, and the longest meaningful word is the key word.
 *
 * The check question is only added when we are sure of the answer: the key word of the
 * lesson against words that never appear in that lesson.
 */

const AR_STOP = new Set([
  'من', 'في', 'إلى', 'الى', 'على', 'عن', 'أن', 'ان', 'إن', 'كان', 'كانت', 'يكون', 'تكون', 'هو', 'هي', 'هم', 'هن',
  'هذا', 'هذه', 'ذلك', 'تلك', 'التي', 'الذي', 'الذين', 'ما', 'ماذا', 'لا', 'لم', 'لن', 'قد', 'كل', 'بعض', 'مع',
  'ثم', 'أو', 'او', 'يا', 'بين', 'بعد', 'قبل', 'عند', 'حتى', 'كما', 'لكن', 'إذا', 'اذا', 'أيضا', 'أيضًا', 'له',
  'لها', 'به', 'بها', 'منه', 'منها', 'عليه', 'عليها', 'فيه', 'فيها', 'نحن', 'أنا', 'انا', 'أنت', 'انت', 'كنت',
  'كانوا', 'هناك', 'هنا', 'وقد', 'وكان', 'وتم', 'تم', 'وهو', 'وهي', 'ومن', 'وفي', 'على', 'إلى', 'أنه', 'انها',
  'كلها', 'جميع', 'نفس', 'غير', 'سوف', 'الآن', 'الان', 'كذلك', 'لأن', 'لان', 'حيث', 'بينما', 'لدى', 'عندما',
  'فقط', 'جدا', 'جدًا', 'أكثر', 'اكثر', 'أقل', 'اقل', 'هؤلاء', 'أولئك', 'ولا', 'فلا', 'بلا', 'مثل', 'ضد',
])

const EN_STOP = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'any', 'can', 'had', 'her', 'was', 'one', 'our', 'out',
  'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 'new', 'now', 'old', 'see', 'two', 'way', 'who', 'boy',
  'did', 'she', 'use', 'that', 'with', 'have', 'this', 'will', 'your', 'from', 'they', 'know', 'want', 'been',
  'good', 'much', 'some', 'time', 'very', 'when', 'come', 'here', 'just', 'like', 'long', 'make', 'many', 'more',
  'only', 'over', 'such', 'take', 'than', 'them', 'well', 'were', 'what', 'into', 'then', 'there', 'their',
  'these', 'those', 'about', 'after', 'again', 'also', 'could', 'every', 'first', 'great', 'other', 'shall',
  'should', 'still', 'where', 'which', 'while', 'would', 'because', 'before', 'being', 'under', 'between',
])

const LIMIT = 5 // slides in one short lesson
const MAX_LESSONS = 8
const MAX_SLIDES = 160 // a slide keeps the reader's attention; the rest is cut, not squeezed

const stripMarks = (value) =>
  String(value ?? '')
    .replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '') // harakat, tatweel
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u00ad]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627') // alef forms, for matching only
    .replace(/\u0649/g, '\u064a')
    .replace(/\u0629/g, '\u0647')

const tidy = (value) =>
  String(value ?? '')
    .replace(/\u00ad/g, '')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\t\r\f\v]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()

/** The text as readable sentences: punctuation is kept, page numbers and line noise are not. */
export function splitSentences(text) {
  const clean = tidy(text)
  if (!clean) return []
  const pieces = clean.match(/[^.؟?!…\n]+[.؟?!…]*/g) || []
  const out = []
  const seen = new Set()
  for (const piece of pieces) {
    let sentence = piece.replace(/^[\s,،;؛:—–-]+/, '').replace(/\s+/g, ' ').trim()
    if (!sentence) continue
    // a line that is only a number is a page number, not a sentence
    if (/^[\d\s./-]+$/.test(sentence)) continue
    // long sentences are cut at a comma, then at a space, into calm, readable lines
    const chunks = []
    let rest = sentence
    while (rest.length > 140) {
      const punctuation = Math.max(rest.lastIndexOf('،', 130), rest.lastIndexOf(',', 130), rest.lastIndexOf(';', 130), rest.lastIndexOf('؛', 130))
      const cut = punctuation >= 40 ? punctuation : rest.lastIndexOf(' ', 130)
      if (cut < 40) break
      chunks.push(rest.slice(0, cut + 1).trim())
      rest = rest.slice(cut + 1).trim()
    }
    if (rest) chunks.push(rest)
    for (const chunk of chunks) {
      const words = chunk.split(/\s+/).filter(Boolean)
      if (words.length < 3) continue
      const key = stripMarks(chunk).toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push(chunk)
    }
  }
  return out
}

/** Safe wrong options for a one-lesson file: plain words a child knows, used only when absent. */
const AR_SPARE = ['برتقالة', 'طيارة', 'زرافة', 'شمسية', 'دراجة', 'فراشة']
const EN_SPARE = ['banana', 'airplane', 'giraffe', 'umbrella', 'bicycle', 'butterfly']

/** The longest word that carries meaning — a decent key word without a model. */
export function keyWord(sentence) {
  const words = tidy(sentence).match(/[\u0600-\u06ff][\u0600-\u06ff\u064b-\u065f\u0670\u0640]*|[A-Za-z][A-Za-z'-]*/g) || []
  let best = ''
  for (const word of words) {
    const bare = stripMarks(word).toLowerCase()
    if (bare.length < 3) continue
    if (AR_STOP.has(bare) || EN_STOP.has(bare)) continue
    if (bare.length > best.length) best = word
  }
  return best.replace(/^[\s.,،;؛:!؟?…]+|[\s.,،;؛:!؟?…]+$/g, '')
}

const wordsOf = (value) => tidy(value).split(/\s+/).filter(Boolean)

function chunk(list, size) {
  const out = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/**
 * lectureFromText(text, fileName) → { title, lessons: [{ title, slides, check }] }
 * Ready for normalizeLecture(). No check question is invented unless its answer is certain.
 */
export function lectureFromText(text, fileName = '') {
  const sentences = splitSentences(text).slice(0, MAX_LESSONS * LIMIT)
  const arabic = (String(text).match(/[\u0600-\u06ff]/g) || []).length > 40
  const L = (ar, en) => (arabic ? ar : en)
  if (!sentences.length) return { title: tidy(fileName).slice(0, 100), lessons: [] }

  const lessonChunks = chunk(sentences, LIMIT).slice(0, MAX_LESSONS)
  const slidesFor = (lines) =>
    lines.slice(0, MAX_SLIDES).map((line) => {
      const keyword = keyWord(line)
      return { text: line.slice(0, 160), keyword: keyword.slice(0, 40), en: '', emoji: '' }
    })

  const lessons = lessonChunks.map((lines, index) => {
    const slides = slidesFor(lines)
    const own = stripMarks(lines.join(' ')).toLowerCase()
    const keys = [...new Set(slides.map((s) => s.keyword).filter(Boolean))]
    let check = []
    if (keys.length >= 2) {
      // the key word that appears most in this lesson, and words that never appear here
      const counts = new Map()
      for (const key of keys) {
        const bare = stripMarks(key).toLowerCase()
        counts.set(key, own.split(bare).length - 1)
      }
      const correct = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
      // One-page files have no other lessons to borrow from: simple everyday words fill in.
      const others = [...new Set([...lessonsKeywords(lessonChunks, index), ...(arabic ? AR_SPARE : EN_SPARE)])]
        .filter((word) => {
          const bare = stripMarks(word).toLowerCase()
          return bare !== stripMarks(correct || '').toLowerCase() && !own.includes(bare)
        })
        .slice(0, 2)
      if (correct && others.length >= 2) {
        // The right word moves around, so it is not always the first button.
        const at = (index + correct.length) % 3
        const answers = [...others]
        answers.splice(at, 0, correct)
        check = [
          {
            question: L('أي كلمة قرأناها في هذا الدرس؟', 'Which word did we read in this lesson?'),
            answers: answers.map((w) => w.slice(0, 80)),
            correct: String(at + 1),
          },
        ]
      }
    }
    const title = wordsOf(lines[0]).slice(0, 6).join(' ').replace(/[.،,;؛:!؟?…]+$/, '')
    return { title: (title || L(`الجزء ${index + 1}`, `Part ${index + 1}`)).slice(0, 80), slides, check }
  })

  return { title: tidy(fileName).replace(/\.(pdf|docx?|txt)$/i, '').slice(0, 100) || lessons[0].title, lessons }
}

/** Key words of every lesson except `skip`, used as safely-wrong options. */
function lessonsKeywords(chunks, skip) {
  const out = []
  chunks.forEach((lines, index) => {
    if (index === skip) return
    for (const line of lines) {
      const word = keyWord(line)
      if (word) out.push(word)
    }
  })
  return out
}

/**
 * A page's heading, when it has one: a short first line (up to 7 words) with no end
 * punctuation, followed by more text. It becomes the lecture's title instead of being
 * read as the start of the first sentence.
 */
export function splitPageTitle(text) {
  const lines = String(text ?? '').split('\n')
  const first = lines.findIndex((line) => line.trim())
  if (first < 0) return { title: '', body: '' }
  const head = tidy(lines[first])
  const rest = lines.slice(first + 1).join('\n')
  const words = wordsOf(head)
  const titleLike = words.length >= 1 && words.length <= 7 && !/[.؟?!…:،,;؛]$/.test(head) && !/^[\d\s./-]+$/.test(head) && rest.trim()
  return titleLike ? { title: head, body: rest.trim() } : { title: '', body: String(text ?? '') }
}

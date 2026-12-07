/**
 * Exam files a teacher can upload: CSV (Excel → "Save as CSV") or a simple JSON.
 *
 * CSV columns (a header row is required; Arabic or English headers both work):
 *   type, question, emoji, answer1, answer2, answer3, answer4, correct
 *   type:    choice | truefalse | listen | write   (Arabic: اختيار | صح وخطأ | استماع | كتابة)
 *   correct: the number of the right answer (1–4); for truefalse: صح/خطأ or true/false or 1/2;
 *            for write: the letter to write (e.g. ب)
 * Simple JSON: { "title": "…", "questions": [ { "type", "question", "answers": [], "correct" } ] }
 * (A file exported from the app also works.)
 *
 * parseExamFile() never saves: it returns { title, questions, problems } for a preview.
 */
import { newExam, newQuestion } from './customExams'

const TYPE_ALIASES = {
  choice: 'choice', mcq: 'choice', اختيار: 'choice', 'اختيار من متعدد': 'choice',
  truefalse: 'truefalse', 'true/false': 'truefalse', tf: 'truefalse', 'صح وخطأ': 'truefalse', 'صح وغلط': 'truefalse',
  listen: 'listen', استماع: 'listen', 'اسمع واختار': 'listen',
  write: 'write', كتابة: 'write', 'اكتب الحرف': 'write',
}

const HEADER_ALIASES = {
  type: 'type', النوع: 'type',
  question: 'question', prompt: 'question', السؤال: 'question',
  emoji: 'emoji', صورة: 'emoji', ايموجي: 'emoji',
  answer1: 'answer1', 'إجابة1': 'answer1', 'اجابة1': 'answer1',
  answer2: 'answer2', 'إجابة2': 'answer2', 'اجابة2': 'answer2',
  answer3: 'answer3', 'إجابة3': 'answer3', 'اجابة3': 'answer3',
  answer4: 'answer4', 'إجابة4': 'answer4', 'اجابة4': 'answer4',
  correct: 'correct', الصح: 'correct', 'الإجابة الصحيحة': 'correct',
}

/** RFC-4180-ish CSV: quotes, doubled quotes, commas and new lines inside quotes; also ; and tab. */
export function parseCsv(text) {
  const clean = String(text).replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/)[0] || ''
  const sep = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0]
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"'
        i += 1
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === sep) {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim()))
}

function toQuestion(raw, index, problems) {
  const type = TYPE_ALIASES[String(raw.type || 'choice').trim().toLowerCase()] || null
  const n = index + 1
  if (!type) {
    problems.push({ row: n, message: { ar: `نوع غير معروف: «${raw.type}»`, en: `Unknown type: "${raw.type}"` } })
    return null
  }
  const q = newQuestion(type)
  q.prompt = String(raw.question || '').trim().slice(0, 300)
  q.emoji = String(raw.emoji || '').trim().slice(0, 8)
  if (!q.prompt) problems.push({ row: n, message: { ar: 'السؤال فاضي', en: 'The question is empty' } })
  const correct = String(raw.correct ?? '').trim()
  if (type === 'write') {
    q.letter = correct.slice(0, 1)
    if (!/^[ء-ي]$/.test(q.letter)) problems.push({ row: n, message: { ar: 'اكتب الحرف المطلوب في عمود الصح', en: 'Put the letter to write in the "correct" column' } })
    return q
  }
  if (type === 'truefalse') {
    const yes = /^(1|true|صح|صحيح|نعم|yes)$/i.test(correct)
    const no = /^(2|false|خطأ|غلط|خطا|لا|no)$/i.test(correct)
    if (!yes && !no) problems.push({ row: n, message: { ar: 'الصح لازم يكون صح أو خطأ', en: 'Correct must be true or false' } })
    q.correctId = q.options[no ? 1 : 0].id
    return q
  }
  const answers = (raw.answers || []).map((a) => String(a ?? '').trim()).filter(Boolean).slice(0, 4)
  if (answers.length < 2) problems.push({ row: n, message: { ar: 'محتاج إجابتين على الأقل', en: 'Needs at least two answers' } })
  q.options = answers.map((label, i) => ({ id: `o_${n}_${i}`, label: label.slice(0, 120), emoji: '' }))
  const pickIndex = /^\d$/.test(correct) ? Number(correct) - 1 : answers.indexOf(correct)
  if (pickIndex < 0 || pickIndex >= answers.length) {
    problems.push({ row: n, message: { ar: 'رقم الإجابة الصح مش موجود', en: 'The right-answer number is missing or out of range' } })
    q.correctId = q.options[0]?.id || null
  } else q.correctId = q.options[pickIndex].id
  return q
}

export function parseExamFile(name, text) {
  const problems = []
  let title = String(name || '').replace(/\.[^.]+$/, '').slice(0, 120)
  let raws = []
  if (/\.json$/i.test(name) || /^\s*[{[]/.test(text)) {
    const data = JSON.parse(text)
    const exam = data?.exam || data
    title = String(exam.title || title)
    raws = (exam.questions || []).map((q) => ({
      type: q.type || 'choice',
      question: q.question ?? q.prompt,
      emoji: q.emoji,
      answers: q.answers || (q.options || []).map((o) => o.label ?? o),
      correct: q.correct ?? (q.options && q.correctId ? String((q.options.findIndex((o) => o.id === q.correctId) + 1) || '') : q.letter),
    }))
  } else {
    const rows = parseCsv(text)
    const header = (rows.shift() || []).map((h) => HEADER_ALIASES[h.trim().toLowerCase()] || HEADER_ALIASES[h.trim()] || h.trim())
    if (!header.includes('question')) throw new Error('no-header')
    raws = rows.map((r) => {
      const get = (key) => r[header.indexOf(key)]
      return {
        type: get('type'),
        question: get('question'),
        emoji: get('emoji'),
        answers: ['answer1', 'answer2', 'answer3', 'answer4'].map(get),
        correct: get('correct'),
      }
    })
  }
  const questions = raws.slice(0, 50).map((raw, i) => toQuestion(raw, i, problems)).filter(Boolean)
  return { ...newExam(title), title, questions, problems }
}

export const CSV_TEMPLATE = `﻿type,question,emoji,answer1,answer2,answer3,answer4,correct
choice,أي حرف تبدأ به كلمة «بطة»؟,🦆,ب,ت,ث,,1
truefalse,حرف التاء له نقطتان فوق.,,,,,,صح
listen,اسمع: أي حرف تسمعه في أول كلمة «جمل»؟,,ج,ح,خ,,1
write,اكتب حرف الباء.,,,,,,ب
`

export const JSON_TEMPLATE = JSON.stringify(
  {
    title: 'الحروف ب ت ث',
    questions: [
      { type: 'choice', question: 'أي حرف تبدأ به كلمة «بطة»؟', emoji: '🦆', answers: ['ب', 'ت', 'ث'], correct: 1 },
      { type: 'truefalse', question: 'حرف التاء له نقطتان فوق.', correct: 'صح' },
      { type: 'listen', question: 'اسمع: أي حرف تسمعه في أول كلمة «جمل»؟', answers: ['ج', 'ح', 'خ'], correct: 1 },
      { type: 'write', question: 'اكتب حرف الباء.', correct: 'ب' },
    ],
  },
  null,
  2,
)

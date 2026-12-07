/**
 * Builds a calm, read-aloud exam from the same lesson data used in the journey.
 * Nothing here is a separate content silo: every question comes from a lesson,
 * so a Ministry lesson automatically gains an exam.
 */

import { letterName } from './letters'

const FALLBACK_LETTERS = ['ب', 'ت', 'ن']

function rotate(list, by) {
  if (!list.length) return list
  const step = ((by % list.length) + list.length) % list.length
  return [...list.slice(step), ...list.slice(0, step)]
}

function pictureQuestion(lesson, stage, index) {
  const options = stage.options.map((option) => ({
    id: option.id,
    label: option.label,
    illustration: option.illustration,
    voice: option.label,
  }))
  return {
    id: `${lesson.id}:picture`,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    focus: lesson.focus,
    kind: 'picture',
    prompt: stage.question,
    voice: stage.voice || stage.question,
    voiceEn: stage.voiceEn,
    instruction: 'استمع للسؤال، ثم اضغط على الصورة المناسبة.',
    instructionEn: 'Listen to the question, then tap the matching picture.',
    options: rotate(options, index),
    correctId: stage.correctId,
  }
}

function letterQuestion(lesson, index) {
  const letter = lesson.focus
  if (!letter) return null
  const word = lesson.stages?.find((stage) => stage.word)?.word
  if (!word) return null
  const options = [letter, ...FALLBACK_LETTERS.filter((item) => item !== letter).slice(0, 2)].map(
    (item) => ({ id: item, label: item, voice: letterName(item) }),
  )
  return {
    id: `${lesson.id}:letter`,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    focus: letter,
    kind: 'letter',
    prompt: `بأي حرف تبدأ كلمة ${word}؟`,
    voice: `بأي حرف تبدأ كلمة ${word}؟ اضغط على الحرف الصحيح.`,
    instruction: 'اضغط على الحرف الذي تسمعه في أول الكلمة.',
    promptEn: `Which letter does ${word} start with?`,
    voiceEn: `Which letter does ${word} start with? Tap the right letter.`,
    instructionEn: 'Tap the letter you hear at the start of the word.',
    options: rotate(options, index + 1),
    correctId: letter,
  }
}

export function buildExam(lessons = [], { limit = 6 } = {}) {
  const source = (lessons.length ? lessons : []).filter(Boolean)
  const questions = []

  for (let index = 0; index < source.length; index += 1) {
    const lesson = source[index]
    const stage = lesson.stages?.find((item) => item.kind === 'comprehension')
    if (stage?.options?.length && stage.correctId) {
      questions.push(pictureQuestion(lesson, stage, index))
    }
    if (questions.length >= limit) break

    const letters = letterQuestion(lesson, index)
    if (letters) questions.push(letters)
    if (questions.length >= limit) break
  }

  return questions.slice(0, limit)
}

export function examTitle(lessons = [], lang = 'ar') {
  if (lang === 'en') {
    const en = lessons.map((lesson) => lesson?.titleEn || lesson?.title).filter(Boolean).slice(0, 2)
    return en.length ? `Quiz: ${en.join(' and ')}` : 'Letters quiz'
  }
  const names = lessons.map((lesson) => lesson?.title).filter(Boolean).slice(0, 2)
  if (!names.length) return 'اختبار الحروف'
  return names.length === 1 ? `اختبار ${names[0]}` : `اختبار ${names.join(' و')}`
}

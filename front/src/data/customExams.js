/**
 * Exams written by a parent or teacher in the admin page (ExamAdmin).
 *
 * Saved to the teacher's workspace or kept locally during device-only practice.
 * Each question is read aloud in the exam: the
 * question, and every answer on its own speaker button, so a child who cannot read yet
 * can still answer.
 *
 * Exam:     { id, title, createdAt, updatedAt, questions: Question[] }
 * Question: { id, type?, prompt, emoji?, options: [{ id, label, emoji? }], correctId, letter? }
 *   type: 'choice' (default) · 'truefalse' (two answers: صح / خطأ) · 'listen' (the question is only
 *   heard, not shown) · 'write' (the child writes `letter` on the tracing board; no answers).
 */
import { useEffect, useState } from 'react'
import { getWorkspace, updateWorkspace, useWorkspace } from './teacherWorkspace'

const KEY = 'hurouf.customExams.v1'
const listeners = new Set()

const uid = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list.filter(isValidExam) : []
  } catch {
    return []
  }
}

let exams = read()

function write(next) {
  exams = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage full */
  }
  listeners.forEach((fn) => fn(next))
}

export function isValidExam(exam) {
  return Boolean(exam && typeof exam.title === 'string' && Array.isArray(exam.questions))
}

/** A question is ready when it has text, at least two answers with text, and a right answer. */
export const QUESTION_TYPES = ['choice', 'truefalse', 'listen', 'write']

export function isReadyQuestion(question) {
  if (question?.type === 'write') return Boolean(question.prompt?.trim() && /^[ء-ي]$/.test(question.letter || ''))
  const filled = (question?.options || []).filter((option) => option.label?.trim())
  return Boolean(question?.prompt?.trim() && filled.length >= 2 && filled.some((option) => option.id === question.correctId))
}

export function getLocalExams() { return exams }

export function getCustomExams() {
  const cloud = getWorkspace()
  return cloud.account ? cloud.data.exams : exams
}

export function useCustomExams() {
  const cloud = useWorkspace()
  const [value, setValue] = useState(exams)
  useEffect(() => {
    listeners.add(setValue)
    setValue(exams)
    return () => listeners.delete(setValue)
  }, [])
  return cloud.account ? cloud.data.exams : value
}

export function newQuestion(type = 'choice') {
  if (type === 'truefalse') {
    const options = [
      { id: uid('o'), label: 'صح', emoji: '✅' },
      { id: uid('o'), label: 'خطأ', emoji: '❎' },
    ]
    return { id: uid('q'), type, prompt: '', emoji: '', options, correctId: options[0].id }
  }
  if (type === 'write') return { id: uid('q'), type, prompt: '', emoji: '', options: [], correctId: 'written', letter: '' }
  const options = [0, 1, 2].map(() => ({ id: uid('o'), label: '', emoji: '' }))
  return { id: uid('q'), type, prompt: '', emoji: '', options, correctId: options[0].id }
}

export function newExam(title = '') {
  const now = Date.now()
  return { id: uid('exam'), title, createdAt: now, updatedAt: now, questions: [newQuestion()] }
}

export function saveExam(exam) {
  const next = { ...exam, updatedAt: Date.now() }
  const apply = (list) => list.some(item => item.id === exam.id)
    ? list.map(item => item.id === exam.id ? next : item) : [next, ...list]
  if (getWorkspace().account) {
    return updateWorkspace(data => ({ ...data, exams: apply(data.exams) })) ? next : null
  }
  write(apply(exams))
  return next
}

export function deleteExam(id) {
  const omit = (list) => list.filter(item => item.id !== id)
  if (getWorkspace().account) {
    updateWorkspace(data => ({ ...data, exams: omit(data.exams), roster: {
      ...data.roster, students: data.roster.students.map(student => ({
        ...student, examIds: student.examIds.filter(assigned => assigned !== id),
        activeExamId: student.activeExamId === id ? null : student.activeExamId,
      })),
    } }))
  } else write(omit(exams))
}

export function exportExam(exam) {
  return JSON.stringify({ hurouf: 'exam', version: 1, exam }, null, 2)
}

/** Accepts a file made by exportExam; gives it a fresh id so it never overwrites another exam. */
export function importExam(text) {
  const data = JSON.parse(text)
  const exam = data?.exam || data
  if (!isValidExam(exam)) throw new Error('bad-file')
  const clean = {
    ...newExam(String(exam.title).slice(0, 120)),
    questions: exam.questions.slice(0, 50).map((question) => ({
      id: uid('q'),
      type: QUESTION_TYPES.includes(question.type) ? question.type : 'choice',
      letter: String(question.letter || '').slice(0, 1),
      prompt: String(question.prompt || '').slice(0, 300),
      emoji: String(question.emoji || '').slice(0, 8),
      correctId: question.correctId,
      options: (question.options || []).slice(0, 4).map((option) => ({
        id: String(option.id || uid('o')).slice(0, 24),
        label: String(option.label || '').slice(0, 120),
        emoji: String(option.emoji || '').slice(0, 8),
      })),
    })),
  }
  return saveExam(clean)
}

/** Turns an admin exam into the question shape the Exam screen plays. */
export function toExamQuestions(exam, lang = 'ar') {
  return (exam?.questions || []).filter(isReadyQuestion).map((question) => ({
    id: question.id,
    type: question.type || 'choice',
    letter: question.letter || null,
    hidePrompt: question.type === 'listen',
    lessonId: null,
    lessonTitle: exam.title,
    focus: null,
    kind: 'text',
    prompt: question.prompt.trim(),
    emoji: question.emoji || '',
    voice: question.prompt.trim(),
    instruction:
      question.type === 'write'
        ? lang === 'en'
          ? 'Listen, then write the letter on the board.'
          : 'استمع، ثم اكتب الحرف على اللوح.'
        : lang === 'en'
        ? 'Listen to the question. Tap the speaker on an answer to hear it, then choose.'
        : 'استمع للسؤال، واضغط السماعة على أي إجابة لتسمعها، ثم اختر.',
    options: question.options
      .filter((option) => option.label?.trim())
      .map((option) => ({ id: option.id, label: option.label.trim(), emoji: option.emoji || '', voice: option.label.trim() })),
    correctId: question.correctId,
  }))
}

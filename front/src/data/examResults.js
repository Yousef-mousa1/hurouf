/**
 * Exam attempts for the teacher's workspace and device-only practice.
 *
 * Attempt: { id, examId, examTitle, studentId, studentName, at, seconds, correct, total,
 *            answers: [{ questionId, prompt, type, correct, seconds }] }
 */
import { addCloudAttempt, getWorkspace, useWorkspace } from './teacherWorkspace'

const KEY = 'hurouf.examAttempts.v1'
const MAX = 300

export function listLocalAttempts() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function useAttempts() {
  const cloud = useWorkspace()
  return cloud.account ? cloud.data.attempts : listLocalAttempts()
}

export function saveAttempt(attempt) {
  const entry = { id: `at_${Math.random().toString(36).slice(2, 9)}`, at: new Date().toISOString(), ...attempt }
  const cloud = getWorkspace()
  if (cloud.account) {
    addCloudAttempt(entry)
    return entry
  }
  try {
    localStorage.setItem(KEY, JSON.stringify([entry, ...listLocalAttempts()].slice(0, MAX)))
  } catch {
    /* storage full: the exam still finishes */
  }
  return entry
}

export function clearAttempts() {
  localStorage.removeItem(KEY)
}

/** Per question across attempts: how many answered, share right, average seconds. Hardest first. */
export function questionStats(attempts) {
  const map = new Map()
  for (const attempt of attempts) {
    for (const answer of attempt.answers || []) {
      const key = `${attempt.examId}|${answer.questionId}`
      const row = map.get(key) || { examTitle: attempt.examTitle, prompt: answer.prompt, type: answer.type, answered: 0, right: 0, seconds: 0 }
      row.answered += 1
      row.right += answer.correct ? 1 : 0
      row.seconds += answer.seconds || 0
      map.set(key, row)
    }
  }
  return [...map.values()]
    .map((row) => ({ ...row, accuracy: Math.round((row.right / row.answered) * 100), avgSeconds: Math.round(row.seconds / row.answered) }))
    .sort((a, b) => a.accuracy - b.accuracy)
}

const cell = (value) => {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** CSV of every answer (one row per question per attempt), with a BOM so Excel shows Arabic. */
export function attemptsCsv(attempts) {
  const rows = [['student', 'exam', 'date', 'question', 'type', 'correct', 'seconds', 'exam_score', 'exam_total']]
  for (const a of attempts) {
    for (const ans of a.answers || []) {
      rows.push([a.studentName || '', a.examTitle, a.at, ans.prompt, ans.type || 'choice', ans.correct ? 1 : 0, ans.seconds ?? '', a.correct, a.total])
    }
  }
  return `﻿${rows.map((r) => r.map(cell).join(',')).join('\n')}\n`
}

export function downloadText(name, text, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Students on this device, and which exams the teacher gave them. Local only (localStorage):
 * a first name or nickname is enough, and nothing here is ever sent to a server.
 *
 * { students: [{ id, name, examIds: [], activeExamId }], activeId }
 */
import { useEffect, useState } from 'react'

const KEY = 'hurouf.students.v1'
const listeners = new Set()
const uid = () => `st_${Math.random().toString(36).slice(2, 9)}`

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY))
    if (data && Array.isArray(data.students)) return data
  } catch {
    /* fall through */
  }
  return { students: [], activeId: null }
}

let state = read()

function write(next) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage full */
  }
  listeners.forEach((fn) => fn(next))
}

export function getStudents() {
  return state
}

export function getActiveStudent() {
  return state.students.find((s) => s.id === state.activeId) || null
}

export function useStudents() {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.add(setValue)
    setValue(state)
    return () => listeners.delete(setValue)
  }, [])
  return value
}

export function addStudent(name) {
  const clean = String(name || '').trim().slice(0, 40)
  if (!clean) return null
  const student = { id: uid(), name: clean, examIds: [], activeExamId: null }
  write({ students: [...state.students, student], activeId: state.activeId || student.id })
  return student
}

export function removeStudent(id) {
  const students = state.students.filter((s) => s.id !== id)
  write({ students, activeId: state.activeId === id ? students[0]?.id || null : state.activeId })
}

export function setActiveStudent(id) {
  write({ ...state, activeId: id })
}

/** Give an exam to a student (or take it back). The first exam given becomes the active one. */
export function toggleAssignment(studentId, examId) {
  write({
    ...state,
    students: state.students.map((s) => {
      if (s.id !== studentId) return s
      const has = s.examIds.includes(examId)
      const examIds = has ? s.examIds.filter((id) => id !== examId) : [...s.examIds, examId]
      const activeExamId = has && s.activeExamId === examId ? examIds[0] || null : s.activeExamId || (has ? null : examId)
      return { ...s, examIds, activeExamId }
    }),
  })
}

export function setActiveExam(studentId, examId) {
  write({
    ...state,
    students: state.students.map((s) => (s.id === studentId ? { ...s, activeExamId: examId, examIds: s.examIds.includes(examId) ? s.examIds : [...s.examIds, examId] } : s)),
  })
}

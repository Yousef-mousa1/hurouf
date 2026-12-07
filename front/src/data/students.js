/**
 * Device profiles and the current signed-in account's roster and exam assignments.
 *
 * { students: [{ id, name, examIds: [], activeExamId }], activeId }
 */
import { useEffect, useState } from 'react'
import { getWorkspace, updateWorkspace, useWorkspace } from './teacherWorkspace'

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

export function getLocalStudents() { return state }

export function getStudents() {
  const cloud = getWorkspace()
  return cloud.account ? cloud.data.roster : state
}

export function getActiveStudent() {
  const roster = getStudents()
  return roster.students.find((s) => s.id === roster.activeId) || null
}

export function useStudents() {
  const cloud = useWorkspace()
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.add(setValue)
    setValue(state)
    return () => listeners.delete(setValue)
  }, [])
  return cloud.account ? cloud.data.roster : value
}

function changeRoster(change) {
  if (getWorkspace().account) return updateWorkspace(data => ({ ...data, roster: change(data.roster) }))
  write(change(state))
  return true
}

export function addStudent(name) {
  const clean = String(name || '').trim().slice(0, 40)
  if (!clean) return null
  const student = { id: uid(), name: clean, examIds: [], activeExamId: null }
  return changeRoster(roster => ({ students: [...roster.students, student], activeId: roster.activeId || student.id })) ? student : null
}

export function removeStudent(id) {
  changeRoster(roster => {
    const students = roster.students.filter(s => s.id !== id)
    return { students, activeId: roster.activeId === id ? students[0]?.id || null : roster.activeId }
  })
}

export function setActiveStudent(id) {
  changeRoster(roster => roster.students.some(student => student.id === id) ? { ...roster, activeId: id } : roster)
}

/** Give an exam to a student (or take it back). The first exam given becomes the active one. */
export function toggleAssignment(studentId, examId) {
  const assigned = !getStudents().students.find(student => student.id === studentId)?.examIds.includes(examId)
  changeRoster(roster => ({
    ...roster,
    students: roster.students.map((s) => {
      if (s.id !== studentId) return s
      const has = s.examIds.includes(examId)
      if (has === assigned) return s
      const examIds = assigned ? [...s.examIds, examId] : s.examIds.filter(id => id !== examId)
      const activeExamId = !assigned && s.activeExamId === examId ? examIds[0] || null : s.activeExamId || (assigned ? examId : null)
      return { ...s, examIds, activeExamId }
    }),
  }))
}

export function setActiveExam(studentId, examId) {
  changeRoster(roster => ({
    ...roster,
    students: roster.students.map((s) => (s.id === studentId ? { ...s, activeExamId: examId, examIds: s.examIds.includes(examId) ? s.examIds : [...s.examIds, examId] } : s)),
  }))
}

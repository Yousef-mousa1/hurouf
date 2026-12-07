/**
 * Lectures: a PDF turned into short lessons (by /api/lecture-from-file), kept on this device.
 *
 * Lecture: { id, title, fileName, createdAt, lessons: Lesson[], onDevice? }
 *   onDevice is true when the text was split here by simple rules (lib/splitLecture), with
 *   nothing sent anywhere; otherwise the split came from /api/lecture-from-file.
 * Lesson:  { id, title, emoji, slides: Slide[], check: [{ id, question, options: [{ id, label }], correctId }] }
 * Slide:   { id, text, keyword, en, emoji, videoUrl? }
 *   videoUrl is the hook for a talking-avatar clip per slide (made later on the Colab GPU
 *   server); nothing fills it yet, and the player then shows the companion and the voice.
 */
import { useEffect, useState } from 'react'

const KEY = 'hurouf.lectures.v1'
const listeners = new Set()
const uid = (p) => `${p}_${Math.random().toString(36).slice(2, 9)}`

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

let lectures = read()

function write(next) {
  lectures = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage full */
  }
  listeners.forEach((fn) => fn(next))
}

export function useLectures() {
  const [value, setValue] = useState(lectures)
  useEffect(() => {
    listeners.add(setValue)
    setValue(lectures)
    return () => listeners.delete(setValue)
  }, [])
  return value
}

export function getLecture(id) {
  return lectures.find((l) => l.id === id) || null
}

const clip = (v, n) => String(v ?? '').trim().slice(0, n)

/** Cleans what the model returned into the shape above; drops empty slides and broken questions. */
export function normalizeLecture(raw, fileName = '') {
  const lessons = (raw?.lessons || []).slice(0, 8).map((lesson) => {
    const slides = (lesson.slides || [])
      .map((s) => ({ id: uid('s'), text: clip(s.text, 160), keyword: clip(s.keyword, 40), en: clip(s.en, 200), emoji: clip(s.emoji, 8) }))
      .filter((s) => s.text)
      .slice(0, 8)
    const check = (lesson.check || [])
      .map((q) => {
        const options = (q.answers || []).map((a) => ({ id: uid('o'), label: clip(a, 80) })).filter((o) => o.label).slice(0, 4)
        const index = Number(q.correct) - 1
        return options.length >= 2 && options[index] ? { id: uid('q'), question: clip(q.question, 200), options, correctId: options[index].id } : null
      })
      .filter(Boolean)
      .slice(0, 2)
    return { id: uid('l'), title: clip(lesson.title, 80) || '—', emoji: clip(lesson.emoji, 8), slides, check }
  })
  return { id: uid('lec'), title: clip(raw?.title, 100) || clip(fileName, 100), fileName: clip(fileName, 120), createdAt: Date.now(), lessons: lessons.filter((l) => l.slides.length) }
}

export function saveLecture(lecture) {
  write([lecture, ...lectures.filter((l) => l.id !== lecture.id)].slice(0, 20))
  return lecture
}

export function deleteLecture(id) {
  write(lectures.filter((l) => l.id !== id))
}

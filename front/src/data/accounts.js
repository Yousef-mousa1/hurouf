/**
 * Cloud teacher and student sessions are restored from server cookies. Device-only
 * profiles are kept separately for offline practice.
 *
 *   hurouf.accounts.v1  { teachers: [{ id, username, salt, hash, scheme, createdAt }],
 *                          progressOwner, migrated }
 *   hurouf.session.v1   { role: 'teacher' | 'student', id, name, at }
 *   hurouf.studentProgress.v1  { [studentId]: progress }   (progress of the students not on screen)
 *
 * Passwords are never stored: only a salted hash (SHA-256, stretched). The hash is computed
 * with WebCrypto when the page has it, and with the same SHA-256 in plain JS otherwise
 * (a tablet that opens the app over the LAN by IP has no WebCrypto), so both give one result.
 */
import { useEffect, useState } from 'react'
import { addStudent, getStudents, setActiveStudent } from './students'
import { flushWorkspace, setWorkspaceAccount } from './teacherWorkspace'

const ACCOUNTS_KEY = 'hurouf.accounts.v1'
const SESSION_KEY = 'hurouf.session.v1'
const PROGRESS_KEY = 'hurouf.progress.v1'
const STASH_KEY = 'hurouf.studentProgress.v1'
const TEACHER_UNLOCK_KEY = 'hurouf.teacherUnlocked'
const OLD_PIN_KEY = 'hurouf.teacherPin.v1'
const ROUNDS = 5000
const SCHEME = `sha256x${ROUNDS}`

// ── SHA-256 ──────────────────────────────────────────────────────────────────────────────
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

function sha256js(bytes) {
  const length = bytes.length
  const padded = new Uint8Array(((length + 9 + 63) >> 6) << 6)
  padded.set(bytes)
  padded[length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 2 ** 32))
  view.setUint32(padded.length - 4, (length * 8) >>> 0)
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19])
  const w = new Uint32Array(64)
  const rotr = (x, n) => (x >>> n) | (x << (32 - n))
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }
    let [a, b, c, d, e, f, g, k] = h
    for (let i = 0; i < 64; i++) {
      const t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
      k = g
      g = f
      f = e
      e = (d + t1) | 0
      d = c
      c = b
      b = a
      a = (t1 + t2) | 0
    }
    h[0] += a
    h[1] += b
    h[2] += c
    h[3] += d
    h[4] += e
    h[5] += f
    h[6] += g
    h[7] += k
  }
  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, h[i])
  return out
}

const subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null
const digest = async (bytes) => (subtle ? new Uint8Array(await subtle.digest('SHA-256', bytes)) : sha256js(bytes))
const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
const encode = (text) => new TextEncoder().encode(text)

function randomHex(size = 16) {
  const bytes = new Uint8Array(size)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes)
  else for (let i = 0; i < size; i++) bytes[i] = Math.floor(Math.random() * 256)
  return toHex(bytes)
}

/** SHA-256 of salt:password, then stretched: each round hashes the last hash with the salt. */
export async function hashPassword(password, salt) {
  const saltBytes = encode(salt)
  let hash = await digest(encode(`${salt}:${password}`))
  const buffer = new Uint8Array(hash.length + saltBytes.length)
  for (let i = 0; i < ROUNDS; i++) {
    buffer.set(hash)
    buffer.set(saltBytes, hash.length)
    hash = await digest(buffer)
  }
  return toHex(hash)
}

// ── Store ────────────────────────────────────────────────────────────────────────────────
function readJson(key, fallback, storage = localStorage) {
  try {
    const value = JSON.parse(storage.getItem(key))
    return value ?? fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full: keep going for this visit */
  }
}

const listeners = new Set()
let accounts = typeof localStorage === 'undefined' ? { teachers: [] } : readJson(ACCOUNTS_KEY, { teachers: [] })
let session = typeof localStorage === 'undefined' ? null : readJson(SESSION_KEY, null)
if (!Array.isArray(accounts.teachers)) accounts = { ...accounts, teachers: [] }

function emit() {
  for (const listener of listeners) listener({ accounts, session })
}

function saveAccounts(next) {
  accounts = next
  writeJson(ACCOUNTS_KEY, next)
  emit()
}

function saveSession(next) {
  session = next
  setWorkspaceAccount(next?.cloud ? { role: next.role, id: next.id } : null)
  if (next && !next.cloud) writeJson(SESSION_KEY, next)
  else localStorage.removeItem(SESSION_KEY)
  emit()
}

export const getSession = () => session
export const hasTeacher = () => accounts.teachers.length > 0
export const hasOldTeacherPin = () => Boolean(localStorage.getItem(OLD_PIN_KEY))
export const isTeacher = () => session?.role === 'teacher'

export function useSession() {
  const [value, setValue] = useState(session)
  useEffect(() => {
    const update = () => setValue(session)
    listeners.add(update)
    update()
    return () => listeners.delete(update)
  }, [])
  return value
}

export function useAccounts() {
  const [value, setValue] = useState(accounts)
  useEffect(() => {
    const update = () => setValue(accounts)
    listeners.add(update)
    update()
    return () => listeners.delete(update)
  }, [])
  return value
}

/**
 * The app's data from before log in belongs to a first student profile: the progress that is
 * on the device now is that student's. Runs once.
 */
export function migrateAccounts({ defaultName = 'طالبي' } = {}) {
  if (accounts.migrated) return
  let { students, activeId } = getStudents()
  if (!students.length) {
    const first = addStudent(defaultName)
    activeId = first?.id
  }
  saveAccounts({ ...accounts, migrated: true, progressOwner: activeId || getStudents().students[0]?.id || null })
}

const cleanName = (name) => String(name || '').trim().toLowerCase()

export async function readTeacherStatus() {
  try {
    const response = await fetch('/api/teachers', { signal: AbortSignal.timeout(8000) })
    const data = await response.json()
    if (!['cloud', 'local'].includes(data.mode)) throw Error('Teacher service unavailable')
    return data
  } catch {
    return { mode: 'cloud', error: 'unavailable' }
  }
}

function enterTeacher(teacher, cloud = false) {
  saveSession({ role: 'teacher', id: teacher.id, name: teacher.username, at: new Date().toISOString(), cloud })
  try { sessionStorage.setItem(TEACHER_UNLOCK_KEY, '1') } catch { /* storage may be blocked */ }
}

export async function restoreTeacherSession() {
  const previous = session
  const status = await readTeacherStatus()
  if (session !== previous || status.mode !== 'cloud') return
  if (status.teacher) {
    enterTeacher(status.teacher, true)
    return 'teacher'
  }
  if (!status.error && session?.role === 'teacher') saveSession(null)
  try {
    const response = await fetch('/api/student-accounts', { signal: AbortSignal.timeout(8000) })
    if (session !== previous || !response.ok) return
    const { student } = await response.json()
    if (session === previous && student) {
      saveSession({ role: 'student', id: student.id, name: student.name, cloud: true })
      return 'student'
    }
  } catch { /* device profiles remain usable */ }
}

export async function submitCloudTeacher(action, username, password) {
  try {
    const response = await fetch('/api/teachers', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ action, username, password }),
      signal: AbortSignal.timeout(20_000),
    })
    const result = await response.json()
    if (!response.ok || !result.teacher) return { error: result.error || 'unavailable' }
    enterTeacher(result.teacher, true)
    return result
  } catch {
    return { error: 'unavailable' }
  }
}

export async function loginCloudStudent(username, password) {
  try {
    const response = await fetch('/api/student-accounts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', username, password }),
      signal: AbortSignal.timeout(18000),
    })
    const result = await response.json()
    if (!response.ok || !result.student) return { error: result.error || 'unavailable' }
    const { student } = result
    const reload = swapProgressTo(student.id)
    saveSession({ role: 'student', id: student.id, name: student.name, cloud: true })
    return { student, reload }
  } catch { return { error: 'unavailable' } }
}

export async function createStudentCredentials(studentId, username, password) {
  if (session?.role !== 'teacher' || !session.cloud) return { error: 'teacher_required' }
  const owner = session.id
  try {
    if (!await flushWorkspace() || session?.id !== owner) return { error: 'unavailable' }
    const response = await fetch('/api/student-accounts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create', owner, studentId, username, password }),
      signal: AbortSignal.timeout(18000),
    })
    return await response.json()
  } catch { return { error: 'unavailable' } }
}

/** First teacher, or another one. `pin`: the old teacher PIN, which then becomes the password. */
export async function createTeacher({ username, password }) {
  const name = cleanName(username)
  if (!name) return { error: 'username' }
  if (String(password || '').length < 4) return { error: 'short' }
  if (accounts.teachers.some((t) => t.username === name)) return { error: 'taken' }
  const salt = randomHex()
  const teacher = { id: `tc_${randomHex(5)}`, username: name, salt, hash: await hashPassword(password, salt), scheme: SCHEME, createdAt: new Date().toISOString() }
  saveAccounts({ ...accounts, teachers: [...accounts.teachers, teacher] })
  return { teacher }
}

/** The old teacher PIN (hashed by the teacher page) is accepted once, to make the first account. */
export async function checkOldPin(pin) {
  const stored = localStorage.getItem(OLD_PIN_KEY)
  if (!stored || !/^\d{4,8}$/.test(String(pin))) return false
  return toHex(await digest(encode(`hurouf:${pin}`))) === stored
}

export async function logInTeacher({ username, password }) {
  const teacher = accounts.teachers.find((t) => t.username === cleanName(username))
  if (!teacher) return { error: 'wrong' }
  if ((await hashPassword(password, teacher.salt)) !== teacher.hash) return { error: 'wrong' }
  enterTeacher(teacher)
  return { teacher }
}

/**
 * Progress follows the student: the progress on screen is saved for its owner and the chosen
 * student's progress is put in its place. Returns true when the page must reload so the app
 * reads the new progress.
 */
function swapProgressTo(studentId) {
  const owner = accounts.progressOwner
  if (!studentId || owner === studentId) return false
  const stash = readJson(STASH_KEY, {})
  const current = localStorage.getItem(PROGRESS_KEY)
  if (owner && current) stash[owner] = JSON.parse(current)
  if (stash[studentId]) localStorage.setItem(PROGRESS_KEY, JSON.stringify(stash[studentId]))
  else localStorage.removeItem(PROGRESS_KEY)
  delete stash[studentId]
  writeJson(STASH_KEY, stash)
  saveAccounts({ ...accounts, progressOwner: studentId })
  return true
}

export function logInStudent(studentId) {
  const student = getStudents().students.find((s) => s.id === studentId)
  if (!student) return { error: 'missing' }
  setActiveStudent(student.id)
  saveSession({ role: 'student', id: student.id, name: student.name, at: new Date().toISOString() })
  return { student, reload: swapProgressTo(student.id) }
}

export function addAndLogInStudent(name) {
  const student = addStudent(name)
  if (!student) return { error: 'name' }
  return logInStudent(student.id)
}

export async function logOut() {
  if (session?.cloud) {
    if (!await flushWorkspace()) throw Error('Unsynced changes')
    const endpoint = session.role === 'teacher' ? '/api/teachers' : '/api/student-accounts'
    const response = await fetch(endpoint, { method: 'DELETE', signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw Error('Teacher sign out failed')
  }
  try {
    sessionStorage.removeItem(TEACHER_UNLOCK_KEY)
  } catch {
    /* ignore */
  }
  saveSession(null)
}

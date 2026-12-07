import { z } from 'zod'
import { createTeacherDatabase, findTeacher, getSessionHash, readInput, send, studentCookie } from './teacherAuth.js'

const id = z.string().min(1).max(160)
const timestamp = z.number().finite()
const option = z.object({ id, label: z.string().max(1000), emoji: z.string().max(64).optional() })
const question = z.object({
  id, type: z.string().max(40).optional(), prompt: z.string().max(3000), emoji: z.string().max(64).optional(),
  options: z.array(option).max(20), correctId: id.optional(), letter: z.string().max(40).nullable().optional(),
})
const exam = z.object({
  id, title: z.string().max(400), createdAt: timestamp.optional(), updatedAt: timestamp.optional(),
  questions: z.array(question).max(100),
})
const profile = z.object({ id, name: z.string().min(1).max(40), examIds: z.array(id).max(500), activeExamId: id.nullable() })
const answers = z.array(z.object({
  questionId: id, prompt: z.string().max(3000), type: z.string().max(40).optional(),
  chosenId: id.optional(), seconds: z.number().int().min(0).max(86400), correct: z.boolean(),
})).max(100)
const attempt = z.object({
  id, examId: id, examTitle: z.string().max(800), studentId: id.nullable(), studentName: z.string().max(40),
  at: z.iso.datetime(), seconds: z.number().int().min(0).max(8640000),
  correct: z.number().int().min(0).max(100), total: z.number().int().min(0).max(100), answers,
})
const workspace = z.object({
  roster: z.object({ students: z.array(profile).max(1000), activeId: id.nullable() }),
  exams: z.array(exam).max(500),
  attempts: z.array(attempt).max(300),
})
const save = z.object({ owner: z.uuid(), revision: z.number().int().nonnegative(), data: workspace })
const empty = () => ({ roster: { students: [], activeId: null }, exams: [], attempts: [] })

export async function loadWorkspace(sql, owner) {
  const [row] = await sql`SELECT revision, data FROM hurouf_teacher_workspaces WHERE teacher_id = ${owner}`
  return row || { revision: 0, data: empty() }
}

async function putWorkspace(sql, owner, revision, data) {
  const value = JSON.stringify(data)
  if (revision === 0) {
    const [row] = await sql`INSERT INTO hurouf_teacher_workspaces (teacher_id, revision, data)
      VALUES (${owner}, 1, ${value}::jsonb) ON CONFLICT DO NOTHING RETURNING revision`
    return row?.revision
  }
  const [row] = await sql`UPDATE hurouf_teacher_workspaces
    SET revision = revision + 1, data = ${value}::jsonb
    WHERE teacher_id = ${owner} AND revision = ${revision} RETURNING revision`
  return row?.revision
}

export async function findStudent(sql, token) {
  if (!token) return null
  const [student] = await sql`SELECT a.id, a.teacher_id, a.student_id, a.username
    FROM hurouf_student_sessions s JOIN hurouf_student_accounts a ON a.id = s.account_id
    WHERE s.token_hash = ${token} AND s.expires_at > now()`
  return student
}

function studentView(data, student) {
  const exams = data.exams.filter(item => student.examIds.includes(item.id))
  return {
    roster: { students: [student], activeId: student.id },
    exams, attempts: data.attempts.filter(item => item.studentId === student.id),
  }
}

async function submitStudentAttempt(sql, actor, value) {
  const parsed = attempt.safeParse(value)
  if (!parsed.success) return { code: 400, error: 'invalid_attempt' }
  const submitted = parsed.data
  for (let retry = 0; retry < 5; retry++) {
    const { data, revision } = await loadWorkspace(sql, actor.teacher_id)
    const student = data.roster.students.find(item => item.id === actor.student_id)
    const selected = data.exams.find(item => item.id === submitted.examId)
    if (!student || !selected || !student.examIds.includes(selected.id)) return { code: 403, error: 'not_assigned' }
    const old = data.attempts.find(item => item.id === submitted.id && item.studentId === student.id)
    if (old) return { code: 200, entry: old }
    if (data.attempts.some(item => item.id === submitted.id)) return { code: 409, error: 'attempt_conflict' }
    const byId = new Map(submitted.answers.map(answer => [answer.questionId, answer]))
    const ready = selected.questions.filter(q => q.prompt.trim() && (q.type === 'write'
      ? /^[ء-ي]$/.test(q.letter || '')
      : q.options.filter(o => o.label.trim()).length >= 2 && q.options.some(o => o.id === q.correctId && o.label.trim())))
    if (!ready.length || byId.size !== ready.length || byId.size !== submitted.answers.length
      || ready.some(q => !byId.has(q.id))) return { code: 400, error: 'invalid_answers' }
    const graded = ready.map(q => {
      const answer = byId.get(q.id)
      return { questionId: q.id, prompt: q.prompt, type: q.type || 'choice', seconds: answer.seconds,
        correct: q.type === 'write' ? answer.chosenId === 'written' : answer.chosenId === q.correctId }
    })
    const entry = {
      id: submitted.id, at: new Date().toISOString(), examId: selected.id, examTitle: selected.title,
      studentId: student.id, studentName: student.name, answers: graded,
      correct: graded.filter(item => item.correct).length, total: graded.length,
      seconds: graded.reduce((total, item) => total + item.seconds, 0),
    }
    const updated = await putWorkspace(sql, actor.teacher_id, revision, { ...data, attempts: [entry, ...data.attempts].slice(0, 300) })
    if (updated) return { code: 201, entry }
  }
  return { code: 409, error: 'workspace_busy' }
}

export function createTeacherWorkspace(env = process.env) {
  const { sql, prepareSchema } = createTeacherDatabase(env)
  return async (req, res) => {
    if (!sql) return send(res, 503, { error: 'unavailable' })
    if (!['GET', 'PUT', 'POST'].includes(req.method)) return send(res, 405, { error: 'method' })
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'origin' })
    const teacherToken = getSessionHash(req)
    const studentToken = getSessionHash(req, studentCookie)
    if (!teacherToken && !studentToken) return send(res, 401, { error: 'sign_in' })
    try {
      await prepareSchema()
      const teacher = teacherToken && await findTeacher(sql, teacherToken)
      if (teacher && req.method === 'GET') return send(res, 200, { owner: teacher.id, ...await loadWorkspace(sql, teacher.id) })
      if (teacher && req.method === 'PUT') {
        let payload
        try { payload = save.safeParse(await readInput(req, 2_000_000)) } catch { return send(res, 400, { error: 'input' }) }
        if (!payload.success) return send(res, 400, { error: 'input' })
        const { owner, revision, data } = payload.data
        if (owner !== teacher.id) return send(res, 403, { error: 'account_changed' })
        const updated = await putWorkspace(sql, teacher.id, revision, data)
        return updated ? send(res, 200, { owner: teacher.id, revision: updated, data })
          : send(res, 409, { owner: teacher.id, ...await loadWorkspace(sql, teacher.id) })
      }
      const actor = await findStudent(sql, studentToken)
      if (!actor) return send(res, 401, { error: 'sign_in' })
      const { data } = await loadWorkspace(sql, actor.teacher_id)
      const student = data.roster.students.find(item => item.id === actor.student_id)
      if (!student) return send(res, 403, { error: 'student_removed' })
      if (req.method === 'GET') return send(res, 200, { owner: actor.id, data: studentView(data, student), revision: 0 })
      if (req.method !== 'POST') return send(res, 403, { error: 'teacher_required' })
      let input
      try { input = await readInput(req, 128_000) } catch { return send(res, 400, { error: 'input' }) }
      if (input?.owner !== actor.id) return send(res, 403, { error: 'account_changed' })
      const { code, ...result } = await submitStudentAttempt(sql, actor, input.attempt)
      return send(res, code, result)
    } catch (error) {
      console.error('[teacher workspace]', error.code || error.name)
      return send(res, 503, { error: 'unavailable' })
    }
  }
}

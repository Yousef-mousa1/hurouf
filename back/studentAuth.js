import { randomBytes, timingSafeEqual } from 'node:crypto'
import {
  cookieName, createTeacherDatabase, deriveKey, findTeacher, getSessionHash, hash, makeSessionCookie,
  readInput, send, sessionSeconds, studentCookie,
} from './teacherAuth.js'
import { findStudent, loadWorkspace } from './teacherWorkspace.js'

async function getStudentProfile(sql, actor) {
  const { data } = await loadWorkspace(sql, actor.teacher_id)
  const profile = data.roster.students.find(student => student.id === actor.student_id)
  return profile ? { id: actor.id, name: profile.name, username: actor.username } : null
}

export function createStudentAuth(env = process.env) {
  const { sql, hosted, prepareSchema } = createTeacherDatabase(env)
  return async (req, res) => {
    if (!sql) return send(res, 503, { error: 'unavailable' })
    if (!['GET', 'POST', 'DELETE'].includes(req.method)) return send(res, 405, { error: 'method' })
    if (req.method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'origin' })
    const token = getSessionHash(req, studentCookie)
    if (req.method === 'GET' && !token) return send(res, 200, { student: null })
    try {
      await prepareSchema()
      if (req.method === 'GET') {
        const actor = await findStudent(sql, token)
        return send(res, 200, { student: actor && await getStudentProfile(sql, actor) || null })
      }
      if (req.method === 'DELETE') {
        if (token) await sql`DELETE FROM hurouf_student_sessions WHERE token_hash = ${token}`
        res.setHeader('Set-Cookie', makeSessionCookie(req, studentCookie, '', 0, hosted))
        return send(res, 200, {})
      }
      let input
      try { input = await readInput(req) } catch { return send(res, 400, { error: 'input' }) }
      const username = typeof input?.username === 'string' ? input.username.trim().normalize('NFKC').toLowerCase() : ''
      const password = input?.password
      if (!/^[\p{L}\p{M}\p{N}_.-]{3,40}$/u.test(username)) return send(res, 400, { error: 'username' })
      if (typeof password !== 'string' || password.length > 128 || !password) return send(res, 400, { error: 'password' })

      if (input.action === 'create') {
        const teacher = await findTeacher(sql, getSessionHash(req))
        if (!teacher || teacher.id !== input.owner) return send(res, 403, { error: 'teacher_required' })
        if (password.length < 8) return send(res, 400, { error: 'short' })
        const { data } = await loadWorkspace(sql, teacher.id)
        if (!data.roster.students.some(student => student.id === input.studentId)) return send(res, 404, { error: 'student' })
        const salt = randomBytes(16).toString('hex')
        const passwordHash = (await deriveKey(password, salt, 64)).toString('hex')
        const [account] = await sql`
          INSERT INTO hurouf_student_accounts (teacher_id, student_id, username, salt, password_hash)
          VALUES (${teacher.id}, ${input.studentId}, ${username}, ${salt}, ${passwordHash})
          ON CONFLICT (teacher_id, student_id) DO UPDATE SET
            username = EXCLUDED.username, salt = EXCLUDED.salt, password_hash = EXCLUDED.password_hash
          RETURNING id, username
        `
        await sql`DELETE FROM hurouf_student_sessions WHERE account_id = ${account.id}`
        return send(res, 200, { username: account.username })
      }
      if (input.action !== 'login') return send(res, 400, { error: 'input' })

      const ip = req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown'
      const subject = hash('student:' + ip)
      const [attempt] = await sql`INSERT INTO hurouf_teacher_attempts (subject, window_start, count)
        VALUES (${subject}, date_bin('15 minutes', now(), TIMESTAMPTZ '2000-01-01 00:00:00+00'), 1)
        ON CONFLICT (subject, window_start) DO UPDATE SET count = hurouf_teacher_attempts.count + 1 RETURNING count`
      if (attempt.count > 30) return send(res, 429, { error: 'rate' })
      const [actor] = await sql`SELECT id, teacher_id, student_id, username, salt, password_hash
        FROM hurouf_student_accounts WHERE username = ${username}`
      const actual = await deriveKey(password, actor?.salt || 'hurouf-inactive-student', 64)
      const expected = actor ? Buffer.from(actor.password_hash, 'hex') : Buffer.alloc(64)
      if (!timingSafeEqual(actual, expected) || !actor) return send(res, 401, { error: 'wrong' })
      const student = await getStudentProfile(sql, actor)
      if (!student) return send(res, 401, { error: 'wrong' })
      const newToken = randomBytes(32).toString('hex')
      const teacherToken = getSessionHash(req)
      await sql.transaction([
        sql`DELETE FROM hurouf_teacher_sessions WHERE token_hash = ${teacherToken}`,
        sql`DELETE FROM hurouf_student_sessions WHERE expires_at <= now() OR token_hash = ${token}`,
        sql`DELETE FROM hurouf_teacher_attempts WHERE window_start < now() - INTERVAL '1 day'`,
        sql`INSERT INTO hurouf_student_sessions (token_hash, account_id, expires_at)
          VALUES (${hash(newToken)}, ${actor.id}, now() + INTERVAL '7 days')`,
      ])
      res.setHeader('Set-Cookie', [
        makeSessionCookie(req, studentCookie, newToken, sessionSeconds, hosted),
        makeSessionCookie(req, cookieName, '', 0, hosted),
      ])
      return send(res, 200, { student })
    } catch (error) {
      if (error.code === '23505') return send(res, 409, { error: 'taken' })
      console.error('[student accounts]', error.code || error.name)
      return send(res, 503, { error: 'unavailable' })
    }
  }
}

import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { neon } from '@neondatabase/serverless'

export const deriveKey = promisify(scrypt)
export const cookieName = 'hurouf_teacher_session'
export const studentCookie = 'hurouf_student_session'
const sessionDays = 7
export const sessionSeconds = sessionDays * 24 * 60 * 60
export const hash = (value) => createHash('sha256').update(value).digest('hex')

export async function readInput(req, max = 4096) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw Error('Expected JSON')
  if (req.body !== undefined) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > max) throw Error('Input too large')
    return req.body
  }
  const chunks = []
  let length = 0
  for await (const chunk of req) {
    length += chunk.length
    if (length > max) throw Error('Input too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function createTeacherDatabase(env = process.env) {
  const hosted = Boolean(env.VERCEL)
  const database = env.DATABASE_URL || env.POSTGRES_URL
  const sql = database ? neon(database) : null
  let schema

  function prepareSchema() {
    schema ||= sql.transaction([
      sql`SELECT pg_advisory_xact_lock(723378255)`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_teachers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username TEXT UNIQUE NOT NULL,
        salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_teacher_sessions (
        token_hash TEXT PRIMARY KEY,
        teacher_id UUID NOT NULL REFERENCES hurouf_teachers(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_teacher_attempts (
        subject TEXT NOT NULL,
        window_start TIMESTAMPTZ NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY (subject, window_start)
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_teacher_workspaces (
        teacher_id UUID PRIMARY KEY REFERENCES hurouf_teachers(id) ON DELETE CASCADE,
        revision INTEGER NOT NULL,
        data JSONB NOT NULL
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_student_accounts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        teacher_id UUID NOT NULL REFERENCES hurouf_teachers(id) ON DELETE CASCADE,
        student_id TEXT NOT NULL,
        username TEXT UNIQUE NOT NULL,
        salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        UNIQUE(teacher_id, student_id)
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_student_sessions (
        token_hash TEXT PRIMARY KEY,
        account_id UUID NOT NULL REFERENCES hurouf_student_accounts(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_arrow_scores (
        account_id UUID NOT NULL REFERENCES hurouf_student_accounts(id) ON DELETE CASCADE,
        level SMALLINT NOT NULL CHECK (level >= 0),
        points SMALLINT NOT NULL CHECK (points > 0),
        PRIMARY KEY (account_id, level)
      )`,
      sql`CREATE TABLE IF NOT EXISTS hurouf_focus_scores (
        account_id UUID NOT NULL REFERENCES hurouf_student_accounts(id) ON DELETE CASCADE,
        game TEXT NOT NULL,
        level SMALLINT NOT NULL CHECK (level >= 0),
        points SMALLINT NOT NULL CHECK (points > 0),
        PRIMARY KEY (account_id, game, level)
      )`,
      sql`INSERT INTO hurouf_focus_scores (account_id, game, level, points)
        SELECT account_id, 'arrowPaths', level, points FROM hurouf_arrow_scores
        ON CONFLICT DO NOTHING`,
    ]).catch(error => {
      schema = undefined
      throw error
    })
    return schema
  }

  return { sql, hosted, prepareSchema }
}

export function send(res, status, body) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'})
  res.end(JSON.stringify(body))
}

export function getSessionHash(req, name = cookieName) {
  const cookies = req.headers.cookie || ''
  const token = cookies.match(new RegExp(`(?:^|;\\s*)${name}=([a-f0-9]{64})(?=;|$)`))?.[1]
  return token ? hash(token) : null
}

export function makeSessionCookie(req, name, token, seconds, hosted) {
  const secure = hosted || req.headers['x-forwarded-proto'] === 'https' || req.socket?.encrypted
  return `${name}=${token}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`
}

export async function findTeacher(sql, tokenHash) {
  const [teacher] = await sql`
    SELECT t.id, t.username FROM hurouf_teacher_sessions s
    JOIN hurouf_teachers t ON t.id = s.teacher_id
    WHERE s.token_hash = ${tokenHash} AND s.expires_at > now()
  `
  return teacher
}

export function createTeacherAuth(env = process.env) {
  const { sql, hosted, prepareSchema } = createTeacherDatabase(env)
  return async (req, res) => {
    if (!sql) return send(res, hosted ? 503 : 200, hosted
      ? {mode: 'cloud', error: 'unavailable'} : {mode: 'local'})
    const tokenHash = getSessionHash(req)
    const method = req.method
    if (!['GET', 'POST', 'DELETE'].includes(method)) return send(res, 405, {error: 'method'})
    if (method !== 'GET' && req.headers['sec-fetch-site'] === 'cross-site') {
      return send(res, 403, {error: 'origin'})
    }
    if (method === 'GET' && !tokenHash) return send(res, 200, {mode: 'cloud', teacher: null})

    try {
      await prepareSchema()
      if (method === 'GET') {
        const teacher = await findTeacher(sql, tokenHash)
        return send(res, 200, {mode: 'cloud', teacher: teacher || null})
      }
      if (method === 'DELETE') {
        if (tokenHash) await sql`DELETE FROM hurouf_teacher_sessions WHERE token_hash = ${tokenHash}`
        res.setHeader('Set-Cookie', makeSessionCookie(req, cookieName, '', 0, hosted))
        return send(res, 200, {mode: 'cloud'})
      }

      let input
      try { input = await readInput(req) } catch { return send(res, 400, {error: 'input'}) }
      const username = typeof input?.username === 'string' ? input.username.trim().normalize('NFKC').toLowerCase() : ''
      const password = input?.password
      if (!/^[\p{L}\p{M}\p{N}_.-]{3,40}$/u.test(username)) return send(res, 400, {error: 'username'})
      if (typeof password !== 'string' || password.length > 128 || !password) return send(res, 400, {error: 'password'})
      if (!['register', 'login'].includes(input.action)) return send(res, 400, {error: 'input'})
      if (input.action === 'register' && password.length < 8) return send(res, 400, {error: 'short'})

      const ip = req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown'
      const subject = hash(String(ip))
      const [attempt] = await sql`
        INSERT INTO hurouf_teacher_attempts (subject, window_start, count)
        VALUES (${subject}, date_bin('15 minutes', now(), TIMESTAMPTZ '2000-01-01 00:00:00+00'), 1)
        ON CONFLICT (subject, window_start) DO UPDATE SET count = hurouf_teacher_attempts.count + 1
        RETURNING count
      `
      if (attempt.count > 20) return send(res, 429, {error: 'rate'})

      let teacher
      if (input.action === 'register') {
        const salt = randomBytes(16).toString('hex')
        const passwordHash = (await deriveKey(password, salt, 64)).toString('hex')
        ;[teacher] = await sql`
          INSERT INTO hurouf_teachers (username, salt, password_hash)
          VALUES (${username}, ${salt}, ${passwordHash})
          ON CONFLICT (username) DO NOTHING
          RETURNING id, username
        `
        if (!teacher) return send(res, 409, {error: 'taken'})
      } else {
        const [record] = await sql`SELECT id, username, salt, password_hash FROM hurouf_teachers WHERE username = ${username}`
        const actual = await deriveKey(password, record?.salt || 'hurouf-inactive-account', 64)
        const expected = record ? Buffer.from(record.password_hash, 'hex') : Buffer.alloc(64)
        if (!timingSafeEqual(actual, expected) || !record) return send(res, 401, {error: 'wrong'})
        teacher = {id: record.id, username: record.username}
      }
      const newToken = randomBytes(32).toString('hex')
      await sql.transaction([
        sql`DELETE FROM hurouf_teacher_sessions WHERE expires_at <= now() OR token_hash = ${tokenHash}`,
        sql`DELETE FROM hurouf_teacher_attempts WHERE window_start < now() - INTERVAL '1 day'`,
        sql`INSERT INTO hurouf_teacher_sessions (token_hash, teacher_id, expires_at)
          VALUES (${hash(newToken)}, ${teacher.id}, now() + make_interval(days => ${sessionDays}))`,
      ])
      res.setHeader('Set-Cookie', [
        makeSessionCookie(req, cookieName, newToken, sessionSeconds, hosted),
        makeSessionCookie(req, studentCookie, '', 0, hosted),
      ])
      return send(res, input.action === 'register' ? 201 : 200, {mode: 'cloud', teacher})
    } catch (error) {
      console.error('[teacher accounts]', error.code || error.name)
      return send(res, 503, {mode: 'cloud', error: 'unavailable'})
    }
  }
}

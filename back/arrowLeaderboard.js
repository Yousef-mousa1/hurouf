import { gradeArrowLevel } from '../front/src/data/arrowPaths.js'
import { createTeacherDatabase, getSessionHash, readInput, send, studentCookie } from './teacherAuth.js'
import { findStudent, loadWorkspace } from './teacherWorkspace.js'

async function standings(sql, actor) {
  const [best, entries] = await sql.transaction([
    sql`SELECT level, points FROM hurouf_arrow_scores WHERE account_id = ${actor.id} ORDER BY level`,
    sql`WITH roster AS (
        SELECT member->>'id' AS student_id FROM hurouf_teacher_workspaces w
          CROSS JOIN LATERAL jsonb_array_elements(w.data->'roster'->'students') AS members(member)
        WHERE w.teacher_id = ${actor.teacher_id}
      ), totals AS (
        SELECT a.id, sum(s.points)::int AS points
        FROM hurouf_student_accounts a
        JOIN hurouf_arrow_scores s ON s.account_id = a.id
        WHERE a.teacher_id = ${actor.teacher_id}
          AND EXISTS (SELECT 1 FROM roster WHERE roster.student_id = a.student_id)
        GROUP BY a.id
      ), ranked AS (
        SELECT id, points, dense_rank() OVER (ORDER BY points DESC)::int AS rank,
          row_number() OVER (ORDER BY points DESC, id) AS position
        FROM totals
      )
      SELECT left(replace(id::text, '-', ''), 8) AS alias, points, rank, id = ${actor.id} AS own
      FROM ranked WHERE position <= 20 OR id = ${actor.id} ORDER BY position`,
  ])
  return { owner: actor.id, best, entries }
}

export function createArrowLeaderboard(env = process.env) {
  const { sql, prepareSchema } = createTeacherDatabase(env)
  return async (req, res) => {
    if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'method' })
    if (req.method === 'POST' && req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'origin' })
    const token = getSessionHash(req, studentCookie)
    if (!token) return send(res, 401, { error: 'sign_in' })
    if (!sql) return send(res, 503, { error: 'unavailable' })

    try {
      await prepareSchema()
      const actor = await findStudent(sql, token)
      if (!actor) return send(res, 401, { error: 'sign_in' })
      const { data } = await loadWorkspace(sql, actor.teacher_id)
      if (!data.roster.students.some(student => student.id === actor.student_id)) return send(res, 403, { error: 'student_removed' })
      if (req.method === 'GET') return send(res, 200, await standings(sql, actor))

      let input
      try { input = await readInput(req) } catch { return send(res, 400, { error: 'input' }) }
      if (input?.owner !== actor.id) return send(res, 403, { error: 'account_changed' })
      const { level, moves } = input
      const points = gradeArrowLevel(level, moves)
      if (points === null) return send(res, 400, { error: 'invalid_moves' })
      const [saved] = await sql`
        INSERT INTO hurouf_arrow_scores (account_id, level, points)
        SELECT ${actor.id}::uuid, ${level}::smallint, ${points}::smallint
        WHERE ${level}::int = 0 OR EXISTS (
          SELECT 1 FROM hurouf_arrow_scores WHERE account_id = ${actor.id} AND level = ${level - 1}
        )
        ON CONFLICT (account_id, level) DO UPDATE
          SET points = greatest(hurouf_arrow_scores.points, excluded.points)
        RETURNING points
      `
      if (!saved) return send(res, 403, { error: 'level_locked' })
      return send(res, 200, await standings(sql, actor))
    } catch (error) {
      console.error('[arrow leaderboard]', error.code || error.name)
      return send(res, 503, { error: 'unavailable' })
    }
  }
}

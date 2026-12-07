import { useSyncExternalStore } from 'react'

const endpoint = '/api/teacher-workspace'
const empty = () => ({ roster: { students: [], activeId: null }, exams: [], attempts: [] })
const listeners = new Set()
let state = { account: null, data: empty(), status: 'local' }
let current

function publish(snapshot) {
  state = snapshot
  for (const listener of listeners) listener()
}

export function getWorkspace() { return state }
export function subscribeWorkspace(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function useWorkspace() {
  return useSyncExternalStore(subscribeWorkspace, getWorkspace, getWorkspace)
}

function show(context, status) {
  if (current !== context) return
  const data = context.queue.reduce((value, change) => change(value), context.data)
  publish({ account: context.account, data, status, ready: Boolean(context.ready) })
}

export function setWorkspaceAccount(account) {
  if (current?.account.id === account?.id && current?.account.role === account?.role) return
  current = account ? { account, data: empty(), revision: 0, queue: [], studentQueue: [] } : undefined
  if (current) {
    show(current, 'loading')
    void refreshWorkspace()
  } else publish({ account: null, data: empty(), status: 'local' })
}

export async function refreshWorkspace() {
  const context = current
  if (!context || context.loading || context.saving || context.queue.length || context.studentQueue.length) return
  context.loading = true
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(15000) })
    const result = await response.json()
    if (!response.ok || result.owner !== context.account.id) throw Error('Workspace unavailable')
    context.data = result.data
    context.revision = result.revision
    context.ready = true
    show(context, 'ready')
  } catch {
    show(context, 'error')
  } finally {
    context.loading = false
  }
}

export function updateWorkspace(changer) {
  const context = current
  if (!context?.ready || context.account.role !== 'teacher') return false
  context.queue.push(changer)
  show(context, 'saving')
  void flushWorkspace()
  return true
}

export function addCloudAttempt(attempt) {
  const context = current
  if (!context?.ready) return false
  if (context.account.role === 'teacher') {
    return updateWorkspace(data => ({ ...data, attempts: [attempt, ...data.attempts].slice(0, 300) }))
  }
  if (!context.data.exams.some(exam => exam.id === attempt.examId)) return false
  context.studentQueue.push(attempt)
  show(context, 'saving')
  void flushWorkspace()
  return true
}

export async function flushWorkspace() {
  const context = current
  if (!context) return true
  if (context.saving) return context.saving
  if (!context.queue.length && !context.studentQueue.length) return true

  context.saving = (async () => {
    let conflicts = 0
    try {
      while (current === context && (context.queue.length || context.studentQueue.length)) {
        const asStudent = context.account.role === 'student'
        const count = context.queue.length
        const data = context.queue.slice(0, count).reduce((value, change) => change(value), context.data)
        const response = await fetch(endpoint, {
          method: asStudent ? 'POST' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(asStudent
            ? { owner: context.account.id, attempt: context.studentQueue[0] }
            : { owner: context.account.id, revision: context.revision, data }),
          signal: AbortSignal.timeout(18000),
        })
        const result = await response.json()
        if (asStudent && response.ok) {
          context.studentQueue.shift()
          context.data = { ...context.data, attempts: [result.entry, ...context.data.attempts].slice(0, 300) }
          continue
        }
        if (asStudent || result.owner !== context.account.id || (!response.ok && response.status !== 409)) throw Error('Could not save workspace')
        context.data = result.data
        context.revision = result.revision
        if (response.status === 409) {
          if (++conflicts > 5) throw Error('Workspace is busy')
        } else {
          context.queue.splice(0, count)
          conflicts = 0
        }
        show(context, 'saving')
      }
      show(context, 'ready')
      return current === context
    } catch {
      show(context, 'error')
      return false
    } finally {
      context.saving = undefined
    }
  })()
  return context.saving
}

export function retryWorkspace() {
  if (current?.queue.length || current?.studentQueue.length) return flushWorkspace()
  return refreshWorkspace()
}

if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => { void retryWorkspace() })
  window.addEventListener('online', () => { void retryWorkspace() })
  window.addEventListener('beforeunload', event => {
    if (!current?.queue.length && !current?.studentQueue.length) return
    event.preventDefault()
    event.returnValue = ''
  })
}

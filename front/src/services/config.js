/**
 * Single switchboard for mock vs. real services.
 *
 * When you add a backend, set VITE_API_BASE_URL in .env.local. Each service keeps its
 * current mock implementation and can call `apiPost` instead (see README for recipes).
 */
export const SERVICE_CONFIG = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '',
  useMock: !import.meta.env.VITE_API_BASE_URL,
  ttsProvider: 'browser-speech-synthesis',
  sttProvider: 'mock',
  imageProvider: 'local-svg',
  tutorModel: 'mock-personality-engine',
}

export async function apiPost(path, body, options = {}) {
  const response = await fetch(`${SERVICE_CONFIG.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
    signal: options.signal,
  })
  if (!response.ok) throw new Error(`Service error ${response.status} on ${path}`)
  return response.json()
}

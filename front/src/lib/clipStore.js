import { tr } from './utils'
/**
 * Local storage for real avatar video clips (the MP4s rendered on Colab).
 *
 * Browsers cannot keep a large MP4 in localStorage, so clips live in IndexedDB.
 * Nothing is uploaded: the file the parent imports never leaves the device.
 * Pre-generated clips can also ship with the app in `public/avatars/` and are
 * listed from `public/avatars/manifest.json`.
 *
 * A clip object is: { id, name, url, poster?, size, type, createdAt, source }
 *   - source: 'local' (imported by the parent) or 'builtin' (shipped in public/)
 */

const DB_NAME = 'hurouf.clips.v1'
const DB_VERSION = 1
const STORE = 'clips'
const MAX_BYTES = 80 * 1024 * 1024 // 80 MB is plenty for a 30-second clip

const urlCache = new Map()
let dbPromise = null

export function isClipStorageAvailable() {
  return typeof indexedDB !== 'undefined'
}

export function clipStorageLimit() {
  return MAX_BYTES
}

function openDb() {
  if (!isClipStorageAvailable()) {
    return Promise.reject(new Error(tr('التخزين المحلي غير متاح في هذا المتصفح', 'Local storage is not available in this browser')))
  }
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt')
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error(tr('تعذّر فتح التخزين', 'Could not open storage')))
    request.onblocked = () => reject(new Error(tr('التخزين مشغول، أغلق التبويبات الأخرى', 'Storage is busy, close the other tabs')))
  })
  return dbPromise
}

function run(transaction, mode) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
    return mode
  })
}

function stripExtension(name = '') {
  return String(name).replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'فيديو الرفيق'
}

function urlFor(id, blob) {
  if (!blob) return null
  if (urlCache.has(id)) return urlCache.get(id)
  const url = URL.createObjectURL(blob)
  urlCache.set(id, url)
  return url
}

function toClip(record) {
  return {
    id: record.id,
    name: record.name || 'فيديو الرفيق',
    url: urlFor(record.id, record.blob),
    size: record.size || record.blob?.size || 0,
    type: record.type || record.blob?.type || 'video/mp4',
    createdAt: record.createdAt || 0,
    source: 'local',
  }
}

async function allRecords() {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const request = tx.objectStore(STORE).getAll()
    request.onsuccess = () => resolve(request.result || [])
    request.onerror = () => reject(request.error)
  })
}

/**
 * Persist an imported MP4.
 * @param {File|Blob} file
 * @param {{ name?: string }} meta
 */
export async function saveClip(file, meta = {}) {
  if (!file) throw new Error(tr('لم يتم اختيار ملف', 'No file was chosen'))
  const type = file.type || ''
  if (!type.startsWith('video/')) throw new Error(tr('الملف ليس فيديو', 'The file is not a video'))
  if (file.size > MAX_BYTES) throw new Error(tr('الفيديو كبير جدًا (الحد ٨٠ ميجابايت)', 'The video is too big (limit 80 MB)'))

  const record = {
    id: `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: meta.name || stripExtension(file.name),
    size: file.size,
    type,
    createdAt: Date.now(),
    blob: file,
  }

  const db = await openDb()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).put(record)
  await run(tx)
  return toClip(record)
}

export async function listLocalClips() {
  try {
    const records = await allRecords()
    return records
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .map(toClip)
  } catch {
    return []
  }
}

export async function deleteClip(id) {
  if (!id) return
  const db = await openDb()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).delete(id)
  await run(tx)
  const url = urlCache.get(id)
  if (url) {
    URL.revokeObjectURL(url)
    urlCache.delete(id)
  }
}

/** Clips bundled with the app in `public/avatars/` (see manifest.json). */
export async function listBuiltinClips() {
  if (typeof fetch !== 'function') return []
  try {
    const response = await fetch('/avatars/manifest.json', { cache: 'no-store' })
    if (!response.ok) return []
    const data = await response.json()
    const list = Array.isArray(data?.clips) ? data.clips : []
    return list
      .filter((clip) => clip && clip.src)
      .map((clip) => ({
        id: `builtin:${clip.id || clip.src}`,
        name: clip.name || 'رفيق جاهز',
        url: clip.src,
        poster: clip.poster || null,
        size: 0,
        type: 'video/mp4',
        createdAt: 0,
        source: 'builtin',
      }))
  } catch {
    return []
  }
}

export async function listAllClips() {
  const [builtin, local] = await Promise.all([listBuiltinClips(), listLocalClips()])
  return [...local, ...builtin]
}

export default {
  isClipStorageAvailable,
  clipStorageLimit,
  saveClip,
  listLocalClips,
  listBuiltinClips,
  listAllClips,
  deleteClip,
}

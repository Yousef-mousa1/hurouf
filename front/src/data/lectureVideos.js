/**
 * Lecture videos (made by lib/lectureVideo.js), kept on this device in IndexedDB because a
 * video is too big for localStorage. Records are keyed by lecture and optional narrator: { lectureId, blob, mime, seconds,
 * voiced, slides, engines, createdAt }. Nothing is uploaded.
 */
const DB = 'hurouf.lectureVideos'
const STORE = 'videos'

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'lectureId' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run(mode, fn) {
  const db = await open()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request?.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const keyFor = (lectureId, speaker) => speaker ? `${lectureId}:${speaker}` : lectureId

export async function saveLectureVideo(lectureId, video, speaker) {
  const record = { lectureId: keyFor(lectureId, speaker), createdAt: Date.now(), ...video }
  await run('readwrite', (store) => store.put(record))
  return record
}

export async function getLectureVideo(lectureId, speaker) {
  try {
    return (await run('readonly', (store) => store.get(keyFor(lectureId, speaker)))) || null
  } catch {
    return null
  }
}

export async function deleteLectureVideo(lectureId) {
  try {
    await run('readwrite', (store) => {
      for (const speaker of [null, 'adam', 'nora']) store.delete(keyFor(lectureId, speaker))
    })
  } catch {
    /* nothing stored */
  }
}

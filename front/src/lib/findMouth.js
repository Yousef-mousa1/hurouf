/**
 * Guess where the mouth is in a photo, so the talking mouth starts on the face and not on
 * the chest. Runs only in the browser, nothing is uploaded.
 *
 * 1. Chrome's built-in FaceDetector (when the browser offers it) gives the mouth directly.
 * 2. Otherwise: find the biggest skin-coloured area in the top part of the photo (the face)
 *    and put the mouth about three quarters down it.
 * Returns { x, y, size } in percent of the photo, or null when no face is found.
 */
export async function findMouth(dataUrl) {
  try {
    const image = await loadImage(dataUrl)
    return (await withFaceDetector(image)) || withSkinTone(image)
  } catch {
    return null
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

const clampPct = (value, low, high) => Math.min(high, Math.max(low, Math.round(value * 10) / 10))

async function withFaceDetector(image) {
  if (typeof window === 'undefined' || typeof window.FaceDetector !== 'function') return null
  try {
    const faces = await new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 }).detect(image)
    if (!faces?.length) return null
    const face = faces.reduce((a, b) => (b.boundingBox.width * b.boundingBox.height > a.boundingBox.width * a.boundingBox.height ? b : a))
    const box = face.boundingBox
    const mouth = face.landmarks?.find((mark) => mark.type === 'mouth')
    const point = mouth?.locations?.length
      ? mouth.locations.reduce((sum, p) => ({ x: sum.x + p.x / mouth.locations.length, y: sum.y + p.y / mouth.locations.length }), { x: 0, y: 0 })
      : { x: box.x + box.width / 2, y: box.y + box.height * 0.78 }
    return {
      x: clampPct((point.x / image.naturalWidth) * 100, 5, 95),
      y: clampPct((point.y / image.naturalHeight) * 100, 5, 95),
      size: clampPct(((box.width * 0.42) / image.naturalWidth) * 100, 5, 30),
    }
  } catch {
    return null
  }
}

function isSkin(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
  return y > 50 && cr >= 136 && cr <= 175 && cb >= 80 && cb <= 130 && r > g && r > b
}

function withSkinTone(image) {
  const W = 96
  const H = Math.max(1, Math.round((image.naturalHeight / image.naturalWidth) * W))
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, W, H)
  const { data } = context.getImageData(0, 0, W, H)
  const skin = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i += 1) skin[i] = isSkin(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) ? 1 : 0

  // Connected skin areas; the face is big, high in the photo and near the middle.
  const seen = new Uint8Array(W * H)
  let best = null
  for (let start = 0; start < W * H; start += 1) {
    if (!skin[start] || seen[start]) continue
    const stack = [start]
    seen[start] = 1
    let count = 0
    let minX = W, maxX = 0, minY = H, maxY = 0
    while (stack.length) {
      const p = stack.pop()
      const x = p % W
      const y = (p - x) / W
      count += 1
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= W * H || seen[q] || !skin[q]) continue
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue
        seen[q] = 1
        stack.push(q)
      }
    }
    if (count < W * H * 0.01) continue
    const cx = (minX + maxX) / 2 / W
    const top = minY / H
    const score = count * (1.3 - Math.abs(cx - 0.5)) * (1.4 - top)
    if (!best || score > best.score) best = { score, minX, maxX, minY, maxY }
  }
  if (!best) return null
  const faceWidth = best.maxX - best.minX + 1
  // A face is about 1.3x taller than wide; skin below that is neck or chest.
  const faceBottom = Math.min(best.maxY, best.minY + faceWidth * 1.3)
  const faceHeight = faceBottom - best.minY + 1
  return {
    x: clampPct((((best.minX + best.maxX) / 2 + 0.5) / W) * 100, 5, 95),
    y: clampPct(((best.minY + faceHeight * 0.64) / H) * 100, 5, 95),
    size: clampPct(((faceWidth * 0.42) / W) * 100, 5, 30),
  }
}

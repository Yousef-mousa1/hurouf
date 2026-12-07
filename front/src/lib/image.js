/**
 * Turn an uploaded photo into a small, local data URL.
 * Kept in localStorage with the profile, so the avatar survives a reload without a server.
 */
export async function fileToAvatarDataUrl(file, { max = 720, quality = 0.86 } = {}) {
  const source = await loadImageSource(file)
  const width = source.width || source.naturalWidth || max
  const height = source.height || source.naturalHeight || max
  const scale = Math.min(1, max / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

async function loadImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file)
    } catch {
      /* fall through to <img> decode (HEIC, unusual formats, older browsers) */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

export function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl || '').split(',')
  if (!base64) return null
  const mime = /data:([^;]+)/.exec(header)?.[1] || 'application/octet-stream'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export function formatSeconds(seconds = 0) {
  const value = Math.max(0, Math.round(seconds))
  return `0:${String(value).padStart(2, '0')}`
}

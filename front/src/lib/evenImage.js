/**
 * MuseTalk's video encoder (libx264, yuv420p) needs an even width and height: a 539×538 photo
 * makes ffmpeg quit mid-clip. Redraws an image file at its size rounded down to even numbers and
 * returns a PNG File. Files that are already even, or that are not images, come back unchanged.
 */
export async function evenImageFile(file) {
  if (!file?.type?.startsWith('image/')) return file
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return file // the server reports an unreadable photo itself
  }
  const width = bitmap.width & ~1
  const height = bitmap.height & ~1
  if ((width === bitmap.width && height === bitmap.height) || !width || !height) {
    bitmap.close?.()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height, 0, 0, width, height)
  bitmap.close?.()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return file
  const name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.png'
  return new File([blob], name, { type: 'image/png' })
}

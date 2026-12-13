/* Centre-crop a picked photo to a square and scale it to size × size (default 512), as WebP.
   Aimed at ≤ ~80 KB: the quality steps down a little if the first pass is bigger than that.
   Rejects when the file can't be read as an image. */
async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height }
    } catch { /* fall through to <img> */ }
  }
  return await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight }) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('cropAvatar: failed to load image')) }
    img.src = url
  })
}

function toBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('cropAvatar: toBlob returned null'))), 'image/webp', quality)
  })
}

export async function cropAvatar(file, size = 512) {
  const { source, width, height } = await decode(file)
  if (!width || !height) throw new Error('cropAvatar: empty image')
  const side = Math.min(width, height)
  const sx = Math.round((width - side) / 2)
  const sy = Math.round((height - side) / 2)

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size)
  if (source.close) source.close()

  let blob = await toBlob(canvas, 0.82)
  for (const q of [0.72, 0.62]) {
    if (blob.size <= 80 * 1024) break
    blob = await toBlob(canvas, q)
  }
  return blob
}

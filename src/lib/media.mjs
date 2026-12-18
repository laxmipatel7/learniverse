const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
}

const ALLOWED_EXTENSIONS = new Set(['jpg', 'png', 'webp', 'gif', 'avif'])
const IMAGE_DATA_URL_PATTERN = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i

export function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null
  const match = IMAGE_DATA_URL_PATTERN.exec(dataUrl.trim())
  if (!match) return null
  const contentType = match[1].toLowerCase()
  const extension = MIME_TO_EXT[contentType]
  if (!extension || !ALLOWED_EXTENSIONS.has(extension)) return null
  const normalizedMime = contentType === 'image/jpg' ? 'image/jpeg' : contentType
  const base64 = match[2].replace(/\s+/g, '')
  if (!base64) return null
  return { contentType: normalizedMime, extension, base64 }
}

export function dataUrlToBytes(dataUrl) {
  const parsed = parseImageDataUrl(dataUrl)
  if (!parsed) {
    throw new Error('Use a valid JPG, PNG, WebP, GIF, or AVIF base64 image.')
  }
  const binary = atob(parsed.base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return { bytes, contentType: parsed.contentType, extension: parsed.extension }
}

export function buildMediaStoragePath(userId, recordId, category, extension) {
  if (!userId || !recordId || !['cover', 'attachment', 'object', 'avatar'].includes(category)) {
    throw new Error('Invalid media storage path parameters.')
  }
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new Error('Use a JPG, PNG, WebP, GIF, or AVIF image for cloud storage.')
  }
  const path = `${userId}/${recordId}/${category}.${extension}`
  if (!isDurableOwnedMediaPath(path, userId)) {
    throw new Error('Generated media path is invalid.')
  }
  return path
}

export function isDurableOwnedMediaPath(path, ownerId) {
  if (typeof path !== 'string' || !path || path.length > 512 || /[:?#\\]/.test(path)) return false
  const segments = path.split('/')
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return false
  if (ownerId && segments[0] !== ownerId) return false
  if (segments.length !== 3 && segments.length !== 4) return false
  const filename = segments[segments.length - 1]
  const dotIndex = filename.lastIndexOf('.')
  if (dotIndex <= 0) return false
  const kind = filename.slice(0, dotIndex).toLowerCase()
  const ext = filename.slice(dotIndex + 1).toLowerCase()
  if (!ALLOWED_EXTENSIONS.has(ext)) return false
  return segments.length === 4 ? kind === 'object' : ['avatar', 'cover', 'attachment'].includes(kind)
}

export function isTemporarySignedUrl(value) {
  if (typeof value !== 'string') return false
  return value.includes('/storage/v1/object/sign/')
}

export function isDataImageUrl(value) {
  return parseImageDataUrl(value) !== null
}

export function extractStoragePathFromSignedUrl(url, bucket = 'universe-media') {
  if (typeof url !== 'string' || !url.includes('/storage/v1/object/sign/')) return null
  try {
    const parsed = new URL(url)
    const marker = `/storage/v1/object/sign/${bucket}/`
    const index = parsed.pathname.indexOf(marker)
    if (index === -1) return null
    const rawPath = parsed.pathname.slice(index + marker.length)
    return rawPath ? decodeURIComponent(rawPath) : null
  } catch {
    return null
  }
}

export function resolveUploadedMediaState(previousPath, uploadedPath, signedUrl, dataUrl) {
  return {
    path: uploadedPath || previousPath || undefined,
    url: signedUrl || dataUrl || '',
  }
}

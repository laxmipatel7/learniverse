export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]

export const ALLOWED_IMAGE_ACCEPT = ALLOWED_IMAGE_MIME_TYPES.join(',')
export const MAX_IMAGE_BYTES = 1_500_000

const allowedMimeSet = new Set(ALLOWED_IMAGE_MIME_TYPES)

export function validateImageFile(file) {
  if (!file) return 'Choose an image file.'
  if (!allowedMimeSet.has(String(file.type || '').toLowerCase())) {
    return 'Use a JPG, PNG, WebP, GIF, or AVIF image.'
  }
  if (typeof file.size !== 'number' || file.size > MAX_IMAGE_BYTES) {
    return 'Choose an image under 1.5 MB.'
  }
  return null
}

export function safeExternalUrl(link) {
  if (typeof link !== 'string' || !link.trim()) return null
  try {
    const url = new URL(link.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

export function displayLikeCount(universe, currentlyLiked) {
  const baseCount = typeof universe.likeCount === 'number' && Number.isFinite(universe.likeCount)
    ? Math.max(0, universe.likeCount)
    : 0
  if (typeof universe.initiallyLiked === 'boolean') {
    return Math.max(0, baseCount + (currentlyLiked ? 1 : 0) - (universe.initiallyLiked ? 1 : 0))
  }
  return Math.max(0, baseCount + (currentlyLiked ? 1 : 0))
}

export function sortObjectsTopologically(objects) {
  const byId = new Map()
  for (const item of objects) {
    byId.set(item.id, item)
  }
  const visited = new Set()
  const visiting = new Set()
  const ordered = []

  function visit(item) {
    if (visited.has(item.id) || visiting.has(item.id)) return
    visiting.add(item.id)
    if (item.parentId) {
      const parent = byId.get(item.parentId)
      if (parent) visit(parent)
    }
    visiting.delete(item.id)
    visited.add(item.id)
    ordered.push(item)
  }

  for (const item of objects) {
    if (item.type === 'star') visit(item)
  }
  for (const item of objects) {
    visit(item)
  }
  return ordered
}

export function isValidHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

export function normalizeUsername(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')
}

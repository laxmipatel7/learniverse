const credentialFields = new Set([
  'token',
  'sharetoken',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'apikey',
  'password',
  'secret',
  'clientsecret',
  'privatekey',
  'servicerolekey',
  'jwt',
  'signedurl',
  'bearertoken',
  'idtoken',
  'session',
  'sessiontoken',
])

const imageFields = new Set(['coverimage', 'imagedata', 'avatarimagedata'])
const pathFields = new Set(['avatarpath', 'coverimagepath', 'imagepath', 'attachmentpath'])
const credentialQueryFields = new Set([
  'token',
  'access_token',
  'refresh_token',
  'apikey',
  'signature',
  'sig',
  'x-amz-signature',
  'x-amz-credential',
  'x-amz-security-token',
  'expires',
  'key-pair-id',
])
const imageDataPattern = /^data:image\/(?:jpeg|jpg|png|webp|gif|avif);base64,/i
const imageExtensionPattern = /\.(?:jpg|png|webp|gif|avif)$/i
const sharePathPattern = /\/share\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:\/|$)/i

function normalizedKey(value) {
  return value.replace(/[_-]/g, '').toLowerCase()
}

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function isTemporaryUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.pathname.includes('/storage/v1/object/sign/') || sharePathPattern.test(url.pathname)) return true
  for (const key of url.searchParams.keys()) {
    if (credentialQueryFields.has(key.toLowerCase())) return true
  }
  return false
}

function sanitizeString(value) {
  return value.replace(/https?:\/\/[^\s"'<>]+/gi, (url) => isTemporaryUrl(url) ? '' : url)
}

function isDurableMediaPath(value, ownerId) {
  if (typeof value !== 'string' || value.length > 512 || /[:?#\\]/.test(value)) return false
  const parts = value.split('/')
  if (parts.some((part) => !part || part === '.' || part === '..')) return false
  if (parts.length < 3 || parts.length > 4 || (ownerId && parts[0] !== ownerId)) return false

  const filename = parts[parts.length - 1]
  if (!imageExtensionPattern.test(filename)) return false
  const kind = filename.slice(0, filename.lastIndexOf('.')).toLowerCase()
  return parts.length === 4 ? kind === 'object' : ['avatar', 'cover', 'attachment'].includes(kind)
}

function sanitizeValue(value, key = '', ownerId) {
  const normalized = normalizedKey(key)
  if (credentialFields.has(normalized) || normalized === 'avatarurl') return undefined

  if (imageFields.has(normalized)) {
    return typeof value === 'string' && imageDataPattern.test(value) ? value : ''
  }
  if (pathFields.has(normalized)) {
    return isDurableMediaPath(value, ownerId) ? value : undefined
  }
  if (typeof value === 'string') return sanitizeString(value)
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeValue(item, key, ownerId))
      .filter((item) => item !== undefined && item !== '')
  }
  if (isRecord(value)) {
    const result = {}
    for (const [childKey, childValue] of Object.entries(value)) {
      const sanitized = sanitizeValue(childValue, childKey, ownerId)
      if (sanitized !== undefined) result[childKey] = sanitized
    }
    return result
  }
  return value
}

export function sanitizeWorkspaceBackup(store) {
  return sanitizeValue(store)
}

export function serializeWorkspaceBackup(store) {
  return JSON.stringify(sanitizeWorkspaceBackup(store), null, 2)
}

export function restoreWorkspaceBackup(serialized, ownerId) {
  const parsed = JSON.parse(serialized)
  if (
    !isRecord(parsed)
    || !isRecord(parsed.profile)
    || typeof parsed.profile.id !== 'string'
    || !Array.isArray(parsed.universes)
    || !parsed.universes.every((universe) => (
      isRecord(universe)
      && typeof universe.id === 'string'
      && Array.isArray(universe.objects)
      && universe.objects.every(isRecord)
    ))
    || !Array.isArray(parsed.library)
    || !parsed.library.every((entry) => isRecord(entry) && typeof entry.id === 'string' && typeof entry.title === 'string')
  ) {
    throw new TypeError('This file is not a Learniverse workspace backup.')
  }
  if (typeof ownerId !== 'string' || !ownerId) {
    throw new TypeError('An owner ID is required to restore a Learniverse backup.')
  }

  const restored = sanitizeValue(parsed, '', ownerId)
  restored.profile.id = ownerId
  restored.profile.name = typeof restored.profile.name === 'string' && restored.profile.name.trim().length >= 2
    ? restored.profile.name.trim().slice(0, 60)
    : 'Curious Explorer'
  restored.profile.username = typeof restored.profile.username === 'string'
    && /^[a-z0-9_-]{2,32}$/.test(restored.profile.username.trim().toLowerCase())
    ? restored.profile.username.trim().toLowerCase()
    : 'explorer'
  restored.profile.bio = typeof restored.profile.bio === 'string' ? restored.profile.bio.slice(0, 500) : ''
  restored.profile.avatar = typeof restored.profile.avatar === 'string' ? restored.profile.avatar : 'CE'
  restored.profile.avatarColor = typeof restored.profile.avatarColor === 'string' ? restored.profile.avatarColor : '#9e91b4'
  restored.profile.publicProfile = typeof restored.profile.publicProfile === 'boolean' ? restored.profile.publicProfile : true
  restored.bookmarks ??= []
  restored.likes ??= []
  restored.follows ??= []
  restored.collections ??= []
  restored.recentlyViewed ??= []
  const preferences = isRecord(restored.preferences) ? restored.preferences : {}
  restored.preferences = {
    defaultVisibility: ['private', 'unlisted', 'public'].includes(preferences.defaultVisibility)
      ? preferences.defaultVisibility
      : 'private',
    reducedMotion: typeof preferences.reducedMotion === 'boolean' ? preferences.reducedMotion : false,
    onboardingStatus: ['new', 'dismissed', 'completed'].includes(preferences.onboardingStatus)
      ? preferences.onboardingStatus
      : 'new',
  }
  const validTypes = new Set(['star', 'planet', 'moon', 'ring', 'nebula'])
  const validKinds = new Set(['idea', 'note', 'memory', 'project', 'research', 'story', 'collection'])
  const fallbackTime = new Date().toISOString()
  restored.universes = restored.universes.map((universe) => ({
    ...universe,
    ownerId,
    ownerName: typeof universe.ownerName === 'string' ? universe.ownerName : restored.profile.name,
    name: typeof universe.name === 'string' && universe.name.trim() ? universe.name.trim().slice(0, 100) : 'Restored workspace',
    description: typeof universe.description === 'string' ? universe.description.slice(0, 2000) : '',
    category: typeof universe.category === 'string' && universe.category.trim() ? universe.category.trim().slice(0, 80) : 'Personal Collections',
    themeId: typeof universe.themeId === 'string' && universe.themeId ? universe.themeId : 'deepfield',
    backgroundColor: typeof universe.backgroundColor === 'string' ? universe.backgroundColor : '#f1f6f8',
    visibility: ['private', 'unlisted', 'public'].includes(universe.visibility) ? universe.visibility : 'private',
    allowRemix: universe.visibility === 'public' && universe.allowRemix === true,
    collectionIds: Array.isArray(universe.collectionIds) ? universe.collectionIds.filter((id) => typeof id === 'string') : [],
    createdAt: typeof universe.createdAt === 'string' && !Number.isNaN(Date.parse(universe.createdAt)) ? universe.createdAt : fallbackTime,
    updatedAt: typeof universe.updatedAt === 'string' && !Number.isNaN(Date.parse(universe.updatedAt)) ? universe.updatedAt : fallbackTime,
    objects: universe.objects.map((object) => {
      const pos = isRecord(object.position) ? object.position : {}
      return {
        ...object,
        parentId: typeof object.parentId === 'string' ? object.parentId : null,
        type: validTypes.has(object.type) ? object.type : 'planet',
        name: typeof object.name === 'string' && object.name.trim() ? object.name.trim().slice(0, 80) : 'Restored item',
        description: typeof object.description === 'string' ? object.description.slice(0, 2000) : '',
        notes: typeof object.notes === 'string' ? object.notes.slice(0, 10000) : '',
        color: typeof object.color === 'string' ? object.color : '#91b6d6',
        size: typeof object.size === 'number' && Number.isFinite(object.size) && object.size > 0 && object.size <= 10 ? object.size : 1,
        position: {
          x: typeof pos.x === 'number' && Number.isFinite(pos.x) ? pos.x : 0,
          y: typeof pos.y === 'number' && Number.isFinite(pos.y) ? pos.y : 0,
          z: typeof pos.z === 'number' && Number.isFinite(pos.z) ? pos.z : 0,
        },
        hasAtmosphere: object.hasAtmosphere === true,
        tags: Array.isArray(object.tags) ? object.tags.filter((tag) => typeof tag === 'string') : [],
        links: Array.isArray(object.links) ? object.links.filter((link) => typeof link === 'string') : [],
      }
    }),
  }))
  restored.library = restored.library.map((entry) => ({
    ...entry,
    kind: validKinds.has(entry.kind) ? entry.kind : 'note',
    category: typeof entry.category === 'string' ? entry.category.slice(0, 80) : 'Unsorted',
    description: typeof entry.description === 'string' ? entry.description.slice(0, 1000) : '',
    content: typeof entry.content === 'string' ? entry.content.slice(0, 20000) : '',
    tags: Array.isArray(entry.tags) ? entry.tags.filter((tag) => typeof tag === 'string') : [],
    objectId: typeof entry.objectId === 'string' ? entry.objectId : '',
    imageData: typeof entry.imageData === 'string' ? entry.imageData : '',
    links: Array.isArray(entry.links) ? entry.links.filter((link) => typeof link === 'string') : [],
    favorite: entry.favorite === true,
    createdAt: typeof entry.createdAt === 'string' && !Number.isNaN(Date.parse(entry.createdAt)) ? entry.createdAt : fallbackTime,
    updatedAt: typeof entry.updatedAt === 'string' && !Number.isNaN(Date.parse(entry.updatedAt)) ? entry.updatedAt : fallbackTime,
  }))
  return restored
}

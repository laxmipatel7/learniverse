const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isShareToken(value) {
  return typeof value === 'string' && uuidPattern.test(value)
}

export function isAllowedUniverseMediaPath(path, ownerId, universeId, objectIds) {
  const segments = path.split('/')
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return false
  if (segments[0] !== ownerId || segments[1] !== universeId) return false
  if (segments.length === 3) return /^cover\.(jpg|png|webp|gif|avif)$/.test(segments[2])
  return segments.length === 4
    && objectIds.has(segments[2])
    && /^object\.(jpg|png|webp|gif|avif)$/.test(segments[3])
}

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

export function sharePayload(payload, signedUrls) {
  const universe = isRecord(payload.universe) ? payload.universe : {}
  const owner = isRecord(payload.owner) ? payload.owner : {}
  const objectRows = Array.isArray(payload.objects) ? payload.objects.filter(isRecord) : []
  const safeOwner = { ...owner }
  delete safeOwner.id
  delete safeOwner.owner_id
  delete safeOwner.email
  delete safeOwner.share_token
  delete safeOwner.shareToken
  const safeUniverse = { ...universe }
  const coverPath = safeUniverse.cover_image_path
  delete safeUniverse.share_token
  delete safeUniverse.shareToken
  delete safeUniverse.owner_id
  delete safeUniverse.cover_image_path
  const safeObjects = objectRows.map((object) => {
    const safeObject = { ...object }
    const imagePath = safeObject.image_path
    delete safeObject.image_path
    delete safeObject.share_token
    delete safeObject.shareToken
    return {
      ...safeObject,
      image_url: typeof imagePath === 'string' ? signedUrls.get(imagePath) ?? null : null,
    }
  })

  return {
    universe: {
      ...safeUniverse,
      cover_image_url: typeof coverPath === 'string' ? signedUrls.get(coverPath) ?? null : null,
    },
    objects: safeObjects,
    owner: safeOwner,
  }
}

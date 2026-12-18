export function dedupeIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id.length > 0))]
}

export function normalizeLikeCount(value) {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0
}

export function computeOptimisticLikeTransition(currentLikes, universeId, currentCount) {
  const previousLikes = dedupeIds(currentLikes)
  const wasLiked = previousLikes.includes(universeId)
  const nextLiked = !wasLiked
  const previousCount = normalizeLikeCount(currentCount)
  const nextLikes = nextLiked
    ? dedupeIds([...previousLikes, universeId])
    : previousLikes.filter((id) => id !== universeId)
  const nextCount = nextLiked
    ? previousCount + 1
    : Math.max(0, previousCount - 1)
  return {
    wasLiked,
    nextLiked,
    previousLikes,
    nextLikes,
    previousCount,
    nextCount,
  }
}

export function resolveUniverseLikeCount({
  universeId,
  universeLikeCount,
  likeCounts,
  currentLikes,
  cloudConfigured,
}) {
  if (likeCounts && Object.prototype.hasOwnProperty.call(likeCounts, universeId)) {
    return normalizeLikeCount(likeCounts[universeId])
  }
  const baseCount = normalizeLikeCount(universeLikeCount)
  if (cloudConfigured) {
    // In cloud mode, DB counts already include the current user's like.
    return baseCount
  }
  const liked = Array.isArray(currentLikes) && currentLikes.includes(universeId)
  return baseCount + (liked ? 1 : 0)
}

export function mergePublicUniverses(ownUniverses, remoteUniverses, localSampleUniverses = []) {
  const remoteById = new Map()
  for (const universe of remoteUniverses) {
    remoteById.set(universe.id, universe)
  }
  const merged = new Map()
  for (const universe of remoteUniverses) {
    merged.set(universe.id, universe)
  }
  for (const universe of ownUniverses) {
    if (universe.visibility !== 'public') continue
    const remote = remoteById.get(universe.id)
    merged.set(universe.id, {
      ...universe,
      likeCount: typeof universe.likeCount === 'number'
        ? universe.likeCount
        : remote?.likeCount,
    })
  }
  for (const universe of localSampleUniverses) {
    merged.set(universe.id, universe)
  }
  return [...merged.values()]
}

export function workspaceSyncSnapshot(store) {
  // Likes are persisted immediately via dedicated upsert/delete calls,
  // so excluding them prevents redundant full-workspace saves and stale overwrites.
  return JSON.stringify({
    ...store,
    likes: undefined,
  })
}

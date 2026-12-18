import type { User } from '@supabase/supabase-js'
import {
  defaultCollections,
  defaultPreferences,
  type CelestialObject,
  type CosmicStore,
  type CreatorProfile,
  type LibraryEntry,
  type UniverseCollection,
  type UniverseDocument,
  type Visibility,
} from '../../data/multiverse'
import { requireSupabase } from './client'
import type { Database, Json } from './database.types'

type ProfileRow = Database['public']['Tables']['profiles']['Row']
type PublicProfileRow = Pick<
  ProfileRow,
  'id' | 'username' | 'display_name' | 'bio' | 'avatar_mark' | 'avatar_path' | 'avatar_color' | 'public_profile'
>
type UniverseRow = Database['public']['Tables']['universes']['Row']
type ObjectRow = Database['public']['Tables']['celestial_objects']['Row']
type LibraryRow = Database['public']['Tables']['library_items']['Row']
type CollectionRow = Database['public']['Tables']['collections']['Row']

const MEDIA_BUCKET = 'universe-media'
const uploadDigests = new Map<string, string>()
const pendingMediaRemovals = new Set<string>()

function assertNoError<T>(result: { data: T | null; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw result.error
  if (result.data === null) throw new Error('Supabase returned no data for a required query.')
  return result.data as NonNullable<T>
}

function ensureSuccess(result: { error: { message: string } | null }) {
  if (result.error) throw result.error
}

async function removeMedia(paths: Array<string | null | undefined>) {
  const uniquePaths = [...new Set(paths.filter((path): path is string => Boolean(path)))]
  if (!uniquePaths.length) return
  uniquePaths.forEach((path) => pendingMediaRemovals.add(path))
  const result = await requireSupabase().storage.from(MEDIA_BUCKET).remove(uniquePaths)
  if (result.error) throw result.error
  uniquePaths.forEach((path) => {
    pendingMediaRemovals.delete(path)
    uploadDigests.delete(path)
  })
}

function parsePosition(value: Json): CelestialObject['position'] {
  if (!value || Array.isArray(value) || typeof value !== 'object') return { x: 0, y: 0, z: 0 }
  const position = value as Record<string, Json | undefined>
  return {
    x: typeof position.x === 'number' ? position.x : 0,
    y: typeof position.y === 'number' ? position.y : 0,
    z: typeof position.z === 'number' ? position.z : 0,
  }
}

function jsonRecord(value: Json): Record<string, Json | undefined> | null {
  return value && !Array.isArray(value) && typeof value === 'object' ? value : null
}

function parseRemix(value: Json | null): UniverseDocument['remixFrom'] {
  if (!value || Array.isArray(value) || typeof value !== 'object') return null
  const remix = value as Record<string, Json | undefined>
  if (typeof remix.id !== 'string' || typeof remix.name !== 'string' || typeof remix.creator !== 'string') return null
  return { id: remix.id, name: remix.name, creator: remix.creator }
}

function mapProfile(row: PublicProfileRow, email: string, avatarUrl = ''): CreatorProfile {
  return {
    id: row.id,
    username: row.username,
    name: row.display_name,
    email,
    bio: row.bio,
    avatar: row.avatar_mark,
    avatarPath: row.avatar_path ?? undefined,
    avatarUrl,
    avatarColor: row.avatar_color,
    publicProfile: row.public_profile,
  }
}

function mapObject(row: ObjectRow, imageData = ''): CelestialObject {
  return {
    id: row.id,
    parentId: row.parent_id,
    type: row.type,
    name: row.name,
    description: row.description,
    notes: row.notes,
    color: row.color,
    size: Number(row.size),
    position: parsePosition(row.position),
    hasAtmosphere: row.has_atmosphere,
    imageData,
    imagePath: row.image_path ?? undefined,
    tags: row.tags,
    links: row.links,
  }
}

function mapUniverse(
  row: UniverseRow,
  objects: CelestialObject[],
  collectionIds: string[],
  coverImage: string,
): UniverseDocument {
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: '',
    name: row.name,
    description: row.description,
    category: row.category,
    themeId: row.theme_id,
    backgroundColor: row.background_color,
    coverImage,
    coverImagePath: row.cover_image_path ?? undefined,
    visibility: row.visibility,
    allowRemix: row.allow_remix,
    collectionIds,
    objects,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    remixFrom: parseRemix(row.remix_from),
  }
}

function mapLibraryItem(row: LibraryRow, imageData: string): LibraryEntry {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    category: row.category,
    description: row.description,
    content: row.content,
    tags: row.tags,
    objectId: row.object_id ?? '',
    imageData,
    attachmentPath: row.attachment_path ?? undefined,
    links: row.links,
    favorite: row.favorite,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapCollection(row: CollectionRow): UniverseCollection {
  return { id: row.id, name: row.name, description: row.description, color: row.color }
}

async function signMediaPaths(paths: Array<string | null | undefined>) {
  const uniquePaths = [...new Set(paths.filter((path): path is string => Boolean(path)))]
  const signed = new Map<string, string>()
  if (!uniquePaths.length) return signed
  const result = await requireSupabase().storage.from(MEDIA_BUCKET).createSignedUrls(uniquePaths, 60 * 60)
  if (result.error) throw result.error
  for (const item of result.data ?? []) {
    if (item.error) throw new Error(`Could not create a signed media URL: ${item.error}`)
    if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl)
  }
  return signed
}

export async function loadCloudWorkspace(user: User): Promise<CosmicStore> {
  const client = requireSupabase()
  const [profileResult, preferencesResult, universeRowsResult] = await Promise.all([
    client.from('profiles')
      .select('id,username,display_name,bio,avatar_mark,avatar_path,avatar_color,public_profile')
      .eq('id', user.id)
      .single(),
    client.rpc('get_own_profile_preferences'),
    client.from('universes').select('*').eq('owner_id', user.id).order('updated_at', { ascending: false }),
  ])
  const profile = assertNoError(profileResult)
  if (preferencesResult.error) throw preferencesResult.error
  const loadedUniverseRows = assertNoError(universeRowsResult)
  const [
    objectsResult,
    libraryResult,
    collectionsResult,
    membershipsResult,
    bookmarksResult,
    likesResult,
    followsResult,
    visitsResult,
  ] = await Promise.all([
    loadedUniverseRows.length
      ? client.from('celestial_objects').select('*').in('universe_id', loadedUniverseRows.map((row) => row.id))
      : Promise.resolve({ data: [], error: null }),
    client.from('library_items').select('*').eq('owner_id', user.id).order('updated_at', { ascending: false }),
    client.from('collections').select('*').eq('owner_id', user.id).order('created_at', { ascending: true }),
    client.from('universe_collections').select('universe_id,collection_id').eq('owner_id', user.id),
    client.from('bookmarks').select('universe_id').eq('user_id', user.id),
    client.from('likes').select('universe_id').eq('user_id', user.id),
    client.from('follows').select('following_id').eq('follower_id', user.id),
    client.from('universe_visits').select('universe_id').eq('user_id', user.id).order('visited_at', { ascending: false }).limit(12),
  ])
  const universeRows = loadedUniverseRows
  const objectRows = assertNoError(objectsResult)
  const libraryRows = assertNoError(libraryResult)
  const collectionRows = assertNoError(collectionsResult)
  const membershipRows = assertNoError(membershipsResult)
  const bookmarks = assertNoError(bookmarksResult)
  const likes = assertNoError(likesResult)
  const follows = assertNoError(followsResult)
  const visits = assertNoError(visitsResult)

  const mediaPaths = [
    profile.avatar_path,
    ...universeRows.map((row) => row.cover_image_path),
    ...objectRows.map((row) => row.image_path),
    ...libraryRows.map((row) => row.attachment_path),
  ]
  const mediaUrls = await signMediaPaths(mediaPaths)
  const userProfile = mapProfile(profile, user.email ?? '', profile.avatar_path ? mediaUrls.get(profile.avatar_path) ?? '' : '')
  const universes: UniverseDocument[] = universeRows.map((row) => {
    const universe = mapUniverse(
      row,
      objectRows.filter((object) => object.universe_id === row.id).map((object) => mapObject(
        object,
        object.image_path ? mediaUrls.get(object.image_path) ?? '' : '',
      )),
      membershipRows.filter((membership) => membership.universe_id === row.id).map((membership) => membership.collection_id),
      row.cover_image_path ? mediaUrls.get(row.cover_image_path) ?? '' : '',
    )
    universe.ownerName = userProfile.name
    universe.ownerUsername = userProfile.username
    return universe
  })
  const library = libraryRows.map((row) => mapLibraryItem(
    row,
    row.attachment_path ? mediaUrls.get(row.attachment_path) ?? '' : '',
  ))
  const preferences = jsonRecord(preferencesResult.data)

  return {
    profile: userProfile,
    universes,
    library,
    bookmarks: bookmarks.map((row) => row.universe_id),
    likes: likes.map((row) => row.universe_id),
    follows: follows.map((row) => row.following_id),
    collections: collectionRows.length ? collectionRows.map(mapCollection) : defaultCollections,
    recentlyViewed: visits.map((row) => row.universe_id),
    preferences: {
      defaultVisibility: isVisibility(preferences?.defaultVisibility) ? preferences.defaultVisibility : defaultPreferences.defaultVisibility,
      reducedMotion: typeof preferences?.reducedMotion === 'boolean' ? preferences.reducedMotion : defaultPreferences.reducedMotion,
      onboardingStatus: preferences?.onboardingStatus === 'dismissed' || preferences?.onboardingStatus === 'completed'
        ? preferences.onboardingStatus
        : defaultPreferences.onboardingStatus,
    },
  }
}

export async function fetchPublicUniverses(): Promise<UniverseDocument[]> {
  const client = requireSupabase()
  const universesResult = await client.from('universes')
    .select('id,owner_id,name,description,category,theme_id,background_color,cover_image_path,visibility,allow_remix,remix_from,created_at,updated_at')
    .eq('visibility', 'public')
    .order('updated_at', { ascending: false })
  const rows = assertNoError(universesResult)
  if (!rows.length) return []
  const [objectsResult, likesResult, profilesResult] = await Promise.all([
    client.from('celestial_objects').select('*').in('universe_id', rows.map((row) => row.id)),
    client.rpc('get_public_universe_like_counts', { universe_ids_input: rows.map((row) => row.id) }),
    client.from('profiles').select('id,username,display_name').in('id', [...new Set(rows.map((row) => row.owner_id))]),
  ])
  const objectRows = assertNoError(objectsResult)
  const likeRows = assertNoError(likesResult)
  const profileRows = assertNoError(profilesResult)
  const mediaUrls = await signMediaPaths([
    ...rows.map((row) => row.cover_image_path),
    ...objectRows.map((row) => row.image_path),
  ])
  const owners = new Map(profileRows.map((profileRow) => [profileRow.id, profileRow]))
  const likeCounts = new Map<string, number>()
  likeRows.forEach((row) => likeCounts.set(row.universe_id, row.like_count))

  return rows.map((row) => ({
    ...mapUniverse(
      row,
      objectRows.filter((object) => object.universe_id === row.id).map((object) => mapObject(
        object,
        object.image_path ? mediaUrls.get(object.image_path) ?? '' : '',
      )),
      [],
      row.cover_image_path ? mediaUrls.get(row.cover_image_path) ?? '' : '',
    ),
    ownerName: owners.get(row.owner_id)?.display_name ?? 'Learniverse Creator',
    ownerUsername: owners.get(row.owner_id)?.username,
    likeCount: likeCounts.get(row.id) ?? 0,
  }))
}

export async function fetchPublicCreators() {
  const result = await requireSupabase().from('profiles').select('id,username,display_name,bio,avatar_mark,avatar_path,avatar_color,public_profile,created_at,updated_at').eq('public_profile', true).order('display_name')
  const rows = assertNoError(result)
  const mediaUrls = await signMediaPaths(rows.map((row) => row.avatar_path))
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    name: row.display_name,
    email: '',
    bio: row.bio,
    avatar: row.avatar_mark,
    avatarPath: row.avatar_path ?? undefined,
    avatarColor: row.avatar_color,
    publicProfile: row.public_profile,
    avatarUrl: row.avatar_path ? mediaUrls.get(row.avatar_path) : undefined,
  }))
}

export async function getOrCreateUniverseShareToken(universeId: string) {
  const result = await requireSupabase().rpc('get_or_create_universe_share_token', {
    universe_id_input: universeId,
  })
  if (result.error || !result.data) throw new Error('Share link unavailable.')
  return result.data
}

export async function regenerateUniverseShareToken(universeId: string) {
  const result = await requireSupabase().rpc('regenerate_universe_share_token', {
    universe_id_input: universeId,
  })
  if (result.error || !result.data) throw new Error('Share link unavailable.')
  return result.data
}

export async function fetchUnlistedUniverse(shareToken: string) {
  const result = await requireSupabase().functions.invoke<Json>('get-shared-universe', {
    body: { shareToken },
  })
  if (result.error || !result.data) throw new Error('This shared universe could not be loaded.')
  const payload = jsonRecord(result.data)
  const universe = jsonRecord(payload?.universe ?? null)
  const owner = jsonRecord(payload?.owner ?? null)
  if (!universe || !owner || typeof universe.id !== 'string') return null
  const objects = Array.isArray(payload?.objects) ? payload.objects : []
  const stringValue = (record: Record<string, Json | undefined>, key: string, fallback = '') => {
    const value = record[key]
    return typeof value === 'string' ? value : fallback
  }
  const objectRows: CelestialObject[] = objects.flatMap((item) => {
    const record = jsonRecord(item)
    if (!record) return []
    const type = stringValue(record, 'type')
    if (type !== 'star' && type !== 'planet' && type !== 'moon' && type !== 'ring' && type !== 'nebula') return []
    const tags = Array.isArray(record.tags) ? record.tags.filter((tag): tag is string => typeof tag === 'string') : []
    const links = Array.isArray(record.links) ? record.links.filter((link): link is string => typeof link === 'string') : []
    const position = record.position ?? { x: 0, y: 0, z: 0 }
    return [{
      id: stringValue(record, 'id'),
      parentId: typeof record.parent_id === 'string' ? record.parent_id : null,
      type,
      name: stringValue(record, 'name', 'Celestial object'),
      description: stringValue(record, 'description'),
      notes: stringValue(record, 'notes'),
      color: stringValue(record, 'color', '#91b6d6'),
      size: typeof record.size === 'number' ? record.size : 1,
      position: parsePosition(position),
      hasAtmosphere: record.has_atmosphere === true,
      imageData: stringValue(record, 'image_url'),
      tags,
      links,
    }]
  })
  return {
    id: universe.id,
    ownerId: '',
    ownerName: stringValue(owner, 'display_name', 'Learniverse Creator'),
    ownerUsername: stringValue(owner, 'username'),
    name: stringValue(universe, 'name', 'Shared universe'),
    description: stringValue(universe, 'description'),
    category: stringValue(universe, 'category', 'Personal Collections'),
    themeId: stringValue(universe, 'theme_id', 'deepfield'),
    backgroundColor: stringValue(universe, 'background_color', '#050911'),
    coverImage: stringValue(universe, 'cover_image_url'),
    visibility: 'unlisted' as const,
    allowRemix: false,
    collectionIds: [],
    objects: objectRows,
    createdAt: stringValue(universe, 'created_at'),
    updatedAt: stringValue(universe, 'updated_at'),
    remixFrom: parseRemix(universe.remix_from ?? null),
  } satisfies UniverseDocument
}

async function uploadDataUrl(userId: string, recordId: string, category: 'cover' | 'attachment' | 'object' | 'avatar', dataUrl: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(dataUrl)
  if (!match) throw new Error('The selected image is not a valid base64 data URL.')
  const contentType = match[1].toLowerCase()
  const extension = contentType.split('/')[1].replace('jpeg', 'jpg')
  if (!['jpg', 'png', 'webp', 'gif', 'avif'].includes(extension)) {
    throw new Error('Use a JPG, PNG, WebP, GIF, or AVIF image for cloud storage.')
  }
  const path = `${userId}/${recordId}/${category}.${extension}`
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dataUrl))
  const digestKey = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  if (uploadDigests.get(path) !== digestKey) {
    const blob = await (await fetch(dataUrl)).blob()
    const result = await requireSupabase().storage.from(MEDIA_BUCKET).upload(path, blob, {
      contentType,
      upsert: true,
      cacheControl: '3600',
    })
    if (result.error) throw result.error
    uploadDigests.set(path, digestKey)
  }
  return path
}

function objectDepth(object: CelestialObject, objects: CelestialObject[]) {
  let depth = 0
  let parentId = object.parentId
  while (parentId && depth < objects.length) {
    depth += 1
    parentId = objects.find((item) => item.id === parentId)?.parentId ?? null
  }
  return depth
}

async function synchronizeOwnedRecords(userId: string, store: CosmicStore) {
  const client = requireSupabase()
  await removeMedia([...pendingMediaRemovals])
  const previousProfileResult = await client.from('profiles').select('avatar_path').eq('id', userId).maybeSingle()
  if (previousProfileResult.error) throw previousProfileResult.error
  let avatarPath = store.profile.avatarPath ?? null
  if (store.profile.avatarImageData?.startsWith('data:')) {
    avatarPath = await uploadDataUrl(userId, 'profile', 'avatar', store.profile.avatarImageData)
  }
  const preferencesPayload = {
    defaultVisibility: store.preferences.defaultVisibility,
    reducedMotion: store.preferences.reducedMotion,
    onboardingStatus: store.preferences.onboardingStatus,
  }
  const profilePayload: Omit<Database['public']['Tables']['profiles']['Insert'], 'preferences'> = {
    id: userId,
    username: store.profile.username,
    display_name: store.profile.name,
    bio: store.profile.bio,
    avatar_mark: store.profile.avatar,
    avatar_path: avatarPath,
    avatar_color: store.profile.avatarColor,
    public_profile: store.profile.publicProfile,
  }
  ensureSuccess(await client.from('profiles').upsert(profilePayload, { onConflict: 'id' }))
  ensureSuccess(await client.from('profiles')
    .update({ preferences: preferencesPayload })
    .eq('id', userId)
    .select('id')
    .single())
  if (previousProfileResult.data?.avatar_path !== avatarPath) {
    await removeMedia([previousProfileResult.data?.avatar_path])
  }

  const collections = store.collections.map((collection) => ({
    id: collection.id,
    owner_id: userId,
    name: collection.name,
    description: collection.description,
    color: collection.color,
  }))
  if (collections.length) ensureSuccess(await client.from('collections').upsert(collections, { onConflict: 'owner_id,id' }))

  const universes = store.universes.filter((universe) => universe.ownerId === userId)
  const universeIds = new Set(universes.map((universe) => universe.id))
  const universeRows = await client.from('universes').select('id').eq('owner_id', userId)
  const existingUniverseIds = assertNoError(universeRows).map((row) => row.id)
  const ownedObjectIds = new Set(universes.flatMap((universe) => universe.objects.map((object) => object.id)))

  for (const universe of universes) {
    const previousUniverseResult = await client.from('universes').select('cover_image_path').eq('id', universe.id).maybeSingle()
    if (previousUniverseResult.error) throw previousUniverseResult.error
    let coverPath = universe.coverImagePath ?? null
    if (universe.coverImage.startsWith('data:')) {
      coverPath = await uploadDataUrl(userId, universe.id, 'cover', universe.coverImage)
    }
    const row: Database['public']['Tables']['universes']['Insert'] = {
      id: universe.id,
      owner_id: userId,
      name: universe.name,
      description: universe.description,
      category: universe.category,
      theme_id: universe.themeId,
      background_color: universe.backgroundColor,
      cover_image_path: coverPath,
      visibility: universe.visibility,
      allow_remix: universe.allowRemix,
      remix_from: universe.remixFrom ?? null,
      created_at: universe.createdAt,
      updated_at: universe.updatedAt,
    }
    ensureSuccess(await client.from('universes').upsert(row, { onConflict: 'id' }))
    if (previousUniverseResult.data?.cover_image_path !== coverPath) {
      await removeMedia([previousUniverseResult.data?.cover_image_path])
    }

    for (const object of [...universe.objects].sort((a, b) => objectDepth(a, universe.objects) - objectDepth(b, universe.objects))) {
        const previousObjectResult = await client.from('celestial_objects').select('image_path').eq('id', object.id).maybeSingle()
        if (previousObjectResult.error) throw previousObjectResult.error
        let imagePath = object.imagePath ?? null
        if (object.imageData?.startsWith('data:')) {
          imagePath = await uploadDataUrl(userId, `${universe.id}/${object.id}`, 'object', object.imageData)
        }
        const objectRow: Database['public']['Tables']['celestial_objects']['Insert'] = {
          id: object.id,
          universe_id: universe.id,
          parent_id: object.parentId,
          type: object.type,
          name: object.name,
          description: object.description,
          notes: object.notes,
          color: object.color,
          size: object.size,
          position: object.position,
          has_atmosphere: object.hasAtmosphere,
          image_path: imagePath,
          tags: object.tags,
          links: object.links,
          created_at: universe.createdAt,
          updated_at: universe.updatedAt,
        }
        ensureSuccess(await client.from('celestial_objects').upsert(objectRow, { onConflict: 'id' }))
        if (previousObjectResult.data?.image_path !== imagePath) {
          await removeMedia([previousObjectResult.data?.image_path])
        }
    }

    const objectRows = await client.from('celestial_objects').select('id,image_path').eq('universe_id', universe.id)
    const existingObjectIds = assertNoError(objectRows).map((row) => row.id)
    const objectIds = new Set(universe.objects.map((object) => object.id))
    const staleObjects = assertNoError(objectRows).filter((object) => !objectIds.has(object.id))
    const staleObjectMedia = staleObjects.map((object) => object.image_path)
    await removeMedia(staleObjectMedia)
    for (const staleId of existingObjectIds.filter((id) => !objectIds.has(id))) {
      ensureSuccess(await client.from('celestial_objects').delete().eq('id', staleId).eq('universe_id', universe.id))
    }

    const memberships = universe.collectionIds
      .filter((collectionId) => store.collections.some((collection) => collection.id === collectionId))
      .map((collectionId) => ({ owner_id: userId, universe_id: universe.id, collection_id: collectionId }))
    if (memberships.length) {
      ensureSuccess(await client.from('universe_collections').upsert(memberships, { onConflict: 'universe_id,collection_id' }))
    }
    const oldMemberships = await client.from('universe_collections').select('collection_id').eq('owner_id', userId).eq('universe_id', universe.id)
    for (const row of assertNoError(oldMemberships).filter((item) => !universe.collectionIds.includes(item.collection_id))) {
      ensureSuccess(await client.from('universe_collections').delete().eq('owner_id', userId).eq('universe_id', universe.id).eq('collection_id', row.collection_id))
    }
  }

  const staleUniverseIds = existingUniverseIds.filter((id) => !universeIds.has(id))
  if (staleUniverseIds.length) {
    const [staleUniverseRows, staleObjectRows] = await Promise.all([
      client.from('universes').select('cover_image_path').eq('owner_id', userId).in('id', staleUniverseIds),
      client.from('celestial_objects').select('image_path').in('universe_id', staleUniverseIds),
    ])
    const staleMedia = [
      ...assertNoError(staleUniverseRows).map((row) => row.cover_image_path),
      ...assertNoError(staleObjectRows).map((row) => row.image_path),
    ].filter((path): path is string => Boolean(path))
    await removeMedia(staleMedia)
  }
  for (const staleId of existingUniverseIds.filter((id) => !universeIds.has(id))) {
    ensureSuccess(await client.from('universes').delete().eq('id', staleId).eq('owner_id', userId))
  }

  const libraryRows = store.library.map(async (entry) => {
    const previousLibraryResult = await client.from('library_items').select('attachment_path').eq('id', entry.id).eq('owner_id', userId).maybeSingle()
    if (previousLibraryResult.error) throw previousLibraryResult.error
    let attachmentPath = entry.attachmentPath ?? null
    if (entry.imageData.startsWith('data:')) {
      attachmentPath = await uploadDataUrl(userId, entry.id, 'attachment', entry.imageData)
    }
    const row: Database['public']['Tables']['library_items']['Insert'] = {
      id: entry.id,
      owner_id: userId,
      title: entry.title,
      kind: entry.kind,
      category: entry.category,
      description: entry.description,
      content: entry.content,
      tags: entry.tags,
      object_id: entry.objectId && ownedObjectIds.has(entry.objectId) ? entry.objectId : null,
      attachment_path: attachmentPath,
      links: entry.links,
      favorite: entry.favorite,
      created_at: entry.createdAt,
      updated_at: entry.updatedAt,
    }
    ensureSuccess(await client.from('library_items').upsert(row, { onConflict: 'id' }))
    if (previousLibraryResult.data?.attachment_path !== attachmentPath) {
      await removeMedia([previousLibraryResult.data?.attachment_path])
    }
  })
  await Promise.all(libraryRows)
  const oldLibraryRows = await client.from('library_items').select('id,attachment_path').eq('owner_id', userId)
  const libraryIds = new Set(store.library.map((entry) => entry.id))
  const staleLibraryRows = assertNoError(oldLibraryRows).filter((item) => !libraryIds.has(item.id))
  const staleLibraryMedia = staleLibraryRows.map((row) => row.attachment_path).filter((path): path is string => Boolean(path))
  await removeMedia(staleLibraryMedia)
  for (const row of staleLibraryRows) {
    ensureSuccess(await client.from('library_items').delete().eq('id', row.id).eq('owner_id', userId))
  }

  const oldCollections = await client.from('collections').select('id').eq('owner_id', userId)
  const collectionIds = new Set(store.collections.map((collection) => collection.id))
  for (const row of assertNoError(oldCollections).filter((item) => !collectionIds.has(item.id))) {
    ensureSuccess(await client.from('collections').delete().eq('owner_id', userId).eq('id', row.id))
  }

  await synchronizeUserLinks(userId, 'bookmarks', store.bookmarks)
  await synchronizeUserLinks(userId, 'likes', store.likes)
  await synchronizeFollows(userId, store.follows)
  await synchronizeVisits(userId, store.recentlyViewed)
}

async function synchronizeUserLinks(userId: string, table: 'bookmarks' | 'likes', values: string[]) {
  const client = requireSupabase()
  const candidateUniverses = values.length
    ? assertNoError(await client.from('universes').select('id,owner_id,visibility').in('id', values))
    : []
  const validIds = candidateUniverses
    .filter((universe) => table === 'bookmarks'
      ? universe.visibility === 'public' || universe.owner_id === userId
      : universe.visibility === 'public')
    .map((universe) => universe.id)
  const rows = validIds.map((universeId) => ({ user_id: userId, universe_id: universeId }))
  if (rows.length) ensureSuccess(await client.from(table).upsert(rows, { onConflict: 'user_id,universe_id' }))
  const existing = await client.from(table).select('universe_id').eq('user_id', userId)
  const savedIds = new Set(validIds)
  for (const row of assertNoError(existing).filter((item) => !savedIds.has(item.universe_id))) {
    ensureSuccess(await client.from(table).delete().eq('user_id', userId).eq('universe_id', row.universe_id))
  }
}

async function synchronizeFollows(userId: string, values: string[]) {
  const client = requireSupabase()
  const rows = values.filter((id) => id !== userId).map((followingId) => ({ follower_id: userId, following_id: followingId }))
  if (rows.length) ensureSuccess(await client.from('follows').upsert(rows, { onConflict: 'follower_id,following_id' }))
  const existing = await client.from('follows').select('following_id').eq('follower_id', userId)
  const savedIds = new Set(values)
  for (const row of assertNoError(existing).filter((item) => !savedIds.has(item.following_id))) {
    ensureSuccess(await client.from('follows').delete().eq('follower_id', userId).eq('following_id', row.following_id))
  }
}

async function synchronizeVisits(userId: string, values: string[]) {
  const client = requireSupabase()
  const validIds = values.length
    ? assertNoError(await client.from('universes').select('id').in('id', values)).map((row) => row.id)
    : []
  const rows = validIds.map((universeId) => ({ user_id: userId, universe_id: universeId }))
  if (rows.length) ensureSuccess(await client.from('universe_visits').upsert(rows, { onConflict: 'user_id,universe_id' }))
  const existing = await client.from('universe_visits').select('universe_id').eq('user_id', userId)
  const savedIds = new Set(validIds)
  for (const row of assertNoError(existing).filter((item) => !savedIds.has(item.universe_id))) {
    ensureSuccess(await client.from('universe_visits').delete().eq('user_id', userId).eq('universe_id', row.universe_id))
  }
}

export async function persistCloudWorkspace(userId: string, store: CosmicStore) {
  await synchronizeOwnedRecords(userId, store)
}

export async function hasCompletedLocalMigration(userId: string) {
  const result = await requireSupabase()
    .from('migration_runs')
    .select('source_key')
    .eq('user_id', userId)
    .eq('source_key', 'learniverse-cosmos-v1')
    .maybeSingle()
  if (result.error) throw result.error
  return Boolean(result.data)
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function migrateLocalWorkspace(user: User, legacy: CosmicStore) {
  const client = requireSupabase()
  const uploadedPaths: string[] = []
  let migrationRequestStarted = false
  try {
  let avatarPath = legacy.profile.avatarPath ?? ''
  if (legacy.profile.avatarImageData?.startsWith('data:')) {
    avatarPath = await uploadDataUrl(user.id, 'profile', 'avatar', legacy.profile.avatarImageData)
    uploadedPaths.push(avatarPath)
  }
  const universes = await Promise.all(legacy.universes
    .filter((universe) => universe.ownerId === legacy.profile.id)
    .map(async (universe) => {
      let coverImagePath = universe.coverImagePath ?? ''
      if (universe.coverImage.startsWith('data:')) {
        coverImagePath = await uploadDataUrl(user.id, universe.id, 'cover', universe.coverImage)
        uploadedPaths.push(coverImagePath)
      }
      const objects = await Promise.all(universe.objects.map(async (object) => {
        let imagePath = object.imagePath ?? ''
        if (object.imageData?.startsWith('data:')) {
          imagePath = await uploadDataUrl(user.id, `${universe.id}/${object.id}`, 'object', object.imageData)
          uploadedPaths.push(imagePath)
        }
        return { ...object, imageData: '', imagePath }
      }))
      return {
        id: universe.id,
        ownerId: legacy.profile.id,
        ownerName: universe.ownerName,
        name: universe.name,
        description: universe.description,
        category: universe.category,
        themeId: universe.themeId,
        backgroundColor: universe.backgroundColor,
        visibility: universe.visibility,
        allowRemix: universe.allowRemix,
        collectionIds: universe.collectionIds,
        objects,
        createdAt: universe.createdAt,
        updatedAt: universe.updatedAt,
        remixFrom: universe.remixFrom,
        coverImagePath,
      }
    }))
  const library = await Promise.all(legacy.library.map(async (entry) => {
    let attachmentPath = entry.attachmentPath ?? ''
    if (entry.imageData.startsWith('data:')) {
      attachmentPath = await uploadDataUrl(user.id, entry.id, 'attachment', entry.imageData)
      uploadedPaths.push(attachmentPath)
    }
    return {
      id: entry.id,
      title: entry.title,
      kind: entry.kind,
      category: entry.category,
      description: entry.description,
      content: entry.content,
      tags: entry.tags,
      objectId: entry.objectId,
      links: entry.links,
      favorite: entry.favorite,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      attachmentPath,
    }
  }))
  const payload = {
    ...legacy,
    profile: { ...legacy.profile, avatarPath, avatarImageData: undefined, avatarUrl: undefined },
    universes,
    library,
  } as unknown as Json
  const fingerprint = await sha256(JSON.stringify({ universes, library, collections: legacy.collections }))
  migrationRequestStarted = true
  const result = await client.rpc('migrate_local_store', { payload, fingerprint })
  if (result.error) throw result.error
  return result.data
  } catch (error) {
    if (migrationRequestStarted) {
      try {
        if (await hasCompletedLocalMigration(user.id)) return { status: 'already_migrated' }
      } catch (verificationError) {
        console.error('Could not verify whether the local-data migration committed; keeping uploaded media intact.', verificationError)
        throw error
      }
    }
    if (uploadedPaths.length) {
      try {
        await removeMedia(uploadedPaths)
      } catch (cleanupError) {
        console.error('Could not remove uploaded files after an unsuccessful local-data migration.', cleanupError)
      }
    }
    throw error
  }
}

export function isVisibility(value: unknown): value is Visibility {
  return value === 'private' || value === 'unlisted' || value === 'public'
}

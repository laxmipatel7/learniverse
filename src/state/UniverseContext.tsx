import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createStarterObjects,
  defaultCollections,
  defaultPreferences,
  defaultProfile,
  sampleUniverses,
  universeThemes,
  type CelestialObject,
  type CelestialType,
  type CosmicStore,
  type CreatorProfile,
  type LibraryEntry,
  type LibraryKind,
  type UniverseDocument,
  type Visibility,
} from '../data/multiverse'
import { useAuth } from './AuthContext'
import {
  fetchUniverseLikeCounts,
  hasCompletedLocalMigration,
  loadCloudWorkspace,
  migrateLocalWorkspace,
  persistCloudWorkspace,
  resetCloudWorkspaceSessionState,
  setUniverseLike,
  uploadMediaAsset,
} from '../lib/supabase/workspace'
import {
  computeOptimisticLikeTransition,
  normalizeLikeCount,
  resolveUniverseLikeCount,
  workspaceSyncSnapshot,
} from '../lib/likes.mjs'

const STORAGE_KEY = 'learniverse-cosmos-v1'
const emptyStore: CosmicStore = {
  profile: defaultProfile,
  universes: [],
  library: [],
  bookmarks: [],
  likes: [],
  follows: [],
  collections: defaultCollections,
  recentlyViewed: [],
  preferences: defaultPreferences,
}

type UniversePatch = Partial<Pick<
  UniverseDocument,
  'name' | 'description' | 'category' | 'themeId' | 'backgroundColor' | 'coverImage' | 'coverImagePath' | 'visibility' | 'allowRemix' | 'collectionIds' | 'objects' | 'updatedAt'
>>

type NewLibraryEntry = Pick<LibraryEntry, 'title' | 'kind' | 'category' | 'description' | 'content' | 'tags' | 'objectId' | 'imageData' | 'attachmentPath' | 'links'>

type UniverseContextValue = {
  store: CosmicStore
  storageError: string | null
  cloudConfigured: boolean
  cloudLoading: boolean
  cloudLoadError: string | null
  cloudError: string | null
  cloudSyncing: boolean
  retryCloudSync: () => void
  flushCloudSync: () => Promise<void>
  restoreStore: (nextStore: CosmicStore) => void
  uploadImage: (
    recordId: string,
    category: 'cover' | 'attachment' | 'object' | 'avatar',
    dataUrl: string,
  ) => Promise<{ path?: string; url: string }>
  localMigrationAvailable: boolean
  localMigrationCounts: { universes: number; library: number }
  migrationDismissed: boolean
  migrationError: string | null
  migrationStatus: string | null
  migrateLocalData: () => Promise<void>
  dismissMigrationNotice: () => void
  createUniverse: (name: string, description: string, category: string, themeId: string) => string
  updateUniverse: (universeId: string, patch: UniversePatch) => void
  deleteUniverse: (universeId: string) => void
  duplicateUniverse: (universeId: string, remix?: boolean, sourceUniverse?: UniverseDocument) => string | null
  addObject: (universeId: string, type: CelestialType, parentId?: string | null) => string
  updateObject: (universeId: string, objectId: string, patch: Partial<CelestialObject>) => void
  deleteObject: (universeId: string, objectId: string) => void
  recordUniverseVisit: (universeId: string) => void
  toggleBookmark: (universeId: string) => void
  toggleLike: (universeId: string, knownCount?: number) => void
  registerLikeCounts: (universes: UniverseDocument[]) => void
  getLikeCount: (universe: Pick<UniverseDocument, 'id' | 'likeCount'>) => number
  isLikePending: (universeId: string) => boolean
  toggleFollow: (creatorId: string) => void
  updateProfile: (patch: Partial<CreatorProfile>) => void
  updatePreferences: (patch: Partial<CosmicStore['preferences']>) => void
  createCollection: (name: string, description: string, color: string) => void
  addLibraryEntry: (entry: NewLibraryEntry) => string
  updateLibraryEntry: (entryId: string, patch: Partial<NewLibraryEntry>) => void
  deleteLibraryEntry: (entryId: string) => void
  toggleLibraryFavorite: (entryId: string) => void
}

function createId(prefix: string) {
  const suffix = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
  return `${prefix}-${suffix}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object')
}

type LegacyStoredUniverse = UniverseDocument & { shareToken?: string }

function isUniverse(value: unknown): value is LegacyStoredUniverse {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && typeof value.ownerId === 'string'
    && typeof value.ownerName === 'string'
    && typeof value.name === 'string'
    && typeof value.description === 'string'
    && Array.isArray(value.objects)
    && typeof value.createdAt === 'string'
    && typeof value.updatedAt === 'string'
}

const validObjectTypes = new Set<CelestialType>(['star', 'planet', 'moon', 'ring', 'nebula'])
const validLibraryKinds = new Set<LibraryKind>(['idea', 'note', 'memory', 'project', 'research', 'story', 'collection'])

function sanitizeLocalObject(value: unknown): CelestialObject | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null
  const position = isRecord(value.position) ? value.position : {}
  const type = typeof value.type === 'string' && validObjectTypes.has(value.type as CelestialType)
    ? (value.type as CelestialType)
    : 'planet'
  return {
    id: value.id,
    parentId: typeof value.parentId === 'string' ? value.parentId : null,
    type,
    name: value.name,
    description: typeof value.description === 'string' ? value.description : '',
    notes: typeof value.notes === 'string' ? value.notes : '',
    color: typeof value.color === 'string' ? value.color : '#91b6d6',
    size: typeof value.size === 'number' && Number.isFinite(value.size) && value.size > 0 && value.size <= 10 ? value.size : 1,
    position: {
      x: typeof position.x === 'number' && Number.isFinite(position.x) ? position.x : 0,
      y: typeof position.y === 'number' && Number.isFinite(position.y) ? position.y : 0,
      z: typeof position.z === 'number' && Number.isFinite(position.z) ? position.z : 0,
    },
    hasAtmosphere: value.hasAtmosphere === true,
    imageData: typeof value.imageData === 'string' ? value.imageData : undefined,
    imagePath: typeof value.imagePath === 'string' ? value.imagePath : undefined,
    tags: Array.isArray(value.tags) ? value.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    links: Array.isArray(value.links) ? value.links.filter((link): link is string => typeof link === 'string') : [],
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : undefined,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : undefined,
  }
}

function sanitizeLocalLibraryEntry(value: unknown): LibraryEntry | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string') return null
  const kind = typeof value.kind === 'string' && validLibraryKinds.has(value.kind as LibraryKind)
    ? (value.kind as LibraryKind)
    : 'note'
  const fallbackTime = timestamp()
  return {
    id: value.id,
    title: value.title,
    kind,
    category: typeof value.category === 'string' ? value.category : 'Unsorted',
    description: typeof value.description === 'string' ? value.description : '',
    content: typeof value.content === 'string' ? value.content : '',
    tags: Array.isArray(value.tags) ? value.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    objectId: typeof value.objectId === 'string' ? value.objectId : '',
    imageData: typeof value.imageData === 'string' ? value.imageData : '',
    attachmentPath: typeof value.attachmentPath === 'string' ? value.attachmentPath : undefined,
    links: Array.isArray(value.links) ? value.links.filter((link): link is string => typeof link === 'string') : [],
    favorite: value.favorite === true,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : fallbackTime,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : fallbackTime,
  }
}

function stripLegacyShareToken(universe: LegacyStoredUniverse): UniverseDocument {
  const safeUniverse = { ...universe }
  delete safeUniverse.shareToken
  const visibility = isVisibility(safeUniverse.visibility) ? safeUniverse.visibility : 'private'
  return {
    ...safeUniverse,
    visibility,
    allowRemix: visibility === 'public' && safeUniverse.allowRemix === true,
    collectionIds: Array.isArray(safeUniverse.collectionIds)
      ? safeUniverse.collectionIds.filter((id): id is string => typeof id === 'string')
      : [],
    objects: Array.isArray(safeUniverse.objects)
      ? safeUniverse.objects.map(sanitizeLocalObject).filter((item): item is CelestialObject => item !== null)
      : [],
  }
}

function readStore(): CosmicStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyStore
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) throw new TypeError('Saved universe data must be an object.')

    return {
      ...emptyStore,
      ...parsed,
      profile: isRecord(parsed.profile) && typeof parsed.profile.id === 'string'
        ? { ...defaultProfile, ...parsed.profile } as CreatorProfile
        : defaultProfile,
      universes: Array.isArray(parsed.universes)
        ? parsed.universes.filter(isUniverse).map(stripLegacyShareToken)
        : [],
      library: Array.isArray(parsed.library)
        ? parsed.library.map(sanitizeLocalLibraryEntry).filter((entry): entry is LibraryEntry => entry !== null)
        : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks.filter((id): id is string => typeof id === 'string') : [],
      likes: Array.isArray(parsed.likes) ? parsed.likes.filter((id): id is string => typeof id === 'string') : [],
      follows: Array.isArray(parsed.follows) ? parsed.follows.filter((id): id is string => typeof id === 'string') : [],
      collections: Array.isArray(parsed.collections) ? parsed.collections.filter((item): item is CosmicStore['collections'][number] =>
        isRecord(item) && typeof item.id === 'string' && typeof item.name === 'string',
      ) : defaultCollections,
      recentlyViewed: Array.isArray(parsed.recentlyViewed) ? parsed.recentlyViewed.filter((id): id is string => typeof id === 'string') : [],
      preferences: isRecord(parsed.preferences)
        ? {
            defaultVisibility: parsed.preferences.defaultVisibility === 'public' || parsed.preferences.defaultVisibility === 'unlisted'
              ? parsed.preferences.defaultVisibility
              : 'private',
            reducedMotion: typeof parsed.preferences.reducedMotion === 'boolean' ? parsed.preferences.reducedMotion : false,
            onboardingStatus: parsed.preferences.onboardingStatus === 'dismissed' || parsed.preferences.onboardingStatus === 'completed'
              ? parsed.preferences.onboardingStatus
              : 'new',
          }
        : defaultPreferences,
    }
  } catch (error) {
    console.error('Could not read the local Learniverse universe library.', error)
    return emptyStore
  }
}

function timestamp() {
  return new Date().toISOString()
}

function hasLegacyWorkspaceContent(store: CosmicStore) {
  const profile = store.profile
  const profileChanged = profile.name !== defaultProfile.name
    || profile.username !== defaultProfile.username
    || profile.bio !== defaultProfile.bio
    || profile.avatar !== defaultProfile.avatar
    || profile.avatarColor !== defaultProfile.avatarColor
    || profile.publicProfile !== defaultProfile.publicProfile
    || Boolean(profile.avatarImageData || profile.avatarPath)
  const preferencesChanged = JSON.stringify(store.preferences) !== JSON.stringify(defaultPreferences)
  const collectionsChanged = JSON.stringify(store.collections) !== JSON.stringify(defaultCollections)
  return store.universes.length > 0
    || store.library.length > 0
    || store.bookmarks.length > 0
    || store.likes.length > 0
    || store.follows.length > 0
    || store.recentlyViewed.length > 0
    || profileChanged
    || preferencesChanged
    || collectionsChanged
}

function remapObjects(objects: CelestialObject[], createdAt: string) {
  const ids = new Map(objects.map((item) => [item.id, createId(item.type)]))
  return objects.map((item) => ({
    ...item,
    id: ids.get(item.id)!,
    parentId: item.parentId ? ids.get(item.parentId) ?? null : null,
    position: { ...item.position },
    imagePath: undefined,
    imageData: item.imageData?.startsWith('data:') ? item.imageData : '',
    tags: [...item.tags],
    links: [...item.links],
    createdAt,
    updatedAt: createdAt,
  }))
}

const UniverseContext = createContext<UniverseContextValue | null>(null)

export function UniverseProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState(readStore)
  const storeRef = useRef(store)
  const legacyStore = useRef(store)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [cloudLoading, setCloudLoading] = useState(false)
  const [cloudLoadError, setCloudLoadError] = useState<string | null>(null)
  const [cloudError, setCloudError] = useState<string | null>(null)
  const [cloudSyncing, setCloudSyncing] = useState(false)
  const [cloudReady, setCloudReady] = useState(false)
  const [cloudRetry, setCloudRetry] = useState(0)
  const [cloudLoadRetry, setCloudLoadRetry] = useState(0)
  const [localMigrationAvailable, setLocalMigrationAvailable] = useState(false)
  const [localMigrationCounts, setLocalMigrationCounts] = useState({ universes: 0, library: 0 })
  const [migrationDismissed, setMigrationDismissed] = useState(false)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const [migrationStatus, setMigrationStatus] = useState<string | null>(null)
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({})
  const [pendingLikes, setPendingLikes] = useState<Record<string, boolean>>({})
  const likeCountsRef = useRef<Record<string, number>>({})
  const inFlightLikes = useRef<Set<string>>(new Set())
  const lastCloudSnapshot = useRef('')
  const cloudSaveQueue = useRef<Promise<void>>(Promise.resolve())
  const pendingCloudTimer = useRef<number | null>(null)
  const activeSessionGeneration = useRef(0)
  const { configured: cloudConfigured, loading: authLoading, user } = useAuth()

  useEffect(() => {
    storeRef.current = store
  }, [store])

  useEffect(() => {
    likeCountsRef.current = likeCounts
  }, [likeCounts])

  useEffect(() => {
    if (cloudConfigured) return
    let nextError: string | null = null
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    } catch (error) {
      console.error('Could not save your Learniverse creations to this browser.', error)
      nextError = 'Local storage is unavailable or full. Changes in this session may not persist.'
    }
    const timer = window.setTimeout(() => setStorageError(nextError), 0)
    return () => window.clearTimeout(timer)
  }, [cloudConfigured, store])

  useEffect(() => {
    activeSessionGeneration.current += 1
    const generation = activeSessionGeneration.current
    if (pendingCloudTimer.current !== null) {
      window.clearTimeout(pendingCloudTimer.current)
      pendingCloudTimer.current = null
    }

    if (!cloudConfigured) {
      resetCloudWorkspaceSessionState(null)
      lastCloudSnapshot.current = ''
      const timer = window.setTimeout(() => {
        if (activeSessionGeneration.current !== generation) return
        setCloudLoading(false)
        setCloudReady(false)
        setCloudLoadError(null)
        setCloudError(null)
        setCloudSyncing(false)
      }, 0)
      return () => window.clearTimeout(timer)
    }
    if (authLoading) {
      const timer = window.setTimeout(() => {
        if (activeSessionGeneration.current === generation) setCloudLoading(true)
      }, 0)
      return () => window.clearTimeout(timer)
    }
    if (!user) {
      resetCloudWorkspaceSessionState(null)
      lastCloudSnapshot.current = ''
      inFlightLikes.current.clear()
      const timer = window.setTimeout(() => {
        if (activeSessionGeneration.current !== generation) return
        setCloudLoading(false)
        setCloudReady(false)
        setCloudLoadError(null)
        setCloudError(null)
        setCloudSyncing(false)
        setLocalMigrationAvailable(false)
        setLocalMigrationCounts({ universes: 0, library: 0 })
        setLikeCounts({})
        setPendingLikes({})
        setStore(emptyStore)
      }, 0)
      return () => window.clearTimeout(timer)
    }

    let active = true
    resetCloudWorkspaceSessionState(user.id)
    lastCloudSnapshot.current = ''
    inFlightLikes.current.clear()
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setCloudLoading(true)
      setCloudReady(false)
      setCloudLoadError(null)
      setCloudError(null)
      setCloudSyncing(false)
      setPendingLikes({})
      try {
        const [cloudStore, migrationComplete] = await Promise.all([
          loadCloudWorkspace(user),
          hasCompletedLocalMigration(user.id),
        ])
        if (!active || activeSessionGeneration.current !== generation) return
        lastCloudSnapshot.current = workspaceSyncSnapshot(cloudStore)
        setStore(cloudStore)
        const ownedCounts: Record<string, number> = {}
        for (const universe of cloudStore.universes) {
          if (universe.visibility === 'public' && typeof universe.likeCount === 'number') {
            ownedCounts[universe.id] = normalizeLikeCount(universe.likeCount)
          }
        }
        setLikeCounts((current) => ({ ...current, ...ownedCounts }))
        const hasLocalContent = hasLegacyWorkspaceContent(legacyStore.current)
        setLocalMigrationAvailable(hasLocalContent && !migrationComplete)
        setLocalMigrationCounts({
          universes: legacyStore.current.universes.filter((item) => item.ownerId === legacyStore.current.profile.id).length,
          library: legacyStore.current.library.length,
        })
        setMigrationDismissed(false)
        setMigrationError(null)
        setCloudReady(true)
      } catch (error) {
        if (!active || activeSessionGeneration.current !== generation) return
        console.error('Could not load the authenticated Learniverse workspace.', error)
        const message = error instanceof Error ? error.message : 'Could not load your cloud workspace.'
        setCloudLoadError(message)
        setCloudError(message)
      } finally {
        if (active && activeSessionGeneration.current === generation) setCloudLoading(false)
      }
    })()
    return () => { active = false }
  }, [authLoading, cloudConfigured, cloudLoadRetry, user])

  const enqueueCloudSave = useCallback((targetUserId: string, targetStore: CosmicStore, snapshot: string) => {
    const generation = activeSessionGeneration.current
    const save = async () => {
      if (activeSessionGeneration.current !== generation) return
      setCloudSyncing(true)
      try {
        await persistCloudWorkspace(targetUserId, targetStore)
        if (activeSessionGeneration.current !== generation) return
        lastCloudSnapshot.current = snapshot
        setCloudError(null)
      } catch (error) {
        if (activeSessionGeneration.current !== generation) return
        console.error('Could not synchronize the Learniverse workspace to Supabase.', error)
        const message = error instanceof Error
          ? error.message
          : (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string')
            ? error.message
            : 'Could not save your cloud workspace.'
        setCloudError(message)
        throw error
      } finally {
        if (activeSessionGeneration.current === generation) setCloudSyncing(false)
      }
    }
    const nextPromise = cloudSaveQueue.current.then(save, save)
    cloudSaveQueue.current = nextPromise.catch(() => undefined)
    return nextPromise
  }, [])

  useEffect(() => {
    if (!cloudConfigured || !user || !cloudReady) return
    const snapshot = workspaceSyncSnapshot(store)
    if (snapshot === lastCloudSnapshot.current) return
    if (pendingCloudTimer.current !== null) window.clearTimeout(pendingCloudTimer.current)
    const timer = window.setTimeout(() => {
      pendingCloudTimer.current = null
      void enqueueCloudSave(user.id, store, snapshot).catch(() => undefined)
    }, 650)
    pendingCloudTimer.current = timer
    return () => {
      window.clearTimeout(timer)
      if (pendingCloudTimer.current === timer) pendingCloudTimer.current = null
    }
  }, [cloudConfigured, cloudReady, cloudRetry, enqueueCloudSave, store, user])

  const flushCloudSync = useCallback(async () => {
    if (!cloudConfigured || !user || !cloudReady) return
    if (pendingCloudTimer.current !== null) {
      window.clearTimeout(pendingCloudTimer.current)
      pendingCloudTimer.current = null
    }
    await cloudSaveQueue.current
    const currentStore = storeRef.current
    const snapshot = workspaceSyncSnapshot(currentStore)
    if (snapshot !== lastCloudSnapshot.current) {
      await enqueueCloudSave(user.id, currentStore, snapshot)
    }
  }, [cloudConfigured, cloudReady, enqueueCloudSave, user])

  const retryCloudSync = useCallback(() => {
    if (cloudLoadError) {
      setCloudLoadRetry((current) => current + 1)
      return
    }
    lastCloudSnapshot.current = ''
    setCloudRetry((current) => current + 1)
  }, [cloudLoadError])

  const restoreStore = useCallback((nextStore: CosmicStore) => {
    setStore(nextStore)
  }, [])

  const uploadImage = useCallback(async (
    recordId: string,
    category: 'cover' | 'attachment' | 'object' | 'avatar',
    dataUrl: string,
  ): Promise<{ path?: string; url: string }> => {
    if (!cloudConfigured) {
      return { path: undefined, url: dataUrl }
    }
    if (!user) {
      throw new Error('Sign in before uploading images to your account.')
    }
    const uploaded = await uploadMediaAsset(user.id, recordId, category, dataUrl)
    return { path: uploaded.path, url: uploaded.signedUrl }
  }, [cloudConfigured, user])

  const migrateLocalData = useCallback(async () => {
    if (!cloudConfigured || !user) throw new Error('Sign in to a configured Supabase project before migrating local data.')
    setMigrationError(null)
    setMigrationStatus(null)
    try {
      const result = await migrateLocalWorkspace(user, legacyStore.current)
      const cloudStore = await loadCloudWorkspace(user)
      lastCloudSnapshot.current = workspaceSyncSnapshot(cloudStore)
      setStore(cloudStore)
      setLocalMigrationAvailable(false)
      setLocalMigrationCounts({ universes: 0, library: 0 })
      setMigrationDismissed(false)
      const resultText = result && typeof result === 'object' && !Array.isArray(result) && 'status' in result
        ? String(result.status)
        : 'migrated'
      setMigrationStatus(resultText === 'already_migrated'
        ? 'This browser’s data was already migrated to this account.'
        : 'Local data migrated. The original browser copy is still preserved.')
      setCloudLoadError(null)
      setCloudError(null)
    } catch (error) {
      console.error('Could not migrate local Learniverse data.', error)
      const message = error instanceof Error ? error.message : 'Local data migration failed.'
      setMigrationError(message)
      throw error
    }
  }, [cloudConfigured, user])

  const dismissMigrationNotice = useCallback(() => setMigrationDismissed(true), [])

  const createUniverse = useCallback((name: string, description: string, category: string, themeId: string) => {
    const theme = universeThemes.find((item) => item.id === themeId) ?? universeThemes[0]
    const id = createId('universe')
    const initialObjects = createStarterObjects()
    const objectIds = new Map(initialObjects.map((item) => [item.id, createId(item.type)]))
    const createdAt = timestamp()
    const objects = initialObjects.map((item) => ({
      ...item,
      id: objectIds.get(item.id)!,
      parentId: item.parentId ? objectIds.get(item.parentId) ?? null : null,
      createdAt,
      updatedAt: createdAt,
    }))
    setStore((current) => ({
      ...current,
      universes: [{
        id,
        ownerId: current.profile.id,
        ownerName: current.profile.name,
        name: name.trim() || 'Untitled universe',
        description: description.trim(),
        category: category.trim() || 'Personal collections',
        themeId: theme.id,
        backgroundColor: theme.background,
        coverImage: '',
        visibility: current.preferences.defaultVisibility,
        allowRemix: false,
        collectionIds: [],
        objects,
        createdAt,
        updatedAt: createdAt,
        remixFrom: null,
      }, ...current.universes],
    }))
    return id
  }, [])

  const updateUniverse = useCallback((universeId: string, patch: UniversePatch) => {
    setStore((current) => ({
      ...current,
      universes: current.universes.map((universe) =>
        universe.id === universeId
          ? {
              ...universe,
              ...patch,
              ...(patch.visibility && patch.visibility !== 'public' ? { allowRemix: false } : {}),
              updatedAt: timestamp(),
            }
          : universe,
      ),
    }))
  }, [])

  const deleteUniverse = useCallback((universeId: string) => {
    setStore((current) => ({
      ...current,
      universes: current.universes.filter((universe) => universe.id !== universeId),
      bookmarks: current.bookmarks.filter((id) => id !== universeId),
      likes: current.likes.filter((id) => id !== universeId),
      recentlyViewed: current.recentlyViewed.filter((id) => id !== universeId),
    }))
  }, [])

  const duplicateUniverse = useCallback((universeId: string, remix = false, sourceUniverse?: UniverseDocument) => {
    const knownSource = sourceUniverse && sourceUniverse.id === universeId
      ? sourceUniverse
      : [...storeRef.current.universes, ...sampleUniverses].find((item) => item.id === universeId)
    if (!knownSource) return null
    const id = createId(remix ? 'remix' : 'universe')
    setStore((current) => {
      const source = sourceUniverse && sourceUniverse.id === universeId
        ? sourceUniverse
        : [...current.universes, ...sampleUniverses].find((item) => item.id === universeId)
      if (!source) return current
      const createdAt = timestamp()
      return {
        ...current,
        universes: [{
          ...source,
          id,
          ownerId: current.profile.id,
          ownerName: current.profile.name,
          ownerUsername: current.profile.username,
          name: remix ? `${source.name} — Remix` : `${source.name} — Copy`,
          coverImage: source.coverImage.startsWith('data:') ? source.coverImage : '',
          coverImagePath: undefined,
          visibility: 'private',
          allowRemix: false,
          collectionIds: [],
          objects: remapObjects(source.objects, createdAt),
          createdAt,
          updatedAt: createdAt,
          featured: false,
          likeCount: 0,
          initiallyLiked: false,
          remixFrom: remix ? { id: source.id, name: source.name, creator: source.ownerName } : null,
        }, ...current.universes],
      }
    })
    return id
  }, [])

  const addObject = useCallback((universeId: string, type: CelestialType, requestedParentId?: string | null) => {
    const id = createId(type)
    setStore((current) => ({
      ...current,
      universes: current.universes.map((universe) => {
        if (universe.id !== universeId) return universe
        const selectedParent = requestedParentId ? universe.objects.find((item) => item.id === requestedParentId) : undefined
        const star = universe.objects.find((item) => item.type === 'star')
        const parent = type === 'moon' || type === 'ring'
          ? selectedParent?.type === 'planet' ? selectedParent : universe.objects.find((item) => item.type === 'planet')
          : type === 'planet' || type === 'nebula'
            ? star
            : null
        const sameTypeCount = universe.objects.filter((item) => item.type === type).length
        const angle = sameTypeCount * 1.7
        const radius = type === 'planet' ? 3 + sameTypeCount * 1.35 : type === 'moon' ? 1 : 0
        const objectName = `${type[0].toUpperCase()}${type.slice(1)} ${sameTypeCount + 1}`
        const color = universeThemes.find((theme) => theme.id === universe.themeId)?.color ?? '#9eb6cc'
        const createdAt = timestamp()
        const nextObject: CelestialObject = {
          id,
          parentId: parent?.id ?? null,
          type,
          name: objectName,
          description: '',
          notes: '',
          color: type === 'star' ? '#f0ce99' : color,
          size: type === 'star' ? 1 : type === 'planet' ? 0.62 : type === 'moon' ? 0.2 : type === 'ring' ? 1.15 : 2,
          position: type === 'planet'
            ? { x: Math.cos(angle) * radius, y: 0, z: Math.sin(angle) * radius }
            : type === 'moon'
              ? { x: 1, y: 0.15, z: 0.2 }
              : { x: 0, y: 0, z: 0 },
          hasAtmosphere: type === 'planet',
          tags: [],
          links: [],
          createdAt,
          updatedAt: createdAt,
        }
        return { ...universe, objects: [...universe.objects, nextObject], updatedAt: createdAt }
      }),
    }))
    return id
  }, [])

  const updateObject = useCallback((universeId: string, objectId: string, patch: Partial<CelestialObject>) => {
    setStore((current) => ({
      ...current,
      universes: current.universes.map((universe) => universe.id !== universeId ? universe : ({
        ...universe,
        objects: universe.objects.map((item) => item.id === objectId ? {
          ...item,
          ...patch,
          position: patch.position ? { ...item.position, ...patch.position } : item.position,
        } : item),
        updatedAt: timestamp(),
      })),
    }))
  }, [])

  const deleteObject = useCallback((universeId: string, objectId: string) => {
    setStore((current) => ({
      ...current,
      universes: current.universes.map((universe) => {
        if (universe.id !== universeId) return universe
        const deletedIds = new Set([objectId])
        let changed = true
        while (changed) {
          changed = false
          universe.objects.forEach((item) => {
            if (item.parentId && deletedIds.has(item.parentId) && !deletedIds.has(item.id)) {
              deletedIds.add(item.id)
              changed = true
            }
          })
        }
        return {
          ...universe,
          objects: universe.objects.filter((item) => !deletedIds.has(item.id)),
          updatedAt: timestamp(),
        }
      }),
    }))
  }, [])

  const recordUniverseVisit = useCallback((universeId: string) => {
    setStore((current) => ({
      ...current,
      recentlyViewed: [universeId, ...current.recentlyViewed.filter((id) => id !== universeId)].slice(0, 12),
    }))
  }, [])

  const toggleBookmark = useCallback((universeId: string) => {
    if (cloudConfigured && !user) return
    setStore((current) => ({
      ...current,
      bookmarks: current.bookmarks.includes(universeId)
        ? current.bookmarks.filter((id) => id !== universeId)
        : [...current.bookmarks, universeId],
    }))
  }, [cloudConfigured, user])

  const registerLikeCounts = useCallback((universes: UniverseDocument[]) => {
    if (!universes.length) return
    setLikeCounts((current) => {
      let changed = false
      const next = { ...current }
      for (const universe of universes) {
        if (inFlightLikes.current.has(universe.id)) continue
        if (typeof universe.likeCount !== 'number') continue
        const normalized = normalizeLikeCount(universe.likeCount)
        if (next[universe.id] !== normalized) {
          next[universe.id] = normalized
          changed = true
        }
      }
      return changed ? next : current
    })
  }, [])

  const getLikeCount = useCallback((universe: Pick<UniverseDocument, 'id' | 'likeCount'>) => (
    resolveUniverseLikeCount({
      universeId: universe.id,
      universeLikeCount: universe.likeCount,
      likeCounts,
      currentLikes: store.likes,
      cloudConfigured,
    })
  ), [cloudConfigured, likeCounts, store.likes])

  const isLikePending = useCallback((universeId: string) => Boolean(pendingLikes[universeId]), [pendingLikes])

  const toggleLike = useCallback((universeId: string, knownCount?: number) => {
    if (cloudConfigured && !user) return
    if (inFlightLikes.current.has(universeId)) return

    const currentCount = Object.prototype.hasOwnProperty.call(likeCountsRef.current, universeId)
      ? likeCountsRef.current[universeId]
      : normalizeLikeCount(knownCount)
    const transition = computeOptimisticLikeTransition(storeRef.current.likes, universeId, currentCount)

    if (!cloudConfigured) {
      setStore((current) => {
        const localTransition = computeOptimisticLikeTransition(current.likes, universeId, currentCount)
        return { ...current, likes: localTransition.nextLikes }
      })
      return
    }

    const generation = activeSessionGeneration.current
    const activeUserId = user!.id
    inFlightLikes.current.add(universeId)
    setPendingLikes((current) => ({ ...current, [universeId]: true }))
    setCloudError(null)
    // Optimistically update both the user's liked state and displayed total.
    setStore((current) => ({
      ...current,
      likes: transition.nextLiked
        ? [...new Set([...current.likes, universeId])]
        : current.likes.filter((id) => id !== universeId),
    }))
    setLikeCounts((current) => ({ ...current, [universeId]: transition.nextCount }))

    void (async () => {
      try {
        await setUniverseLike(activeUserId, universeId, transition.nextLiked)
        if (activeSessionGeneration.current !== generation) return
        try {
          const freshCounts = await fetchUniverseLikeCounts([universeId])
          if (activeSessionGeneration.current !== generation) return
          const authoritative = freshCounts.get(universeId) ?? 0
          setLikeCounts((current) => ({ ...current, [universeId]: authoritative }))
        } catch (refreshError) {
          console.warn('Like saved, but could not refresh authoritative like count.', refreshError)
        }
      } catch (error) {
        if (activeSessionGeneration.current !== generation) return
        console.error('Could not update universe like in Supabase.', error)
        // Roll back optimistic state to match the last confirmed database state.
        setStore((current) => ({
          ...current,
          likes: transition.wasLiked
            ? [...new Set([...current.likes, universeId])]
            : current.likes.filter((id) => id !== universeId),
        }))
        setLikeCounts((current) => ({ ...current, [universeId]: transition.previousCount }))
        setCloudError(error instanceof Error ? error.message : 'Could not update your like. Please try again.')
      } finally {
        inFlightLikes.current.delete(universeId)
        if (activeSessionGeneration.current === generation) {
          setPendingLikes((current) => {
            if (!current[universeId]) return current
            const next = { ...current }
            delete next[universeId]
            return next
          })
        }
      }
    })()
  }, [cloudConfigured, user])

  const toggleFollow = useCallback((creatorId: string) => {
    if (cloudConfigured && !user) return
    setStore((current) => ({
      ...current,
      follows: current.follows.includes(creatorId)
        ? current.follows.filter((id) => id !== creatorId)
        : [...current.follows, creatorId],
    }))
  }, [cloudConfigured, user])

  const updateProfile = useCallback((patch: Partial<CreatorProfile>) => {
    setStore((current) => ({
      ...current,
      profile: { ...current.profile, ...patch, id: current.profile.id },
    }))
  }, [])

  const updatePreferences = useCallback((patch: Partial<CosmicStore['preferences']>) => {
    setStore((current) => ({ ...current, preferences: { ...current.preferences, ...patch } }))
  }, [])

  const createCollection = useCallback((name: string, description: string, color: string) => {
    const id = createId('collection')
    setStore((current) => ({
      ...current,
      collections: [...current.collections, { id, name: name.trim(), description: description.trim(), color }],
    }))
  }, [])

  const addLibraryEntry = useCallback((entry: NewLibraryEntry) => {
    const id = createId('entry')
    const createdAt = timestamp()
    setStore((current) => ({
      ...current,
      library: [{ ...entry, id, favorite: false, createdAt, updatedAt: createdAt }, ...current.library],
    }))
    return id
  }, [])

  const updateLibraryEntry = useCallback((entryId: string, patch: Partial<NewLibraryEntry>) => {
    setStore((current) => ({
      ...current,
      library: current.library.map((entry) => entry.id === entryId
        ? { ...entry, ...patch, updatedAt: timestamp() }
        : entry),
    }))
  }, [])

  const deleteLibraryEntry = useCallback((entryId: string) => {
    setStore((current) => ({ ...current, library: current.library.filter((entry) => entry.id !== entryId) }))
  }, [])

  const toggleLibraryFavorite = useCallback((entryId: string) => {
    setStore((current) => ({
      ...current,
      library: current.library.map((entry) => entry.id === entryId ? { ...entry, favorite: !entry.favorite } : entry),
    }))
  }, [])

  const value = useMemo<UniverseContextValue>(() => ({
    store,
    storageError,
    cloudConfigured,
    cloudLoading,
    cloudLoadError,
    cloudError,
    cloudSyncing,
    retryCloudSync,
    flushCloudSync,
    restoreStore,
    uploadImage,
    localMigrationAvailable,
    localMigrationCounts,
    migrationDismissed,
    migrationError,
    migrationStatus,
    migrateLocalData,
    dismissMigrationNotice,
    createUniverse,
    updateUniverse,
    deleteUniverse,
    duplicateUniverse,
    addObject,
    updateObject,
    deleteObject,
    recordUniverseVisit,
    toggleBookmark,
    toggleLike,
    registerLikeCounts,
    getLikeCount,
    isLikePending,
    toggleFollow,
    updateProfile,
    updatePreferences,
    createCollection,
    addLibraryEntry,
    updateLibraryEntry,
    deleteLibraryEntry,
    toggleLibraryFavorite,
  }), [
    store,
    storageError,
    cloudConfigured,
    cloudLoading,
    cloudLoadError,
    cloudError,
    cloudSyncing,
    retryCloudSync,
    flushCloudSync,
    restoreStore,
    uploadImage,
    localMigrationAvailable,
    localMigrationCounts,
    migrationDismissed,
    migrationError,
    migrationStatus,
    migrateLocalData,
    dismissMigrationNotice,
    createUniverse,
    updateUniverse,
    deleteUniverse,
    duplicateUniverse,
    addObject,
    updateObject,
    deleteObject,
    recordUniverseVisit,
    toggleBookmark,
    toggleLike,
    registerLikeCounts,
    getLikeCount,
    isLikePending,
    toggleFollow,
    updateProfile,
    updatePreferences,
    createCollection,
    addLibraryEntry,
    updateLibraryEntry,
    deleteLibraryEntry,
    toggleLibraryFavorite,
  ])

  return <UniverseContext.Provider value={value}>{children}</UniverseContext.Provider>
}

export function useUniverseStore() {
  const context = useContext(UniverseContext)
  if (!context) throw new Error('useUniverseStore must be used within UniverseProvider.')
  return context
}

export function getUniverseObjects(universe: UniverseDocument) {
  return universe.objects
}

export function getUniverseById(universeId: string, ownUniverses: UniverseDocument[]) {
  return [...ownUniverses, ...sampleUniverses].find((universe) => universe.id === universeId)
}

export function getObjectById(universe: UniverseDocument, objectId: string) {
  return universe.objects.find((object) => object.id === objectId)
}

export function getCreatorById(creatorId: string) {
  return sampleUniverses.find((universe) => universe.ownerId === creatorId)?.ownerName
}

export function getLibraryKindName(kind: LibraryKind) {
  return kind.charAt(0).toUpperCase() + kind.slice(1)
}

export function canViewUniverse(universe: UniverseDocument, profile: CreatorProfile) {
  return universe.visibility !== 'private' || universe.ownerId === profile.id
}

export function isUniversePublic(universe: UniverseDocument) {
  return universe.visibility === 'public'
}

export function isUniverseUnlisted(universe: UniverseDocument) {
  return universe.visibility === 'unlisted'
}

export function isVisibility(value: unknown): value is Visibility {
  return value === 'private' || value === 'unlisted' || value === 'public'
}

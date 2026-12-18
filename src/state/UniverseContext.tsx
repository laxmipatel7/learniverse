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
  hasCompletedLocalMigration,
  loadCloudWorkspace,
  migrateLocalWorkspace,
  persistCloudWorkspace,
} from '../lib/supabase/workspace'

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
  'name' | 'description' | 'category' | 'themeId' | 'backgroundColor' | 'coverImage' | 'visibility' | 'allowRemix' | 'collectionIds' | 'objects' | 'updatedAt'
>>

type NewLibraryEntry = Pick<LibraryEntry, 'title' | 'kind' | 'category' | 'description' | 'content' | 'tags' | 'objectId' | 'imageData' | 'attachmentPath' | 'links'>

type UniverseContextValue = {
  store: CosmicStore
  storageError: string | null
  cloudConfigured: boolean
  cloudLoading: boolean
  cloudLoadError: string | null
  cloudError: string | null
  retryCloudSync: () => void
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
  duplicateUniverse: (universeId: string, remix?: boolean) => string
  addObject: (universeId: string, type: CelestialType, parentId?: string | null) => string
  updateObject: (universeId: string, objectId: string, patch: Partial<CelestialObject>) => void
  deleteObject: (universeId: string, objectId: string) => void
  recordUniverseVisit: (universeId: string) => void
  toggleBookmark: (universeId: string) => void
  toggleLike: (universeId: string) => void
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

function stripLegacyShareToken(universe: LegacyStoredUniverse): UniverseDocument {
  const safeUniverse = { ...universe }
  delete safeUniverse.shareToken
  return safeUniverse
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
      library: Array.isArray(parsed.library) ? parsed.library.filter((entry): entry is LibraryEntry =>
        isRecord(entry) && typeof entry.id === 'string' && typeof entry.title === 'string',
      ) : [],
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

function remapObjects(objects: CelestialObject[]) {
  const ids = new Map(objects.map((item) => [item.id, createId(item.type)]))
  return objects.map((item) => ({
    ...item,
    id: ids.get(item.id)!,
    parentId: item.parentId ? ids.get(item.parentId) ?? null : null,
    position: { ...item.position },
    tags: [...item.tags],
    links: [...item.links],
  }))
}

const UniverseContext = createContext<UniverseContextValue | null>(null)

export function UniverseProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState(readStore)
  const legacyStore = useRef(store)
  const [storageError, setStorageError] = useState<string | null>(null)
  const [cloudLoading, setCloudLoading] = useState(false)
  const [cloudLoadError, setCloudLoadError] = useState<string | null>(null)
  const [cloudError, setCloudError] = useState<string | null>(null)
  const [cloudReady, setCloudReady] = useState(false)
  const [cloudRetry, setCloudRetry] = useState(0)
  const [localMigrationAvailable, setLocalMigrationAvailable] = useState(false)
  const [localMigrationCounts, setLocalMigrationCounts] = useState({ universes: 0, library: 0 })
  const [migrationDismissed, setMigrationDismissed] = useState(false)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const [migrationStatus, setMigrationStatus] = useState<string | null>(null)
  const lastCloudSnapshot = useRef('')
  const cloudSaveQueue = useRef<Promise<void>>(Promise.resolve())
  const { configured: cloudConfigured, loading: authLoading, user } = useAuth()

  useEffect(() => {
    if (cloudConfigured) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
      setStorageError(null)
    } catch (error) {
      console.error('Could not save your Learniverse creations to this browser.', error)
      setStorageError('Local storage is unavailable or full. Changes in this session may not persist.')
    }
  }, [store])

  useEffect(() => {
    if (!cloudConfigured) {
      setCloudLoading(false)
      setCloudReady(false)
      setCloudLoadError(null)
      setCloudError(null)
      return
    }
    if (authLoading) {
      setCloudLoading(true)
      return
    }
    if (!user) {
      setCloudLoading(false)
      setCloudReady(false)
      setCloudLoadError(null)
      setCloudError(null)
      setLocalMigrationAvailable(false)
      setLocalMigrationCounts({ universes: 0, library: 0 })
      setStore(emptyStore)
      return
    }

    let active = true
    setCloudLoading(true)
    setCloudReady(false)
    setCloudLoadError(null)
    setCloudError(null)
    void (async () => {
      try {
        const [cloudStore, migrationComplete] = await Promise.all([
          loadCloudWorkspace(user),
          hasCompletedLocalMigration(user.id),
        ])
        if (!active) return
        lastCloudSnapshot.current = JSON.stringify(cloudStore)
        setStore(cloudStore)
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
        if (!active) return
        console.error('Could not load the authenticated Learniverse workspace.', error)
        const message = error instanceof Error ? error.message : 'Could not load your cloud workspace.'
        setCloudLoadError(message)
        setCloudError(message)
      } finally {
        if (active) setCloudLoading(false)
      }
    })()
    return () => { active = false }
  }, [authLoading, cloudConfigured, user])

  useEffect(() => {
    if (!cloudConfigured || !user || !cloudReady) return
    const snapshot = JSON.stringify(store)
    if (snapshot === lastCloudSnapshot.current) return
    const timer = window.setTimeout(() => {
      const save = async () => {
        try {
          await persistCloudWorkspace(user.id, store)
          lastCloudSnapshot.current = snapshot
          setCloudError(null)
        } catch (error) {
          console.error('Could not synchronize the Learniverse workspace to Supabase.', error)
          setCloudError(error instanceof Error ? error.message : 'Could not save your cloud workspace.')
        }
      }
      cloudSaveQueue.current = cloudSaveQueue.current.then(save, save)
    }, 650)
    return () => window.clearTimeout(timer)
  }, [cloudConfigured, cloudReady, cloudRetry, store, user])

  const retryCloudSync = useCallback(() => {
    lastCloudSnapshot.current = ''
    setCloudRetry((current) => current + 1)
  }, [])

  const migrateLocalData = useCallback(async () => {
    if (!cloudConfigured || !user) throw new Error('Sign in to a configured Supabase project before migrating local data.')
    setMigrationError(null)
    setMigrationStatus(null)
    try {
      const result = await migrateLocalWorkspace(user, legacyStore.current)
      const cloudStore = await loadCloudWorkspace(user)
      lastCloudSnapshot.current = JSON.stringify(cloudStore)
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
    const objects = initialObjects.map((item) => ({
      ...item,
      id: objectIds.get(item.id)!,
      parentId: item.parentId ? objectIds.get(item.parentId) ?? null : null,
    }))
    const createdAt = timestamp()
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
          ? { ...universe, ...patch, updatedAt: timestamp() }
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

  const duplicateUniverse = useCallback((universeId: string, remix = false) => {
    const id = createId(remix ? 'remix' : 'universe')
    setStore((current) => {
      const source = [...current.universes, ...sampleUniverses].find((item) => item.id === universeId)
      if (!source) return current
      const createdAt = timestamp()
      return {
        ...current,
        universes: [{
          ...source,
          id,
          ownerId: current.profile.id,
          ownerName: current.profile.name,
          name: remix ? `${source.name} — Remix` : `${source.name} — Copy`,
          visibility: 'private',
          allowRemix: false,
          collectionIds: [],
          objects: remapObjects(source.objects),
          createdAt,
          updatedAt: createdAt,
          featured: false,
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
        }
        return { ...universe, objects: [...universe.objects, nextObject], updatedAt: timestamp() }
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

  const toggleLike = useCallback((universeId: string) => {
    if (cloudConfigured && !user) return
    setStore((current) => ({
      ...current,
      likes: current.likes.includes(universeId)
        ? current.likes.filter((id) => id !== universeId)
        : [...current.likes, universeId],
    }))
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
    retryCloudSync,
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
    retryCloudSync,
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

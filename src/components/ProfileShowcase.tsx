import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FolderKanban,
  Globe,
  Heart,
  Layers3,
  LayoutGrid,
  LockKeyhole,
  Pencil,
  Plus,
  Search,
  Settings2,
  Share2,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import CosmicImage from './CosmicImage'
import UniverseCard from './UniverseCard'
import { AnimatedCounter, DisperseText, MagneticWrap, ScrollReveal, TiltCard } from './InteractivePrimitives'
import {
  sampleCreators,
  sampleUniverses,
  type CreatorProfile,
  type UniverseDocument,
} from '../data/multiverse'
import { ALLOWED_IMAGE_ACCEPT, normalizeUsername, validateImageFile } from '../lib/validation.mjs'
import { mergePublicUniverses } from '../lib/likes.mjs'
import { fetchPublicCreators, fetchPublicUniverses } from '../lib/supabase/workspace'
import { useUniverseStore } from '../state/UniverseContext'
import { useAuth } from '../state/AuthContext'

const AVATAR_MARKS = ['CE', 'ME', '♡', '✿', '◇'] as const
const ACCENT_PALETTE = [
  { label: 'Lavender', color: '#9e91b4' },
  { label: 'Rose', color: '#c98ca0' },
  { label: 'Peach', color: '#cf9e82' },
  { label: 'Sage', color: '#8ea993' },
  { label: 'Sky', color: '#88a7c4' },
  { label: 'Sand', color: '#c4a47f' },
] as const

type OwnerTab = 'overview' | 'workspaces' | 'collections' | 'liked' | 'saved'
type PublicTab = 'overview' | 'workspaces'
type VisibilityFilter = 'all' | 'public' | 'unlisted' | 'private'
type SortOption = 'updated' | 'newest' | 'popular' | 'name'

function useCopyShareLink(username: string) {
  const [feedback, setFeedback] = useState('')
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
  }, [])

  const copy = async () => {
    const url = new URL(`/creator/${encodeURIComponent(username)}`, window.location.origin).toString()
    try {
      await navigator.clipboard.writeText(url)
      setFeedback('Profile link copied to clipboard.')
    } catch {
      setFeedback(url)
    }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      setFeedback('')
      timerRef.current = null
    }, 3200)
  }

  return { feedback, copy }
}

function useEscapeClose(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose, open])
}

function CoverWaveDecoration() {
  return (
    <svg className="profile-cover-curves" viewBox="0 0 1200 240" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M-40 160C180 60 400 230 680 120C920 24 1080 140 1260 90" stroke="rgba(255,255,255,0.75)" strokeWidth="2" />
      <path d="M-20 205C220 120 460 240 760 155C980 92 1100 185 1240 140" stroke="rgba(255,255,255,0.48)" strokeWidth="1.5" />
    </svg>
  )
}

function VisibilityBadge({ visibility }: { visibility: UniverseDocument['visibility'] }) {
  const Icon = visibility === 'private' ? LockKeyhole : visibility === 'unlisted' ? EyeOff : Eye
  return (
    <span className={`profile-card-visibility-badge vis-${visibility}`}>
      <Icon size={11} />
      {visibility}
    </span>
  )
}

function ProfileEditModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { store, updateProfile, uploadImage, flushCloudSync, cloudConfigured, cloudError } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const [name, setName] = useState(store.profile.name)
  const [username, setUsername] = useState(store.profile.username)
  const [bio, setBio] = useState(store.profile.bio)
  const [accentColor, setAccentColor] = useState(store.profile.avatarColor)
  const [avatarMark, setAvatarMark] = useState(store.profile.avatar)
  const [removeUploadedPhoto, setRemoveUploadedPhoto] = useState(false)
  const [publicProfile, setPublicProfile] = useState(store.profile.publicProfile)
  const [avatarError, setAvatarError] = useState('')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [formError, setFormError] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)

  useEscapeClose(open, onClose)

  useEffect(() => {
    if (!open) return
    setName(store.profile.name)
    setUsername(store.profile.username)
    setBio(store.profile.bio)
    setAccentColor(store.profile.avatarColor)
    setAvatarMark(store.profile.avatar)
    setRemoveUploadedPhoto(false)
    setPublicProfile(store.profile.publicProfile)
    setAvatarError('')
    setFormError('')
    setSavedNotice(false)
  }, [
    open,
    store.profile.avatar,
    store.profile.avatarColor,
    store.profile.bio,
    store.profile.name,
    store.profile.publicProfile,
    store.profile.username,
  ])

  const chooseAvatar = (file?: File) => {
    if (!file) return
    const validationError = validateImageFile(file)
    if (validationError) {
      setAvatarError(validationError)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setAvatarError('This image could not be read. Try a different file.')
        return
      }
      const dataUrl = reader.result
      setAvatarError('')
      setAvatarUploading(true)
      void uploadImage('profile', 'avatar', dataUrl)
        .then(async (uploaded) => {
          updateProfile({
            avatarImageData: uploaded.path ? undefined : uploaded.url,
            avatarPath: uploaded.path,
            avatarUrl: uploaded.url,
          })
          setRemoveUploadedPhoto(false)
          if (cloudConfigured) await flushCloudSync()
        })
        .catch((error: unknown) => {
          setAvatarError(error instanceof Error ? error.message : 'Avatar upload failed. Please try again.')
        })
        .finally(() => setAvatarUploading(false))
    }
    reader.onerror = () => setAvatarError('This image could not be read. Try a different file.')
    reader.readAsDataURL(file)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const cleanName = name.trim()
    const cleanUsername = normalizeUsername(username)
    if (cleanName.length < 2) {
      setFormError('Display name must be at least 2 characters.')
      return
    }
    if (cleanUsername.length < 2 || cleanUsername.length > 32) {
      setFormError('Username must contain 2–32 letters, numbers, underscores, or hyphens.')
      return
    }
    setFormError('')
    updateProfile({
      name: cleanName,
      username: cleanUsername,
      bio: bio.trim(),
      avatarColor: accentColor,
      avatar: avatarMark,
      publicProfile,
      ...(removeUploadedPhoto ? { avatarImageData: '', avatarPath: undefined, avatarUrl: '' } : {}),
    })
    setSavedNotice(true)
    window.setTimeout(() => onClose(), 420)
  }

  const avatarSrc = removeUploadedPhoto ? '' : (store.profile.avatarUrl || store.profile.avatarImageData || '')

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="profile-modal-backdrop"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.2 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-modal-title"
            className="profile-modal-panel"
            initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: reducedMotion ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="profile-modal-header">
              <div>
                <div className="eyebrow"><span /> PERSONALIZE IDENTITY</div>
                <h2 id="edit-profile-modal-title">Edit your profile.</h2>
              </div>
              <button type="button" className="icon-action" onClick={onClose} aria-label="Close edit profile modal">
                <X size={16} />
              </button>
            </header>

            <div className="profile-editor-grid">
              <form className="cosmic-form" onSubmit={submit}>
                <label className="file-picker">
                  Profile photo
                  <span>{avatarUploading ? 'Uploading avatar…' : 'JPG, PNG, WebP, GIF, or AVIF · max 1.5 MB'}</span>
                  <input
                    type="file"
                    disabled={avatarUploading}
                    accept={ALLOWED_IMAGE_ACCEPT}
                    onChange={(event) => {
                      chooseAvatar(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                </label>
                {avatarSrc && (
                  <button
                    type="button"
                    className="subtle-action"
                    onClick={() => setRemoveUploadedPhoto(true)}
                  >
                    <Trash2 size={13} /> Remove uploaded photo
                  </button>
                )}
                {avatarError && <p className="inline-error" role="alert">{avatarError}</p>}

                <fieldset className="avatar-picker">
                  <legend>Fallback mark</legend>
                  <div>
                    {AVATAR_MARKS.map((mark) => (
                      <button
                        key={mark}
                        type="button"
                        className={avatarMark === mark ? 'is-selected' : ''}
                        style={{ '--avatar-tone': accentColor } as CSSProperties}
                        aria-pressed={avatarMark === mark}
                        onClick={() => {
                          setAvatarMark(mark)
                          setRemoveUploadedPhoto(true)
                        }}
                      >
                        {mark}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <span className="eyebrow" style={{ marginBottom: 8, display: 'inline-flex' }}>Accent palette</span>
                  <div className="profile-editor-accent-row">
                    {ACCENT_PALETTE.map((swatch) => (
                      <button
                        key={swatch.color}
                        type="button"
                        className={`profile-editor-accent-btn${accentColor.toLowerCase() === swatch.color.toLowerCase() ? ' is-selected' : ''}`}
                        aria-pressed={accentColor.toLowerCase() === swatch.color.toLowerCase()}
                        onClick={() => setAccentColor(swatch.color)}
                      >
                        <i style={{ backgroundColor: swatch.color }} />
                        {swatch.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label>
                  Display name
                  <input required minLength={2} maxLength={40} value={name} onChange={(event) => setName(event.target.value)} />
                </label>

                <label>
                  Username
                  <input
                    required
                    minLength={2}
                    maxLength={32}
                    pattern="[A-Za-z0-9_-]+"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                  <span>Letters, numbers, underscores, and hyphens.</span>
                </label>

                <label>
                  <span>Short bio <span className="profile-bio-counter">{bio.length} / 220</span></span>
                  <textarea
                    rows={3}
                    maxLength={220}
                    value={bio}
                    onChange={(event) => setBio(event.target.value)}
                    placeholder="What are you creating or exploring lately?"
                  />
                </label>

                <div className="profile-privacy-row">
                  <span>
                    <strong>Public profile</strong>
                    <small>Allow your display name and Public workspaces to appear at /creator/{normalizeUsername(username) || store.profile.username}.</small>
                  </span>
                  <input
                    type="checkbox"
                    checked={publicProfile}
                    onChange={(event) => setPublicProfile(event.target.checked)}
                    aria-label="Public profile"
                  />
                </div>

                {(formError || (cloudConfigured && cloudError)) && (
                  <p className="inline-error" role="alert">{formError || cloudError}</p>
                )}

                <div className="profile-modal-actions">
                  <button type="button" className="button button-glass" onClick={onClose}>Cancel</button>
                  <button type="submit" className="button button-primary" disabled={avatarUploading}>
                    {savedNotice ? <CheckCircle2 size={14} /> : <Check size={14} />}
                    {savedNotice ? 'Saved' : 'Save changes'}
                  </button>
                </div>
              </form>

              <aside className="profile-editor-preview" style={{ '--preview-accent': accentColor } as CSSProperties} aria-label="Live profile preview">
                <div className="profile-editor-preview-banner" />
                <div className="profile-editor-preview-body">
                  <div className="profile-editor-preview-avatar" style={{ backgroundColor: accentColor }}>
                    {avatarSrc ? (
                      <CosmicImage src={avatarSrc} alt="Preview avatar" storagePath={store.profile.avatarPath} />
                    ) : (
                      avatarMark || name.slice(0, 1) || '?'
                    )}
                  </div>
                  <h3>{name.trim() || 'Your name'}</h3>
                  <small>@{normalizeUsername(username) || store.profile.username}</small>
                  <p>{bio.trim() || 'Your short bio will appear here.'}</p>
                  <div style={{ marginTop: 12 }}>
                    <span className={`profile-cover-pill ${publicProfile ? 'is-public' : 'is-private'}`}>
                      {publicProfile ? <Eye size={11} /> : <LockKeyhole size={11} />}
                      {publicProfile ? 'Public profile' : 'Private profile'}
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function FollowingListModal({
  open,
  onClose,
  creators,
  loading,
  error,
}: {
  open: boolean
  onClose: () => void
  creators: CreatorProfile[]
  loading: boolean
  error: string
}) {
  const { store, toggleFollow } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  useEscapeClose(open, onClose)

  const followedCreators = creators.filter((creator) => store.follows.includes(creator.id))

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="profile-modal-backdrop"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="following-modal-title"
            className="profile-modal-panel is-compact"
            initial={reducedMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="profile-modal-header">
              <div>
                <div className="eyebrow"><span /> SOCIAL CONNECTIONS</div>
                <h2 id="following-modal-title">Following ({store.follows.length})</h2>
              </div>
              <button type="button" className="icon-action" onClick={onClose} aria-label="Close following list">
                <X size={16} />
              </button>
            </header>

            {loading && <p className="loading-inline" role="status">Loading followed creators…</p>}
            {error && <p className="inline-error" role="alert">{error}</p>}

            {!loading && followedCreators.length > 0 ? (
              <div className="profile-following-list">
                {followedCreators.map((creator) => (
                  <div className="profile-following-row" key={creator.id}>
                    <Link to={`/creator/${creator.username}`} className="profile-following-link" onClick={onClose}>
                      <span className="account-avatar" style={{ backgroundColor: creator.avatarColor }}>
                        {(creator.avatarUrl || creator.avatarImageData) ? (
                          <CosmicImage src={creator.avatarUrl || creator.avatarImageData || ''} alt={creator.name} storagePath={creator.avatarPath} />
                        ) : (
                          creator.avatar || creator.name.slice(0, 1)
                        )}
                      </span>
                      <span>
                        <strong>{creator.name}</strong>
                        <small>@{creator.username}</small>
                      </span>
                    </Link>
                    <button type="button" className="button button-glass" onClick={() => toggleFollow(creator.id)}>
                      <UserCheck size={13} /> Unfollow
                    </button>
                  </div>
                ))}
              </div>
            ) : !loading ? (
              <div className="empty-world-state">
                <span><Users size={20} /></span>
                <h2>Not following anyone yet</h2>
                <p>Explore the community to discover creators whose work inspires you.</p>
                <Link className="button button-primary" to="/community" onClick={onClose}>
                  Browse community <ArrowRight size={14} />
                </Link>
              </div>
            ) : null}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function OwnerProfileStudio() {
  const {
    store,
    updateProfile,
    toggleBookmark,
    toggleLike,
    registerLikeCounts,
    getLikeCount,
    cloudConfigured,
  } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview')
  const [editOpen, setEditOpen] = useState(false)
  const [followingOpen, setFollowingOpen] = useState(false)
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all')
  const [sortBy, setSortBy] = useState<SortOption>('updated')
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all')
  const [remoteUniverses, setRemoteUniverses] = useState<UniverseDocument[]>([])
  const [remoteCreators, setRemoteCreators] = useState<CreatorProfile[]>([])
  const [remoteLoading, setRemoteLoading] = useState(cloudConfigured)
  const [remoteError, setRemoteError] = useState('')
  const { feedback: shareFeedback, copy: copyShareLink } = useCopyShareLink(store.profile.username)

  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    void Promise.all([fetchPublicUniverses(), fetchPublicCreators()])
      .then(([universes, creators]) => {
        if (!active) return
        setRemoteUniverses(universes)
        registerLikeCounts(universes)
        setRemoteCreators(creators)
      })
      .catch((error: unknown) => {
        if (!active) return
        setRemoteError(error instanceof Error ? error.message : 'Could not load public discovery data.')
      })
      .finally(() => {
        if (active) setRemoteLoading(false)
      })
    return () => { active = false }
  }, [cloudConfigured, registerLikeCounts])

  const allCreators = cloudConfigured ? remoteCreators : sampleCreators
  const availablePublicWorlds = useMemo(
    () => mergePublicUniverses(store.universes, remoteUniverses, cloudConfigured ? [] : sampleUniverses),
    [cloudConfigured, remoteUniverses, store.universes],
  )
  const allAccessibleWorlds = useMemo(() => {
    const map = new Map<string, UniverseDocument>()
    for (const item of availablePublicWorlds) map.set(item.id, item)
    for (const item of store.universes) map.set(item.id, item)
    return [...map.values()]
  }, [availablePublicWorlds, store.universes])

  const totalLikesReceived = useMemo(
    () => store.universes
      .filter((universe) => universe.visibility === 'public')
      .reduce((sum, universe) => sum + getLikeCount(universe), 0),
    [getLikeCount, store.universes],
  )

  const filteredWorkspaces = useMemo(() => {
    const list = store.universes.filter((u) => visibilityFilter === 'all' || u.visibility === visibilityFilter)
    if (sortBy === 'popular') return [...list].sort((a, b) => getLikeCount(b) - getLikeCount(a))
    if (sortBy === 'newest') return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [getLikeCount, sortBy, store.universes, visibilityFilter])

  const likedWorlds = useMemo(
    () => allAccessibleWorlds.filter((item) => store.likes.includes(item.id)),
    [allAccessibleWorlds, store.likes],
  )

  const savedWorlds = useMemo(
    () => allAccessibleWorlds.filter((item) => store.bookmarks.includes(item.id)),
    [allAccessibleWorlds, store.bookmarks],
  )

  const collectionWorlds = useMemo(
    () => selectedCollectionId === 'all'
      ? store.universes.filter((u) => u.collectionIds.length > 0)
      : store.universes.filter((u) => u.collectionIds.includes(selectedCollectionId)),
    [selectedCollectionId, store.universes],
  )

  const avatarSrc = store.profile.avatarUrl || store.profile.avatarImageData || ''
  const accent = store.profile.avatarColor || '#9e91b4'

  const tabs: Array<{ id: OwnerTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'workspaces', label: 'Workspaces', count: store.universes.length },
    { id: 'collections', label: 'Collections', count: store.collections.length },
    { id: 'liked', label: 'Liked', count: likedWorlds.length },
    { id: 'saved', label: 'Saved', count: savedWorlds.length },
  ]

  const spotlight = store.universes[0]

  return (
    <div className="page-container profile-studio-page" style={{ '--profile-accent': accent } as CSSProperties}>
      <section className="profile-hero-shell">
        <div className="profile-cover-banner">
          <div className="profile-cover-mesh" />
          <CoverWaveDecoration />
          <span className="profile-cover-orb profile-cover-orb-a" aria-hidden="true" />
          <span className="profile-cover-orb profile-cover-orb-b" aria-hidden="true" />
          <span className="profile-cover-orb profile-cover-orb-c" aria-hidden="true" />
          <div className="profile-cover-top-actions">
            <span className={`profile-cover-pill ${store.profile.publicProfile ? 'is-public' : 'is-private'}`}>
              {store.profile.publicProfile ? <Globe size={12} /> : <LockKeyhole size={12} />}
              {store.profile.publicProfile ? 'Public portfolio' : 'Private profile'}
            </span>
            <div className="profile-accent-bar" role="group" aria-label="Profile accent color">
              {ACCENT_PALETTE.map((swatch) => (
                <button
                  key={swatch.color}
                  type="button"
                  title={`${swatch.label} theme`}
                  aria-label={`Set profile accent to ${swatch.label}`}
                  aria-pressed={accent.toLowerCase() === swatch.color.toLowerCase()}
                  className={`profile-accent-swatch${accent.toLowerCase() === swatch.color.toLowerCase() ? ' is-selected' : ''}`}
                  style={{ '--swatch-color': swatch.color } as CSSProperties}
                  onClick={() => updateProfile({ avatarColor: swatch.color })}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="profile-identity-card">
          <div className="profile-identity-top">
            <div className="profile-avatar-frame">
              <div className="profile-avatar-lg">
                {avatarSrc ? (
                  <CosmicImage src={avatarSrc} alt={`${store.profile.name} avatar`} storagePath={store.profile.avatarPath} />
                ) : (
                  store.profile.avatar || store.profile.name.slice(0, 1)
                )}
              </div>
              <button
                type="button"
                className="profile-avatar-edit-btn"
                aria-label="Edit avatar and profile"
                title="Change photo or mark"
                onClick={() => setEditOpen(true)}
              >
                <Camera size={15} />
              </button>
            </div>

            <div className="profile-hero-actions">
              <MagneticWrap>
                <button type="button" className="button button-primary" onClick={() => setEditOpen(true)}>
                  <Pencil size={14} /> Edit profile
                </button>
              </MagneticWrap>
              <button type="button" className="button button-glass" onClick={() => void copyShareLink()}>
                <Share2 size={14} /> Share profile
              </button>
              <Link className="button button-glass" to={`/creator/${store.profile.username}`}>
                <Eye size={14} /> Public view
              </Link>
            </div>
          </div>

          <div className="profile-identity-copy">
            <div className="profile-name-row">
              <h1><DisperseText lead="" accent={store.profile.name} showHint={false} /></h1>
              <span className="profile-handle-pill">@{store.profile.username}</span>
            </div>
            <p className="profile-bio-text">
              {store.profile.bio || 'Add a short bio to introduce your creative world and what you are building.'}
            </p>
            {shareFeedback && (
              <p className="profile-share-toast" role="status">
                <CheckCircle2 size={13} /> {shareFeedback}
              </p>
            )}
          </div>

          <div className="profile-stats-grid" aria-label="Profile statistics">
            <TiltCard maxTilt={5}>
              <button type="button" className="profile-stat-card" onClick={() => setActiveTab('workspaces')}>
                <div className="profile-stat-head">
                  <span>Workspaces</span>
                  <span className="profile-stat-icon"><FolderKanban size={14} /></span>
                </div>
                <strong><AnimatedCounter value={store.universes.length} /></strong>
                <small>{store.universes.filter((u) => u.visibility === 'public').length} public</small>
              </button>
            </TiltCard>
            <TiltCard maxTilt={5}>
              <button type="button" className="profile-stat-card" onClick={() => setActiveTab('collections')}>
                <div className="profile-stat-head">
                  <span>Collections</span>
                  <span className="profile-stat-icon"><LayoutGrid size={14} /></span>
                </div>
                <strong><AnimatedCounter value={store.collections.length} /></strong>
                <small>Curated groups</small>
              </button>
            </TiltCard>
            <TiltCard maxTilt={5}>
              <div className="profile-stat-card">
                <div className="profile-stat-head">
                  <span>Likes received</span>
                  <span className="profile-stat-icon"><Heart size={14} /></span>
                </div>
                <strong><AnimatedCounter value={totalLikesReceived} /></strong>
                <small>On public work</small>
              </div>
            </TiltCard>
            <TiltCard maxTilt={5}>
              <button type="button" className="profile-stat-card" onClick={() => setFollowingOpen(true)}>
                <div className="profile-stat-head">
                  <span>Following</span>
                  <span className="profile-stat-icon"><Users size={14} /></span>
                </div>
                <strong><AnimatedCounter value={store.follows.length} /></strong>
                <small>View creators</small>
              </button>
            </TiltCard>
          </div>
        </div>
      </section>

      <nav className="profile-tabs-bar" aria-label="Profile sections">
        <div className="profile-tabs-list" role="tablist">
          {tabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`profile-tab-btn${active ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {active && (
                  <motion.span
                    layoutId="owner-profile-tab-pill"
                    className="profile-tab-active-pill"
                    aria-hidden="true"
                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && <span className="profile-tab-count">{tab.count}</span>}
              </button>
            )
          })}
        </div>
        <div className="profile-tabs-extra">
          <Link className="subtle-action" to="/create"><Plus size={14} /> New workspace</Link>
        </div>
      </nav>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'overview' && (
            <div className="profile-panel-section">
              <div className="profile-overview-grid">
                <div className="profile-panel-section">
                  {spotlight ? (
                    <div className="profile-spotlight-card">
                      <Link to={`/universe/${spotlight.id}`} className="profile-spotlight-media">
                        <CosmicImage src={spotlight.coverImage} alt={spotlight.name} storagePath={spotlight.coverImagePath} />
                      </Link>
                      <div className="profile-spotlight-copy">
                        <span className="eyebrow"><Sparkles size={12} /> Latest workspace</span>
                        <h3>{spotlight.name}</h3>
                        <p>{spotlight.description || 'Continue adding notes, media, and ideas to shape this space.'}</p>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <Link className="button button-primary" to={`/universe/${spotlight.id}`}>Open workspace</Link>
                          <Link className="button button-glass" to={`/universe/${spotlight.id}/edit`}>Edit</Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="empty-world-state">
                      <span><Layers3 size={21} /></span>
                      <h2>Your portfolio starts here</h2>
                      <p>Create your first workspace to showcase your ideas, notes, and visual inspirations.</p>
                      <Link className="button button-primary" to="/create"><Plus size={14} /> Create workspace</Link>
                    </div>
                  )}

                  {store.universes.length > 0 && (
                    <div className="world-grid">
                      {store.universes.slice(0, 3).map((universe, index) => (
                        <ScrollReveal key={universe.id} delay={index * 0.05}>
                          <div className="profile-card-wrap">
                            <VisibilityBadge visibility={universe.visibility} />
                            <UniverseCard
                              universe={universe}
                              bookmarked={store.bookmarks.includes(universe.id)}
                              liked={store.likes.includes(universe.id)}
                              likeCount={getLikeCount(universe)}
                              onBookmark={() => toggleBookmark(universe.id)}
                              onLike={() => toggleLike(universe.id, universe.likeCount)}
                            />
                          </div>
                        </ScrollReveal>
                      ))}
                    </div>
                  )}
                </div>

                <aside className="profile-glass-panel">
                  <div className="eyebrow"><span /> {cloudConfigured ? 'SYNCED ACCOUNT' : 'LOCAL DEVICE'}</div>
                  <h2>Identity &amp; privacy</h2>
                  <p>
                    {store.profile.publicProfile
                      ? 'Your public profile displays only workspaces marked Public. Private and unlisted items stay hidden.'
                      : 'Your profile is currently private. Turn on Public profile when you are ready to share your portfolio.'}
                  </p>
                  <div className="profile-quick-links">
                    <Link className="profile-quick-link-row" to="/my-universes">
                      <span>Manage workspaces</span><ArrowUpRight size={14} />
                    </Link>
                    <Link className="profile-quick-link-row" to="/library">
                      <span>My Library ({store.library.length})</span><ArrowUpRight size={14} />
                    </Link>
                    <Link className="profile-quick-link-row" to="/settings">
                      <span><Settings2 size={13} style={{ display: 'inline', marginRight: 6 }} />Privacy settings</span><ArrowUpRight size={14} />
                    </Link>
                  </div>
                </aside>
              </div>
            </div>
          )}

          {activeTab === 'workspaces' && (
            <div className="profile-panel-section">
              <div className="profile-filter-toolbar">
                <div className="profile-filter-pills" role="group" aria-label="Filter workspaces by visibility">
                  {(['all', 'public', 'unlisted', 'private'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={visibilityFilter === item ? 'is-selected' : ''}
                      onClick={() => setVisibilityFilter(item)}
                    >
                      {item[0].toUpperCase() + item.slice(1)}
                    </button>
                  ))}
                </div>
                <label className="select-field">
                  <span>SORT</span>
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOption)}>
                    <option value="updated">Recently updated</option>
                    <option value="newest">Newest</option>
                    <option value="popular">Most liked</option>
                    <option value="name">Name</option>
                  </select>
                </label>
              </div>

              {filteredWorkspaces.length ? (
                <div className="world-grid">
                  {filteredWorkspaces.map((universe, index) => (
                    <ScrollReveal key={universe.id} delay={Math.min(index * 0.04, 0.24)}>
                      <div className="profile-card-wrap">
                        <VisibilityBadge visibility={universe.visibility} />
                        <UniverseCard
                          universe={universe}
                          bookmarked={store.bookmarks.includes(universe.id)}
                          liked={store.likes.includes(universe.id)}
                          likeCount={getLikeCount(universe)}
                          onBookmark={() => toggleBookmark(universe.id)}
                          onLike={() => toggleLike(universe.id, universe.likeCount)}
                        />
                      </div>
                    </ScrollReveal>
                  ))}
                </div>
              ) : (
                <div className="empty-world-state">
                  <span><FolderKanban size={20} /></span>
                  <h2>No matching workspaces</h2>
                  <p>Try a different visibility filter or create a new workspace.</p>
                  <button type="button" className="button button-glass" onClick={() => setVisibilityFilter('all')}>
                    Show all workspaces
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'collections' && (
            <div className="profile-panel-section">
              {store.collections.length ? (
                <>
                  <div className="profile-collections-grid">
                    {store.collections.map((collection) => {
                      const count = store.universes.filter((u) => u.collectionIds.includes(collection.id)).length
                      const selected = selectedCollectionId === collection.id
                      return (
                        <button
                          key={collection.id}
                          type="button"
                          className={`profile-collection-card${selected ? ' is-selected' : ''}`}
                          onClick={() => setSelectedCollectionId(selected ? 'all' : collection.id)}
                        >
                          <div className="profile-collection-head">
                            <span className="profile-collection-dot" style={{ backgroundColor: collection.color }} />
                            <span className="profile-tab-count">{count}</span>
                          </div>
                          <h3>{collection.name}</h3>
                          <p>{collection.description || 'A curated group of related workspaces.'}</p>
                          <div className="profile-collection-meta">
                            <span>{selected ? 'Showing items' : 'Filter items'}</span>
                            <ArrowRight size={13} />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                  {collectionWorlds.length > 0 && (
                    <div className="world-grid">
                      {collectionWorlds.map((universe, index) => (
                        <ScrollReveal key={universe.id} delay={Math.min(index * 0.04, 0.24)}>
                          <div className="profile-card-wrap">
                            <VisibilityBadge visibility={universe.visibility} />
                            <UniverseCard
                              universe={universe}
                              bookmarked={store.bookmarks.includes(universe.id)}
                              liked={store.likes.includes(universe.id)}
                              likeCount={getLikeCount(universe)}
                              onBookmark={() => toggleBookmark(universe.id)}
                              onLike={() => toggleLike(universe.id, universe.likeCount)}
                            />
                          </div>
                        </ScrollReveal>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="empty-world-state">
                  <span><LayoutGrid size={20} /></span>
                  <h2>No collections yet</h2>
                  <p>Create collections in My workspaces to group related ideas together.</p>
                  <Link className="button button-primary" to="/my-universes">Manage collections</Link>
                </div>
              )}
            </div>
          )}

          {activeTab === 'liked' && (
            <div className="profile-panel-section">
              {remoteLoading && <p className="loading-inline" role="status">Loading liked workspaces…</p>}
              {remoteError && <p className="inline-error" role="alert">{remoteError}</p>}
              {likedWorlds.length ? (
                <div className="world-grid">
                  {likedWorlds.map((universe, index) => (
                    <ScrollReveal key={universe.id} delay={Math.min(index * 0.04, 0.24)}>
                      <UniverseCard
                        universe={universe}
                        bookmarked={store.bookmarks.includes(universe.id)}
                        liked
                        likeCount={getLikeCount(universe)}
                        onBookmark={() => toggleBookmark(universe.id)}
                        onLike={() => toggleLike(universe.id, universe.likeCount)}
                      />
                    </ScrollReveal>
                  ))}
                </div>
              ) : !remoteLoading ? (
                <div className="empty-world-state">
                  <span><Heart size={20} /></span>
                  <h2>No liked workspaces yet</h2>
                  <p>Like public workspaces across Explore to keep track of your favorites here.</p>
                  <Link className="button button-glass" to="/explore"><Compass size={14} /> Explore workspaces</Link>
                </div>
              ) : null}
            </div>
          )}

          {activeTab === 'saved' && (
            <div className="profile-panel-section">
              {remoteLoading && <p className="loading-inline" role="status">Loading saved workspaces…</p>}
              {remoteError && <p className="inline-error" role="alert">{remoteError}</p>}
              {savedWorlds.length ? (
                <div className="world-grid">
                  {savedWorlds.map((universe, index) => (
                    <ScrollReveal key={universe.id} delay={Math.min(index * 0.04, 0.24)}>
                      <UniverseCard
                        universe={universe}
                        bookmarked
                        liked={store.likes.includes(universe.id)}
                        likeCount={getLikeCount(universe)}
                        onBookmark={() => toggleBookmark(universe.id)}
                        onLike={() => toggleLike(universe.id, universe.likeCount)}
                      />
                    </ScrollReveal>
                  ))}
                </div>
              ) : !remoteLoading ? (
                <div className="empty-world-state">
                  <span><Bookmark size={20} /></span>
                  <h2>Nothing saved yet</h2>
                  <p>Bookmark workspaces you want to revisit anytime. Only you can see this tab.</p>
                  <Link className="button button-glass" to="/explore"><Compass size={14} /> Explore workspaces</Link>
                </div>
              ) : null}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <ProfileEditModal open={editOpen} onClose={() => setEditOpen(false)} />
      <FollowingListModal
        open={followingOpen}
        onClose={() => setFollowingOpen(false)}
        creators={allCreators}
        loading={remoteLoading}
        error={remoteError}
      />
    </div>
  )
}

export function CreatorPortfolioView({
  creator,
  worlds,
  isLocal,
}: {
  creator: CreatorProfile
  worlds: UniverseDocument[]
  isLocal: boolean
}) {
  const { store, toggleFollow, toggleBookmark, toggleLike, getLikeCount, cloudConfigured } = useUniverseStore()
  const { user } = useAuth()
  const reducedMotion = useReducedMotion()
  const [activeTab, setActiveTab] = useState<PublicTab>('overview')
  const [query, setQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('popular')
  const { feedback: shareFeedback, copy: copyShareLink } = useCopyShareLink(creator.username)

  const totalLikes = useMemo(
    () => worlds.reduce((sum, item) => sum + getLikeCount(item), 0),
    [getLikeCount, worlds],
  )
  const totalItems = useMemo(
    () => worlds.reduce((sum, item) => sum + item.objects.filter((obj) => obj.type !== 'star').length, 0),
    [worlds],
  )

  const filteredWorlds = useMemo(() => {
    const term = query.trim().toLowerCase()
    const list = worlds.filter((item) => !term || `${item.name} ${item.description} ${item.category}`.toLowerCase().includes(term))
    if (sortBy === 'newest') return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (sortBy === 'updated') return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
    return [...list].sort((a, b) => getLikeCount(b) - getLikeCount(a))
  }, [getLikeCount, query, sortBy, worlds])

  const avatarSrc = creator.avatarUrl || creator.avatarImageData || ''
  const accent = creator.avatarColor || '#9e91b4'
  const isFollowing = store.follows.includes(creator.id)
  const featured = [...worlds].sort((a, b) => getLikeCount(b) - getLikeCount(a))[0]

  return (
    <div className="page-container profile-studio-page" style={{ '--profile-accent': accent } as CSSProperties}>
      <Link className="back-link" to="/community"><ArrowLeft size={14} /> Community</Link>

      <section className="profile-hero-shell">
        <div className="profile-cover-banner">
          <div className="profile-cover-mesh" />
          <CoverWaveDecoration />
          <span className="profile-cover-orb profile-cover-orb-a" aria-hidden="true" />
          <span className="profile-cover-orb profile-cover-orb-b" aria-hidden="true" />
          <div className="profile-cover-top-actions">
            <span className={`profile-cover-pill ${isLocal ? 'is-private' : 'is-public'}`}>
              <Globe size={12} />
              {isLocal ? 'Your public preview' : 'Public creator'}
            </span>
          </div>
        </div>

        <div className="profile-identity-card">
          <div className="profile-identity-top">
            <div className="profile-avatar-frame">
              <div className="profile-avatar-lg">
                {avatarSrc ? (
                  <CosmicImage src={avatarSrc} alt={`${creator.name} profile`} storagePath={creator.avatarPath} />
                ) : (
                  creator.avatar || creator.name.slice(0, 1)
                )}
              </div>
            </div>

            <div className="profile-hero-actions">
              {isLocal ? (
                <Link className="button button-primary" to="/profile"><Pencil size={14} /> Edit my profile</Link>
              ) : cloudConfigured && !user ? (
                <Link className="button button-primary" to="/login">Sign in to follow</Link>
              ) : (
                <MagneticWrap>
                  <button
                    className={`button ${isFollowing ? 'button-glass' : 'button-primary'}`}
                    type="button"
                    onClick={() => toggleFollow(creator.id)}
                  >
                    {isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />}
                    {isFollowing ? 'Following' : 'Follow creator'}
                  </button>
                </MagneticWrap>
              )}
              <button type="button" className="button button-glass" onClick={() => void copyShareLink()}>
                <Share2 size={14} /> Share
              </button>
            </div>
          </div>

          <div className="profile-identity-copy">
            <div className="profile-name-row">
              <h1><DisperseText lead="" accent={creator.name} showHint={false} /></h1>
              <span className="profile-handle-pill">@{creator.username}</span>
            </div>
            <p className="profile-bio-text">{creator.bio || 'Finding new ways to bring ideas together.'}</p>
            {shareFeedback && (
              <p className="profile-share-toast" role="status"><CheckCircle2 size={13} /> {shareFeedback}</p>
            )}
          </div>

          <div className="profile-stats-grid cols-3" aria-label="Creator statistics">
            <TiltCard maxTilt={5}>
              <div className="profile-stat-card">
                <div className="profile-stat-head">
                  <span>Public workspaces</span>
                  <span className="profile-stat-icon"><Layers3 size={14} /></span>
                </div>
                <strong><AnimatedCounter value={worlds.length} /></strong>
                <small>Shared openly</small>
              </div>
            </TiltCard>
            <TiltCard maxTilt={5}>
              <div className="profile-stat-card">
                <div className="profile-stat-head">
                  <span>Likes received</span>
                  <span className="profile-stat-icon"><Heart size={14} /></span>
                </div>
                <strong><AnimatedCounter value={totalLikes} /></strong>
                <small>Across public work</small>
              </div>
            </TiltCard>
            <TiltCard maxTilt={5}>
              <div className="profile-stat-card">
                <div className="profile-stat-head">
                  <span>Items shared</span>
                  <span className="profile-stat-icon"><Sparkles size={14} /></span>
                </div>
                <strong><AnimatedCounter value={totalItems} /></strong>
                <small>Notes &amp; ideas</small>
              </div>
            </TiltCard>
          </div>
        </div>
      </section>

      <nav className="profile-tabs-bar" aria-label="Creator portfolio sections">
        <div className="profile-tabs-list" role="tablist">
          {([
            { id: 'overview', label: 'Overview' },
            { id: 'workspaces', label: 'Public workspaces', count: worlds.length },
          ] as const).map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`profile-tab-btn${active ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {active && (
                  <motion.span
                    layoutId="public-profile-tab-pill"
                    className="profile-tab-active-pill"
                    aria-hidden="true"
                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span>{tab.label}</span>
                {'count' in tab && <span className="profile-tab-count">{tab.count}</span>}
              </button>
            )
          })}
        </div>
      </nav>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'overview' && (
            <div className="profile-panel-section">
              {featured ? (
                <div className="profile-spotlight-card">
                  <Link to={`/universe/${featured.id}`} className="profile-spotlight-media">
                    <CosmicImage src={featured.coverImage} alt={featured.name} storagePath={featured.coverImagePath} />
                  </Link>
                  <div className="profile-spotlight-copy">
                    <span className="eyebrow"><Sparkles size={12} /> Highlighted work</span>
                    <h3>{featured.name}</h3>
                    <p>{featured.description || 'Explore this creator’s featured public workspace.'}</p>
                    <div>
                      <Link className="button button-primary" to={`/universe/${featured.id}`}>Explore workspace <ArrowRight size={14} /></Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty-world-state">
                  <span><Layers3 size={21} /></span>
                  <h2>No public workspaces yet</h2>
                  <p>This creator has not shared a public workspace yet.</p>
                </div>
              )}

              {worlds.length > 0 && (
                <div className="world-grid">
                  {worlds.map((universe, index) => (
                    <ScrollReveal key={universe.id} delay={Math.min(index * 0.045, 0.22)}>
                      <UniverseCard
                        universe={universe}
                        bookmarked={store.bookmarks.includes(universe.id)}
                        liked={store.likes.includes(universe.id)}
                        likeCount={getLikeCount(universe)}
                        onBookmark={() => toggleBookmark(universe.id)}
                        onLike={() => toggleLike(universe.id, universe.likeCount)}
                      />
                    </ScrollReveal>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'workspaces' && (
            <div className="profile-panel-section">
              <div className="profile-filter-toolbar">
                <label className="search-field" style={{ flex: 1, minWidth: 200 }}>
                  <Search size={15} />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={`Search ${creator.name}'s public work…`}
                    aria-label="Search public workspaces"
                  />
                </label>
                <label className="select-field">
                  <span>SORT</span>
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOption)}>
                    <option value="popular">Most liked</option>
                    <option value="newest">Newest</option>
                    <option value="updated">Recently updated</option>
                    <option value="name">Name</option>
                  </select>
                </label>
              </div>
              {filteredWorlds.length ? (
                <div className="world-grid">
                  {filteredWorlds.map((universe, index) => (
                    <ScrollReveal key={universe.id} delay={Math.min(index * 0.04, 0.24)}>
                      <UniverseCard
                        universe={universe}
                        bookmarked={store.bookmarks.includes(universe.id)}
                        liked={store.likes.includes(universe.id)}
                        likeCount={getLikeCount(universe)}
                        onBookmark={() => toggleBookmark(universe.id)}
                        onLike={() => toggleLike(universe.id, universe.likeCount)}
                      />
                    </ScrollReveal>
                  ))}
                </div>
              ) : (
                <div className="empty-world-state">
                  <span><Search size={20} /></span>
                  <h2>No matching workspaces</h2>
                  <p>Try clearing your search to view all public work by {creator.name}.</p>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

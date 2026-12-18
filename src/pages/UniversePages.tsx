import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  CircleHelp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  LockKeyhole,
  Orbit,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  WandSparkles,
  X,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import CosmicImage from '../components/CosmicImage'
import UniverseCanvas from '../components/LazyUniverseCanvas'
import UniverseCard from '../components/UniverseCard'
import {
  sampleCreators,
  sampleUniverses,
  universeThemes,
  type CelestialObject,
  type CreatorProfile,
  type UniverseDocument,
  type Visibility,
} from '../data/multiverse'
import {
  fetchPublicCreators,
  fetchPublicUniverses,
  fetchUnlistedUniverse,
  getOrCreateUniverseShareToken,
  regenerateUniverseShareToken,
} from '../lib/supabase/workspace'
import { serializeWorkspaceBackup } from '../lib/workspaceBackup.mjs'
import {
  canViewUniverse,
  useUniverseStore,
} from '../state/UniverseContext'
import { useAuth } from '../state/AuthContext'

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow"><span />{eyebrow}</div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}

function PublicUniverseList(ownUniverses: UniverseDocument[], remoteUniverses: UniverseDocument[], includeLocalSamples: boolean) {
  const worlds = new Map<string, UniverseDocument>()
  for (const universe of [...remoteUniverses, ...ownUniverses.filter((item) => item.visibility === 'public')]) worlds.set(universe.id, universe)
  if (includeLocalSamples) for (const universe of sampleUniverses) worlds.set(universe.id, universe)
  return [...worlds.values()]
}

function useRemotePublicUniverses(enabled: boolean) {
  const [universes, setUniverses] = useState<UniverseDocument[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!enabled) return
    let active = true
    void fetchPublicUniverses()
      .then((items) => { if (active) setUniverses(items) })
      .catch((cause: unknown) => {
        if (!active) return
        console.error('Could not load public Learniverse universes.', cause)
        setError(cause instanceof Error ? cause.message : 'Public universes could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [enabled])
  return { universes, loading, error }
}

function ObjectCount({ universe }: { universe: UniverseDocument }) {
  const planets = universe.objects.filter((item) => item.type === 'planet').length
  const moons = universe.objects.filter((item) => item.type === 'moon').length
  return <>{planets} planets · {moons} moons</>
}

function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty-world-state">
      <span>{icon}</span>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  )
}

export function CommunityPage({ view }: { view: 'explore' | 'community' }) {
  const { store, toggleBookmark, toggleLike, toggleFollow, cloudConfigured } = useUniverseStore()
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All worlds')
  const [sort, setSort] = useState<'featured' | 'popular' | 'newest' | 'updated'>('featured')
  const [remoteUniverses, setRemoteUniverses] = useState<UniverseDocument[]>([])
  const [remoteCreators, setRemoteCreators] = useState<CreatorProfile[]>([])
  const [communityLoading, setCommunityLoading] = useState(cloudConfigured)
  const [communityError, setCommunityError] = useState('')
  const reducedMotion = useReducedMotion()
  const publicUniverses = useMemo(
    () => PublicUniverseList(store.universes, remoteUniverses, !cloudConfigured),
    [cloudConfigured, remoteUniverses, store.universes],
  )
  const categories = ['All worlds', 'Art & Creativity', 'Technology', 'Science', 'Stories & Fiction', 'Personal Collections', 'Gaming Worlds', 'Business & Ideas', 'Nature & Space', 'Custom Worlds']
  const creatorsById = new Map<string, CreatorProfile>()
  for (const creator of cloudConfigured ? remoteCreators : sampleCreators) creatorsById.set(creator.id, creator)
  if (store.profile.publicProfile) creatorsById.set(store.profile.id, store.profile)
  const creators = [...creatorsById.values()]
  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    void Promise.all([fetchPublicUniverses(), fetchPublicCreators()])
      .then(([universes, profiles]) => {
        if (!active) return
        setRemoteUniverses(universes)
        setRemoteCreators(profiles)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Could not load public Learniverse discovery data.', error)
        setCommunityError(error instanceof Error ? error.message : 'Public discovery is temporarily unavailable.')
      })
      .finally(() => {
        if (active) setCommunityLoading(false)
      })
    return () => { active = false }
  }, [cloudConfigured])
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    const result = publicUniverses.filter((universe) => {
      const byCategory = category === 'All worlds' || universe.category.toLowerCase() === category.toLowerCase()
      const byText = !term || `${universe.name} ${universe.description} ${universe.ownerName} ${universe.category}`.toLowerCase().includes(term)
      return byCategory && byText
    })
    if (sort === 'popular') return result.sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0))
    if (sort === 'newest') return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (sort === 'updated') return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return result.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
  }, [category, publicUniverses, query, sort])

  if (view === 'community') {
    return (
      <div className="page-container community-page">
        <PageHeading eyebrow="THE PEOPLE BEHIND THE WORLDS" title="Find your kind of wonder." description="Meet the makers, follow the worlds they are building, and save the ones you want to return to." action={<Link className="button button-glass" to="/explore"><Compass size={15} /> Discover worlds</Link>} />
        <div className="community-feature">
          <div className="community-feature-copy">
            <div className="eyebrow"><span /> CREATOR CONSTELLATION</div>
            <h2>One multiverse.<br /><em>Infinite points of view.</em></h2>
            <p>Every world begins with a person noticing something worth keeping. Find the creators whose imagination feels like a new horizon.</p>
          </div>
          <div className="creator-orbit-art" aria-hidden="true"><i /><b /><span><Users size={24} /></span></div>
        </div>
        <section className="community-creator-section">
          <div className="section-heading compact-heading"><div><div className="eyebrow"><span className="eyebrow-index">01</span> CREATOR PROFILES</div><h2>People to explore with.</h2></div><Link className="text-arrow" to="/profile">Preview your profile <ArrowUpRight size={14} /></Link></div>
          <div className="creator-grid">
            {communityLoading && <p className="loading-inline" role="status">Loading public creators…</p>}
            {communityError && <p className="inline-error" role="alert">{communityError}</p>}
            {creators.map((creator) => {
              const isLocal = creator.id === store.profile.id
              const username = creator.username
              const count = publicUniverses.filter((universe) => universe.ownerId === creator.id).length
              return (
                <article className="creator-card" key={creator.id}>
                  <Link className="creator-card-top" to={`/creator/${username}`} aria-label={`View ${creator.name}'s profile`}>
                    <span className="creator-avatar-large" style={{ backgroundColor: creator.avatarColor }}>{creator.avatarUrl ? <CosmicImage src={creator.avatarUrl} alt={`${creator.name} profile`} className="creator-avatar-image" /> : creator.avatar || creator.name.slice(0, 1)}</span>
                    <span className="creator-orbit-decoration" />
                  </Link>
                  <div className="creator-card-body">
                    <Link to={`/creator/${username}`} className="creator-card-name">{creator.name}</Link>
                    <span className="creator-handle">@{username}</span>
                    <p>{creator.bio || 'Finding new ways to make an idea feel like a place.'}</p>
                    <div className="creator-card-footer"><span>{count} public {count === 1 ? 'universe' : 'universes'}</span>
                      {!isLocal && (cloudConfigured && !user
                        ? <Link className="follow-button" to="/login">Sign in to follow</Link>
                        : <button className={`follow-button${store.follows.includes(creator.id) ? ' is-following' : ''}`} type="button" onClick={() => toggleFollow(creator.id)}><UserPlus size={13} />{store.follows.includes(creator.id) ? 'Following' : 'Follow'}</button>)}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
        <section className="community-worlds-section">
          <div className="section-heading compact-heading"><div><div className="eyebrow"><span className="eyebrow-index">02</span> WORLDS IN YOUR ORBIT</div><h2>Popular this week.</h2></div><Link className="text-arrow" to="/explore">Explore everything <ArrowRight size={14} /></Link></div>
          <div className="world-grid">
            {[...publicUniverses].sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0)).slice(0, 3).map((universe) => (
              <UniverseCard key={universe.id} universe={universe} bookmarked={store.bookmarks.includes(universe.id)} liked={store.likes.includes(universe.id)} likeCount={(universe.likeCount ?? 0) + Number(store.likes.includes(universe.id))} onBookmark={() => toggleBookmark(universe.id)} onLike={() => toggleLike(universe.id)} />
            ))}
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="page-container explore-page">
      <section className="explore-banner">
        <div className="explore-banner-nebula" />
        <span className="explore-banner-orbit orbit-a" /><span className="explore-banner-orbit orbit-b" />
        <span className="explore-banner-star" /><span className="explore-banner-world" />
        <div className="explore-banner-copy">
          <div className="eyebrow"><span /> COMMUNITY MULTIVERSE · PUBLIC WORLDS ONLY</div>
          <h1>Enter a world<br /><em>you didn't make.</em></h1>
          <p>Explore the places other people have created. Save a universe that speaks to you or make something with a world of your own.</p>
        </div>
      </section>
      <div className="explore-toolbar">
        <label className="search-field"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search worlds, creators, ideas..." aria-label="Search public universes" />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={14} /></button>}</label>
        <label className="select-field"><span>ORDER BY</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="featured">Featured</option><option value="popular">Popular</option><option value="newest">Newest</option><option value="updated">Recently updated</option></select><ChevronDown size={13} /></label>
      </div>
      <div className="category-scroller" aria-label="Filter by universe category">
        {categories.map((item) => <button key={item} type="button" className={category === item ? 'is-selected' : ''} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      <div className="explore-results-heading"><span>{filtered.length} {filtered.length === 1 ? 'world' : 'worlds'} to discover</span><span>Private and unlisted universes never appear here.</span></div>
      {communityLoading && <p className="loading-inline" role="status">Charting public universes…</p>}
      {communityError && <p className="inline-error" role="alert">{communityError}</p>}
      {filtered.length ? (
        <motion.div className="world-grid" initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.3 }}>
          {filtered.map((universe) => (
            <UniverseCard key={universe.id} universe={universe} bookmarked={store.bookmarks.includes(universe.id)} liked={store.likes.includes(universe.id)} likeCount={(universe.likeCount ?? 0) + Number(store.likes.includes(universe.id))} onBookmark={() => toggleBookmark(universe.id)} onLike={() => toggleLike(universe.id)} />
          ))}
        </motion.div>
      ) : (
        <EmptyState icon={<Search size={21} />} title="No worlds on this frequency." action={<button className="button button-glass" type="button" onClick={() => { setQuery(''); setCategory('All worlds') }}>Reset filters</button>}>Try another phrase or choose a wider category.</EmptyState>
      )}
    </div>
  )
}

export function MyUniversesPage() {
  const { store, updateUniverse, deleteUniverse, duplicateUniverse, createCollection } = useUniverseStore()
  const [query, setQuery] = useState('')
  const [visibility, setVisibility] = useState('all')
  const [collectionId, setCollectionId] = useState('all')
  const [sort, setSort] = useState<'updated' | 'newest' | 'name'>('updated')
  const [renameId, setRenameId] = useState('')
  const [renameValue, setRenameValue] = useState('')
  const [newCollectionOpen, setNewCollectionOpen] = useState(false)
  const [collectionName, setCollectionName] = useState('')
  const [collectionDescription, setCollectionDescription] = useState('')

  const universes = useMemo(() => {
    const term = query.trim().toLowerCase()
    const result = store.universes.filter((universe) => {
      const textMatches = !term || `${universe.name} ${universe.description} ${universe.category}`.toLowerCase().includes(term)
      const visibilityMatches = visibility === 'all' || universe.visibility === visibility
      const collectionMatches = collectionId === 'all' || universe.collectionIds.includes(collectionId)
      return textMatches && visibilityMatches && collectionMatches
    })
    if (sort === 'name') return result.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'newest') return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [collectionId, query, sort, store.universes, visibility])

  const saveRename = (event: FormEvent<HTMLFormElement>, universeId: string) => {
    event.preventDefault()
    if (renameValue.trim()) updateUniverse(universeId, { name: renameValue.trim() })
    setRenameId('')
  }

  const saveCollection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    createCollection(collectionName, collectionDescription, '#90a9bc')
    setCollectionName('')
    setCollectionDescription('')
    setNewCollectionOpen(false)
  }

  return (
    <div className="page-container my-universes-page">
      <PageHeading eyebrow="YOUR PERSONAL MULTIVERSE" title="My Universes." description="A private atlas of worlds you are shaping. Drafts, unlisted links, and public creations all live here." action={<Link className="button button-primary" to="/create"><Plus size={15} /> Create a universe</Link>} />
      <div className="library-toolbar">
        <label className="search-field"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find one of your worlds..." aria-label="Search my universes" /></label>
        <label className="select-field"><span>VISIBILITY</span><select value={visibility} onChange={(event) => setVisibility(event.target.value)}><option value="all">All visibility</option><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select><ChevronDown size={13} /></label>
        <label className="select-field"><span>COLLECTION</span><select value={collectionId} onChange={(event) => setCollectionId(event.target.value)}><option value="all">All collections</option>{store.collections.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><ChevronDown size={13} /></label>
        <label className="select-field"><span>SORT</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">Recently modified</option><option value="newest">Newest created</option><option value="name">Name</option></select><ChevronDown size={13} /></label>
      </div>
      <div className="collection-bar"><div><Orbit size={14} /><span>Collections</span>{store.collections.map((item) => <button key={item.id} type="button" className={collectionId === item.id ? 'is-current' : ''} onClick={() => setCollectionId(collectionId === item.id ? 'all' : item.id)}>{item.name}</button>)}</div><button className="subtle-action" type="button" onClick={() => setNewCollectionOpen((open) => !open)}><Plus size={13} /> New collection</button></div>
      {newCollectionOpen && <form className="inline-create-form" onSubmit={saveCollection}><input required minLength={2} value={collectionName} onChange={(event) => setCollectionName(event.target.value)} placeholder="Collection name" aria-label="Collection name" /><input value={collectionDescription} onChange={(event) => setCollectionDescription(event.target.value)} placeholder="A short description (optional)" aria-label="Collection description" /><button className="button button-primary" type="submit">Save collection</button></form>}
      <div className="universe-library-count"><span>{universes.length} {universes.length === 1 ? 'universe' : 'universes'}</span><span>Only you can see your private creations.</span></div>
      {universes.length ? (
        <div className="owned-universe-list">
          {universes.map((universe) => (
            <article className="owned-universe-row" key={universe.id}>
              <Link to={`/universe/${universe.id}`} className="owned-universe-art" style={{ '--world-color': universeThemes.find((theme) => theme.id === universe.themeId)?.color ?? '#9eb6cc' } as CSSProperties}>
                <span className="owned-orb" /><span className="owned-orbit" /><small>{universe.category}</small>
              </Link>
              <div className="owned-universe-details">
                {renameId === universe.id ? (
                  <form className="rename-form" onSubmit={(event) => saveRename(event, universe.id)}><input autoFocus aria-label="New universe name" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} /><button type="submit" className="icon-action" aria-label="Save name"><Check size={15} /></button><button type="button" className="icon-action" aria-label="Cancel rename" onClick={() => setRenameId('')}><X size={15} /></button></form>
                ) : <h2>{universe.name}</h2>}
                <p>{universe.description || 'A new world, still taking shape.'}</p>
                <div className="owned-meta"><span><ObjectCount universe={universe} /></span><span>Updated {new Date(universe.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span className={`privacy-pill privacy-${universe.visibility}`}>{universe.visibility === 'private' ? <LockKeyhole size={11} /> : universe.visibility === 'unlisted' ? <EyeOff size={11} /> : <Eye size={11} />}{universe.visibility}</span></div>
                <div className="owned-collection-select"><span>IN COLLECTIONS</span>{store.collections.map((collection) => <label key={collection.id}><input type="checkbox" checked={universe.collectionIds.includes(collection.id)} onChange={(event) => updateUniverse(universe.id, { collectionIds: event.target.checked ? [...universe.collectionIds, collection.id] : universe.collectionIds.filter((id) => id !== collection.id) })} />{collection.name}</label>)}</div>
              </div>
              <div className="owned-actions">
                <Link className="button button-glass" to={`/universe/${universe.id}`}>Enter world <ArrowUpRight size={14} /></Link>
                <Link className="subtle-action" to={`/universe/${universe.id}/edit`}><Settings2 size={13} /> Edit</Link>
                <button className="subtle-action" type="button" onClick={() => { setRenameId(universe.id); setRenameValue(universe.name) }}>Rename</button>
                <button className="subtle-action" type="button" onClick={() => duplicateUniverse(universe.id)}><Copy size={13} /> Duplicate</button>
                <label className="privacy-select"><span>VISIBILITY</span><select aria-label={`Set visibility for ${universe.name}`} value={universe.visibility} onChange={(event) => updateUniverse(universe.id, { visibility: event.target.value as Visibility })}><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select><ChevronDown size={12} /></label>
                <button className="subtle-action danger-action" type="button" onClick={() => { if (window.confirm(`Delete “${universe.name}” and its celestial objects? This cannot be undone.`)) deleteUniverse(universe.id) }}><Trash2 size={13} /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      ) : store.universes.length ? (
        <EmptyState icon={<Search size={21} />} title="No universe in this collection." action={<button className="button button-glass" type="button" onClick={() => { setQuery(''); setVisibility('all'); setCollectionId('all') }}>Clear filters</button>}>Try another search or choose a different collection.</EmptyState>
      ) : (
        <EmptyState icon={<Orbit size={24} />} title="Your multiverse is still quiet." action={<Link className="button button-primary" to="/create"><Plus size={15} /> Create your first universe</Link>}>Start with a name, a feeling, or one idea you want to give its own world.</EmptyState>
      )}
    </div>
  )
}

export function CreateUniversePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const guided = searchParams.get('guided') === '1'
  const { createUniverse, updateUniverse, cloudConfigured } = useUniverseStore()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Personal Collections')
  const [themeId, setThemeId] = useState<string>(universeThemes[0].id)
  const [coverImage, setCoverImage] = useState('')
  const [fileError, setFileError] = useState('')

  const chooseCover = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 1_500_000) {
      setFileError('Choose an image under 1.5 MB. It will be saved only in this browser.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImage(reader.result)
        setFileError('')
      } else {
        setFileError('This image could not be read. Try another file.')
      }
    }
    reader.onerror = () => setFileError('This image could not be read. Try another file.')
    reader.readAsDataURL(file)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const id = createUniverse(name.trim(), description.trim(), category, themeId)
    if (coverImage) updateUniverse(id, { coverImage })
    navigate(`/universe/${id}/edit${guided ? '?guided=1&step=0' : ''}`)
  }

  return (
    <div className="page-container create-universe-page">
      <Link to="/my-universes" className="back-link"><ArrowLeft size={14} /> My Universes</Link>
      {guided && <div className="guided-create-banner"><span className="guide-step-number">01</span><div><strong>Guided creation · Step 1 of 2</strong><p>Name your universe and give it an atmosphere. After it’s created, the editor will guide you through planets, customization, and privacy.</p></div><Link to="/onboarding?step=1">Exit tutorial <ArrowUpRight size={13} /></Link></div>}
      <div className="create-layout">
        <div className="create-intro">
          <div className="eyebrow"><span /> FIRST LIGHT · UNIVERSE SETUP</div>
          <h1>Give an idea<br />its own <em>sky.</em></h1>
          <p>Start with the feeling of a place. You can shape its planets, moons, and details in the creator next.</p>
          <div className="create-planet-preview" style={{ '--world-color': universeThemes.find((theme) => theme.id === themeId)?.color } as CSSProperties}>
            {coverImage && <CosmicImage src={coverImage} alt="Selected universe cover" className="create-cover-image" />}
            <span className="create-preview-orbit orbit-one" /><span className="create-preview-orbit orbit-two" />
            <span className="create-preview-sun" /><span className="create-preview-planet" />
            <span className="create-preview-label">{name.trim() || 'YOUR NEW WORLD'}</span>
          </div>
        </div>
        <form className="cosmic-form create-form" onSubmit={submit}>
          <div className="form-section-kicker">01 / IDENTITY</div>
          <label>Universe name<input required minLength={2} maxLength={54} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. The Oceanic Frontier" /></label>
          <label>What is this universe about?<textarea rows={3} maxLength={280} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A living atlas of the ideas you want to explore..." /></label>
          <label>Choose a universe category<select value={category} onChange={(event) => setCategory(event.target.value)}>{['Art & Creativity', 'Technology', 'Science', 'Stories & Fiction', 'Personal Collections', 'Gaming Worlds', 'Business & Ideas', 'Nature & Space', 'Custom Worlds'].map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={13} /></label>
          <div className="form-section-kicker">02 / ATMOSPHERE</div>
          <fieldset className="theme-picker"><legend>Choose a visual identity</legend><div className="theme-options">{universeThemes.map((theme) => <button type="button" key={theme.id} className={`theme-option${theme.id === themeId ? ' is-selected' : ''}`} style={{ '--theme-color': theme.color, '--theme-bg': theme.background } as CSSProperties} aria-pressed={theme.id === themeId} onClick={() => setThemeId(theme.id)}><span><i /></span><strong>{theme.name}</strong></button>)}</div></fieldset>
          <label className="file-picker">Universe cover image <span>Optional · {cloudConfigured ? 'Private cloud storage' : 'Stored only on this device'}</span><input type="file" accept="image/*" onChange={(event) => chooseCover(event.target.files?.[0])} /></label>
          {fileError && <p className="inline-error" role="alert">{fileError}</p>}
          <div className="local-storage-note"><Shield size={15} /><span>{cloudConfigured ? 'Private by default. Your universe will sync to your authenticated Supabase account.' : 'Private by default. Your universe is saved in this browser; no cloud account or backend is connected.'}</span></div>
          <button className="button button-primary button-wide" type="submit">Create universe <ArrowRight size={15} /></button>
        </form>
      </div>
    </div>
  )
}

export function UniverseDetailPage() {
  const { universeId = '' } = useParams()
  const navigate = useNavigate()
  const { store, recordUniverseVisit, toggleBookmark, toggleLike, duplicateUniverse, cloudConfigured } = useUniverseStore()
  const { user } = useAuth()
  const [selectedId, setSelectedId] = useState('')
  const [shareMessage, setShareMessage] = useState('')
  const remoteWorlds = useRemotePublicUniverses(cloudConfigured)
  const universe = store.universes.find((item) => item.id === universeId)
    ?? remoteWorlds.universes.find((item) => item.id === universeId)
    ?? (!cloudConfigured ? sampleUniverses.find((item) => item.id === universeId) : undefined)
  const reducedMotion = useReducedMotion()
  const owner = Boolean(universe && universe.ownerId === store.profile.id)
  const publicWorld = Boolean(universe?.visibility === 'public')
  const canView = Boolean(universe && canViewUniverse(universe, store.profile))
  const selected = universe?.objects.find((item) => item.id === selectedId) ?? universe?.objects.find((item) => item.type === 'star') ?? universe?.objects[0]
  const selectedChildren = universe?.objects.filter((item) => item.parentId === selected?.id) ?? []
  const attachedEntries = store.library.filter((entry) => entry.objectId === selected?.id)

  useEffect(() => {
    if (universe && canViewUniverse(universe, store.profile)) recordUniverseVisit(universe.id)
  }, [universe, store.profile, recordUniverseVisit])

  const share = async (regenerate = false) => {
    if (!universe) return
    if (regenerate && !window.confirm('Regenerate this link? The current link will stop working.')) return
    try {
      const sharePath = universe.visibility === 'unlisted' && cloudConfigured
        ? `/share/${encodeURIComponent(regenerate
          ? await regenerateUniverseShareToken(universe.id)
          : await getOrCreateUniverseShareToken(universe.id))}`
        : `/universe/${universe.id}`
      const url = new URL(sharePath, window.location.origin).toString()
      let copied = false
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url)
          copied = true
        }
      } catch {
        copied = false
      }
      if (!copied && window.prompt('Copy this universe link', url) === null) {
        throw new Error('Share link copy cancelled.')
      }
      setShareMessage(regenerate
        ? 'A new direct link was created and copied. The previous link no longer works.'
        : cloudConfigured
          ? 'A direct link to this universe was copied.'
          : 'Universe URL copied. This browser-local demo link only works where its local data exists.')
    } catch {
      setShareMessage('Could not create or copy the link. Try again.')
    }
  }

  if (!universe && remoteWorlds.loading) return <div className="page-container auth-loading-state" role="status">Locating this public universe…</div>
  if (!universe && remoteWorlds.error) return <div className="page-container auth-loading-state" role="alert">{remoteWorlds.error}</div>
  if (!universe) return <NotFoundPage />
  if (!canView) return <PrivateWorldPage />
  const ownerName = universe.ownerName
  const creatorUsername = universe.ownerUsername
    ?? sampleCreators.find((creator) => creator.id === universe.ownerId)?.username
    ?? (owner ? store.profile.username : undefined)
  const likeCount = (universe.likeCount ?? 0) + Number(store.likes.includes(universe.id))

  return (
    <div className="universe-explorer-page">
      <section className="universe-explorer-top">
        <div className="universe-explorer-intro">
          <Link to="/explore" className="back-link"><ArrowLeft size={14} /> Multiverse</Link>
          <div className="eyebrow"><span /> {universe.category} · {universe.visibility.toUpperCase()}</div>
          <h1>{universe.name}</h1>
          <p>{universe.description || 'A new universe, ready to hold a thousand stories.'}</p>
          {universe.remixFrom && <p className="remix-credit"><Sparkles size={13} /> Remixed from <strong>{universe.remixFrom.name}</strong> by {universe.remixFrom.creator}</p>}
          <div className="universe-byline">{creatorUsername ? <Link to={`/creator/${creatorUsername}`}><span className="mini-avatar" style={{ backgroundColor: universeThemes.find((theme) => theme.id === universe.themeId)?.color }}>{ownerName.slice(0, 1)}</span>{ownerName}</Link> : <span><span className="mini-avatar" style={{ backgroundColor: universeThemes.find((theme) => theme.id === universe.themeId)?.color }}>{ownerName.slice(0, 1)}</span>{ownerName}</span>}<span><ObjectCount universe={universe} /></span></div>
          <div className="universe-actions">
            {owner && <Link className="button button-glass" to={`/universe/${universe.id}/edit`}><Settings2 size={14} /> Edit universe</Link>}
            <button type="button" className={`icon-action${store.likes.includes(universe.id) ? ' is-active' : ''}`} aria-pressed={store.likes.includes(universe.id)} disabled={cloudConfigured && !user} onClick={() => toggleLike(universe.id)}><Heart size={15} fill={store.likes.includes(universe.id) ? 'currentColor' : 'none'} /> {likeCount}</button>
            <button type="button" className={`icon-action${store.bookmarks.includes(universe.id) ? ' is-active' : ''}`} aria-pressed={store.bookmarks.includes(universe.id)} disabled={cloudConfigured && !user} onClick={() => toggleBookmark(universe.id)}><Bookmark size={15} fill={store.bookmarks.includes(universe.id) ? 'currentColor' : 'none'} /> {store.bookmarks.includes(universe.id) ? 'Saved' : 'Save'}</button>
            {cloudConfigured && !user && <Link className="text-arrow" to="/login">Sign in to like or bookmark this world <ArrowUpRight size={13} /></Link>}
            {universe.visibility !== 'private' && <button type="button" className="icon-action" onClick={() => void share()}><Share2 size={15} /> Share</button>}
            {owner && cloudConfigured && user && universe.visibility === 'unlisted' && <button type="button" className="icon-action" onClick={() => void share(true)}><RefreshCw size={15} /> Regenerate link</button>}
            {publicWorld && universe.allowRemix && !owner && <button type="button" className="icon-action remix-action" onClick={() => { const id = duplicateUniverse(universe.id, true); navigate(`/universe/${id}/edit`) }}><WandSparkles size={15} /> Remix</button>}
          </div>
          {shareMessage && <p className="share-feedback" role="status">{shareMessage}</p>}
          {universe.visibility === 'unlisted' && <p className="privacy-explainer"><EyeOff size={13} /> Unlisted: accessible only through its direct share link, never listed in Explore.</p>}
          {universe.visibility === 'private' && owner && <p className="privacy-explainer"><LockKeyhole size={13} /> Private: only you can view this universe.</p>}
        </div>
        <div className="universe-scene-stage" style={{ '--scene-background': universe.backgroundColor } as CSSProperties}>
          <UniverseCanvas universe={universe} selectedObjectId={selected?.id} onSelect={setSelectedId} reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)} className="detail-universe-canvas" />
          <div className="scene-instruction"><span /> DRAG TO ORBIT · SCROLL TO ZOOM · SELECT AN OBJECT</div>
          <div className="scene-coordinate">LOCAL STAR MAP / {universe.id.slice(0, 12).toUpperCase()}</div>
        </div>
      </section>
      <section className="object-inspector-section">
        <div className="object-hierarchy">
          <div className="subsection-title"><span>OBJECT HIERARCHY</span><span>{universe.objects.length} objects</span></div>
          <div className="hierarchy-tree">
            {universe.objects.map((item) => (
              <button type="button" key={item.id} className={`hierarchy-item hierarchy-${item.type}${selected?.id === item.id ? ' is-selected' : ''}`} style={{ '--depth': objectDepth(universe.objects, item) } as CSSProperties} onClick={() => setSelectedId(item.id)}>
                <span className={`object-type-glyph glyph-${item.type}`} />
                <span className="hierarchy-object-name">{item.name}</span>
                <span className="object-type-name">{item.type}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="object-detail-panel">
          {selected ? (
            <>
              <div className="subsection-title"><span>OBJECT SIGNAL</span><span>{selected.type.toUpperCase()}</span></div>
              <div className="object-detail-heading"><span className={`object-type-glyph glyph-${selected.type}`} style={{ '--object-color': selected.color } as CSSProperties} /><div><h2>{selected.name}</h2><span>{selected.description || 'A celestial object in this universe.'}</span></div></div>
              <p>{selected.notes || 'No notes attached yet.'}</p>
              <div className="object-tag-row">{selected.tags.length ? selected.tags.map((tag) => <span key={tag}>#{tag}</span>) : <span className="muted-copy">No tags</span>}</div>
              <div className="object-detail-footer">
                <span>{attachedEntries.length} saved {attachedEntries.length === 1 ? 'item' : 'items'}</span>
                {owner && <Link to={`/planet/${selected.id}`}>Open details <ArrowUpRight size={13} /></Link>}
                {owner && <Link to={`/library?objectId=${encodeURIComponent(selected.id)}`}>Add to library <Plus size={13} /></Link>}
              </div>
              {selectedChildren.length > 0 && <div className="object-children"><span>IN THIS ORBIT</span>{selectedChildren.map((child) => <button key={child.id} type="button" onClick={() => setSelectedId(child.id)}><span className={`object-type-glyph glyph-${child.type}`} />{child.name}<ArrowUpRight size={12} /></button>)}</div>}
            </>
          ) : <p>Select any celestial body to see its signal.</p>}
        </div>
      </section>
      <section className="universe-object-footer">
        <div><span className="eyebrow"><span /> KEEP EXPLORING</span><h2>Every world has<br /><em>a story inside it.</em></h2></div>
        <div className="object-quick-list">{universe.objects.filter((item) => item.type === 'planet').map((item) => <button key={item.id} type="button" onClick={() => setSelectedId(item.id)} className={selected?.id === item.id ? 'is-current' : ''}><span className="mini-planet" style={{ '--object-color': item.color } as CSSProperties} /><span><strong>{item.name}</strong><small>{item.description}</small></span><ArrowUpRight size={14} /></button>)}</div>
      </section>
    </div>
  )
}

export function SharedUniverseRoute() {
  const { shareToken = '' } = useParams()
  return <SharedUniversePage key={shareToken} />
}

function SharedUniversePage() {
  const { shareToken = '' } = useParams()
  const reducedMotion = useReducedMotion()
  const { store } = useUniverseStore()
  const [shareResult, setShareResult] = useState<{ universe: UniverseDocument | null; error: string; loading: boolean }>({ universe: null, error: '', loading: true })
  const [selectedId, setSelectedId] = useState('')
  const { loading, error, universe } = shareResult

  useEffect(() => {
    let active = true
    void fetchUnlistedUniverse(shareToken)
      .then((world) => {
        if (active) setShareResult({ universe: world, error: '', loading: false })
      })
      .catch(() => {
        if (!active) return
        setShareResult({
          universe: null,
          error: 'This shared universe could not be loaded.',
          loading: false,
        })
      })
    return () => { active = false }
  }, [shareToken])

  if (loading) return <div className="page-container auth-loading-state" role="status">Opening the shared universe…</div>
  if (error) return <div className="page-container auth-loading-state" role="alert">{error}</div>
  if (!universe) return <NotFoundPage />
  const selected = universe.objects.find((object) => object.id === selectedId) ?? universe.objects.find((object) => object.type === 'star') ?? universe.objects[0]

  return (
    <div className="page-container shared-universe-page">
      <Link to="/explore" className="back-link"><ArrowLeft size={14} /> Explore public worlds</Link>
      <div className="eyebrow"><span /> UNLISTED UNIVERSE · DIRECT LINK</div>
      <h1>{universe.name}</h1>
      <p className="shared-universe-byline">Created by {universe.ownerName} · {universe.category}</p>
      <p>{universe.description}</p>
      <div className="universe-scene-stage" style={{ '--scene-background': universe.backgroundColor } as CSSProperties}>
        <UniverseCanvas universe={universe} selectedObjectId={selected?.id} onSelect={setSelectedId} reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)} className="detail-universe-canvas" />
      </div>
      <section className="object-inspector-section">
        <div className="object-hierarchy">
          <div className="subsection-title"><span>CELESTIAL OBJECTS</span><span>{universe.objects.length}</span></div>
          <div className="hierarchy-tree">{universe.objects.map((object) => <button key={object.id} type="button" className={`hierarchy-item hierarchy-${object.type}${selected?.id === object.id ? ' is-selected' : ''}`} onClick={() => setSelectedId(object.id)}><span className={`object-type-glyph glyph-${object.type}`} /><span className="hierarchy-object-name">{object.name}</span><span className="object-type-name">{object.type}</span></button>)}</div>
        </div>
        <div className="object-detail-panel">
          {selected ? <><div className="subsection-title"><span>OBJECT SIGNAL</span><span>{selected.type.toUpperCase()}</span></div><div className="object-detail-heading"><span className={`object-type-glyph glyph-${selected.type}`} style={{ '--object-color': selected.color } as CSSProperties} /><div><h2>{selected.name}</h2><span>{selected.description || 'A celestial object in this universe.'}</span></div></div><p>{selected.notes || 'No notes attached.'}</p><div className="object-tag-row">{selected.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div></> : <p>This universe has no celestial objects yet.</p>}
        </div>
      </section>
    </div>
  )
}

function objectDepth(objects: CelestialObject[], item: CelestialObject) {
  if (!item.parentId) return 0
  const parent = objects.find((object) => object.id === item.parentId)
  return parent?.parentId ? 2 : 1
}

function PrivateWorldPage() {
  return (
    <div className="page-container access-denied-page">
      <span className="locked-world-orb"><LockKeyhole size={24} /></span>
      <div className="eyebrow"><span /> PRIVATE COORDINATE</div>
      <h1>This universe is<br /><em>out of your orbit.</em></h1>
      <p>Only its creator can access this universe. Private universes are not shown in public discovery.</p>
      <Link className="button button-glass" to="/explore"><Compass size={14} /> Return to Explore</Link>
    </div>
  )
}

export function PlanetDetailPage() {
  const { planetId = '' } = useParams()
  const { store, cloudConfigured } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const remoteWorlds = useRemotePublicUniverses(cloudConfigured)
  const allUniverses = cloudConfigured ? [...store.universes, ...remoteWorlds.universes] : [...store.universes, ...sampleUniverses]
  const universe = allUniverses.find((item) => item.objects.some((object) => object.id === planetId))
  const object = universe?.objects.find((item) => item.id === planetId)
  const owner = universe?.ownerId === store.profile.id
  const related = universe?.objects.filter((item) => item.parentId === object?.id || item.parentId === object?.parentId && item.id !== object.id) ?? []
  const entries = store.library.filter((entry) => entry.objectId === planetId)

  if ((!universe || !object) && remoteWorlds.loading) return <div className="page-container auth-loading-state" role="status">Locating this public object…</div>
  if ((!universe || !object) && remoteWorlds.error) return <div className="page-container auth-loading-state" role="alert">{remoteWorlds.error}</div>
  if (!universe || !object) return <NotFoundPage />
  if (!canViewUniverse(universe, store.profile)) return <PrivateWorldPage />

  return (
    <div className="page-container object-page">
      <Link to={`/universe/${universe.id}`} className="back-link"><ArrowLeft size={14} /> Return to {universe.name}</Link>
      <section className="object-page-layout">
        <div className="object-page-visual" style={{ '--scene-background': universe.backgroundColor } as CSSProperties}>
          <UniverseCanvas universe={universe} selectedObjectId={object.id} reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)} className="object-detail-canvas" />
          <span className={`object-type-glyph glyph-${object.type}`} style={{ '--object-color': object.color } as CSSProperties} />
          <span className="object-coordinate">{object.type.toUpperCase()} / {object.id.slice(-8).toUpperCase()}</span>
        </div>
        <div className="object-page-copy">
          <div className="eyebrow"><span /> {universe.name.toUpperCase()} · {object.type.toUpperCase()}</div>
          <h1>{object.name}</h1>
          <p>{object.description || 'A celestial object in this universe, ready for a story of its own.'}</p>
          {object.notes && <div className="object-note-card"><span>FIELD NOTES</span><p>{object.notes}</p></div>}
          <div className="object-tag-row">{object.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
          {object.links.length > 0 && <div className="object-links">{object.links.map((link) => <a key={link} href={safeUrl(link)} target="_blank" rel="noreferrer"><ExternalLink size={13} />{link}<ArrowUpRight size={12} /></a>)}</div>}
          <div className="object-detail-actions">{owner && <Link className="button button-primary" to={`/universe/${universe.id}/edit?objectId=${encodeURIComponent(object.id)}`}><Settings2 size={14} /> Edit object</Link>}<Link className="button button-glass" to={`/library?objectId=${encodeURIComponent(object.id)}`}><Plus size={14} /> Attach a library item</Link></div>
          <div className="object-parent-context"><span>PART OF</span><Link to={`/universe/${universe.id}`}>{universe.name} <ArrowUpRight size={13} /></Link></div>
        </div>
      </section>
      <section className="attached-content-section">
        <div className="section-heading compact-heading"><div><div className="eyebrow"><span className="eyebrow-index">01</span> STORED WITH THIS {object.type.toUpperCase()}</div><h2>Notes, memories, and more.</h2></div><Link className="text-arrow" to={`/library?objectId=${encodeURIComponent(object.id)}`}>Open Cosmic Library <ArrowRight size={14} /></Link></div>
        {entries.length ? <div className="attached-entry-list">{entries.map((entry) => <article key={entry.id}><span className="entry-type-icon"><Sparkles size={15} /></span><div><span>{entry.kind.toUpperCase()} · {entry.category}</span><h3>{entry.title}</h3><p>{entry.description || entry.content}</p></div><Link to="/library" aria-label={`Open ${entry.title} in Cosmic Library`}><ArrowUpRight size={15} /></Link></article>)}</div> : <EmptyState icon={<Orbit size={21} />} title="This orbit is ready for its first note." action={owner ? <Link className="button button-glass" to={`/library?objectId=${encodeURIComponent(object.id)}`}><Plus size={14} /> Add to library</Link> : undefined}>Attach a project, memory, image, or idea to keep it close.</EmptyState>}
      </section>
      {related.length > 0 && <section className="related-object-section"><div className="eyebrow"><span className="eyebrow-index">02</span> NEARBY OBJECTS</div><div className="related-object-list">{related.map((item) => <Link key={item.id} to={`/planet/${item.id}`}><span className={`object-type-glyph glyph-${item.type}`} style={{ '--object-color': item.color } as CSSProperties} /><span><strong>{item.name}</strong><small>{item.type} · {item.description}</small></span><ArrowUpRight size={14} /></Link>)}</div></section>}
    </div>
  )
}

function safeUrl(link: string) {
  try {
    const url = new URL(link)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '#'
  } catch {
    return '#'
  }
}

export function BookmarksPage() {
  const { store, toggleBookmark, toggleLike, cloudConfigured } = useUniverseStore()
  const remoteWorlds = useRemotePublicUniverses(cloudConfigured)
  const availableWorlds = cloudConfigured ? [...store.universes, ...remoteWorlds.universes] : [...store.universes, ...sampleUniverses]
  const saved = availableWorlds.filter((item, index, list) => store.bookmarks.includes(item.id) && list.findIndex((other) => other.id === item.id) === index)
  return (
    <div className="page-container bookmarks-page">
      <PageHeading eyebrow="YOUR SAVED WORLDS" title="Bookmark the feeling." description={cloudConfigured ? 'A personal shelf of public worlds saved to your account.' : 'A personal shelf of universes you want to revisit. Bookmarks stay in this browser.'} />
      {remoteWorlds.loading && <p className="loading-inline" role="status">Loading your saved public worlds…</p>}
      {remoteWorlds.error && <p className="inline-error" role="alert">{remoteWorlds.error}</p>}
      {saved.length ? <div className="world-grid">{saved.map((universe) => <UniverseCard key={universe.id} universe={universe} bookmarked liked={store.likes.includes(universe.id)} likeCount={(universe.likeCount ?? 0) + Number(store.likes.includes(universe.id))} onBookmark={() => toggleBookmark(universe.id)} onLike={() => toggleLike(universe.id)} />)}</div> : <EmptyState icon={<Bookmark size={21} />} title="Your saved worlds will gather here." action={<Link className="button button-glass" to="/explore"><Compass size={14} /> Find a world</Link>}>Tap the bookmark on any public universe to keep it close.</EmptyState>}
    </div>
  )
}

export function CreatorProfilePage() {
  const { username = '' } = useParams()
  const { store, toggleFollow, toggleBookmark, toggleLike, cloudConfigured } = useUniverseStore()
  const { user } = useAuth()
  const remoteWorlds = useRemotePublicUniverses(cloudConfigured)
  const [creatorResult, setCreatorResult] = useState<{ username: string; creators: CreatorProfile[]; error: string }>({ username: '', creators: [], error: '' })
  const creatorLoading = cloudConfigured && creatorResult.username !== username
  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    void fetchPublicCreators()
      .then((creators) => { if (active) setCreatorResult({ username, creators, error: '' }) })
      .catch((cause: unknown) => {
        if (!active) return
        console.error('Could not load the public creator profile.', cause)
        setCreatorResult({
          username,
          creators: [],
          error: cause instanceof Error ? cause.message : 'This creator profile could not be loaded.',
        })
      })
    return () => { active = false }
  }, [cloudConfigured, username])
  const creator: CreatorProfile | undefined = username === store.profile.username
    ? store.profile
    : cloudConfigured
      ? creatorResult.creators.find((item) => item.username === username)
      : sampleCreators.find((item) => item.username === username)
  if (!creator && (creatorLoading || remoteWorlds.loading)) return <div className="page-container auth-loading-state" role="status">Locating this creator…</div>
  if (!creator && creatorResult.username === username && creatorResult.error) return <div className="page-container auth-loading-state" role="alert">{creatorResult.error}</div>
  if (!creator || (!creator.publicProfile && creator.id !== store.profile.id)) return <NotFoundPage />
  const availableWorlds = cloudConfigured
    ? [...store.universes.filter((item) => item.visibility === 'public'), ...remoteWorlds.universes]
    : [...store.universes.filter((item) => item.visibility === 'public'), ...sampleUniverses]
  const worlds = availableWorlds.filter((item, index, list) => item.ownerId === creator.id && list.findIndex((other) => other.id === item.id) === index)
  const isLocal = creator.id === store.profile.id

  return (
    <div className="page-container creator-profile-page">
      <Link className="back-link" to="/community"><ArrowLeft size={14} /> Creator constellation</Link>
      <section className="creator-profile-hero">
        <div className="creator-profile-nebula" />
        <span className="creator-avatar-large" style={{ backgroundColor: creator.avatarColor }}>{creator.avatarUrl ? <CosmicImage src={creator.avatarUrl} alt={`${creator.name} profile`} className="creator-avatar-image" /> : creator.avatar || creator.name.slice(0, 1)}</span>
        <div><div className="eyebrow"><span /> CREATOR PROFILE {isLocal ? '· YOUR PUBLIC PREVIEW' : ''}</div><h1>{creator.name}</h1><span className="creator-handle">@{creator.username}</span><p>{creator.bio || 'Finding new ways to make an idea feel like a place.'}</p></div>
        {!isLocal && (cloudConfigured && !user
          ? <Link className="button button-glass" to="/login">Sign in to follow</Link>
          : <button className={`button ${store.follows.includes(creator.id) ? 'button-glass' : 'button-primary'}`} type="button" onClick={() => toggleFollow(creator.id)}><UserPlus size={14} />{store.follows.includes(creator.id) ? 'Following' : 'Follow creator'}</button>)}
        <div className="creator-profile-count"><strong>{worlds.length}</strong><span>PUBLIC WORLDS</span></div>
      </section>
      <div className="section-heading compact-heading"><div><div className="eyebrow"><span className="eyebrow-index">01</span> WORLDS BY {creator.name.toUpperCase()}</div><h2>Made to be wandered.</h2></div></div>
      {worlds.length ? <div className="world-grid">{worlds.map((universe) => <UniverseCard key={universe.id} universe={universe} bookmarked={store.bookmarks.includes(universe.id)} liked={store.likes.includes(universe.id)} likeCount={(universe.likeCount ?? 0) + Number(store.likes.includes(universe.id))} onBookmark={() => toggleBookmark(universe.id)} onLike={() => toggleLike(universe.id)} />)}</div> : <EmptyState icon={<Orbit size={21} />} title="No public worlds yet.">This creator has not shared a public universe.</EmptyState>}
    </div>
  )
}

export function ProfilePage() {
  const { store, updateProfile, cloudConfigured } = useUniverseStore()
  const [name, setName] = useState(store.profile.name)
  const [username, setUsername] = useState(store.profile.username)
  const [bio, setBio] = useState(store.profile.bio)
  const [saved, setSaved] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const owned = store.universes.length
  const publicCount = store.universes.filter((universe) => universe.visibility === 'public').length
  const avatars = ['CE', '✦', '☾', '✧', '◎']

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    updateProfile({ name: name.trim(), username: username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ''), bio: bio.trim() })
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2500)
  }

  const chooseAvatar = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 1_500_000) {
      setAvatarError('Choose an image under 1.5 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setAvatarError('This image could not be read. Try a different file.')
        return
      }
      updateProfile({ avatarImageData: reader.result, avatarPath: undefined, avatarUrl: '' })
      setAvatarError('')
    }
    reader.onerror = () => setAvatarError('This image could not be read. Try a different file.')
    reader.readAsDataURL(file)
  }

  return (
    <div className="page-container profile-page">
      <PageHeading eyebrow="YOUR CREATOR IDENTITY" title="A name in the stars." description={cloudConfigured ? 'Customize the public creator profile connected to your account.' : 'This is your local demo profile. Customize how you appear when you share a public universe.'} action={<Link className="button button-glass" to={`/creator/${store.profile.username}`}><Eye size={14} /> Preview public profile</Link>} />
      <div className="profile-layout">
        <form className="cosmic-form profile-form" onSubmit={saveProfile}>
          <div className="profile-avatar-preview" style={{ backgroundColor: store.profile.avatarColor }}>{(store.profile.avatarUrl || store.profile.avatarImageData) ? <><CosmicImage src={store.profile.avatarUrl || store.profile.avatarImageData || ''} alt={`${store.profile.name} avatar`} /><button type="button" className="icon-action" onClick={() => updateProfile({ avatarImageData: '', avatarPath: undefined, avatarUrl: '' })} aria-label="Remove profile image"><Trash2 size={12} /></button></> : store.profile.avatar || store.profile.name.slice(0, 1)}</div>
          <fieldset className="avatar-picker"><legend>Choose an avatar mark</legend><div>{avatars.map((avatar, index) => <button key={avatar} type="button" className={store.profile.avatar === avatar ? 'is-selected' : ''} style={{ '--avatar-tone': ['#9e91b4', '#b48f78', '#91a5b4', '#a7b49b', '#c4a47f'][index] } as CSSProperties} aria-pressed={store.profile.avatar === avatar} onClick={() => updateProfile({ avatar, avatarColor: ['#9e91b4', '#b48f78', '#91a5b4', '#a7b49b', '#c4a47f'][index] })}>{avatar}</button>)}</div></fieldset>
          <label>Profile image <span>Optional · maximum 1.5 MB</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={(event) => chooseAvatar(event.target.files?.[0])} /></label>
          {avatarError && <p className="inline-error" role="alert">{avatarError}</p>}
          <label>Display name<input required minLength={2} maxLength={40} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Creator handle<input required minLength={2} maxLength={24} pattern="[A-Za-z0-9_-]+" value={username} onChange={(event) => setUsername(event.target.value)} /><span>Letters, numbers, underscores, and hyphens.</span></label>
          <label>Short creator bio<textarea rows={4} maxLength={220} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="What are you imagining lately?" /></label>
          <div className="profile-privacy-row"><span><strong>Public creator profile</strong><small>Show your name and universes marked public on your creator page.</small></span><input type="checkbox" checked={store.profile.publicProfile} onChange={(event) => updateProfile({ publicProfile: event.target.checked })} aria-label="Public creator profile" /></div>
          <button className="button button-primary" type="submit">{saved ? <CheckCircle2 size={14} /> : <Check size={14} />}{saved ? 'Profile saved' : 'Save profile'}</button>
        </form>
        <aside className="profile-overview">
          <div className="profile-overview-art"><span className="profile-orbit" /><span className="profile-world" /></div>
          <div className="eyebrow"><span /> {cloudConfigured ? 'ACCOUNT CREATOR RECORD' : 'LOCAL CREATOR RECORD'}</div><h2>{store.profile.name}</h2><span>@{store.profile.username}</span><p>{cloudConfigured ? 'Your public profile and universe visibility are synchronized with your Supabase account.' : 'Your creations are saved only in this browser. Configure Supabase to enable accounts, cloud profiles, and media storage.'}</p>
          <div className="profile-metrics"><span><strong>{owned}</strong>Universes</span><span><strong>{publicCount}</strong>Public</span><span><strong>{store.bookmarks.length}</strong>Saved</span></div>
          <Link to="/my-universes" className="text-arrow">Manage my universes <ArrowRight size={13} /></Link>
        </aside>
      </div>
    </div>
  )
}

export function SettingsPage() {
  const { store, updatePreferences, updateProfile, cloudConfigured } = useUniverseStore()
  const [notice, setNotice] = useState('')
  const exportData = () => {
    const blob = new Blob([serializeWorkspaceBackup(store)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'learniverse-backup.json'
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice('A JSON backup of your current Learniverse workspace was downloaded.')
  }

  return (
    <div className="page-container settings-page">
      <PageHeading eyebrow={cloudConfigured ? 'ACCOUNT & PRIVACY' : 'LOCAL ACCOUNT & PRIVACY'} title="Your settings." description={cloudConfigured ? 'Control your creation defaults and profile privacy. Workspace changes sync to your Supabase account.' : 'Control how your worlds look and what can be discovered. These preferences stay on this device.'} />
      <section className="settings-card">
        <div className="settings-title"><span><Shield size={16} /></span><div><h2>Creation defaults</h2><p>New universes begin with these choices. You can change them at any time.</p></div></div>
        <label className="setting-row"><span><strong>Default visibility</strong><small>Private keeps a universe out of discovery. Unlisted needs its exact link. Public worlds appear in Explore.</small></span><select value={store.preferences.defaultVisibility} onChange={(event) => updatePreferences({ defaultVisibility: event.target.value as Visibility })}><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select></label>
        <label className="setting-row"><span><strong>Reduced motion</strong><small>Reduce automatic scene movement and interface transitions.</small></span><input type="checkbox" checked={store.preferences.reducedMotion} onChange={(event) => updatePreferences({ reducedMotion: event.target.checked })} aria-label="Reduced motion" /></label>
      </section>
      <section className="settings-card settings-guide-card">
        <div className="settings-title"><span><Compass size={16} /></span><div><h2>Guidance & support</h2><p>Return to the product walkthrough, field guide, or help topics whenever you need them.</p></div></div>
        <div className="settings-actions">
          <Link className="button button-glass" to="/onboarding"><Sparkles size={14} /> Replay onboarding</Link>
          <Link className="button button-glass" to="/how-to-use"><BookOpen size={14} /> How to Use</Link>
          <Link className="button button-glass" to="/help"><CircleHelp size={14} /> Help Center</Link>
        </div>
      </section>
      <section className="settings-card">
        <div className="settings-title"><span><Eye size={16} /></span><div><h2>Profile visibility</h2><p>Public profiles show only universes explicitly marked public.</p></div></div>
        <label className="setting-row"><span><strong>Discoverable creator profile</strong><small>Your profile appears in the community creator directory.</small></span><input type="checkbox" checked={store.profile.publicProfile} onChange={(event) => updateProfile({ publicProfile: event.target.checked })} aria-label="Discoverable creator profile" /></label>
      </section>
      <section className="settings-card">
        <div className="settings-title"><span><Copy size={16} /></span><div><h2>Your local data</h2><p>No cloud sync is connected. Export a copy before clearing your browser storage.</p></div></div>
        <div className="settings-actions"><button className="button button-glass" type="button" onClick={exportData}><ArrowDown size={14} /> Download backup</button><Link className="button button-glass" to="/my-universes">Manage universes <Orbit size={14} /></Link><Link className="button button-glass" to="/library">Manage library <Compass size={14} /></Link></div>
      </section>
      {notice && <p className="share-feedback" role="status">{notice}</p>}
      <p className="backend-disclaimer"><LockKeyhole size={14} /> This frontend demo is not secure authentication, cloud storage, or a privacy boundary. Do not store sensitive or confidential information here.</p>
    </div>
  )
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' | 'forgot' | 'reset' }) {
  const navigate = useNavigate()
  const { configured, loading, user, signUp, signIn, sendPasswordReset, updatePassword } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFeedback('')
    setError('')
    if (!configured) {
      setError('Supabase is not configured. Copy .env.example to .env.local, add your project URL and publishable/anon key, then restart the dev server.')
      return
    }
    if ((mode === 'signup' || mode === 'reset') && password !== confirmPassword) {
      setError('Those passwords do not match.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const confirmationRequired = await signUp(name, email.trim().toLowerCase(), password)
        if (confirmationRequired) {
          setFeedback('Check your email for the Supabase confirmation link. Your account becomes active after confirmation.')
        } else {
          navigate('/my-universes')
        }
      } else if (mode === 'login') {
        await signIn(email.trim().toLowerCase(), password)
        navigate('/my-universes')
      } else if (mode === 'forgot') {
        await sendPasswordReset(email.trim().toLowerCase())
        setFeedback('If an account exists for that address, Supabase will send a password-reset link.')
      } else {
        if (!user) throw new Error('Open the password-reset link from your email before choosing a new password.')
        await updatePassword(password)
        navigate('/my-universes')
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'The authentication request failed.')
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'signup'
    ? 'Make yourself at home.'
    : mode === 'forgot'
      ? 'Find your way back.'
      : mode === 'reset'
        ? 'Set a new password.'
        : 'Welcome back to your orbit.'

  return (
    <main className="auth-page">
      <Link className="brand-lockup" to="/"><span className="brand-mark"><Orbit size={19} /></span><span className="brand-name">LEARNI<span>VERSE</span></span></Link>
      <div className="auth-art"><span className="auth-art-orbit" /><span className="auth-art-planet" /><span className="auth-art-moon" /></div>
      <section className="auth-card">
        <div className="eyebrow"><span /> {mode === 'forgot' || mode === 'reset' ? 'ACCOUNT RECOVERY' : 'SUPABASE AUTHENTICATION'}</div>
        <h1>{title}</h1>
        <p>{mode === 'signup' ? 'Create an account to keep your universes in your own cloud workspace.' : mode === 'forgot' ? 'Request a secure password-reset link from your configured Supabase project.' : mode === 'reset' ? 'Choose a new password for your Supabase account.' : 'Sign in to sync your creator workspace across devices.'}</p>
        <div className="demo-notice"><Shield size={14} /><span>{configured ? 'Authentication requests go directly to your Supabase project. Passwords are never stored by this frontend.' : 'Backend is not connected yet. Add the public Supabase URL and publishable/anon key in .env.local to enable authentication.'}</span></div>
        <form className="cosmic-form" onSubmit={submit}>
          {mode === 'signup' && <label>Display name<input required minLength={2} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="What should we call you?" /></label>}
          {mode !== 'reset' && <label>Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@theuniverse.com" /></label>}
          {mode !== 'forgot' && <label>{mode === 'reset' ? 'New password' : 'Password'}<span className="password-field"><input required type={showPassword ? 'text' : 'password'} minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>}
          {(mode === 'signup' || mode === 'reset') && <label>Confirm password<input required type={showPassword ? 'text' : 'password'} minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>}
          {error && <p role="alert" className="inline-error">{error}</p>}
          {feedback && <p role="status" className="form-success">{feedback}</p>}
          <button className="button button-primary button-wide" type="submit" disabled={busy || loading || (mode === 'reset' && !user)}>{busy ? 'Contacting Supabase…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'reset' ? 'Update password' : 'Sign in'} <ArrowRight size={14} /></button>
        </form>
        {mode === 'login' && <Link className="auth-text-link" to="/forgot-password">Forgot your password?</Link>}
        <div className="auth-switch">{mode === 'login' ? <>New to this universe? <Link to="/signup">Create an account</Link></> : mode === 'signup' ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>Remembered it? <Link to="/login">Return to sign in</Link></>}</div>
        <Link className="auth-back" to="/">Back to the multiverse <ArrowUpRight size={13} /></Link>
      </section>
    </main>
  )
}

export function NotFoundPage() {
  return (
    <div className="page-container not-found-page">
      <span className="not-found-orb"><Orbit size={24} /></span>
      <div className="eyebrow"><span /> UNCHARTED COORDINATE</div>
      <h1>This place has<br /><em>not been named yet.</em></h1>
      <p>The universe may have moved, or the link may belong to a different local browser.</p>
      <Link className="button button-primary" to="/explore">Return to the multiverse <Compass size={14} /></Link>
    </div>
  )
}

export { default as UniverseEditorPage } from './UniverseEditorPage'
export { CosmicLibraryPage } from './CosmicLibraryPage'

import { ArrowUpRight, Bookmark, Heart, Orbit } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sampleCreators, type UniverseDocument } from '../data/multiverse'
import CosmicImage from './CosmicImage'
import { useUniverseStore } from '../state/UniverseContext'
import { useAuth } from '../state/AuthContext'

type UniverseCardProps = {
  universe: UniverseDocument
  bookmarked?: boolean
  liked?: boolean
  likeCount?: number
  onBookmark?: () => void
  onLike?: () => void
  detailsHref?: string
}

export default function UniverseCard({
  universe,
  bookmarked = false,
  liked = false,
  likeCount = 0,
  onBookmark,
  onLike,
  detailsHref,
}: UniverseCardProps) {
  const { store } = useUniverseStore()
  const { configured, user } = useAuth()
  const interactionDisabled = configured && !user
  const href = detailsHref ?? `/universe/${universe.id}`
  const creator = sampleCreators.find((item) => item.id === universe.ownerId)
    ?? (store.profile.id === universe.ownerId ? store.profile : undefined)
  const creatorUsername = universe.ownerUsername ?? creator?.username
  const byline = <><span className="mini-avatar" style={{ backgroundColor: creator?.avatarColor ?? universeThemesColor(universe.themeId) }}>{creator?.avatarUrl ? <CosmicImage src={creator.avatarUrl} alt={`${universe.ownerName} profile`} /> : universe.ownerName.slice(0, 1)}</span><span>{universe.ownerName}</span></>
  return (
    <article className="world-card" style={{ '--world-color': universeThemesColor(universe.themeId) } as React.CSSProperties}>
      <Link className="world-card-cover" to={href} aria-label={`Explore ${universe.name}`}>
        <CosmicImage src={universe.coverImage} alt={`${universe.name} universe`} className="world-card-image" />
        <span className="world-card-vignette" />
        <span className="world-card-planet" />
        <span className="world-card-orbit" />
        {universe.featured && <span className="world-featured-label"><Orbit size={12} /> FEATURED WORLD</span>}
        <span className="world-card-open"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="world-card-content">
        <span className="world-category">{universe.category}</span>
        <Link className="world-card-title" to={href}>{universe.name}</Link>
        <p>{universe.description || 'A new world, waiting for its first story.'}</p>
        <div className="world-card-meta">
          {creatorUsername ? <Link to={`/creator/${creatorUsername}`} className="world-creator">{byline}</Link> : <span className="world-creator">{byline}</span>}
          <span>{universe.objects.filter((object) => object.type === 'planet').length} planets</span>
        </div>
        <div className="world-card-actions">
          {onLike && <button className={`icon-action${liked ? ' is-active' : ''}`} type="button" onClick={onLike} aria-label={interactionDisabled ? 'Sign in to like this universe' : liked ? 'Unlike universe' : 'Like universe'} aria-pressed={liked} disabled={interactionDisabled}><Heart size={14} fill={liked ? 'currentColor' : 'none'} /> <span>{likeCount}</span></button>}
          {onBookmark && <button className={`icon-action${bookmarked ? ' is-active' : ''}`} type="button" onClick={onBookmark} aria-label={interactionDisabled ? 'Sign in to bookmark this universe' : bookmarked ? 'Remove bookmark' : 'Bookmark universe'} aria-pressed={bookmarked} disabled={interactionDisabled}><Bookmark size={14} fill={bookmarked ? 'currentColor' : 'none'} /> <span>{bookmarked ? 'Saved' : 'Save'}</span></button>}
          {interactionDisabled && <Link className="world-updated" to="/login">Sign in to save</Link>}
          <span className="world-updated">{formatDate(universe.updatedAt)}</span>
        </div>
      </div>
    </article>
  )
}

function universeThemesColor(themeId: string) {
  const colors: Record<string, string> = {
    deepfield: '#91b6d6',
    'violet-tide': '#b59bdd',
    ember: '#dc9f79',
    verdant: '#8bb59a',
    'rose-nebula': '#db9db6',
  }
  return colors[themeId] ?? colors.deepfield
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'JUST CHARTED'
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase()
}

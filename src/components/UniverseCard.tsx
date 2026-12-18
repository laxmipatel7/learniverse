import { ArrowUpRight, Bookmark, Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sampleCreators, type UniverseDocument } from '../data/multiverse'
import CosmicImage from './CosmicImage'
import { TiltCard } from './InteractivePrimitives'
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
  const { store, isLikePending } = useUniverseStore()
  const { configured, user } = useAuth()
  const interactionDisabled = configured && !user
  const likeBusy = isLikePending(universe.id)
  const href = detailsHref ?? `/universe/${universe.id}`
  const creator = sampleCreators.find((item) => item.id === universe.ownerId)
    ?? (store.profile.id === universe.ownerId ? store.profile : undefined)
  const creatorUsername = universe.ownerUsername ?? creator?.username
  const creatorAvatar = creator?.avatarUrl || creator?.avatarImageData || ''
  const byline = <><span className="mini-avatar" style={{ backgroundColor: creator?.avatarColor ?? universeThemesColor(universe.themeId) }}>{creatorAvatar ? <CosmicImage src={creatorAvatar} alt={`${universe.ownerName} profile`} storagePath={creator?.avatarPath} /> : universe.ownerName.slice(0, 1)}</span><span>{universe.ownerName}</span></>
  return (
    <div className="world-card-slot">
      <TiltCard maxTilt={5.5}>
        <article className="world-card" style={{ '--world-color': universeThemesColor(universe.themeId) } as React.CSSProperties}>
          <Link className="world-card-cover" to={href} aria-label={`Explore ${universe.name}`}>
            <CosmicImage src={universe.coverImage} alt={`${universe.name} workspace`} className="world-card-image" storagePath={universe.coverImagePath} />
            {universe.featured && <span className="world-featured-label">Featured</span>}
            <span className="world-card-open"><ArrowUpRight size={17} /></span>
            <span className="world-card-hover-veil" aria-hidden="true"><span>Open workspace <ArrowUpRight size={12} /></span></span>
          </Link>
          <div className="world-card-content">
            <span className="world-category">{universe.category}</span>
            <Link className="world-card-title" to={href}>{universe.name}</Link>
            <p>{universe.description || 'A new world, waiting for its first story.'}</p>
            <div className="world-card-meta">
              {creatorUsername ? <Link to={`/creator/${creatorUsername}`} className="world-creator">{byline}</Link> : <span className="world-creator">{byline}</span>}
              <span>{universe.objects.filter((object) => object.type !== 'star').length} items</span>
            </div>
            <div className="world-card-actions">
              {onLike && <button className={`icon-action${liked ? ' is-active' : ''}`} type="button" onClick={onLike} aria-label={interactionDisabled ? 'Sign in to like this universe' : liked ? 'Unlike universe' : 'Like universe'} aria-pressed={liked} disabled={interactionDisabled || likeBusy}><Heart size={14} fill={liked ? 'currentColor' : 'none'} /> <span>{likeCount}</span></button>}
              {onBookmark && <button className={`icon-action${bookmarked ? ' is-active' : ''}`} type="button" onClick={onBookmark} aria-label={interactionDisabled ? 'Sign in to bookmark this universe' : bookmarked ? 'Remove bookmark' : 'Bookmark universe'} aria-pressed={bookmarked} disabled={interactionDisabled}><Bookmark size={14} fill={bookmarked ? 'currentColor' : 'none'} /> <span>{bookmarked ? 'Saved' : 'Save'}</span></button>}
              {interactionDisabled && <Link className="world-updated" to="/login">Sign in to save</Link>}
              <span className="world-updated">{formatDate(universe.updatedAt)}</span>
            </div>
          </div>
        </article>
      </TiltCard>
    </div>
  )
}

function universeThemesColor(themeId: string) {
  const colors: Record<string, string> = {
    deepfield: '#aac6dc',
    'violet-tide': '#c4b1df',
    ember: '#e4b7a3',
    verdant: '#a9c7b1',
    'rose-nebula': '#dfb1c2',
  }
  return colors[themeId] ?? colors.deepfield
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'JUST ADDED'
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase()
}

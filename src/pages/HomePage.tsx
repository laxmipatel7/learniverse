import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Compass,
  FolderKanban,
  Globe,
  Play,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import {
  AnimatedCounter,
  DisperseText,
  FloatingParallax,
  MagneticWrap,
  ScrollReveal,
  TiltCard,
} from '../components/InteractivePrimitives'
import UniverseCard from '../components/UniverseCard'
import { sampleUniverses, type UniverseDocument } from '../data/multiverse'
import { getUniverseById, useUniverseStore } from '../state/UniverseContext'
import { fetchPublicUniverses } from '../lib/supabase/workspace'
import { useAuth } from '../state/AuthContext'

export function HomePage() {
  const {
    store,
    toggleBookmark,
    toggleLike,
    registerLikeCounts,
    getLikeCount,
    updatePreferences,
    cloudConfigured,
  } = useUniverseStore()
  const { user } = useAuth()
  const reducedMotion = useReducedMotion()
  const [publicWorlds, setPublicWorlds] = useState<UniverseDocument[]>([])
  const [publicWorldsLoading, setPublicWorldsLoading] = useState(cloudConfigured)
  const [publicWorldsError, setPublicWorldsError] = useState('')
  const featuredWorlds = cloudConfigured ? publicWorlds : sampleUniverses

  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    void fetchPublicUniverses()
      .then((worlds) => {
        if (!active) return
        setPublicWorlds(worlds)
        registerLikeCounts(worlds)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Could not load public featured universes.', error)
        setPublicWorldsError(error instanceof Error ? error.message : 'Public workspaces could not be loaded.')
      })
      .finally(() => { if (active) setPublicWorldsLoading(false) })
    return () => { active = false }
  }, [cloudConfigured, registerLikeCounts])

  const recentUniverses = useMemo(
    () => store.recentlyViewed.map((id) => cloudConfigured
      ? [...store.universes, ...publicWorlds].find((item) => item.id === id)
      : getUniverseById(id, store.universes))
      .filter((universe): universe is UniverseDocument => Boolean(
        universe && (universe.visibility === 'public' || universe.ownerId === store.profile.id),
      ))
      .slice(0, 3),
    [cloudConfigured, publicWorlds, store.profile.id, store.recentlyViewed, store.universes],
  )

  const firstName = store.profile.name.split(' ')[0] || 'there'
  const showPersonalGreeting = !cloudConfigured || Boolean(user)
  const publicCount = store.universes.filter((item) => item.visibility === 'public').length

  return (
    <div className="page-container home-dashboard">
      <section className="dashboard-hero-interactive">
        <motion.div
          className="dashboard-hero-copy"
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="eyebrow">
            <span />
            {showPersonalGreeting ? 'Welcome back' : 'Creative workspace'}
          </div>
          <h1>
            {showPersonalGreeting ? (
              <DisperseText lead="Good to see you," accent={`${firstName}.`} />
            ) : (
              <DisperseText lead="Make room for" accent="what you’re becoming." />
            )}
          </h1>
          <p>
            Collect notes, projects, and visual inspiration in clean workspaces you can shape, organize, and share.
          </p>
          <div className="hero-actions">
            <MagneticWrap>
              <Link className="button button-primary" to="/create">
                <Plus size={16} /> New workspace
              </Link>
            </MagneticWrap>
            <Link className="button button-secondary" to="/explore">
              <Compass size={16} /> Explore community
            </Link>
            <Link className="button button-ghost" to="/library">
              <BookOpen size={15} /> Open library
            </Link>
          </div>
        </motion.div>

        <div className="hero-collage-stage" aria-hidden="true">
          <FloatingParallax distance={16} className="collage-shape collage-shape-a" />
          <FloatingParallax distance={-14} className="collage-shape collage-shape-b" />
          <span className="collage-ring" />
          <div className="collage-backplate" />

          <motion.div
            className="collage-card collage-card-pill collage-draggable"
            drag={!reducedMotion}
            dragSnapToOrigin
            dragElastic={0.4}
            whileDrag={{ scale: 1.08, rotate: 0, zIndex: 20 }}
          >
            <Sparkles size={13} />
            <span>Creative studio</span>
          </motion.div>

          <motion.div
            className="collage-card-explore collage-draggable"
            drag={!reducedMotion}
            dragSnapToOrigin
            dragElastic={0.4}
            whileDrag={{ scale: 1.08, rotate: 0, zIndex: 20 }}
          >
            <Compass size={12} />
            <span>Visual moodboards</span>
          </motion.div>

          <div className="collage-card collage-card-main">
            <div className="collage-main-header">
              <span className="collage-dots"><i /><i /><i /></span>
              <span>{store.universes.length} active</span>
            </div>
            <div className="collage-swatches">
              <div className="collage-swatch sw-lav">Ideas</div>
              <div className="collage-swatch sw-peach">Moodboard</div>
              <div className="collage-swatch sw-mint">Notes</div>
            </div>
            <div className="collage-mini-bar">
              <span>Library items synced</span>
              <strong>{store.library.length}</strong>
            </div>
          </div>

          <motion.div
            className="collage-card collage-card-note collage-draggable"
            drag={!reducedMotion}
            dragSnapToOrigin
            dragElastic={0.4}
            whileDrag={{ scale: 1.06, rotate: 0, zIndex: 20 }}
          >
            <span><Bookmark size={11} /> Saved</span>
            <strong>{store.bookmarks.length} bookmarked {store.bookmarks.length === 1 ? 'workspace' : 'workspaces'}</strong>
          </motion.div>

          <motion.div
            className="collage-card collage-card-tag collage-draggable"
            drag={!reducedMotion}
            dragSnapToOrigin
            dragElastic={0.4}
            whileDrag={{ scale: 1.08, rotate: 0, zIndex: 20 }}
          >
            <Globe size={12} />
            <span>{publicCount} public</span>
          </motion.div>
        </div>
      </section>

      <section className="dashboard-stats-strip" aria-label="Workspace overview">
        <TiltCard maxTilt={6}>
          <Link to="/my-universes" className="stat-tile tone-lavender">
            <span className="stat-tile-icon"><FolderKanban size={16} /></span>
            <strong><AnimatedCounter value={store.universes.length} /></strong>
            <span>Workspaces</span>
          </Link>
        </TiltCard>
        <TiltCard maxTilt={6}>
          <Link to="/library" className="stat-tile tone-peach">
            <span className="stat-tile-icon"><BookOpen size={16} /></span>
            <strong><AnimatedCounter value={store.library.length} /></strong>
            <span>Library items</span>
          </Link>
        </TiltCard>
        <TiltCard maxTilt={6}>
          <Link to="/bookmarks" className="stat-tile tone-pink">
            <span className="stat-tile-icon"><Bookmark size={16} /></span>
            <strong><AnimatedCounter value={store.bookmarks.length} /></strong>
            <span>Saved</span>
          </Link>
        </TiltCard>
        <TiltCard maxTilt={6}>
          <Link to="/my-universes" className="stat-tile tone-sage">
            <span className="stat-tile-icon"><Globe size={16} /></span>
            <strong><AnimatedCounter value={publicCount} /></strong>
            <span>Public</span>
          </Link>
        </TiltCard>
      </section>

      {store.preferences.onboardingStatus === 'new' && (
        <section className="first-visit-guide">
          <span className="first-visit-guide-icon"><Sparkles size={17} /></span>
          <div className="first-visit-guide-body">
            <h2>New to Learniverse?</h2>
            <p>Take a quick 2-minute tour of creating, organizing, and sharing workspaces.</p>
          </div>
          <Link className="button button-secondary" to="/onboarding">
            <Play size={14} /> Start tour <ArrowUpRight size={14} />
          </Link>
          <button
            type="button"
            className="first-visit-dismiss"
            aria-label="Dismiss first-time guide"
            onClick={() => updatePreferences({ onboardingStatus: 'dismissed' })}
          >
            <X size={15} />
          </button>
        </section>
      )}

      <section className="home-section" id="featured-worlds">
        <div className="section-heading">
          <div>
            <div className="eyebrow">Community picks</div>
            <h2>Fresh ideas to explore</h2>
          </div>
          <Link className="text-arrow" to="/explore">
            Browse all <ArrowRight size={15} />
          </Link>
        </div>

        {publicWorldsError && <p className="inline-error" role="alert">{publicWorldsError}</p>}

        {publicWorldsLoading ? (
          <div className="world-grid" role="status" aria-label="Loading community workspaces">
            {[0, 1, 2].map((index) => (
              <div className="world-card-skeleton" key={index} aria-hidden="true">
                <div className="skeleton-media" />
                <div className="skeleton-body">
                  <div className="skeleton-line short" />
                  <div className="skeleton-line title" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line medium" />
                </div>
              </div>
            ))}
          </div>
        ) : featuredWorlds.length > 0 ? (
          <div className="world-grid">
            {featuredWorlds.slice(0, 6).map((universe, index) => (
              <ScrollReveal key={universe.id} delay={index * 0.045}>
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
        ) : !publicWorldsError ? (
          <div className="empty-world-state">
            <span><Compass size={20} /></span>
            <h2>No public workspaces yet</h2>
            <p>Create the first workspace and publish it to share inspiration with the community.</p>
            <Link className="button button-primary" to="/create">Create workspace <ArrowRight size={14} /></Link>
          </div>
        ) : null}
      </section>

      <section className="home-section">
        <div className="section-heading compact-heading">
          <div>
            <div className="eyebrow">Continue</div>
            <h2>Recently viewed</h2>
          </div>
          <Link className="text-arrow" to="/my-universes">
            My workspaces <ArrowRight size={15} />
          </Link>
        </div>

        {recentUniverses.length ? (
          <div className="world-grid world-grid-compact">
            {recentUniverses.map((universe, index) => (
              <ScrollReveal key={universe.id} delay={index * 0.05}>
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
          <div className="recent-empty">
            <span className="empty-planet"><BookOpen size={18} /></span>
            <div>
              <strong>Your recent workspaces will appear here</strong>
              <p>Open any public workspace or create one of your own to pick up where you left off.</p>
            </div>
            <Link className="button button-secondary" to="/explore">Explore <ArrowUpRight size={14} /></Link>
          </div>
        )}
      </section>

      <section className="home-section">
        <div className="section-heading compact-heading">
          <div>
            <div className="eyebrow">How it works</div>
            <h2>Simple to start, yours to shape</h2>
          </div>
        </div>
        <div className="steps-grid">
          <ScrollReveal delay={0}>
            <TiltCard maxTilt={4}>
              <article className="step-card tone-lavender">
                <span className="step-badge">01</span>
                <h3>Create a workspace</h3>
                <p>Give a project, hobby, or study topic its own clean home with a cover image and palette.</p>
              </article>
            </TiltCard>
          </ScrollReveal>
          <ScrollReveal delay={0.06}>
            <TiltCard maxTilt={4}>
              <article className="step-card tone-peach">
                <span className="step-badge">02</span>
                <h3>Add items & library notes</h3>
                <p>Organize ideas, links, memories, and images—and connect them right to your workspace.</p>
              </article>
            </TiltCard>
          </ScrollReveal>
          <ScrollReveal delay={0.12}>
            <TiltCard maxTilt={4}>
              <article className="step-card tone-sage">
                <span className="step-badge">03</span>
                <h3>Keep private or share</h3>
                <p>Stay private while drafting, share an unlisted link, or publish to the Explore gallery.</p>
              </article>
            </TiltCard>
          </ScrollReveal>
        </div>
      </section>

      <ScrollReveal>
        <section className="home-final-cta">
          <div>
            <div className="eyebrow">Start building</div>
            <h2><DisperseText lead="Ready to organize" accent="your next idea?" showHint={false} /></h2>
            <p>Start small with a single workspace and grow it at your own pace.</p>
          </div>
          <MagneticWrap>
            <Link className="button button-primary" to="/create">
              <Plus size={16} /> Create a workspace
            </Link>
          </MagneticWrap>
        </section>
      </ScrollReveal>
    </div>
  )
}

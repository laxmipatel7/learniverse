import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Compass, Orbit, Play, Plus, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import UniverseCanvas from '../components/LazyUniverseCanvas'
import UniverseCard from '../components/UniverseCard'
import { sampleUniverses, type UniverseDocument } from '../data/multiverse'
import { getUniverseById, useUniverseStore } from '../state/UniverseContext'
import { fetchPublicUniverses } from '../lib/supabase/workspace'

export function HomePage() {
  const { store, toggleBookmark, toggleLike, updatePreferences, cloudConfigured } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const featured = sampleUniverses[0]
  const [publicWorlds, setPublicWorlds] = useState<UniverseDocument[]>([])
  const [publicWorldsLoading, setPublicWorldsLoading] = useState(cloudConfigured)
  const [publicWorldsError, setPublicWorldsError] = useState('')
  const [selectedObjectId, setSelectedObjectId] = useState(featured.objects.find((object) => object.type === 'planet')?.id)
  const selectedObject = featured.objects.find((object) => object.id === selectedObjectId) ?? featured.objects[0]
  const featuredWorlds = cloudConfigured ? publicWorlds : sampleUniverses

  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    void fetchPublicUniverses()
      .then((worlds) => { if (active) setPublicWorlds(worlds) })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Could not load public featured universes.', error)
        setPublicWorldsError(error instanceof Error ? error.message : 'Public universes could not be loaded.')
      })
      .finally(() => { if (active) setPublicWorldsLoading(false) })
    return () => { active = false }
  }, [cloudConfigured])

  const recentUniverses = useMemo(
    () => store.recentlyViewed.map((id) => cloudConfigured
      ? [...store.universes, ...publicWorlds].find((item) => item.id === id)
      : getUniverseById(id, store.universes)).filter((universe) => universe?.visibility === 'public').slice(0, 3),
    [cloudConfigured, publicWorlds, store.recentlyViewed, store.universes],
  )

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="hero-spacewash" />
        <UniverseCanvas
          universe={featured}
          selectedObjectId={selectedObjectId}
          onSelect={setSelectedObjectId}
          reducedMotion={Boolean(reducedMotion || store.preferences.reducedMotion)}
          className="home-hero-canvas"
        />
        <div className="hero-vignette" />
        <div className="hero-coordinate"><span className="signal-dot" /> MULTIVERSE / SECTOR 001</div>
        <div className="hero-content">
          <div className="eyebrow"><span /> A universe, entirely yours</div>
          <motion.h1 initial={reducedMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.7 }}>
            Your Universe.<br /><em>Your Imagination.</em><br />Your World.
          </motion.h1>
          <p>Build worlds for your ideas, stories, projects, memories, and the things you have not imagined yet.</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/create"><Plus size={16} /> Create Your Universe</Link>
            <Link className="button button-glass" to="/explore"><Compass size={15} /> Explore the Multiverse <ArrowUpRight size={14} /></Link>
          </div>
          <div className="hero-secondary-links">
            <Link to="/my-universes">My Universes <ArrowRight size={13} /></Link>
            <span>{cloudConfigured ? 'YOUR ACCOUNT · YOUR UNIVERSE' : 'CREATIONS LIVE IN YOUR BROWSER'}</span>
          </div>
        </div>
        <div className="hero-object-peek" aria-live="polite">
          <span className="peek-line" />
          <span className="peek-kicker">SIGNAL LOCKED · {selectedObject.type.toUpperCase()}</span>
          <strong>{selectedObject.name}</strong>
          <p>{selectedObject.description || 'A new world, waiting for its first story.'}</p>
          <Link to={cloudConfigured ? '/explore' : `/universe/${featured.id}`}>{cloudConfigured ? 'Explore public worlds' : 'Enter The Quiet Atlas'} <ArrowUpRight size={13} /></Link>
        </div>
        <a className="hero-scroll" href="#featured-worlds"><span>DESCEND INTO YOUR MULTIVERSE</span><ArrowDown size={14} /></a>
        <div className="hero-bottom-coordinates"><span>RA 11h 42m · DEC +38° 21′</span><span>DRAG TO ORBIT · SCROLL TO TRAVEL</span></div>
      </section>

      {store.preferences.onboardingStatus === 'new' && (
        <section className="first-visit-guide section-container">
          <span className="first-visit-guide-icon"><Sparkles size={17} /></span>
          <div><span className="eyebrow">NEW TO LEARNIVERSE?</span><h2>Take a short guided first orbit.</h2><p>Create a real universe with optional creator walkthrough, then learn about your library and privacy.</p></div>
          <Link className="button button-glass" to="/onboarding"><Play size={13} /> Start guided tour <ArrowUpRight size={13} /></Link>
          <button type="button" className="first-visit-dismiss" aria-label="Dismiss first-time guide" onClick={() => updatePreferences({ onboardingStatus: 'dismissed' })}><X size={15} /></button>
        </section>
      )}

      <section className="home-intro section-container">
        <div className="intro-mark"><Orbit size={23} /></div>
        <div>
          <div className="eyebrow">A universe with room for you</div>
          <h2>Not another place to file things.<br /><span>A place to let them become something.</span></h2>
        </div>
        <p>Shape planets around the ideas you care about. Give memories their own moons. Let projects find their orbit. Your universe is a personal space that grows with you.</p>
      </section>

      <section className="home-worlds section-container" id="featured-worlds">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-index">01</span> COMMUNITY DISCOVERIES</div>
            <h2>Worlds made by<br /><em>other imaginations.</em></h2>
          </div>
          <Link className="text-arrow" to="/explore">Explore the multiverse <ArrowRight size={15} /></Link>
        </div>
        <div className="world-grid world-grid-featured">
          {publicWorldsLoading && <p className="loading-inline" role="status">Charting public universes…</p>}
          {publicWorldsError && <p className="inline-error" role="alert">{publicWorldsError}</p>}
          {featuredWorlds.slice(0, 3).map((universe, index) => (
            <motion.div
              key={universe.id}
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : index * 0.08 }}
            >
              <UniverseCard
                universe={universe}
                bookmarked={store.bookmarks.includes(universe.id)}
                liked={store.likes.includes(universe.id)}
                likeCount={universe.likeCount ?? 0}
                onBookmark={() => toggleBookmark(universe.id)}
                onLike={() => toggleLike(universe.id)}
              />
            </motion.div>
          ))}
          {cloudConfigured && !publicWorldsLoading && !publicWorldsError && publicWorlds.length === 0 && <div className="empty-world-state"><span><Orbit size={21} /></span><h2>The public multiverse is waiting.</h2><p>No public universes have been published yet.</p><Link className="button button-glass" to="/explore">Explore the multiverse <ArrowRight size={14} /></Link></div>}
        </div>
      </section>

      <section className="home-recent section-container">
        <div className="section-heading compact-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-index">02</span> YOUR TRAIL THROUGH THE STARS</div>
            <h2>Recently explored.</h2>
          </div>
          <Link className="text-arrow" to="/my-universes">Open my universes <ArrowRight size={15} /></Link>
        </div>
        {recentUniverses.length ? (
          <div className="world-grid world-grid-compact">
            {recentUniverses.map((universe) => universe && <UniverseCard key={universe.id} universe={universe} />)}
          </div>
        ) : (
          <div className="recent-empty">
            <span className="empty-planet"><Orbit size={21} /></span>
            <div><strong>Your star trail starts here.</strong><p>Explore a public world or create a universe of your own.</p></div>
            <Link className="button button-glass" to="/explore">Find a world <ArrowUpRight size={14} /></Link>
          </div>
        )}
      </section>

      <section className="home-steps section-container">
        <div className="eyebrow"><span className="eyebrow-index">03</span> YOUR WORLD, YOUR WAY</div>
        <div className="steps-grid">
          <article><span>01 <Orbit size={16} /></span><h3>Give an idea a sky.</h3><p>Name a universe, choose its atmosphere, and set the feeling of the place.</p></article>
          <article><span>02 <Sparkles size={16} /></span><h3>Let it take shape.</h3><p>Add planets, moons, stars, rings, and the notes that make them yours.</p></article>
          <article><span>03 <Compass size={16} /></span><h3>Keep what matters close.</h3><p>Save your worlds privately, share a link, or make a public discovery.</p></article>
        </div>
      </section>

      <section className="home-final-cta section-container">
        <div className="cta-starfield" />
        <span className="eyebrow"><span /> THE FIRST STAR IS YOURS</span>
        <h2>What will you put<br /><em>in your universe?</em></h2>
        <p>Start with one world. The rest can wait until you find them.</p>
        <Link className="button button-primary" to="/create">Create Your Universe <ArrowRight size={16} /></Link>
      </section>
    </div>
  )
}

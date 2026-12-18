import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Compass, Lightbulb, Play, Plus, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import UniverseCard from '../components/UniverseCard'
import { sampleUniverses, type UniverseDocument } from '../data/multiverse'
import { getUniverseById, useUniverseStore } from '../state/UniverseContext'
import { fetchPublicUniverses } from '../lib/supabase/workspace'

export function HomePage() {
  const { store, toggleBookmark, toggleLike, updatePreferences, cloudConfigured } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const [publicWorlds, setPublicWorlds] = useState<UniverseDocument[]>([])
  const [publicWorldsLoading, setPublicWorldsLoading] = useState(cloudConfigured)
  const [publicWorldsError, setPublicWorldsError] = useState('')
  const featuredWorlds = cloudConfigured ? publicWorlds : sampleUniverses

  useEffect(() => {
    if (!cloudConfigured) return
    let active = true
    void fetchPublicUniverses()
      .then((worlds) => { if (active) setPublicWorlds(worlds) })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Could not load public featured universes.', error)
        setPublicWorldsError(error instanceof Error ? error.message : 'Public workspaces could not be loaded.')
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
      <section className="home-hero section-container">
        <div className="hero-copy">
          <div className="eyebrow"><span /> A creative home for big ideas</div>
          <h1>Make room for<br /><em>what you’re becoming.</em></h1>
          <p>Collect your ideas, projects, and interests in creative workspaces you can shape, revisit, and share.</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/create"><Plus size={17} /> Create a workspace</Link>
            <Link className="button button-secondary" to="/explore"><Compass size={16} /> Explore ideas</Link>
          </div>
          <div className="hero-secondary-links">
            <Link to="/my-universes">Go to my workspaces <ArrowRight size={14} /></Link>
            <span>{cloudConfigured ? 'Your account, synced across devices' : 'Your work is saved on this device'}</span>
          </div>
        </div>
        <div className="home-hero-visual" aria-label="A preview of a Learniverse creative workspace">
          <div className="workspace-preview-window">
            <div className="preview-window-bar"><span /><span /><span /><small>My workspace</small></div>
            <div className="preview-window-content">
              <div className="preview-note preview-note-lilac"><span><Lightbulb size={15} /></span><strong>Ideas to explore</strong><small>Curiosity, collected</small></div>
              <div className="preview-note preview-note-peach"><span><BookOpen size={15} /></span><strong>Things I’m learning</strong><small>One step at a time</small></div>
              <div className="preview-note preview-note-mint"><span><Sparkles size={15} /></span><strong>Creative projects</strong><small>A place to begin</small></div>
              <div className="preview-sticker" aria-hidden="true"><span>MAKE</span><strong>it yours</strong><i>✳</i></div>
              <div className="preview-caption"><span className="preview-caption-dot" /> A workspace that grows with you</div>
            </div>
          </div>
          <div className="hero-visual-label"><span>YOUR IDEAS, ALL IN ONE PLACE</span><span>01 — 03</span></div>
        </div>
      </section>

      {store.preferences.onboardingStatus === 'new' && (
        <section className="first-visit-guide section-container">
          <span className="first-visit-guide-icon"><Sparkles size={18} /></span>
          <div><span className="eyebrow">NEW TO LEARNIVERSE?</span><h2>Get comfortable in a few minutes.</h2><p>Take a short tour of creating, organizing, and sharing your work.</p></div>
          <Link className="button button-secondary" to="/onboarding"><Play size={14} /> Start the tour <ArrowUpRight size={14} /></Link>
          <button type="button" className="first-visit-dismiss" aria-label="Dismiss first-time guide" onClick={() => updatePreferences({ onboardingStatus: 'dismissed' })}><X size={16} /></button>
        </section>
      )}

      <section className="home-intro section-container">
        <div className="intro-mark"><Sparkles size={21} /></div>
        <div>
          <div className="eyebrow">A home for your curiosity</div>
          <h2>Less sorting. More <span>making connections.</span></h2>
        </div>
        <p>Give every project and interest a place of its own. Add notes, bring related ideas together, and find your way back whenever inspiration strikes.</p>
      </section>

      <section className="home-worlds section-container" id="featured-worlds">
        <div className="section-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-index">01</span> MADE BY THE COMMUNITY</div>
            <h2>Fresh ideas to<br /><em>get you started.</em></h2>
          </div>
          <Link className="text-arrow" to="/explore">Explore everything <ArrowRight size={15} /></Link>
        </div>
        <div className="world-grid world-grid-featured">
          {publicWorldsLoading && <p className="loading-inline" role="status">Loading community workspaces…</p>}
          {publicWorldsError && <p className="inline-error" role="alert">{publicWorldsError}</p>}
          {featuredWorlds.slice(0, 3).map((universe, index) => (
            <motion.div
              key={universe.id}
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: reducedMotion ? 0 : 0.35, delay: reducedMotion ? 0 : index * 0.06 }}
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
          {cloudConfigured && !publicWorldsLoading && !publicWorldsError && publicWorlds.length === 0 && <div className="empty-world-state"><span><Compass size={21} /></span><h2>Your community is just getting started.</h2><p>There are no public workspaces to explore yet.</p><Link className="button button-secondary" to="/explore">Browse Explore <ArrowRight size={14} /></Link></div>}
        </div>
      </section>

      <section className="home-recent section-container">
        <div className="section-heading compact-heading">
          <div>
            <div className="eyebrow"><span className="eyebrow-index">02</span> PICK UP WHERE YOU LEFT OFF</div>
            <h2>Recently viewed.</h2>
          </div>
          <Link className="text-arrow" to="/my-universes">Open my workspaces <ArrowRight size={15} /></Link>
        </div>
        {recentUniverses.length ? (
          <div className="world-grid world-grid-compact">
            {recentUniverses.map((universe) => universe && <UniverseCard key={universe.id} universe={universe} />)}
          </div>
        ) : (
          <div className="recent-empty">
            <span className="empty-planet"><BookOpen size={20} /></span>
            <div><strong>Your recent work will show up here.</strong><p>Explore a public workspace or create one of your own.</p></div>
            <Link className="button button-secondary" to="/explore">Explore workspaces <ArrowUpRight size={14} /></Link>
          </div>
        )}
      </section>

      <section className="home-steps section-container">
        <div className="eyebrow"><span className="eyebrow-index">03</span> SIMPLE TO START, YOURS TO SHAPE</div>
        <div className="steps-grid">
          <article><span>01 <Lightbulb size={16} /></span><h3>Start with an idea.</h3><p>Create a workspace for something you care about, big or small.</p></article>
          <article><span>02 <Sparkles size={16} /></span><h3>Make it your own.</h3><p>Add notes, projects, and visual details as your thinking takes shape.</p></article>
          <article><span>03 <Compass size={16} /></span><h3>Keep it close or share.</h3><p>Choose what stays private and what you want others to discover.</p></article>
        </div>
      </section>

      <section className="home-final-cta section-container">
        <span className="eyebrow"><span /> A GOOD PLACE TO BEGIN</span>
        <h2>What would you like<br /><em>to create?</em></h2>
        <p>Start with one idea. You can build from there.</p>
        <Link className="button button-primary" to="/create">Create a workspace <ArrowRight size={16} /></Link>
      </section>
    </div>
  )
}

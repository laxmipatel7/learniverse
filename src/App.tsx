import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Atom,
  BrainCircuit,
  Check,
  Code2,
  Compass,
  Dna,
  Globe2,
  Languages,
  Menu,
  Orbit,
  Palette,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import './App.css'

const currentYear = new Date().getFullYear()

type Topic = {
  name: string
  subject: string
  description: string
  level: string
  color: string
}

type Universe = {
  id: string
  name: string
  category: string
  description: string
  lessons: string
  image: string
  color: string
  icon: LucideIcon
  topics: Topic[]
}

const universes: Universe[] = [
  {
    id: 'cs',
    name: 'Computer science',
    category: 'Logic & creation',
    description: 'From first principles to the systems shaping tomorrow.',
    lessons: '48 planets',
    image:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=960&q=85',
    color: '#a78bfa',
    icon: Code2,
    topics: [
      { name: 'Algorithms', subject: 'Computer science', description: 'Trace the elegant ideas behind efficient problem solving.', level: 'Orbit 01 · Foundations', color: '#a78bfa' },
      { name: 'Data structures', subject: 'Computer science', description: 'Build a mental model for the structures powering every program.', level: 'Orbit 02 · Core concepts', color: '#67d7f0' },
      { name: 'Web systems', subject: 'Computer science', description: 'Follow a request from your browser through the modern web.', level: 'Orbit 03 · Applied', color: '#f0a3ce' },
      { name: 'Machine learning', subject: 'Computer science', description: 'Explore how patterns become predictions and useful models.', level: 'Orbit 04 · Deep dive', color: '#f7be79' },
    ],
  },
  {
    id: 'math',
    name: 'Mathematics',
    category: 'Patterns & proof',
    description: 'Find the hidden patterns that make the universe make sense.',
    lessons: '36 planets',
    image:
      'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=960&q=85',
    color: '#73c7f5',
    icon: BrainCircuit,
    topics: [
      { name: 'Number theory', subject: 'Mathematics', description: 'Discover the remarkable patterns hiding inside integers.', level: 'Orbit 01 · Foundations', color: '#a78bfa' },
      { name: 'Linear algebra', subject: 'Mathematics', description: 'See vectors, transformations, and dimensions in a new light.', level: 'Orbit 02 · Core concepts', color: '#67d7f0' },
      { name: 'Calculus', subject: 'Mathematics', description: 'Understand change, motion, and the language of the continuous.', level: 'Orbit 03 · Applied', color: '#f0a3ce' },
      { name: 'Probability', subject: 'Mathematics', description: 'Make sense of uncertainty with the mathematics of chance.', level: 'Orbit 04 · Deep dive', color: '#f7be79' },
    ],
  },
  {
    id: 'science',
    name: 'Physics',
    category: 'Matter & motion',
    description: 'Trace the forces shaping everything from atoms to galaxies.',
    lessons: '52 planets',
    image:
      'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=960&q=85',
    color: '#ff9c9b',
    icon: Atom,
    topics: [
      { name: 'Classical mechanics', subject: 'Physics', description: 'Explore the forces that set our everyday world in motion.', level: 'Orbit 01 · Foundations', color: '#a78bfa' },
      { name: 'Electromagnetism', subject: 'Physics', description: 'Connect electricity, magnetism, and the light between them.', level: 'Orbit 02 · Core concepts', color: '#67d7f0' },
      { name: 'Quantum worlds', subject: 'Physics', description: 'Journey into the surprising rules of the very, very small.', level: 'Orbit 03 · Applied', color: '#f0a3ce' },
      { name: 'Astrophysics', subject: 'Physics', description: 'Read the life stories of stars, galaxies, and black holes.', level: 'Orbit 04 · Deep dive', color: '#f7be79' },
    ],
  },
  {
    id: 'biology',
    name: 'Biology',
    category: 'Life & discovery',
    description: 'Explore the living systems connecting every form of life.',
    lessons: '42 planets',
    image:
      'https://images.unsplash.com/photo-1530026405186-ed1f139313f8?auto=format&fit=crop&w=960&q=85',
    color: '#9ae0c0',
    icon: Dna,
    topics: [
      { name: 'Cellular life', subject: 'Biology', description: 'Step into the remarkable systems working inside every cell.', level: 'Orbit 01 · Foundations', color: '#a78bfa' },
      { name: 'Genetics', subject: 'Biology', description: 'Unpack the molecular instructions passed between generations.', level: 'Orbit 02 · Core concepts', color: '#67d7f0' },
      { name: 'Evolution', subject: 'Biology', description: 'Follow the changing patterns that shape life over time.', level: 'Orbit 03 · Applied', color: '#f0a3ce' },
      { name: 'Ecosystems', subject: 'Biology', description: 'Discover the intricate connections that sustain living worlds.', level: 'Orbit 04 · Deep dive', color: '#f7be79' },
    ],
  },
  {
    id: 'languages',
    name: 'Languages',
    category: 'Words & worlds',
    description: 'Open new worlds through the words people use to see them.',
    lessons: '24 planets',
    image:
      'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=960&q=85',
    color: '#f0a3ce',
    icon: Languages,
    topics: [
      { name: 'Everyday phrases', subject: 'Languages', description: 'Start speaking with phrases you can use in the real world.', level: 'Orbit 01 · Foundations', color: '#a78bfa' },
      { name: 'Grammar in context', subject: 'Languages', description: 'Learn the patterns that make a new language click.', level: 'Orbit 02 · Core concepts', color: '#67d7f0' },
      { name: 'Listening lab', subject: 'Languages', description: 'Train your ear to catch meaning, rhythm, and nuance.', level: 'Orbit 03 · Applied', color: '#f0a3ce' },
      { name: 'Fluent conversation', subject: 'Languages', description: 'Bring it all together in natural, confident conversation.', level: 'Orbit 04 · Deep dive', color: '#f7be79' },
    ],
  },
  {
    id: 'design',
    name: 'Design',
    category: 'Form & feeling',
    description: 'Turn curiosity into thoughtful things people love to use.',
    lessons: '31 planets',
    image:
      'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=960&q=85',
    color: '#e8b47b',
    icon: Palette,
    topics: [
      { name: 'Visual foundations', subject: 'Design', description: 'Use shape, space, and color to make ideas clear.', level: 'Orbit 01 · Foundations', color: '#a78bfa' },
      { name: 'Typography', subject: 'Design', description: 'Give every word a voice with type that works beautifully.', level: 'Orbit 02 · Core concepts', color: '#67d7f0' },
      { name: 'Product thinking', subject: 'Design', description: 'Find the human need at the heart of a product experience.', level: 'Orbit 03 · Applied', color: '#f0a3ce' },
      { name: 'Design systems', subject: 'Design', description: 'Create a shared visual language that scales with a product.', level: 'Orbit 04 · Deep dive', color: '#f7be79' },
    ],
  },
]

const steps = [
  {
    number: '01',
    title: 'Choose your universe',
    description: 'Pick a subject you love. Every universe has its own landscape, pace, and path to mastery.',
    icon: Compass,
  },
  {
    number: '02',
    title: 'Explore every orbit',
    description: 'Move from planet to planet, take on bite-sized missions, and collect skills as you go.',
    icon: Orbit,
  },
  {
    number: '03',
    title: 'Reach your mastery star',
    description: 'Bring your knowledge together in one final challenge that proves how far you have come.',
    icon: Sparkles,
  },
]

function ImageWithFallback({
  src,
  alt,
  className,
}: {
  src: string
  alt: string
  className: string
}) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  return (
    <div className={`image-frame ${className}${loaded ? ' is-loaded' : ''}`}>
      {!loaded && !failed && <span className="image-loading" aria-hidden="true" />}
      {failed ? (
        <div className="image-fallback" aria-label={`${alt} image unavailable`} role="img">
          <span className="fallback-orb" />
          <span className="fallback-stars" />
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}

function App() {
  const [selectedUniverseId, setSelectedUniverseId] = useState('cs')
  const [selectedTopicIndex, setSelectedTopicIndex] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const shouldReduceMotion = useReducedMotion()
  const selectedUniverse =
    universes.find((universe) => universe.id === selectedUniverseId) ?? universes[0]
  const selectedTopic = selectedUniverse.topics[selectedTopicIndex]
  const motionDuration = shouldReduceMotion ? 0 : 0.55

  const selectUniverse = (id: string) => {
    setSelectedUniverseId(id)
    setSelectedTopicIndex(0)
    document.getElementById('system')?.scrollIntoView({ behavior: shouldReduceMotion ? 'instant' : 'smooth' })
  }

  const closeMenu = () => setMenuOpen(false)

  const moveHeroParallax = (event: ReactPointerEvent<HTMLElement>) => {
    if (shouldReduceMotion || event.pointerType !== 'mouse') return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    event.currentTarget.style.setProperty('--system-x', `${x * 12}px`)
    event.currentTarget.style.setProperty('--system-y', `${y * 9}px`)
    event.currentTarget.style.setProperty('--star-x', `${x * -5}px`)
    event.currentTarget.style.setProperty('--star-y', `${y * -4}px`)
  }

  const resetHeroParallax = (event: ReactPointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty('--system-x', '0px')
    event.currentTarget.style.setProperty('--system-y', '0px')
    event.currentTarget.style.setProperty('--star-x', '0px')
    event.currentTarget.style.setProperty('--star-y', '0px')
  }

  return (
    <div className="site-shell">
      <main>
        <section className="hero-section" id="home" onPointerMove={moveHeroParallax} onPointerLeave={resetHeroParallax}>
          <div className="hero-image-wrap">
            <ImageWithFallback
              src="https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=2400&q=90"
              alt="A vast nebula glowing across a field of distant stars"
              className="hero-image"
            />
          </div>
          <div className="hero-vignette" />
          <div className="hero-starfield" aria-hidden="true" />
          <div className="hero-system" aria-label="An illuminated planetary system">
            <span className="hero-orbit hero-orbit-outer" />
            <span className="hero-orbit hero-orbit-mid" />
            <span className="hero-orbit hero-orbit-inner" />
            <span className="hero-sun"><i /><b /></span>
            <span className="hero-world world-one"><i /></span>
            <span className="hero-world world-two"><i /></span>
            <span className="hero-world world-three"><i /></span>
            <span className="hero-world world-four"><i /></span>
            <span className="hero-world world-five"><i /></span>
            <span className="world-tag tag-one">KEPLER / 01</span>
            <span className="world-tag tag-two">LUMEN / 02</span>
            <span className="world-tag tag-three">ATLAS / 03</span>
          </div>
          <header className="site-header">
            <a className="brand" href="#home" aria-label="Learniverse home" onClick={closeMenu}>
              <span className="brand-mark" aria-hidden="true"><Orbit size={21} strokeWidth={1.7} /></span>
              <span className="brand-word">LEARNI<span>VERSE</span></span>
            </a>
            <button
              className="menu-toggle"
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
            <nav className={`main-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
              <a href="#universes" onClick={closeMenu}>Universes</a>
              <a href="#system" onClick={closeMenu}>How it works</a>
              <a href="#about" onClick={closeMenu}>Our mission</a>
              <a className="nav-cta" href="#universes" onClick={closeMenu}>Start exploring <ArrowUpRight size={15} /></a>
            </nav>
          </header>
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> A universe of learning</div>
            <h1>Explore Knowledge.<br /><span>Conquer Universes.</span></h1>
            <p className="hero-description">
              An entire cosmos of ideas is waiting. Find your orbit, follow what fascinates you,
              and discover how far curiosity can take you.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#universes">Explore the Multiverse <ArrowRight size={17} /></a>
              <a className="text-link" href="#system"><span className="play-mark"><ArrowDownRight size={14} /></span> Enter the system</a>
            </div>
          </div>
          <div className="hero-caption"><span>DEEP SPACE / SECTOR 001</span><span>06 WORLDS DISCOVERED</span></div>
          <a className="hero-scroll" href="#universes"><span>DESCEND INTO THE MULTIVERSE</span><span className="scroll-line" /></a>
        </section>

        <section className="stats-strip" aria-label="Learniverse at a glance">
          <div className="stat-item"><strong>06</strong><span>distinct universes</span></div>
          <div className="stat-divider" />
          <div className="stat-item"><strong>233</strong><span>worlds to explore</span></div>
          <div className="stat-divider" />
          <div className="stat-item"><strong>∞</strong><span>ways to stay curious</span></div>
          <div className="stats-caption">The universe is bigger<br />than your syllabus.</div>
        </section>

        <section className="universes-section section-wrap" id="universes">
          <div className="section-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-number">01</span> Pick your coordinates</div>
              <h2>Six universes.<br /><span>Infinite rabbit holes.</span></h2>
            </div>
            <p>Every subject is its own solar system. Find the one that pulls you in and start exploring.</p>
          </div>
          <div className="universe-grid">
            {universes.map((universe, index) => {
              const Icon = universe.icon
              return (
                <motion.button
                  type="button"
                  className={`universe-card${selectedUniverseId === universe.id ? ' is-selected' : ''}`}
                  key={universe.id}
                  onClick={() => selectUniverse(universe.id)}
                  style={{ '--universe-color': universe.color } as CSSProperties}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.18 }}
                  transition={{ duration: motionDuration, delay: shouldReduceMotion ? 0 : index * 0.07 }}
                  aria-label={`Explore ${universe.name}`}
                  aria-pressed={selectedUniverseId === universe.id}
                >
                  <ImageWithFallback src={universe.image} alt="" className="universe-image" />
                  <span className={`card-world card-world-${universe.id}`} aria-hidden="true"><i /></span>
                  <span className="card-overlay" />
                  <span className="card-topline"><span className="universe-icon"><Icon size={16} /></span><span>{universe.category}</span></span>
                  <span className="card-content"><span className="card-title">{universe.name}</span><span className="card-description">{universe.description}</span></span>
                  <span className="card-bottomline"><span>{universe.lessons}</span><span className="card-arrow"><ArrowUpRight size={16} /></span></span>
                </motion.button>
              )
            })}
          </div>
          <div className="universes-footnote"><span className="tiny-orbit"><Orbit size={14} /></span> More worlds are taking shape. Yours could be next.</div>
        </section>

        <section className="system-section" id="system">
          <div className="section-wrap system-wrap">
            <div className="system-heading">
              <div className="eyebrow"><span className="eyebrow-number">02</span> A map for your mind</div>
              <h2>Every world leads<br />somewhere <span>brilliant.</span></h2>
              <p>Start anywhere. Follow your curiosity from foundational concepts to the edge of what you know.</p>
            </div>
            <div className="system-console">
              <div className="console-topbar">
                <div className="console-title"><span className="status-pulse" /> LIVE UNIVERSE MAP <span className="console-separator">/</span> {selectedUniverse.name.toUpperCase()}</div>
                <div className="console-controls"><span>SECTOR 0{universes.findIndex((universe) => universe.id === selectedUniverseId) + 1}</span><span className="control-bars">▥ ▦ ▧</span></div>
              </div>
              <div className="system-display">
                <div className="system-stars" aria-hidden="true" />
                <div className="orbit-ring ring-large" />
                <div className="orbit-ring ring-mid" />
                <div className="orbit-ring ring-small" />
                <div className="sun-core"><span className="sun-glow" /><span className="sun-center" /><span className="sun-label">MASTERY<br />CHALLENGE</span></div>
                {selectedUniverse.topics.map((topic, index) => (
                  <button
                    className={`system-planet planet-${index + 1}${selectedTopicIndex === index ? ' planet-active' : ''}`}
                    type="button"
                    key={topic.name}
                    style={{ '--planet-color': topic.color } as CSSProperties}
                    onClick={() => setSelectedTopicIndex(index)}
                    aria-label={`Select ${topic.name} topic`}
                    aria-pressed={selectedTopicIndex === index}
                  >
                    <span className="planet-surface"><span className="planet-moon moon-a" /><span className="planet-moon moon-b" /></span>
                    <span className="planet-name">{topic.name}</span>
                  </button>
                ))}
                <span className="system-coordinate">ORBITAL PATH / 4 NODES</span>
                <div className="system-instruction"><span className="instruction-dot" /> SELECT A PLANET TO EXPLORE</div>
              </div>
              <div className="topic-detail" aria-live="polite">
                <div className="topic-index"><span>SELECTED ORBIT</span><strong>0{selectedTopicIndex + 1}<i> / 04</i></strong></div>
                <div className="topic-copy">
                  <span>{selectedTopic.level}</span>
                  <h3>{selectedTopic.name}<span>.</span></h3>
                  <p>{selectedTopic.description}</p>
                </div>
                <div className="topic-action"><span className="moon-count"><span /> 3 missions</span><a href="#how-it-works" aria-label={`Learn about ${selectedTopic.name} missions`}><ArrowUpRight size={18} /></a></div>
              </div>
              <div className="console-foot"><span><span className="foot-star">✳</span> Each planet holds a constellation of bite-sized missions.</span><span>MAP DATA · LVR-{selectedUniverse.id.toUpperCase()}-04</span></div>
            </div>
          </div>
        </section>

        <section className="how-section section-wrap" id="how-it-works">
          <div className="how-intro">
            <div className="eyebrow"><span className="eyebrow-number">03</span> The journey, simplified</div>
            <h2>Curiosity is your<br /><span>best compass.</span></h2>
            <p>No wrong turns. No finish line. Just a better way to follow the questions that keep you up at night.</p>
          </div>
          <div className="steps-grid">
            {steps.map((step, index) => {
              const Icon = step.icon
              return (
                <motion.article
                  className="step-card"
                  key={step.number}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: motionDuration, delay: shouldReduceMotion ? 0 : index * 0.12 }}
                >
                  <div className="step-top"><span>{step.number} <span className="step-dash">—</span> 03</span><Icon size={18} strokeWidth={1.6} /></div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                  <div className="step-path"><span /><span /><span /></div>
                </motion.article>
              )
            })}
          </div>
        </section>

        <section className="mission-section section-wrap" id="about">
          <div className="mission-art">
            <div className="mission-nebula" />
            <span className="mission-orbit orbit-a" /><span className="mission-orbit orbit-b" />
            <span className="mission-planet"><span /></span>
            <span className="mission-star star-a" /><span className="mission-star star-b" />
            <div className="mission-coordinate">THE HUMAN<br />UNIVERSE / ∞</div>
          </div>
          <div className="mission-copy">
            <div className="eyebrow"><span className="eyebrow-number">A note from mission control</span></div>
            <h2>Learning should<br />feel like <span>discovery.</span></h2>
            <p>We think the best learning doesn't feel like checking a box. It feels like finding a door you didn't know was there—and being excited to see what's on the other side.</p>
            <a className="mission-link" href="#universes">Find your first door <ArrowRight size={16} /></a>
          </div>
        </section>

        <section className="final-cta section-wrap">
          <div className="cta-starfield" aria-hidden="true" />
          <div className="cta-eyebrow"><span /> YOUR NEXT GREAT IDEA IS OUT THERE</div>
          <h2>Somewhere, a new<br /><span>universe is waiting.</span></h2>
          <a className="button button-primary" href="#universes">Find your universe <ArrowRight size={17} /></a>
          <div className="cta-footnote"><Check size={14} /> Always curious. No prerequisites.</div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#home">
          <span className="brand-mark" aria-hidden="true"><Orbit size={19} strokeWidth={1.7} /></span>
          <span className="brand-word">LEARNI<span>VERSE</span></span>
        </a>
        <div className="footer-tagline">Your universe of learning.</div>
        <nav className="footer-nav" aria-label="Footer navigation">
          <a href="#universes">Universes</a><a href="#system">The journey</a><a href="#about">Our mission</a>
        </nav>
        <div className="footer-bottom"><span>© {currentYear} Learniverse. Made for the endlessly curious.</span><span><Globe2 size={13} /> Somewhere in the cosmos</span></div>
      </footer>
    </div>
  )
}

export default App

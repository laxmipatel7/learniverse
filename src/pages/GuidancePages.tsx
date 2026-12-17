import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Compass,
  Layers3,
  LockKeyhole,
  Orbit,
  Play,
  Search,
  Shield,
  Sparkles,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import UniverseGuideDemo from '../components/UniverseGuideDemo'
import type { Visibility } from '../data/multiverse'
import { useUniverseStore } from '../state/UniverseContext'

const guideTopics = [
  {
    id: 'what-is-learniverse',
    number: '01',
    title: 'What is Learniverse?',
    short: 'A personal multiverse for ideas.',
    body: 'Learniverse turns the things you care about into places you can explore. A universe holds a central star and celestial objects; planets can hold their own moons, notes, projects, and memories.',
    action: 'Explore a public world',
    to: '/explore',
  },
  {
    id: 'create',
    number: '02',
    title: 'Create a universe',
    short: 'Start with a name and a feeling.',
    body: 'Choose a name, add a short description, pick a category and atmosphere, then create. Every universe starts private. The creator opens with a live star map and a few starter planets.',
    action: 'Create a universe',
    to: '/create',
  },
  {
    id: 'customize',
    number: '03',
    title: 'Customize planets & objects',
    short: 'Shape every orbit.',
    body: 'Add planets, moons, rings, or nebulae. Select an object to edit its name, description, field notes, color, size, orbit, tags, and links. Planets can have moons and rings in their orbit.',
    action: 'Try the creator tour',
    to: '/create?guided=1',
  },
  {
    id: 'organize',
    number: '04',
    title: 'Organize your worlds',
    short: 'Keep your personal atlas tidy.',
    body: 'Rename, duplicate, filter, and sort your universes in My Universes. Add worlds to collections such as Favorites or In progress, and choose privacy for each one.',
    action: 'Open My Universes',
    to: '/my-universes',
  },
  {
    id: 'library',
    number: '05',
    title: 'Use the Cosmic Library',
    short: 'Keep useful things close.',
    body: 'Save ideas, notes, memories, projects, research, stories, and image attachments. Link a library entry to a celestial object to find it from that object’s details.',
    action: 'Open Cosmic Library',
    to: '/library',
  },
  {
    id: 'explore',
    number: '06',
    title: 'Explore public universes',
    short: 'Wander through community worlds.',
    body: 'Search public universes by name, creator, or category. Like and bookmark worlds, visit creator profiles, and remix eligible public creations into a private copy.',
    action: 'Explore the multiverse',
    to: '/explore',
  },
  {
    id: 'privacy',
    number: '07',
    title: 'Privacy & sharing',
    short: 'Choose who can discover a world.',
    body: 'Private universes are owner-only, unlisted universes open through a direct share link, and public universes appear in Explore. Without Supabase, data stays in this browser; with Supabase configured, account data and privacy rules are enforced by the database.',
    action: 'Review privacy settings',
    to: '/settings',
  },
] as const

const helpTopics = [
  {
    category: 'Getting Started',
    icon: Sparkles,
    questions: [
      ['What is a universe in Learniverse?', 'It is a personal 3D space for an idea, collection, project, story, or memory. A universe contains a central star and celestial objects you can arrange and describe.'],
      ['Where should I begin?', 'Create a universe with a name and visual atmosphere, then open its creator to rename the starter planets or add your own objects. The optional guided onboarding walks you through these steps.'],
      ['Can I take a tour again?', 'Yes. Open Settings and choose Revisit guided onboarding. How to Use and Help Center are also available from the navigation and footer.'],
    ],
  },
  {
    category: 'Universe Creation',
    icon: Orbit,
    questions: [
      ['How do I create a universe?', 'Choose Create in the navigation, enter a name and optional description, select a category and theme, and submit. A new universe starts private and is saved locally or to your signed-in account when Supabase is configured.'],
      ['Can I duplicate or remix a universe?', 'You can duplicate your own universe from My Universes. Public universes that allow remixing can be copied into a new private universe with creator attribution.'],
    ],
  },
  {
    category: 'Customization',
    icon: Layers3,
    questions: [
      ['What do stars, planets, and moons represent?', 'They are flexible building blocks, not fixed content types. Use a star as the center, planets for major parts of an idea, and moons or rings for related details.'],
      ['What can I change on an object?', 'The creator lets you edit its name, description, notes, color, size, position, atmosphere, tags, links, and (for moons or rings) its parent planet.'],
      ['Can I move around the 3D map?', 'Drag to orbit, scroll or pinch to zoom, and select objects in the scene or object list. Keyboard and list controls are available for object selection.'],
    ],
  },
  {
    category: 'Cosmic Library',
    icon: BookOpen,
    questions: [
      ['What belongs in the Cosmic Library?', 'Notes, ideas, memories, projects, research, stories, and collections. Entries can have descriptions, tags, links, and an optional image.'],
      ['How do I attach a library item to a planet?', 'Create or edit an entry and choose a celestial object in the attachment field. The entry then appears in that object’s detail page.'],
      ['Where are my images stored?', 'Images stay in this browser in local demo mode. With Supabase configured, they are uploaded to the private universe-media bucket and accessed through expiring signed URLs.'],
    ],
  },
  {
    category: 'Explore & Community',
    icon: Compass,
    questions: [
      ['Which universes appear in Explore?', 'Local demo mode includes sample public worlds. With Supabase configured, Explore uses database records marked Public. Private and Unlisted universes are excluded from public discovery.'],
      ['What happens when I bookmark or like a world?', 'In local demo mode, these preferences stay in this browser. With Supabase configured, bookmarks and likes sync to your account and public like totals are shared.'],
      ['Can I follow a creator?', 'Follow preferences stay local in demo mode and sync to your account with Supabase configured. Following does not send notifications.'],
    ],
  },
  {
    category: 'Privacy & Sharing',
    icon: Shield,
    questions: [
      ['What do Private, Unlisted, and Public mean?', 'Private is accessible only to its owner. Unlisted stays out of Explore and is accessible through its direct share link. Public appears in Explore and public creator profiles. Supabase Row Level Security enforces access when the backend is configured; local demo mode is not a security boundary.'],
      ['Can someone on another device open my universe link?', 'Yes, when Supabase is configured and the universe is shared as Unlisted or Public. Without a configured backend, universe data remains in the current browser.'],
      ['Is private mode secure?', 'With Supabase configured, database Row Level Security restricts private records to their owner. Local demo mode has no account boundary; do not treat it as secure storage.'],
    ],
  },
  {
    category: 'Account Settings',
    icon: LockKeyhole,
    questions: [
      ['Does Learniverse have real accounts?', 'When Supabase credentials are configured, login, signup, session persistence, and password reset use Supabase Auth. Without configuration, account screens explain that the backend is unavailable.'],
      ['How do I back up or move my data?', 'Existing browser data can be migrated after signing in to Supabase; the original copy is retained. Use Download backup in Settings for a JSON export.'],
      ['How do I change reduced motion?', 'Open Settings and toggle Reduced motion. The 3D scene and interface respect that preference; the system-level reduced-motion setting is also honored.'],
    ],
  },
  {
    category: 'FAQs',
    icon: CircleHelp,
    questions: [
      ['Will my data disappear if I clear browser storage?', 'In local demo mode, clearing this site’s local storage removes its saved data. Migrating to Supabase keeps the original copy and stores a separate cloud copy.'],
      ['Why is a shared URL unavailable elsewhere?', 'Cross-device links require a configured Supabase project. Local demo universes exist only in the browser that created them.'],
      ['Can I use Learniverse offline?', 'The app needs to load in a browser first. Cloud mode requires a network connection for authentication and synchronization; full offline behavior is not guaranteed.'],
    ],
  },
]

const onboardingSteps = [
  { title: 'Welcome to your multiverse.', label: 'ORIENTATION', description: 'Learniverse is a place to create, arrange, and explore personal worlds for the things you imagine.' },
  { title: 'Give an idea its own sky.', label: 'CREATE A UNIVERSE', description: 'Name a world, choose its atmosphere, and begin with a small planetary system. The guided creator will open after you create it.' },
  { title: 'Explore the object map.', label: 'STARS · PLANETS · MOONS', description: 'Select a planet, moon, or ring in this interactive sample system. In your own creator, you can add and edit objects.' },
  { title: 'Keep the good things close.', label: 'COSMIC LIBRARY', description: 'Save notes, ideas, memories, projects, and images, then attach them to a celestial object. All demo data stays in this browser.' },
  { title: 'Set the boundaries.', label: 'PRIVACY & SHARING', description: 'Private, Unlisted, and Public control local discovery. There is no cloud account or cross-device sharing in this demo.' },
]

export function HowToUsePage() {
  const [activeId, setActiveId] = useState<string>(guideTopics[0].id)
  const reducedMotion = useReducedMotion()
  const activeTopic = guideTopics.find((topic) => topic.id === activeId) ?? guideTopics[0]

  return (
    <div className="page-container how-to-page">
      <section className="guidance-hero">
        <div className="guidance-hero-orbit"><span /><i /></div>
        <div className="eyebrow"><span /> FIELD GUIDE / YOUR FIRST ORBIT</div>
        <h1>How to use<br /><em>Learniverse.</em></h1>
        <p>A compact field guide to creating worlds, keeping ideas in orbit, and exploring the multiverse.</p>
        <div className="guidance-hero-actions">
          <Link className="button button-primary" to="/onboarding"><Play size={14} /> Start the guided tour</Link>
          <Link className="button button-glass" to="/help"><CircleHelp size={14} /> Help Center</Link>
        </div>
      </section>

      <section className="guide-overview">
        <div className="guide-topic-nav" aria-label="How to use topics">
          <div className="eyebrow"><span className="eyebrow-index">01</span> CHOOSE A DESTINATION</div>
          {guideTopics.map((topic) => (
            <button type="button" key={topic.id} className={topic.id === activeId ? 'is-selected' : ''} aria-current={topic.id === activeId ? 'step' : undefined} onClick={() => setActiveId(topic.id)}>
              <span>{topic.number}</span><span><strong>{topic.title}</strong><small>{topic.short}</small></span><ArrowUpRight size={13} />
            </button>
          ))}
        </div>
        <motion.article className="guide-topic-detail" key={activeTopic.id} initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : .22 }}>
          <span className="guide-topic-number">{activeTopic.number} / FIELD NOTE</span>
          <h2>{activeTopic.title}</h2>
          <p>{activeTopic.body}</p>
          {activeTopic.id === 'customize' || activeTopic.id === 'what-is-learniverse' ? <UniverseGuideDemo /> : (
            <div className="guide-topic-visual">
              <span className="guide-topic-orbit orbit-one" /><span className="guide-topic-orbit orbit-two" />
              <span className="guide-topic-star" /><span className="guide-topic-planet" />
              <span className="guide-topic-caption">{activeTopic.short.toUpperCase()}</span>
            </div>
          )}
          <Link className="button button-glass" to={activeTopic.to}>{activeTopic.action} <ArrowRight size={14} /></Link>
        </motion.article>
      </section>
      <section className="guidance-bottom-callout">
        <span className="guidance-callout-icon"><Orbit size={19} /></span>
        <div><span className="eyebrow">READY WHEN YOU ARE</span><h2>Make the first orbit yours.</h2><p>The guided tutorial is optional, can be skipped, and is always available from Settings.</p></div>
        <Link className="button button-primary" to="/onboarding">Begin onboarding <ArrowUpRight size={14} /></Link>
      </section>
    </div>
  )
}

export function HelpCenterPage() {
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All topics')
  const filteredTopics = useMemo(() => {
    const term = query.trim().toLowerCase()
    return helpTopics
      .filter((topic) => selectedCategory === 'All topics' || topic.category === selectedCategory)
      .map((topic) => ({
        ...topic,
        questions: topic.questions.filter(([question, answer]) => !term || `${topic.category} ${question} ${answer}`.toLowerCase().includes(term)),
      }))
      .filter((topic) => topic.questions.length > 0)
  }, [query, selectedCategory])
  const totalQuestions = filteredTopics.reduce((sum, topic) => sum + topic.questions.length, 0)

  return (
    <div className="page-container help-center-page">
      <section className="help-center-hero">
        <div className="help-center-orb"><CircleHelp size={25} /></div>
        <div className="eyebrow"><span /> LEARNIVERSE SUPPORT SIGNAL</div>
        <h1>Help for the<br /><em>world you’re making.</em></h1>
        <p>Browse practical answers about the creator, your library, privacy, and browser-local storage.</p>
        <label className="help-search"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search help topics..." aria-label="Search Help Center" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">Clear</button>}</label>
      </section>
      <div className="help-category-list" aria-label="Help categories">
        {['All topics', ...helpTopics.map((topic) => topic.category)].map((category) => <button key={category} className={category === selectedCategory ? 'is-selected' : ''} type="button" aria-pressed={category === selectedCategory} onClick={() => setSelectedCategory(category)}>{category}</button>)}
      </div>
      <div className="help-results-label"><span>{totalQuestions} answers</span><span>DEMO GUIDE · NO SUPPORT ACCOUNT REQUIRED</span></div>
      {filteredTopics.length ? (
        <div className="help-topic-grid">
          {filteredTopics.map((topic) => {
            const Icon = topic.icon
            return (
              <section className="help-topic-card" key={topic.category}>
                <header><span><Icon size={15} /></span><h2>{topic.category}</h2><small>{topic.questions.length.toString().padStart(2, '0')}</small></header>
                <div className="help-questions">
                  {topic.questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={14} /></summary><p>{answer}</p></details>)}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="empty-world-state"><span><Search size={21} /></span><h2>No answers on that frequency.</h2><p>Try a shorter search or select All topics.</p><button className="button button-glass" type="button" onClick={() => { setQuery(''); setSelectedCategory('All topics') }}>Reset search</button></div>
      )}
      <section className="help-bottom-links">
        <Link to="/how-to-use"><BookOpen size={16} /><span><strong>How to Use</strong><small>Explore the full field guide.</small></span><ArrowUpRight size={14} /></Link>
        <Link to="/onboarding"><Sparkles size={16} /><span><strong>Guided onboarding</strong><small>Walk through creating a real universe.</small></span><ArrowUpRight size={14} /></Link>
      </section>
    </div>
  )
}

export function OnboardingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { store, updatePreferences, cloudConfigured } = useUniverseStore()
  const reducedMotion = useReducedMotion()
  const [selectedVisibility, setSelectedVisibility] = useState<Visibility>('private')
  const stepIndex = Number(searchParams.get('step') ?? '0')
  const step = Number.isInteger(stepIndex) && stepIndex >= 0 && stepIndex < onboardingSteps.length ? stepIndex : 0
  const currentStep = onboardingSteps[step]
  const goToStep = (index: number) => setSearchParams({ step: String(index) })
  const skip = () => {
    updatePreferences({ onboardingStatus: 'dismissed' })
    navigate('/')
  }
  const finish = () => {
    updatePreferences({ onboardingStatus: 'completed' })
    navigate('/')
  }
  const visibilityCopy: Record<Visibility, string> = {
    private: cloudConfigured ? 'Only the signed-in owner can access it.' : 'Only this browser’s local demo profile can see the universe.',
    unlisted: cloudConfigured ? 'It stays out of Explore and opens through its direct share link.' : 'It stays out of Explore; this browser-only demo does not sync the link elsewhere.',
    public: cloudConfigured ? 'It appears in public Explore and creator profiles.' : 'It can appear in Explore and creator profiles in this browser demo.',
  }

  return (
    <div className="page-container onboarding-page">
      <div className="onboarding-topline"><Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link><span>OPTIONAL FIRST ORBIT · {cloudConfigured ? 'ACCOUNT WORKSPACE' : 'SAVED ON THIS DEVICE'}</span><button type="button" onClick={skip}>Skip the tour <ArrowUpRight size={13} /></button></div>
      <div className="onboarding-progress" aria-label={`Onboarding step ${step + 1} of ${onboardingSteps.length}`}>
        {onboardingSteps.map((item, index) => <button type="button" key={item.label} aria-label={`Go to step ${index + 1}: ${item.label}`} aria-current={step === index ? 'step' : undefined} className={`${index < step ? 'is-complete' : ''}${step === index ? ' is-current' : ''}`} onClick={() => goToStep(index)}><span>{index < step ? <Check size={12} /> : `0${index + 1}`}</span><i /></button>)}
      </div>
      <div className="onboarding-step-label"><span>{currentStep.label}</span><span>{String(step + 1).padStart(2, '0')} / {String(onboardingSteps.length).padStart(2, '0')}</span></div>
      <section className="onboarding-content">
        <motion.div key={step} className="onboarding-copy" initial={reducedMotion ? false : { opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : .22 }}>
          <h1>{currentStep.title}</h1>
          <p>{currentStep.description}</p>
          {step === 0 && <div className="onboarding-welcome-points"><span><Orbit size={14} /> Create a world for an idea</span><span><Layers3 size={14} /> Shape its celestial objects</span><span><BookOpen size={14} /> Keep notes in orbit</span></div>}
          {step === 1 && <div className="onboarding-create-guide"><span className="guide-step-number">01</span><p><strong>Name the world.</strong> Add a description, category, and atmosphere. Your first universe is private by default.</p><span className="guide-step-number">02</span><p><strong>Enter the creator.</strong> Add or select planets, then give objects their own notes and color.</p></div>}
          {step === 2 && <UniverseGuideDemo />}
          {step === 3 && (
            <div className="onboarding-library-demo">
              <div className="library-demo-orbit"><span /><i /></div>
              <div><div className="eyebrow"><span /> LOCAL COSMIC LIBRARY</div><h2>Every note finds an orbit.</h2><p>Store ideas, memories, projects, links, and small images; attach them to a planet when they belong together.</p><div className="library-demo-tags"><span>IDEA</span><span>MEMORY</span><span>PROJECT</span><span>RESEARCH</span></div></div>
              <Link className="button button-glass" to="/library">Explore Cosmic Library <ArrowUpRight size={13} /></Link>
            </div>
          )}
          {step === 4 && (
            <div className="onboarding-privacy-demo">
              <div className="privacy-demo-options" role="group" aria-label="Preview universe visibility options">
                {(['private', 'unlisted', 'public'] as const).map((visibility) => <button key={visibility} type="button" aria-pressed={selectedVisibility === visibility} className={selectedVisibility === visibility ? 'is-selected' : ''} onClick={() => setSelectedVisibility(visibility)}><span>{visibility}</span><small>{visibility === 'private' ? 'Just this profile' : visibility === 'unlisted' ? 'Out of Explore' : 'In local Explore'}</small></button>)}
              </div>
              <p className="privacy-demo-explanation"><Shield size={15} /> {visibilityCopy[selectedVisibility]} This is a local frontend demo, not secure access control or cloud sharing.</p>
              <Link className="text-arrow" to="/settings">Review your settings <ArrowUpRight size={13} /></Link>
            </div>
          )}
          <div className="onboarding-controls">
            <button className="button button-glass" type="button" disabled={step === 0} onClick={() => goToStep(step - 1)}><ArrowLeft size={14} /> Back</button>
            {step === 1 && <Link className="button button-primary" to="/create?guided=1">Create with a guided tour <ArrowRight size={14} /></Link>}
            {step < onboardingSteps.length - 1 ? <button className={`button ${step === 1 ? 'button-glass' : 'button-primary'}`} type="button" onClick={() => goToStep(step + 1)}>{step === 1 ? 'Continue the overview' : 'Continue'} <ArrowRight size={14} /></button> : <button className="button button-primary" type="button" onClick={finish}><Check size={14} /> Finish onboarding</button>}
          </div>
        </motion.div>
        <aside className="onboarding-side-rail">
          <div className="onboarding-side-art"><span className="onboarding-orbit orbit-one" /><span className="onboarding-orbit orbit-two" /><span className="onboarding-star" /><span className="onboarding-planet" /><span className="onboarding-moon" /></div>
          <div className="onboarding-side-note"><span className="eyebrow"><span /> YOUR DATA STAYS LOCAL</span><p>{store.preferences.onboardingStatus === 'completed' ? 'You can replay this tour at any time from Settings.' : 'Skip whenever you like. Revisit the tutorial from Settings.'}</p><Link to="/how-to-use">Open the field guide <ArrowUpRight size={12} /></Link></div>
        </aside>
      </section>
    </div>
  )
}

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
  Lightbulb,
  LockKeyhole,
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
    short: 'A visual home for your ideas.',
    body: 'Learniverse gives your projects, interests, and ideas a place of their own. Add items, notes, and memories, then connect them in a way that makes sense to you.',
    action: 'Explore public workspaces',
    to: '/explore',
  },
  {
    id: 'create',
    number: '02',
    title: 'Create a workspace',
    short: 'Start with a name and an idea.',
    body: 'Choose a name, add a short description, pick a category and colors, then create. New workspaces start private. Add and arrange items in the editor.',
    action: 'Create a workspace',
    to: '/create',
  },
  {
    id: 'customize',
    number: '03',
    title: 'Add and customize items',
    short: 'Make each part your own.',
    body: 'Add main items, related items, accents, or backgrounds as visual building blocks. Select one to edit its name, description, notes, color, size, position, tags, and links.',
    action: 'Try the creator tour',
    to: '/create?guided=1',
  },
  {
    id: 'organize',
    number: '04',
    title: 'Organize your work',
    short: 'Keep everything easy to find.',
    body: 'Rename, duplicate, filter, and sort your workspaces in My workspaces. Add them to collections such as Favorites or In progress, and choose who can see each one.',
    action: 'Open My workspaces',
    to: '/my-universes',
  },
  {
    id: 'library',
    number: '05',
    title: 'Use My Library',
    short: 'Keep useful things together.',
    body: 'Save ideas, notes, memories, projects, research, stories, and images. Link a library item to a workspace item to find it from its details.',
    action: 'Open My Library',
    to: '/library',
  },
  {
    id: 'explore',
    number: '06',
    title: 'Explore public workspaces',
    short: 'See what the community is making.',
    body: 'Search public workspaces by name, creator, or category. Like and save work, visit creator profiles, and make a private copy of work that allows remixing.',
    action: 'Explore workspaces',
    to: '/explore',
  },
  {
    id: 'privacy',
    number: '07',
    title: 'Privacy & sharing',
    short: 'Choose who can see your work.',
    body: 'Private workspaces are only for you, Unlisted workspaces open through a direct link, and Public workspaces can appear in Explore. Local work stays in this browser; signed-in work syncs with your account.',
    action: 'Review privacy settings',
    to: '/settings',
  },
] as const

const helpTopics = [
  {
    category: 'Getting Started',
    icon: Sparkles,
    questions: [
      ['What is a workspace in Learniverse?', 'It is a visual space for an idea, collection, project, story, or memory. Add items you can arrange and describe.'],
      ['Where should I begin?', 'Create a workspace with a name and color palette, then add or rename items in the editor. The optional guided tour walks you through the basics.'],
      ['Can I take a tour again?', 'Yes. Open Settings and choose Revisit guided onboarding. How to Use and Help Center are also available from the navigation and footer.'],
    ],
  },
  {
    category: 'Workspace Creation',
    icon: Layers3,
    questions: [
      ['How do I create a workspace?', 'Choose Create in the navigation, enter a name and optional description, select a category and colors, then create it. A new workspace starts private and is saved in this browser or your signed-in account.'],
      ['Can I duplicate or remix a workspace?', 'You can duplicate your own workspace from My workspaces. Public workspaces that allow remixing can be copied into a new private workspace with creator attribution.'],
    ],
  },
  {
    category: 'Customization',
    icon: Layers3,
    questions: [
      ['What do the different item types mean?', 'They are flexible building blocks. Use main items for major parts of an idea and related items or accents for smaller details.'],
      ['What can I change on an item?', 'You can edit its name, description, notes, color, size, position, tags, links, and which main item it is connected to.'],
      ['Can I move around the 3D view?', 'Drag to rotate, scroll or pinch to zoom, and select items in the scene or item list.'],
    ],
  },
  {
    category: 'My Library',
    icon: BookOpen,
    questions: [
      ['What belongs in My Library?', 'Notes, ideas, memories, projects, research, stories, and collections. Items can have descriptions, tags, links, and an optional image.'],
      ['How do I attach a library item to an item?', 'Create or edit an entry and choose a workspace item in the attachment field. The entry then appears on that item’s details page.'],
      ['Where are my images stored?', 'Without an account, images stay in this browser. When you are signed in, they are stored with your workspace.'],
    ],
  },
  {
    category: 'Explore & Community',
    icon: Compass,
    questions: [
      ['Which workspaces appear in Explore?', 'Without an account, Explore includes sample public work. When you are signed in, it shows workspaces marked Public. Private and Unlisted workspaces are not shown.'],
      ['What happens when I save or like a workspace?', 'Without an account, these choices stay on this device. When you are signed in, saves and likes sync to your account and public like totals are shared.'],
      ['Can I follow a creator?', 'Without an account, follows stay on this device. When you are signed in, they sync to your account. Following does not send notifications.'],
    ],
  },
  {
    category: 'Privacy & Sharing',
    icon: Shield,
    questions: [
      ['What do Private, Unlisted, and Public mean?', 'Private is only for you. Unlisted stays out of Explore and opens through its direct link. Public appears in Explore and public creator profiles. Signed-in accounts keep private workspaces visible only to their owner; work saved in this browser is not secure storage.'],
      ['Can someone on another device open my workspace link?', 'Yes, when account sync is available and the workspace is Unlisted or Public. Without account sync, workspace data stays in the browser where it was created.'],
      ['Is Private mode secure?', 'Signed-in accounts keep private workspaces visible only to their owner. Without an account, work is saved in this browser and is not secure storage.'],
    ],
  },
  {
    category: 'Account Settings',
    icon: LockKeyhole,
    questions: [
      ['Can I use an account?', 'When account services are available, you can sign up, sign in, and reset your password. Without them, work stays in this browser.'],
      ['How do I back up or move my data?', 'After signing in, you can move work saved in this browser to your account; the original copy is kept. Choose Download backup in Settings to keep a copy.'],
      ['How do I change reduced motion?', 'Open Settings and toggle Reduced motion. The 3D scene and interface respect that preference; the system-level reduced-motion setting is also honored.'],
    ],
  },
  {
    category: 'FAQs',
    icon: CircleHelp,
    questions: [
      ['Will my work disappear if I clear my browser data?', 'Without an account, clearing this site’s saved data removes work stored here. Moving it to your account keeps the original and saves a separate copy.'],
      ['Why is a shared link unavailable elsewhere?', 'Using a link on another device requires account sync. Without it, workspace data stays in the browser where it was created.'],
      ['Can I use Learniverse offline?', 'The app needs to load in a browser first. Cloud mode requires a network connection for authentication and synchronization; full offline behavior is not guaranteed.'],
    ],
  },
]

const onboardingSteps = [
  { title: 'Welcome to Learniverse.', label: 'GETTING STARTED', description: 'Learniverse is a place to collect ideas, create workspaces, and explore what others are making.' },
  { title: 'Start with an idea.', label: 'CREATE A WORKSPACE', description: 'Name a workspace, choose a color palette, and add a short description. New workspaces are private by default.' },
  { title: 'Make it your own.', label: 'ADD AND EDIT ITEMS', description: 'Select an item in the 3D view or list. In your own workspace, you can add and customize items.' },
  { title: 'Keep useful things together.', label: 'MY LIBRARY', description: 'Save notes, ideas, memories, projects, and images, then connect them to workspace items.' },
  { title: 'Choose what to share.', label: 'PRIVACY & SHARING', description: 'Private, Unlisted, and Public settings let you choose who can see each workspace.' },
]

export function HowToUsePage() {
  const [activeId, setActiveId] = useState<string>(guideTopics[0].id)
  const reducedMotion = useReducedMotion()
  const activeTopic = guideTopics.find((topic) => topic.id === activeId) ?? guideTopics[0]

  return (
    <div className="page-container how-to-page">
      <section className="guidance-hero">
        <div className="guidance-hero-orbit"><span /><i /></div>
        <div className="eyebrow"><span /> QUICK GUIDE</div>
        <h1>How to use<br /><em>Learniverse.</em></h1>
        <p>A friendly guide to creating workspaces, keeping ideas together, and exploring community projects.</p>
        <div className="guidance-hero-actions">
          <Link className="button button-primary" to="/onboarding"><Play size={14} /> Start the guided tour</Link>
          <Link className="button button-glass" to="/help"><CircleHelp size={14} /> Help Center</Link>
        </div>
      </section>

      <section className="guide-overview">
        <div className="guide-topic-nav" aria-label="How to use topics">
          <div className="eyebrow"><span className="eyebrow-index">01</span> CHOOSE A TOPIC</div>
          {guideTopics.map((topic) => (
            <button type="button" key={topic.id} className={topic.id === activeId ? 'is-selected' : ''} aria-current={topic.id === activeId ? 'step' : undefined} onClick={() => setActiveId(topic.id)}>
              <span>{topic.number}</span><span><strong>{topic.title}</strong><small>{topic.short}</small></span><ArrowUpRight size={13} />
            </button>
          ))}
        </div>
        <motion.article className="guide-topic-detail" key={activeTopic.id} initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : .22 }}>
          <span className="guide-topic-number">{activeTopic.number} / QUICK GUIDE</span>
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
        <span className="guidance-callout-icon"><BookOpen size={19} /></span>
        <div><span className="eyebrow">READY WHEN YOU ARE</span><h2>Start with one small idea.</h2><p>The guided tour is optional, can be skipped, and is always available from Workspace Settings.</p></div>
        <Link className="button button-primary" to="/onboarding">Start the tour <ArrowUpRight size={14} /></Link>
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
        <div className="eyebrow"><span /> HELP & ANSWERS</div>
        <h1>Here when you<br /><em>need a hand.</em></h1>
        <p>Find practical answers about creating, organizing, sharing, and managing your work.</p>
        <label className="help-search"><Search size={16} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search help topics..." aria-label="Search Help Center" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">Clear</button>}</label>
      </section>
      <div className="help-category-list" aria-label="Help categories">
        {['All topics', ...helpTopics.map((topic) => topic.category)].map((category) => <button key={category} className={category === selectedCategory ? 'is-selected' : ''} type="button" aria-pressed={category === selectedCategory} onClick={() => setSelectedCategory(category)}>{category}</button>)}
      </div>
      <div className="help-results-label"><span>{totalQuestions} answers</span><span>HELP CENTER</span></div>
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
        <div className="empty-world-state"><span><Search size={21} /></span><h2>No answers found.</h2><p>Try a shorter search or select All topics.</p><button className="button button-glass" type="button" onClick={() => { setQuery(''); setSelectedCategory('All topics') }}>Reset search</button></div>
      )}
      <section className="help-bottom-links">
        <Link to="/how-to-use"><BookOpen size={16} /><span><strong>How to Use</strong><small>Explore the full field guide.</small></span><ArrowUpRight size={14} /></Link>
        <Link to="/onboarding"><Sparkles size={16} /><span><strong>Guided tour</strong><small>Walk through creating a workspace.</small></span><ArrowUpRight size={14} /></Link>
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
    private: cloudConfigured ? 'Only you can open this workspace.' : 'It stays in this browser and is not secure storage.',
    unlisted: cloudConfigured ? 'It stays out of Explore and opens through its direct link.' : 'It stays out of Explore; local links do not work on other devices.',
    public: cloudConfigured ? 'It can appear in Explore and creator profiles.' : 'It can appear in this browser’s Explore and creator profiles.',
  }

  return (
    <div className="page-container onboarding-page">
      <div className="onboarding-topline"><Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link><span>OPTIONAL TOUR · {cloudConfigured ? 'YOUR ACCOUNT' : 'SAVED ON THIS DEVICE'}</span><button type="button" onClick={skip}>Skip the tour <ArrowUpRight size={13} /></button></div>
      <div className="onboarding-progress" aria-label={`Onboarding step ${step + 1} of ${onboardingSteps.length}`}>
        {onboardingSteps.map((item, index) => <button type="button" key={item.label} aria-label={`Go to step ${index + 1}: ${item.label}`} aria-current={step === index ? 'step' : undefined} className={`${index < step ? 'is-complete' : ''}${step === index ? ' is-current' : ''}`} onClick={() => goToStep(index)}><span>{index < step ? <Check size={12} /> : `0${index + 1}`}</span><i /></button>)}
      </div>
      <div className="onboarding-step-label"><span>{currentStep.label}</span><span>{String(step + 1).padStart(2, '0')} / {String(onboardingSteps.length).padStart(2, '0')}</span></div>
      <section className="onboarding-content">
        <motion.div key={step} className="onboarding-copy" initial={reducedMotion ? false : { opacity: 0, y: 9 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : .22 }}>
          <h1>{currentStep.title}</h1>
          <p>{currentStep.description}</p>
          {step === 0 && <div className="onboarding-welcome-points"><span><Lightbulb size={14} /> Start with an idea</span><span><Layers3 size={14} /> Add items to organize it</span><span><BookOpen size={14} /> Keep notes close</span></div>}
          {step === 1 && <div className="onboarding-create-guide"><span className="guide-step-number">01</span><p><strong>Name your workspace.</strong> Add a description, choose a category and colors. New workspaces are private by default.</p><span className="guide-step-number">02</span><p><strong>Add a few items.</strong> Choose from the editor, then add notes and color.</p></div>}
          {step === 2 && <UniverseGuideDemo />}
          {step === 3 && (
            <div className="onboarding-library-demo">
              <div className="library-demo-orbit"><span /><i /></div>
              <div><div className="eyebrow"><span /> MY LIBRARY</div><h2>Keep useful things together.</h2><p>Save ideas, memories, projects, links, and images; attach them to a workspace item when they belong together.</p><div className="library-demo-tags"><span>IDEA</span><span>MEMORY</span><span>PROJECT</span><span>RESEARCH</span></div></div>
              <Link className="button button-glass" to="/library">Open My Library <ArrowUpRight size={13} /></Link>
            </div>
          )}
          {step === 4 && (
            <div className="onboarding-privacy-demo">
              <div className="privacy-demo-options" role="group" aria-label="Preview workspace sharing options">
                {(['private', 'unlisted', 'public'] as const).map((visibility) => <button key={visibility} type="button" aria-pressed={selectedVisibility === visibility} className={selectedVisibility === visibility ? 'is-selected' : ''} onClick={() => setSelectedVisibility(visibility)}><span>{visibility}</span><small>{visibility === 'private' ? 'Just for you' : visibility === 'unlisted' ? 'Link only' : 'Shown in Explore'}</small></button>)}
              </div>
              <p className="privacy-demo-explanation"><Shield size={15} /> {visibilityCopy[selectedVisibility]} {cloudConfigured ? 'Your account privacy settings apply.' : 'This browser is not secure storage, and local work cannot be shared with others.'}</p>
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
          <div className="onboarding-side-note"><span className="eyebrow"><span /> YOU’RE IN CONTROL</span><p>{store.preferences.onboardingStatus === 'completed' ? 'You can replay this tour at any time from Workspace Settings.' : 'Skip whenever you like. Revisit the tour from Workspace Settings.'}</p><Link to="/how-to-use">Open the quick guide <ArrowUpRight size={12} /></Link></div>
        </aside>
      </section>
    </div>
  )
}

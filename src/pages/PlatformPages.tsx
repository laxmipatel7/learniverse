import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Eye,
  EyeOff,
  Flame,
  LockKeyhole,
  LogOut,
  Orbit,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  Trophy,
  UserRound,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import {
  getMission,
  getTopic,
  getUniverse,
  universes,
  type Topic,
  type Universe,
} from '../data/learning'
import { isUniverseComplete, useProgress } from '../state/ProgressContext'

function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-title-row">
      <div>
        <div className="page-eyebrow"><span />{eyebrow}</div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}

function ProgressBar({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="progress-meter" aria-label={`${label ?? 'Progress'} ${clamped}%`}>
      <div className="progress-meter-track"><span style={{ width: `${clamped}%` }} /></div>
      {label && <span className="progress-meter-label">{label}</span>}
    </div>
  )
}

function CosmicImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <span className={`cosmic-image ${className}${loaded ? ' is-loaded' : ''}`}>
      {!loaded && !failed && <span className="cosmic-image-loading" aria-hidden="true" />}
      {failed ? (
        <span className="cosmic-image-fallback" role="img" aria-label={`${alt} image unavailable`}><i /><b /></span>
      ) : (
        <img src={src} alt={alt} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
      )}
    </span>
  )
}

function UniverseCard({ universe }: { universe: Universe }) {
  const Icon = universe.icon
  return (
    <Link
      className="explore-universe-card"
      to={`/universe/${universe.id}`}
      style={{ '--universe-color': universe.color } as React.CSSProperties}
    >
      <CosmicImage src={universe.image} alt={`${universe.name} universe`} className="explore-card-image" />
      <span className="explore-card-vignette" />
      <span className="explore-card-orb" />
      <span className="explore-card-top"><span><Icon size={16} /></span>{universe.cluster} / {universe.topics.length} ORBITS</span>
      <span className="explore-card-copy">
        <span className="explore-card-category">{universe.category}</span>
        <strong>{universe.name}</strong>
        <span>{universe.description}</span>
      </span>
      <span className="explore-card-foot"><span>{universe.topics.length} planets · {universe.topics.length * 2} missions</span><span className="round-arrow"><ArrowUpRight size={16} /></span></span>
    </Link>
  )
}

export function ExplorePage() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const reducedMotion = useReducedMotion()
  const filters = ['All', 'STEM', 'Humanities', 'Creative', 'Business']
  const matchingUniverses = useMemo(() => {
    const term = query.trim().toLowerCase()
    return universes.filter((universe) => {
      const matchesFilter = filter === 'All' || universe.cluster === filter
      const content = `${universe.name} ${universe.category} ${universe.description} ${universe.topics.map((topic) => topic.name).join(' ')}`.toLowerCase()
      return matchesFilter && (!term || content.includes(term))
    })
  }, [filter, query])

  return (
    <div className="platform-page explore-page">
      <section className="explore-hero">
        <div className="explore-hero-sky" />
        <div className="explore-hero-copy">
          <div className="page-eyebrow"><span /> MULTIVERSE NAVIGATION · 07 GALAXIES</div>
          <h1>Find the universe<br />that <em>pulls you in.</em></h1>
          <p>Every subject is a different sky. Choose a galaxy and follow its orbit wherever curiosity leads.</p>
        </div>
        <div className="explore-hero-visual" aria-hidden="true">
          <span className="explore-hero-ring ring-a" /><span className="explore-hero-ring ring-b" />
          <span className="explore-hero-star"><i /></span>
          <span className="explore-hero-planet ep-a" /><span className="explore-hero-planet ep-b" /><span className="explore-hero-planet ep-c" />
        </div>
      </section>

      <div className="explore-controls">
        <label className="universe-search">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search universes, topics, ideas..."
            aria-label="Search universes and topics"
          />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={15} /></button>}
        </label>
        <div className="universe-filters" aria-label="Filter universes by category">
          {filters.map((item) => (
            <button type="button" key={item} className={filter === item ? 'is-active' : ''} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>
          ))}
        </div>
      </div>

      {matchingUniverses.length > 0 ? (
        <motion.div
          className="explore-universe-grid"
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.35 }}
        >
          {matchingUniverses.map((universe) => <UniverseCard key={universe.id} universe={universe} />)}
        </motion.div>
      ) : (
        <div className="empty-state"><Search size={22} /><h2>No galaxies on this frequency.</h2><p>Try a different search or open all subject clusters.</p><button className="secondary-button" type="button" onClick={() => { setQuery(''); setFilter('All') }}>Reset the map</button></div>
      )}
      <div className="explore-footnote"><Orbit size={15} /> Each galaxy contains planets, missions, and a final mastery star.</div>
    </div>
  )
}

export function UniverseDetailPage() {
  const { universeId = '' } = useParams()
  const universe = getUniverse(universeId)
  const { progress } = useProgress()
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const dragStart = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)

  if (!universe) return <NotFoundPage />

  const completed = universe.topics.filter((topic) => progress.completedTopics.includes(topic.id)).length
  const allComplete = completed === universe.topics.length
  const progressPercent = Math.round((completed / universe.topics.length) * 100)

  const startPan = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button, a')) return
    dragStart.current = { x: event.clientX, y: event.clientY, originX: pan.x, originY: pan.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const movePan = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return
    setPan({
      x: dragStart.current.originX + event.clientX - dragStart.current.x,
      y: dragStart.current.originY + event.clientY - dragStart.current.y,
    })
  }
  const stopPan = () => { dragStart.current = null }

  return (
    <div className="platform-page universe-detail-page">
      <Link to="/explore" className="back-link"><ArrowLeft size={15} /> All universes</Link>
      <section className="universe-detail-hero" style={{ '--universe-color': universe.color } as React.CSSProperties}>
        <CosmicImage src={universe.image} alt={`${universe.name} universe`} className="universe-detail-image" />
        <span className="detail-hero-shade" />
        <span className="detail-hero-orb" />
        <div className="universe-detail-intro">
          <div className="page-eyebrow"><span /> {universe.cluster} · {universe.category}</div>
          <h1>{universe.name}<br /><em>Universe</em></h1>
          <p>{universe.description} Chart your course through each planet, then bring it all together at the mastery star.</p>
          <div className="universe-progress-line">
            <ProgressBar value={progressPercent} label={`${completed} / ${universe.topics.length} planets mastered`} />
            <span>{progressPercent}%</span>
          </div>
        </div>
      </section>

      <div className="map-toolbar">
        <div><span className="live-indicator" /> SYSTEM MAP <span className="toolbar-muted">/ DRAG TO PAN · SELECT A PLANET TO DOCK</span></div>
        <div className="zoom-controls">
          <button type="button" aria-label="Zoom out" disabled={zoom <= 0.8} onClick={() => setZoom((value) => Math.max(0.8, Number((value - 0.1).toFixed(1))))}><ZoomOut size={15} /></button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Zoom in" disabled={zoom >= 1.5} onClick={() => setZoom((value) => Math.min(1.5, Number((value + 0.1).toFixed(1))))}><ZoomIn size={15} /></button>
          <button type="button" aria-label="Reset map position" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}><Compass size={15} /></button>
        </div>
      </div>

      <div
        className="interactive-system-map"
        style={{ '--universe-color': universe.color } as React.CSSProperties}
        ref={mapRef}
        onPointerDown={startPan}
        onPointerMove={movePan}
        onPointerUp={stopPan}
        onPointerCancel={stopPan}
        onLostPointerCapture={stopPan}
      >
        <div className="map-nebula" />
        <div className="map-star-dust" />
        <div className="map-stage"         style={{ transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})` }}>
          <span className="map-orbit map-orbit-one" /><span className="map-orbit map-orbit-two" /><span className="map-orbit map-orbit-three" /><span className="map-orbit map-orbit-four" />
          {universe.topics.map((topic, index) => {
            const previousTopic = universe.topics[index - 1]
            const isComplete = progress.completedTopics.includes(topic.id)
            const isUnlocked = index === 0 || Boolean(previousTopic && progress.completedTopics.includes(previousTopic.id))
            return (
              <Link
                key={topic.id}
                to={`/planet/${topic.id}`}
                className={`map-planet map-planet-${index + 1}${isComplete ? ' is-complete' : ''}${!isUnlocked ? ' is-locked' : ''}`}
                style={{ '--planet-color': topic.color } as React.CSSProperties}
                aria-label={`${isUnlocked ? 'Open' : 'Locked'} planet ${topic.name}${isComplete ? ', completed' : ''}`}
                aria-disabled={!isUnlocked}
                onClick={(event) => { if (!isUnlocked) event.preventDefault() }}
              >
                <span className="map-planet-body"><i /></span>
                <span className="map-planet-label">{topic.name}<small>{isComplete ? 'MASTERY LOGGED' : isUnlocked ? topic.difficulty.toUpperCase() : 'LOCKED ORBIT'}</small></span>
                {!isUnlocked && <span className="planet-lock"><LockKeyhole size={12} /></span>}
                {isComplete && <span className="planet-check"><Check size={12} /></span>}
              </Link>
            )
          })}
          {allComplete ? (
            <Link to={`/star/${universe.id}`} className="map-mastery-star"><span><Sparkles size={24} /></span><strong>Mastery Star</strong><small>FINAL CHALLENGE</small></Link>
          ) : (
            <div className="map-mastery-star is-locked" aria-label="Mastery star locked until every planet is complete">
              <span><Star size={23} /></span><strong>Mastery Star</strong><small>{completed} / {universe.topics.length} PLANETS COMPLETE</small>
            </div>
          )}
        </div>
        <div className="map-coordinate">SECTOR {universe.id.toUpperCase()} / ORBITAL CARTOGRAPHY</div>
      </div>

      <div className="planet-route-list">
        {universe.topics.map((topic, index) => {
          const previousTopic = universe.topics[index - 1]
          const isComplete = progress.completedTopics.includes(topic.id)
          const isUnlocked = index === 0 || Boolean(previousTopic && progress.completedTopics.includes(previousTopic.id))
          return (
            <Link key={topic.id} to={`/planet/${topic.id}`} className={`planet-route-row${!isUnlocked ? ' is-locked' : ''}`} onClick={(event) => { if (!isUnlocked) event.preventDefault() }}>
              <span className="route-index">0{index + 1}</span><span className="route-planet-dot" style={{ '--planet-color': topic.color } as React.CSSProperties}>{isComplete ? <Check size={13} /> : !isUnlocked ? <LockKeyhole size={12} /> : null}</span>
              <span className="route-topic"><strong>{topic.name}</strong><small>{topic.difficulty} · {topic.minutes} min · {topic.missions.length} missions</small></span>
              <span className="route-status">{isComplete ? 'COMPLETE' : isUnlocked ? 'OPEN ORBIT' : 'LOCKED'}</span><ChevronRight size={16} />
            </Link>
          )
        })}
      </div>
    </div>
  )
}

function findTopicUniverse(topicId: string) {
  return universes.find((universe) => universe.topics.some((topic) => topic.id === topicId))
}

function topicUnlocked(universe: Universe, topic: Topic, completedTopics: string[]) {
  const index = universe.topics.findIndex((item) => item.id === topic.id)
  return index === 0 || completedTopics.includes(universe.topics[index - 1].id)
}

export function PlanetDetailPage() {
  const { planetId = '' } = useParams()
  const topic = getTopic(planetId)
  const universe = findTopicUniverse(planetId)
  const { progress, recordVisit } = useProgress()
  useEffect(() => {
    const visitedTopic = getTopic(planetId)
    if (visitedTopic) recordVisit(visitedTopic.id)
  }, [planetId, recordVisit])

  if (!topic || !universe) return <NotFoundPage />
  const unlocked = topicUnlocked(universe, topic, progress.completedTopics)
  const completed = progress.completedMissions.filter((missionId) => topic.missions.some((mission) => mission.id === missionId)).length
  const percent = Math.round((completed / topic.missions.length) * 100)
  const firstIncomplete = topic.missions.find((mission) => !progress.completedMissions.includes(mission.id))

  if (!unlocked) {
    const previous = universe.topics[universe.topics.indexOf(topic) - 1]
    return (
      <div className="platform-page locked-page">
        <div className="locked-planet-art"><span /></div>
        <div className="page-eyebrow"><span /> ORBIT NOT YET CHARTED</div>
        <h1>{topic.name} is beyond this orbit.</h1>
        <p>Complete {previous.name} to unlock this planet and continue your journey through the {universe.name} universe.</p>
        <Link className="primary-button" to={`/planet/${previous.id}`}>Return to {previous.name} <ArrowRight size={16} /></Link>
      </div>
    )
  }

  return (
    <div className="platform-page planet-detail-page">
      <Link to={`/universe/${universe.id}`} className="back-link"><ArrowLeft size={15} /> {universe.name} system</Link>
      <section className="planet-overview-panel" style={{ '--universe-color': universe.color, '--planet-color': topic.color } as React.CSSProperties}>
        <div className="planet-overview-art">
          <span className="planet-overview-orbit orbit-1" /><span className="planet-overview-orbit orbit-2" />
          <span className="planet-overview-sphere"><i /></span><span className="planet-overview-moon" />
          <span className="planet-overview-coordinate">WORLD / {topic.id.toUpperCase()}</span>
        </div>
        <div className="planet-overview-copy">
          <div className="page-eyebrow"><span /> {universe.name.toUpperCase()} · {topic.level.toUpperCase()}</div>
          <h1>{topic.name}</h1>
          <p>{topic.description}</p>
          <div className="planet-facts">
            <span><Target size={14} /> {topic.difficulty}</span>
            <span><Clock3 size={14} /> {topic.minutes} min</span>
            <span><BookOpen size={14} /> {topic.missions.length} missions</span>
          </div>
          <ProgressBar value={percent} label={`${completed} of ${topic.missions.length} missions complete`} />
          {firstIncomplete ? (
            <Link className="primary-button" to={`/mission/${firstIncomplete.id}`}>Start learning <ArrowRight size={16} /></Link>
          ) : (
            <div className="completion-note"><CheckCircle2 size={17} /> Planet mastered · {topic.name} orbit complete</div>
          )}
        </div>
      </section>

      <div className="planet-detail-columns">
        <section className="planet-content-section">
          <div className="section-kicker">MISSION LOG · {topic.missions.length} TRANSMISSIONS</div>
          <h2>Explore this planet.</h2>
          <div className="mission-list">
            {topic.missions.map((mission, index) => {
              const isComplete = progress.completedMissions.includes(mission.id)
              const missionOpen = index === 0 || progress.completedMissions.includes(topic.missions[index - 1].id)
              return (
                <Link
                  to={`/mission/${mission.id}`}
                  key={mission.id}
                  className={`mission-list-card${isComplete ? ' is-complete' : ''}${!missionOpen ? ' is-locked' : ''}`}
                  onClick={(event) => { if (!missionOpen) event.preventDefault() }}
                  aria-disabled={!missionOpen}
                >
                  <span className="mission-card-index">{isComplete ? <CheckCircle2 size={18} /> : !missionOpen ? <LockKeyhole size={16} /> : <span>0{index + 1}</span>}</span>
                  <span className="mission-card-copy"><strong>{mission.title}</strong><small>{mission.summary}</small></span>
                  <span className="mission-card-xp"><Sparkles size={13} /> {mission.xp} XP</span>
                  <ChevronRight size={16} />
                </Link>
              )
            })}
          </div>
        </section>
        <aside className="planet-side-panel">
          <div className="section-kicker">NAVIGATION LOG</div>
          <h3>Before you land</h3>
          <p>Recommended knowledge before this orbit:</p>
          {topic.prerequisites.length ? (
            topic.prerequisites.map((id) => {
              const prerequisite = getTopic(id)
              return prerequisite ? <Link className="prerequisite-link" key={id} to={`/planet/${id}`}><CheckCircle2 size={14} /> {prerequisite.name}</Link> : null
            })
          ) : <div className="prerequisite-link"><Sparkles size={14} /> No prerequisites · open orbit</div>}
          <div className="planet-reward"><span><Award size={17} /></span><div><strong>Planetary sigil</strong><small>Complete both missions to earn a badge and 80 bonus XP.</small></div></div>
          <Link className="side-universe-link" to={`/universe/${universe.id}`}>Return to orbital map <ArrowUpRight size={14} /></Link>
        </aside>
      </div>
    </div>
  )
}

export function MissionPage() {
  const { missionId = '' } = useParams()
  return <MissionContent key={missionId} missionId={missionId} />
}

function MissionContent({ missionId }: { missionId: string }) {
  const mission = getMission(missionId)
  const { progress, completeMission, recordVisit } = useProgress()
  const [choice, setChoice] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  useEffect(() => {
    const visitedMission = getMission(missionId)
    if (visitedMission) recordVisit(visitedMission.topic.id)
  }, [missionId, recordVisit])

  if (!mission) return <NotFoundPage />

  const { topic, universe } = mission
  const index = topic.missions.findIndex((item) => item.id === mission.id)
  const previousMission = topic.missions[index - 1]
  const nextMission = topic.missions[index + 1]
  const previousTopic = universe.topics[universe.topics.findIndex((item) => item.id === topic.id) - 1]
  const unlocked = topicUnlocked(universe, topic, progress.completedTopics) &&
    (index === 0 || progress.completedMissions.includes(previousMission.id))
  const isComplete = progress.completedMissions.includes(mission.id)
  const correct = choice === mission.quiz.answer
  const completedHere = topic.missions.filter((item) => progress.completedMissions.includes(item.id)).length

  if (!unlocked) {
    return (
      <div className="platform-page locked-page">
        <div className="locked-planet-art"><span /></div>
        <div className="page-eyebrow"><span /> MISSION SIGNAL LOCKED</div>
        <h1>This transmission is not in orbit yet.</h1>
        <p>Complete the preceding lesson to unlock this mission.</p>
        <Link className="primary-button" to={`/planet/${topic.id}`}>Back to {topic.name} <ArrowRight size={16} /></Link>
      </div>
    )
  }

  const handleComplete = () => {
    if (!checked || !correct) return
    completeMission(mission.id)
  }

  return (
    <div className="platform-page mission-page">
      <div className="mission-topline">
        <Link to={`/planet/${topic.id}`} className="back-link"><ArrowLeft size={15} /> {topic.name}</Link>
        <div className="mission-progress-copy">{completedHere + (isComplete ? 0 : 1)} / {topic.missions.length} transmissions</div>
      </div>
      <ProgressBar value={(completedHere / topic.missions.length) * 100} />
      <div className="learning-layout">
        <aside className="learning-sidebar">
          <div className="learning-sidebar-title"><span className="planet-sidebar-orb" /> {universe.name.toUpperCase()}</div>
          <h2>{topic.name}</h2>
          <div className="lesson-navigation">
            {topic.missions.map((item, itemIndex) => {
              const itemDone = progress.completedMissions.includes(item.id)
              const itemUnlocked = itemIndex === 0 || progress.completedMissions.includes(topic.missions[itemIndex - 1].id)
              return (
                <Link to={`/mission/${item.id}`} key={item.id} className={`lesson-nav-item${item.id === mission.id ? ' is-current' : ''}${itemDone ? ' is-done' : ''}${!itemUnlocked ? ' is-locked' : ''}`} onClick={(event) => { if (!itemUnlocked) event.preventDefault() }}>
                  <span>{itemDone ? <Check size={13} /> : !itemUnlocked ? <LockKeyhole size={12} /> : `0${itemIndex + 1}`}</span>{item.title}
                </Link>
              )
            })}
          </div>
          <Link to={`/universe/${universe.id}`} className="learning-system-link"><Orbit size={14} /> Open system map</Link>
        </aside>
        <article className="learning-content">
          <div className="learning-overline">TRANSMISSION {String(index + 1).padStart(2, '0')} · {topic.difficulty.toUpperCase()} · {topic.minutes} MIN</div>
          <h1>{mission.title}</h1>
          <p className="learning-lead">{mission.lesson.intro}</p>
          {mission.lesson.sections.map((section) => (
            <section className="lesson-section" key={section.title}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
            </section>
          ))}
          <div className="lesson-takeaway"><Sparkles size={17} /><div><strong>Signal to remember</strong><p>{mission.lesson.takeaway}</p></div></div>
          <section className="quiz-panel">
            <div className="section-kicker"><CircleHelp size={13} /> CHECK YOUR ORBIT</div>
            <h2>{mission.quiz.prompt}</h2>
            <div className="quiz-choices">
              {mission.quiz.choices.map((option, optionIndex) => (
                <label key={option} className={`quiz-choice${choice === optionIndex ? ' is-selected' : ''}${checked && choice === optionIndex ? correct ? ' is-correct' : ' is-incorrect' : ''}`}>
                  <input type="radio" name={`quiz-${mission.id}`} checked={choice === optionIndex} onChange={() => { setChoice(optionIndex); setChecked(false) }} />
                  <span className="quiz-choice-marker">{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span>
                </label>
              ))}
            </div>
            {checked && <p className={`quiz-feedback${correct ? ' is-correct' : ' is-incorrect'}`} role="status">{correct ? mission.quiz.explanation : 'Not quite. Revisit the lesson signal and try another answer.'}</p>}
            {!checked && <button className="secondary-button" type="button" disabled={choice === null} onClick={() => setChecked(true)}>Check answer <Check size={15} /></button>}
          </section>
          {isComplete ? (
            <div className="mission-complete-banner"><CheckCircle2 size={19} /><div><strong>Transmission complete</strong><span>Your progress is saved on this device.</span></div><span className="mission-earned-xp">+{mission.xp} XP</span></div>
          ) : (
            <button className="primary-button complete-mission-button" type="button" disabled={!checked || !correct} onClick={handleComplete}>Complete mission <Sparkles size={15} /> +{mission.xp} XP</button>
          )}
          <div className="lesson-footer-nav">
            {previousMission ? <Link to={`/mission/${previousMission.id}`}><ChevronLeft size={15} /> Previous lesson</Link> : previousTopic ? <Link to={`/planet/${previousTopic.id}`}><ChevronLeft size={15} /> Previous planet</Link> : <span />}
            {nextMission ? <Link to={`/mission/${nextMission.id}`}>Next lesson <ChevronRight size={15} /></Link> : isComplete ? <Link to={`/universe/${universe.id}`}>Back to the system <Orbit size={14} /></Link> : <span className="next-locked">Complete mission to continue <LockKeyhole size={13} /></span>}
          </div>
        </article>
      </div>
    </div>
  )
}

export function StarChallengePage() {
  const { universeId = '' } = useParams()
  const universe = getUniverse(universeId)
  const { progress, completeStar } = useProgress()
  const [timed, setTimed] = useState(false)
  const [started, setStarted] = useState(false)
  const [remaining, setRemaining] = useState(120)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const isComplete = progress.completedStars.includes(universeId)
  const unlocked = universe ? isUniverseComplete(progress.completedTopics, universeId) : false
  const questions = useMemo(() => universe?.topics.map((topic) => ({
    topic: topic.name,
    question: topic.missions[0].quiz,
  })) ?? [], [universe])

  useEffect(() => {
    if (!started || !timed || submitted || remaining <= 0) return
    const timer = window.setTimeout(() => {
      const nextRemaining = Math.max(0, remaining - 1)
      setRemaining(nextRemaining)
      if (nextRemaining === 0) setSubmitted(true)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [remaining, started, submitted, timed])

  if (!universe) return <NotFoundPage />
  if (!unlocked) {
    const completed = universe.topics.filter((topic) => progress.completedTopics.includes(topic.id)).length
    return (
      <div className="platform-page locked-page star-locked-page">
        <div className="mastery-star-locked"><Star size={42} /></div>
        <div className="page-eyebrow"><span /> FINAL STAR · SEALED</div>
        <h1>The mastery star is not aligned yet.</h1>
        <p>Complete all {universe.topics.length} planets in {universe.name} to unlock this combined challenge. Your map is currently at {completed} of {universe.topics.length}.</p>
        <ProgressBar value={(completed / universe.topics.length) * 100} label={`${completed} / ${universe.topics.length} planets complete`} />
        <Link className="primary-button" to={`/universe/${universe.id}`}>Return to the system <Orbit size={16} /></Link>
      </div>
    )
  }

  const submitChallenge = () => {
    const result = questions.reduce((total, question, index) => total + (answers[index] === question.question.answer ? 1 : 0), 0)
    setScore(result)
    setSubmitted(true)
    if (result >= Math.ceil(questions.length * 0.75)) completeStar(universe.id)
  }

  return (
    <div className="platform-page star-challenge-page">
      <Link to={`/universe/${universe.id}`} className="back-link"><ArrowLeft size={15} /> {universe.name} system</Link>
      <section className="star-challenge-heading">
        <div className="mastery-star-art"><span><Sparkles size={31} /></span></div>
        <div className="page-eyebrow"><span /> THE FINAL ORBIT · {universe.name.toUpperCase()}</div>
        <h1>Bring the whole<br /><em>universe together.</em></h1>
        <p>A mixed-signal mastery challenge drawn from every planet in this system. Earn your mastery sigil and 250 XP with a score of at least 75%.</p>
        {!started && !isComplete && (
          <div className="challenge-options">
            <button type="button" className={!timed ? 'is-selected' : ''} aria-pressed={!timed} onClick={() => setTimed(false)}><Clock3 size={15} /> Untimed</button>
            <button type="button" className={timed ? 'is-selected' : ''} aria-pressed={timed} onClick={() => setTimed(true)}><Flame size={15} /> 2-minute orbit</button>
            <button type="button" className="primary-button" onClick={() => setStarted(true)}>Begin challenge <ArrowRight size={15} /></button>
          </div>
        )}
        {started && timed && !submitted && <div className={`challenge-timer${remaining < 30 ? ' is-low' : ''}`}><Clock3 size={16} /> {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')} REMAINING</div>}
        {isComplete && <div className="mission-complete-banner"><Award size={19} /><div><strong>Mastery sigil earned</strong><span>This universe's final star is yours.</span></div><span className="mission-earned-xp">+250 XP</span></div>}
      </section>

      {started && !isComplete && (
        <div className="challenge-question-list">
          {questions.map((question, questionIndex) => (
            <section className="challenge-question" key={question.topic}>
              <div className="section-kicker">SIGNAL 0{questionIndex + 1} · {question.topic.toUpperCase()}</div>
              <h2>{question.question.prompt}</h2>
              <div className="quiz-choices">
                {question.question.choices.map((option, optionIndex) => (
                  <label key={option} className={`quiz-choice${answers[questionIndex] === optionIndex ? ' is-selected' : ''}`}>
                    <input type="radio" name={`challenge-${questionIndex}`} checked={answers[questionIndex] === optionIndex} disabled={submitted} onChange={() => setAnswers((current) => ({ ...current, [questionIndex]: optionIndex }))} />
                    <span className="quiz-choice-marker">{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span>
                  </label>
                ))}
              </div>
            </section>
          ))}
          {!submitted ? (
            <button className="primary-button" type="button" disabled={Object.keys(answers).length !== questions.length} onClick={submitChallenge}>Submit mastery signals <Sparkles size={16} /></button>
          ) : (
            <div className={`challenge-result${(score ?? 0) >= Math.ceil(questions.length * 0.75) ? ' is-passed' : ''}`} role="status">
              <Trophy size={22} /><div><strong>{score ?? 0} / {questions.length} correct</strong><span>{(score ?? 0) >= Math.ceil(questions.length * 0.75) ? 'Mastery confirmed. The sigil and XP are yours.' : 'Not quite at mastery yet. Revisit the planets and take another orbit.'}</span></div>
              {(score ?? 0) < Math.ceil(questions.length * 0.75) && <button className="secondary-button" type="button" onClick={() => { setAnswers({}); setSubmitted(false); setScore(null); setRemaining(120); setStarted(false) }}>Retry challenge</button>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' | 'forgot' }) {
  const navigate = useNavigate()
  const { setUser } = useProgress()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    setFormError('')
    if (mode === 'forgot') {
      setMessage('Demo only: no email was sent and no password was changed.')
      return
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setFormError('Those passwords do not match yet.')
      return
    }
    const displayName = mode === 'signup' ? name.trim() : email.split('@')[0].replace(/[._-]/g, ' ')
    setUser({ name: displayName || 'Explorer', email: email.trim().toLowerCase() })
    navigate('/dashboard')
  }

  const title = mode === 'signup' ? 'Chart your first orbit.' : mode === 'forgot' ? 'Find your way back.' : 'Welcome back, explorer.'

  return (
    <div className="auth-shell">
      <Link className="auth-brand" to="/"><span className="platform-brand-mark"><Orbit size={19} /></span> LEARNI<span>VERSE</span></Link>
      <div className="auth-cosmos" aria-hidden="true"><span className="auth-planet" /><span className="auth-orbit" /><span className="auth-star" /></div>
      <div className="auth-card">
        <div className="page-eyebrow"><span /> {mode === 'forgot' ? 'RECOVERY TRANSMISSION' : 'MISSION CONTROL · DEMO ACCOUNT'}</div>
        <h1>{title}</h1>
        <p className="auth-intro">{mode === 'signup' ? 'A universe of learning is one small step away.' : mode === 'forgot' ? 'Enter your email to preview the recovery flow.' : 'Pick up where your curiosity left off.'}</p>
        <div className="demo-notice"><ShieldAlert size={15} /><span>Frontend demo only. No secure authentication or account service is connected.</span></div>
        <form className="cosmic-form" onSubmit={submit}>
          {mode === 'signup' && <label>Explorer name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} placeholder="How should we call you?" /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@theuniverse.com" /></label>
          {mode !== 'forgot' && (
            <label>Password
              <span className="password-field">
                <input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} placeholder="At least 8 characters" />
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </span>
            </label>
          )}
          {mode === 'signup' && <label>Confirm password<input type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} placeholder="Enter your password again" /></label>}
          {formError && <p className="form-feedback is-error" role="alert">{formError}</p>}
          {message && <p className="form-feedback" role="status">{message}</p>}
          <button className="primary-button auth-submit" type="submit">{mode === 'signup' ? 'Create demo profile' : mode === 'forgot' ? 'Preview recovery' : 'Enter the universe'} <ArrowRight size={16} /></button>
        </form>
        {mode === 'login' && <Link className="auth-sub-link" to="/forgot-password">Forgot your password?</Link>}
        <div className="auth-switch">{mode === 'login' ? <>New to the multiverse? <Link to="/signup">Create a demo profile</Link></> : mode === 'signup' ? <>Already have a demo profile? <Link to="/login">Log in</Link></> : <>Remembered it? <Link to="/login">Back to login</Link></>}</div>
        <Link className="auth-home-link" to="/"><ArrowLeft size={14} /> Return to the observatory</Link>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { progress, level } = useProgress()
  const nextMission = universes.flatMap((universe) => universe.topics.flatMap((topic) => topic.missions.map((mission) => ({ universe, topic, mission }))))
    .find(({ topic, mission }) => !progress.completedMissions.includes(mission.id) && topicUnlocked(findTopicUniverse(topic.id)!, topic, progress.completedTopics))
  const recentTopics = progress.visitedTopics.slice(-3).reverse().map((id) => getTopic(id)).filter((topic): topic is Topic => Boolean(topic))
  const dailyMissions = universes.slice(0, 3).map((universe) => universe.topics[0].missions[0])

  return (
    <div className="platform-page dashboard-page">
      <PageTitle eyebrow="PERSONAL FLIGHT DECK" title={`Welcome${progress.user ? `, ${progress.user.name}` : ', explorer'}.`} description="Your next idea is closer than it looks. Pick up where curiosity left off." action={<Link className="primary-button" to="/explore">Explore galaxies <Compass size={15} /></Link>} />
      <div className="dashboard-stat-grid">
        <div className="dashboard-stat xp-stat"><span className="stat-icon"><Sparkles size={17} /></span><small>TOTAL EXPERIENCE</small><strong>{progress.xp}<i> XP</i></strong><span>Level {level} explorer</span><ProgressBar value={(progress.xp % 300) / 3} label={`${progress.xp % 300} / 300 to next level`} /></div>
        <div className="dashboard-stat"><span className="stat-icon warm"><Flame size={17} /></span><small>CURRENT STREAK</small><strong>{progress.streak}<i> days</i></strong><span>{progress.streak ? 'Keep your orbit going.' : 'One mission starts a streak.'}</span></div>
        <div className="dashboard-stat"><span className="stat-icon green"><Orbit size={17} /></span><small>PLANETS MASTERED</small><strong>{progress.completedTopics.length}<i> / {universes.reduce((sum, universe) => sum + universe.topics.length, 0)}</i></strong><span>Across {universes.length} universes</span></div>
        <div className="dashboard-stat"><span className="stat-icon blue"><Award size={17} /></span><small>BADGES EARNED</small><strong>{progress.badges.length}</strong><span>Every sigil marks a first.</span></div>
      </div>

      <div className="dashboard-main-grid">
        <section className="dashboard-feature-card">
          <div className="section-kicker">YOUR NEXT TRANSMISSION</div>
          {nextMission ? (
            <>
              <span className="dashboard-feature-world"><span /></span>
              <div className="dashboard-feature-copy"><div className="page-eyebrow"><span /> {nextMission.universe.name.toUpperCase()} · {nextMission.topic.level.toUpperCase()}</div><h2>{nextMission.mission.title}</h2><p>{nextMission.topic.name}: {nextMission.mission.summary}</p><Link className="primary-button" to={`/mission/${nextMission.mission.id}`}>Continue learning <ArrowRight size={15} /></Link></div>
              <span className="feature-corner-tag">{nextMission.mission.xp} XP · {nextMission.topic.minutes} MIN</span>
            </>
          ) : (
            <div className="dashboard-empty"><Sparkles size={24} /><h2>Every signal received.</h2><p>Choose another universe for your next journey.</p><Link className="primary-button" to="/explore">Explore universes <ArrowRight size={15} /></Link></div>
          )}
        </section>
        <section className="dashboard-side-card">
          <div className="dashboard-section-heading"><div><div className="section-kicker">RECENTLY EXPLORED</div><h2>Your flight log</h2></div><Link to="/profile">All activity <ArrowRight size={14} /></Link></div>
          {recentTopics.length ? recentTopics.map((topic) => {
            const universe = findTopicUniverse(topic.id)
            return <Link className="flight-log-row" key={topic.id} to={`/planet/${topic.id}`}><span className="flight-log-orb" style={{ '--planet-color': topic.color } as React.CSSProperties} /><span><strong>{topic.name}</strong><small>{universe?.name ?? 'Unknown universe'}</small></span><CheckCircle2 size={15} /></Link>
          }) : <div className="empty-inline"><Orbit size={18} /><span>No planets visited yet. Your first orbit is waiting.</span></div>}
        </section>
      </div>

      <section className="daily-section">
        <div className="dashboard-section-heading"><div><div className="section-kicker">TODAY'S FLIGHT PLAN</div><h2>Small missions. Stellar momentum.</h2></div><span className="demo-sample-label">CURATED DEMO MISSIONS</span></div>
        <div className="daily-mission-grid">
          {dailyMissions.map((mission) => {
            const universe = universes.find((item) => item.topics.some((topic) => topic.missions.some((candidate) => candidate.id === mission.id)))!
            const topic = universe.topics.find((item) => item.missions.some((candidate) => candidate.id === mission.id))!
            const done = progress.completedMissions.includes(mission.id)
            return <Link className={`daily-mission-card${done ? ' is-done' : ''}`} key={mission.id} to={`/mission/${mission.id}`}><span className="daily-mission-icon">{done ? <Check size={17} /> : <Target size={17} />}</span><span><small>{universe.name.toUpperCase()}</small><strong>{topic.name}: {mission.title}</strong><i>{mission.xp} XP · 8 min</i></span><ArrowUpRight size={15} /></Link>
          })}
        </div>
      </section>

      <section className="recommendation-section">
        <div className="dashboard-section-heading"><div><div className="section-kicker">UNIVERSES IN YOUR ORBIT</div><h2>Continue charting the unknown.</h2></div><Link to="/explore">All galaxies <ArrowRight size={14} /></Link></div>
        <div className="progress-universe-list">
          {universes.slice(0, 4).map((universe) => {
            const complete = universe.topics.filter((topic) => progress.completedTopics.includes(topic.id)).length
            const percent = Math.round((complete / universe.topics.length) * 100)
            return <Link className="progress-universe-row" key={universe.id} to={`/universe/${universe.id}`}><span className="progress-universe-icon" style={{ '--universe-color': universe.color } as React.CSSProperties}><universe.icon size={16} /></span><span className="progress-universe-name"><strong>{universe.name}</strong><small>{complete} of {universe.topics.length} planets complete</small></span><ProgressBar value={percent} /><span className="progress-universe-percent">{percent}%</span><ChevronRight size={15} /></Link>
          })}
        </div>
      </section>
    </div>
  )
}

export function ProfilePage() {
  const { progress, level, setUser } = useProgress()
  const completeUniverses = universes.filter((universe) => isUniverseComplete(progress.completedTopics, universe.id))
  const completedMissions = universes.flatMap((universe) => universe.topics.flatMap((topic) => topic.missions)).filter((mission) => progress.completedMissions.includes(mission.id))
  const badgeLabel = (badge: string) => {
    if (badge.startsWith('planet:')) return getTopic(badge.slice('planet:'.length))?.name ?? 'Planetary sigil'
    if (badge.startsWith('mastery:')) return `${getUniverse(badge.slice('mastery:'.length))?.name ?? 'Universe'} mastery`
    return badge
  }

  return (
    <div className="platform-page profile-page">
      <PageTitle eyebrow="EXPLORER RECORD" title="Your place in the cosmos." description="A living record of the ideas you have explored and the worlds you have mastered." action={<button className="secondary-button" type="button" onClick={() => setUser(null)}><LogOut size={14} /> Sign out</button>} />
      <section className="profile-identity">
        <span className="profile-avatar"><UserRound size={30} /></span>
        <div><span className="section-kicker">EXPLORER · LEVEL {level}</span><h2>{progress.user?.name ?? 'Curious Explorer'}</h2><p>{progress.user?.email ?? 'Guest profile · progress is stored on this device'}</p></div>
        <div className="profile-xp"><Sparkles size={16} /><strong>{progress.xp}</strong><span>EXPERIENCE</span></div>
      </section>
      <div className="profile-stat-grid">
        <div><span>Learning streak</span><strong><Flame size={17} /> {progress.streak} days</strong></div>
        <div><span>Missions complete</span><strong>{completedMissions.length}</strong></div>
        <div><span>Planets mastered</span><strong>{progress.completedTopics.length}</strong></div>
        <div><span>Mastery stars</span><strong>{progress.completedStars.length}</strong></div>
      </div>
      <section className="profile-section">
        <div className="dashboard-section-heading"><div><div className="section-kicker">COLLECTED IN YOUR ORBITS</div><h2>Badges & sigils</h2></div><span>{progress.badges.length} earned</span></div>
        {progress.badges.length ? <div className="badge-grid">{progress.badges.map((badge) => <div className="badge-card" key={badge}><span><Award size={21} /></span><strong>{badgeLabel(badge)}</strong><small>{badge.startsWith('mastery:') ? 'MASTER OF THE STAR' : 'PLANETARY MASTERY'}</small></div>)}</div> : <div className="empty-inline"><Award size={18} /><span>Your first sigil is earned by completing every mission on a planet.</span><Link to="/explore">Find a planet <ArrowRight size={13} /></Link></div>}
      </section>
      <section className="profile-section">
        <div className="dashboard-section-heading"><div><div className="section-kicker">COMPLETED GALAXIES</div><h2>Worlds made familiar.</h2></div></div>
        {completeUniverses.length ? <div className="completed-universe-list">{completeUniverses.map((universe) => <Link key={universe.id} to={`/star/${universe.id}`}><span className="completed-orb" style={{ '--universe-color': universe.color } as React.CSSProperties}><universe.icon size={17} /></span><span><strong>{universe.name}</strong><small>{progress.completedStars.includes(universe.id) ? 'Mastery star claimed' : 'Final star unlocked'}</small></span><ArrowUpRight size={15} /></Link>)}</div> : <div className="empty-inline"><Orbit size={18} /><span>Complete every planet in a universe to unlock its final star challenge.</span></div>}
      </section>
    </div>
  )
}

const leaderboardSample = {
  weekly: [
    { name: 'Mira Chen', level: 18, xp: 1840, title: 'The Cartographer' },
    { name: 'Noah Reyes', level: 15, xp: 1620, title: 'Orbital Thinker' },
    { name: 'Avery Brooks', level: 14, xp: 1480, title: 'Signal Seeker' },
    { name: 'Samira Patel', level: 12, xp: 1190, title: 'Deep Space Reader' },
    { name: 'Leo Kim', level: 11, xp: 980, title: 'Curious Voyager' },
  ],
  allTime: [
    { name: 'Mira Chen', level: 42, xp: 12840, title: 'Master Cartographer' },
    { name: 'Samira Patel', level: 38, xp: 11120, title: 'Orbit Architect' },
    { name: 'Noah Reyes', level: 35, xp: 9870, title: 'Stellar Scholar' },
    { name: 'Leo Kim', level: 31, xp: 8420, title: 'Signal Seeker' },
    { name: 'Avery Brooks', level: 29, xp: 7760, title: 'Deep Space Reader' },
  ],
}

export function LeaderboardPage() {
  const [period, setPeriod] = useState<'weekly' | 'allTime'>('weekly')
  const rows = leaderboardSample[period]
  const { progress } = useProgress()
  return (
    <div className="platform-page leaderboard-page">
      <PageTitle eyebrow="COMMUNITY FLIGHT LOG" title="Voyagers, side by side." description="A little friendly gravity helps us keep going. Rankings below are sample demo data, not real accounts." />
      <section className="leaderboard-banner"><div className="leaderboard-nebula" /><span className="leaderboard-trophy"><Trophy size={31} /></span><div><div className="page-eyebrow"><span /> COMMUNITY SAMPLE · NOT LIVE</div><h2>Every orbit counts.</h2><p>Celebrate progress and find inspiration in the paths other explorers are charting.</p></div></section>
      <div className="leaderboard-controls"><div className="leaderboard-tabs"><button type="button" className={period === 'weekly' ? 'is-active' : ''} aria-pressed={period === 'weekly'} onClick={() => setPeriod('weekly')}>This week</button><button type="button" className={period === 'allTime' ? 'is-active' : ''} aria-pressed={period === 'allTime'} onClick={() => setPeriod('allTime')}>All time</button></div><span className="demo-sample-label">SAMPLE EXPLORER DATA</span></div>
      <div className="leaderboard-table-wrap">
        <table className="leaderboard-table"><thead><tr><th>RANK</th><th>EXPLORER</th><th>FLIGHT CALLSIGN</th><th>LEVEL</th><th>EXPERIENCE</th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={row.name}><td><span className={`rank-badge rank-${index + 1}`}>{index + 1 === 1 ? <Trophy size={15} /> : `0${index + 1}`}</span></td><td><span className="leader-avatar">{row.name.split(' ').map((part) => part[0]).join('')}</span>{row.name}</td><td>{row.title}</td><td>LVL {row.level}</td><td><span className="leader-xp"><Sparkles size={13} /> {row.xp.toLocaleString()} XP</span></td></tr>)}</tbody>
        </table>
      </div>
      <div className="leaderboard-own-row"><span><UserRound size={16} /> YOUR LOCAL DEMO RECORD</span><strong>{progress.xp.toLocaleString()} XP</strong><small>Only your device knows this score.</small></div>
      <div className="leaderboard-note"><ShieldAlert size={15} /> These names and rankings are illustrative sample data. No live leaderboard or account service is connected.</div>
    </div>
  )
}

export function CreatorPage() {
  const { progress, createDraft, addDraftPlanet, addDraftMission, publishDraft } = useProgress()
  const [selectedDraftId, setSelectedDraftId] = useState('')
  const [selectedPlanetId, setSelectedPlanetId] = useState('')
  const [creatingUniverse, setCreatingUniverse] = useState(false)
  const [universeName, setUniverseName] = useState('')
  const [universeDescription, setUniverseDescription] = useState('')
  const [planetName, setPlanetName] = useState('')
  const [planetDescription, setPlanetDescription] = useState('')
  const [quizQuestion, setQuizQuestion] = useState('')
  const [missionName, setMissionName] = useState('')
  const [lessonText, setLessonText] = useState('')
  const [activeTab, setActiveTab] = useState<'planets' | 'missions'>('planets')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const selectedDraft = creatingUniverse
    ? undefined
    : progress.drafts.find((draft) => draft.id === selectedDraftId) ?? progress.drafts[0]
  const selectedPlanet = selectedDraft?.planets.find((planet) => planet.id === selectedPlanetId) ?? selectedDraft?.planets[0]

  const createUniverse = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const id = createDraft(universeName.trim(), universeDescription.trim())
    setSelectedDraftId(id)
    setCreatingUniverse(false)
    setUniverseName('')
    setUniverseDescription('')
    setFeedback('Universe draft created and saved in this browser.')
  }

  const createPlanet = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedDraft) return
    const id = addDraftPlanet(selectedDraft.id, { name: planetName.trim(), description: planetDescription.trim(), quizQuestion: quizQuestion.trim() })
    setSelectedPlanetId(id)
    setPlanetName('')
    setPlanetDescription('')
    setQuizQuestion('')
    setFeedback('Planet added to your local draft.')
  }

  const createMission = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedDraft || !selectedPlanet) return
    addDraftMission(selectedDraft.id, selectedPlanet.id, { title: missionName.trim(), lesson: lessonText.trim() })
    setMissionName('')
    setLessonText('')
    setFeedback('Mission lesson saved to your local draft.')
  }

  const publish = () => {
    if (!selectedDraft) return
    if (!selectedDraft.planets.length || !selectedDraft.planets.some((planet) => planet.missions.length)) {
      setFeedback('Add at least one planet and one mission before publishing the local preview.')
      return
    }
    publishDraft(selectedDraft.id)
    setFeedback('Published in your local demo studio only. This is not visible to other users.')
  }

  return (
    <div className="platform-page creator-page">
      <PageTitle eyebrow="MISSION DESIGN LAB" title="Build a world worth exploring." description="Shape a universe, place its planets, and design learning missions. Drafts stay on this device; publishing is a local preview only." action={<span className="local-only-badge"><ShieldAlert size={14} /> LOCAL DEMO STUDIO</span>} />
      <div className="creator-workbench">
        <aside className="creator-sidebar">
          <div className="section-kicker">YOUR UNIVERSE DRAFTS</div>
          {progress.drafts.length ? progress.drafts.map((draft) => (
            <button key={draft.id} type="button" className={`creator-draft-button${draft.id === selectedDraft?.id ? ' is-active' : ''}`} onClick={() => { setCreatingUniverse(false); setSelectedDraftId(draft.id); setSelectedPlanetId(''); setFeedback('') }}>
              <span className="creator-draft-orb"><Orbit size={16} /></span><span><strong>{draft.name}</strong><small>{draft.published ? 'LOCAL PREVIEW PUBLISHED' : 'DRAFT'} · {draft.planets.length} planets</small></span><ChevronRight size={14} />
            </button>
          )) : <p className="creator-sidebar-empty">Your observatory is quiet. Start a universe draft to begin.</p>}
          <button className="creator-new-button" type="button" onClick={() => { setCreatingUniverse(true); setSelectedDraftId(''); setSelectedPlanetId(''); setFeedback('') }}><Plus size={15} /> New universe</button>
          <div className="creator-sidebar-note"><ShieldAlert size={14} /><span>Creator work is stored in local browser demo storage. No content is sent or published online.</span></div>
        </aside>
        <div className="creator-editor">
          {!selectedDraft && (
            <section className="creator-create-universe">
              <div className="section-kicker">FIRST TRANSMISSION</div><h2>Create a universe</h2><p>Give your learning galaxy a name and a clear point of view.</p>
              <form id="create-universe-form" className="cosmic-form creator-form" onSubmit={createUniverse}>
                <label>Universe name<input required minLength={3} value={universeName} onChange={(event) => setUniverseName(event.target.value)} placeholder="e.g. The Oceanic Frontier" /></label>
                <label>Universe description<textarea required minLength={12} rows={3} value={universeDescription} onChange={(event) => setUniverseDescription(event.target.value)} placeholder="What can explorers discover here?" /></label>
                <button className="primary-button" type="submit">Save universe draft <Plus size={15} /></button>
              </form>
            </section>
          )}

          {selectedDraft && (
            <>
              <div className="creator-current-heading"><div><div className="section-kicker">{selectedDraft.published ? 'LOCAL PREVIEW · PUBLISHED' : 'WORKING DRAFT'} · UPDATED {selectedDraft.updatedAt}</div><h2>{selectedDraft.name}</h2><p>{selectedDraft.description}</p></div><button className="secondary-button" type="button" onClick={() => setPreviewOpen((open) => !open)}>{previewOpen ? <X size={14} /> : <Eye size={14} />} {previewOpen ? 'Close preview' : 'Preview'}</button></div>
              <div className="creator-tabs" role="tablist" aria-label="Creator tools">
                <button type="button" role="tab" aria-selected={activeTab === 'planets'} className={activeTab === 'planets' ? 'is-active' : ''} onClick={() => setActiveTab('planets')}>Planets & topics</button>
                <button type="button" role="tab" aria-selected={activeTab === 'missions'} className={activeTab === 'missions' ? 'is-active' : ''} onClick={() => setActiveTab('missions')}>Missions & lessons</button>
              </div>
              {activeTab === 'planets' ? (
                <div className="creator-tab-panel" role="tabpanel">
                  <h3>Place a planet</h3>
                  <p>Every planet is a topic with an overview and a quiz prompt.</p>
                  <form className="cosmic-form creator-form" onSubmit={createPlanet}>
                    <label>Planet / topic name<input required minLength={2} value={planetName} onChange={(event) => setPlanetName(event.target.value)} placeholder="e.g. Tidal ecosystems" /></label>
                    <label>Topic overview<textarea required minLength={12} rows={3} value={planetDescription} onChange={(event) => setPlanetDescription(event.target.value)} placeholder="What will learners understand?" /></label>
                    <label>Quiz question<input required minLength={8} value={quizQuestion} onChange={(event) => setQuizQuestion(event.target.value)} placeholder="How will learners check their understanding?" /></label>
                    <button className="secondary-button" type="submit"><Plus size={14} /> Add planet</button>
                  </form>
                  <div className="creator-planet-list">
                    {selectedDraft.planets.map((planet) => <button type="button" key={planet.id} className={selectedPlanet?.id === planet.id ? 'is-active' : ''} onClick={() => setSelectedPlanetId(planet.id)}><span className="planet-list-orb" /><span><strong>{planet.name}</strong><small>{planet.missions.length} missions</small></span><ChevronRight size={14} /></button>)}
                    {!selectedDraft.planets.length && <div className="creator-empty">No planets yet. Use the form above to chart the first one.</div>}
                  </div>
                </div>
              ) : (
                <div className="creator-tab-panel" role="tabpanel">
                  <h3>Write a mission</h3>
                  <p>{selectedPlanet ? `Add a lesson to ${selectedPlanet.name}.` : 'Create a planet first, then attach missions and lesson content.'}</p>
                  {selectedDraft.planets.length > 0 && <label className="planet-select-label">Planet<select value={selectedPlanet?.id ?? ''} onChange={(event) => setSelectedPlanetId(event.target.value)}>{selectedDraft.planets.map((planet) => <option key={planet.id} value={planet.id}>{planet.name}</option>)}</select><ChevronDown size={14} /></label>}
                  {selectedPlanet && <form className="cosmic-form creator-form" onSubmit={createMission}>
                    <label>Mission title<input required minLength={3} value={missionName} onChange={(event) => setMissionName(event.target.value)} placeholder="e.g. Read the shoreline" /></label>
                    <label>Lesson content<textarea required minLength={20} rows={6} value={lessonText} onChange={(event) => setLessonText(event.target.value)} placeholder="Write the lesson learners will read..." /></label>
                    <button className="secondary-button" type="submit"><Plus size={14} /> Save mission lesson</button>
                  </form>}
                  {selectedPlanet && <div className="creator-planet-list">{selectedPlanet.missions.map((mission) => <div className="creator-saved-mission" key={mission.id}><BookOpen size={15} /><span><strong>{mission.title}</strong><small>{mission.lesson.slice(0, 85)}{mission.lesson.length > 85 ? '…' : ''}</small></span></div>)}</div>}
                </div>
              )}
              {previewOpen && <div className="creator-preview"><div className="section-kicker">LOCAL PREVIEW · NOT PUBLIC</div><h3>{selectedDraft.name}</h3><p>{selectedDraft.description}</p>{selectedDraft.planets.length ? selectedDraft.planets.map((planet) => <div key={planet.id}><strong>{planet.name}</strong><small>{planet.description}</small><ul>{planet.missions.map((mission) => <li key={mission.id}>{mission.title}</li>)}</ul><small>Quiz: {planet.quizQuestion}</small></div>) : <div className="creator-empty">Add planets to preview your constellation.</div>}</div>}
              <div className="creator-publish-bar"><span>{selectedDraft.planets.length} planets · {selectedDraft.planets.reduce((total, planet) => total + planet.missions.length, 0)} missions</span><button className="primary-button" type="button" onClick={publish}><Sparkles size={14} /> Publish local preview</button></div>
            </>
          )}
          {feedback && <div className="creator-feedback" role="status"><CheckCircle2 size={15} />{feedback}</div>}
        </div>
      </div>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="platform-page not-found-page">
      <div className="not-found-orbit"><Orbit size={31} /></div>
      <div className="page-eyebrow"><span /> LOST IN THE STARFIELD</div>
      <h1>This coordinate is uncharted.</h1>
      <p>The destination may have shifted. Return to the map and find another orbit.</p>
      <Link className="primary-button" to="/explore">Open the multiverse <ArrowRight size={15} /></Link>
    </div>
  )
}

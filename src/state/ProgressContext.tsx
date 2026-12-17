import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMission, getTopic, universes } from '../data/learning'

export type DemoUser = { name: string; email: string }

export type CreatorMission = {
  id: string
  title: string
  lesson: string
}

export type CreatorPlanet = {
  id: string
  name: string
  description: string
  quizQuestion: string
  missions: CreatorMission[]
}

export type CreatorDraft = {
  id: string
  name: string
  description: string
  planets: CreatorPlanet[]
  published: boolean
  updatedAt: string
}

export type DemoProgress = {
  user: DemoUser | null
  xp: number
  completedMissions: string[]
  completedTopics: string[]
  visitedTopics: string[]
  completedStars: string[]
  badges: string[]
  streak: number
  lastActive: string
  drafts: CreatorDraft[]
}

type ProgressContextValue = {
  progress: DemoProgress
  storageError: string | null
  level: number
  completeMission: (missionId: string) => void
  completeStar: (universeId: string) => void
  setUser: (user: DemoUser | null) => void
  recordVisit: (topicId: string) => void
  createDraft: (name: string, description: string) => string
  addDraftPlanet: (draftId: string, planet: Omit<CreatorPlanet, 'id' | 'missions'>) => string
  addDraftMission: (draftId: string, planetId: string, mission: Omit<CreatorMission, 'id'>) => void
  publishDraft: (draftId: string) => void
}

const STORAGE_KEY = 'learniverse-demo-progress-v1'

const emptyProgress: DemoProgress = {
  user: null,
  xp: 0,
  completedMissions: [],
  completedTopics: [],
  visitedTopics: [],
  completedStars: [],
  badges: [],
  streak: 0,
  lastActive: '',
  drafts: [],
}

function readProgress(): DemoProgress {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return emptyProgress
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object') {
      console.error('Learniverse demo progress is not a valid object.')
      return emptyProgress
    }

    const candidate = parsed as Partial<DemoProgress>
    return {
      ...emptyProgress,
      ...candidate,
      user: candidate.user && typeof candidate.user.name === 'string' && typeof candidate.user.email === 'string'
        ? candidate.user
        : null,
      xp: typeof candidate.xp === 'number' && Number.isFinite(candidate.xp) ? candidate.xp : 0,
      completedMissions: Array.isArray(candidate.completedMissions) ? candidate.completedMissions.filter((item): item is string => typeof item === 'string') : [],
      completedTopics: Array.isArray(candidate.completedTopics) ? candidate.completedTopics.filter((item): item is string => typeof item === 'string') : [],
      visitedTopics: Array.isArray(candidate.visitedTopics) ? candidate.visitedTopics.filter((item): item is string => typeof item === 'string') : [],
      completedStars: Array.isArray(candidate.completedStars) ? candidate.completedStars.filter((item): item is string => typeof item === 'string') : [],
      badges: Array.isArray(candidate.badges) ? candidate.badges.filter((item): item is string => typeof item === 'string') : [],
      streak: typeof candidate.streak === 'number' && Number.isFinite(candidate.streak) ? candidate.streak : 0,
      lastActive: typeof candidate.lastActive === 'string' ? candidate.lastActive : '',
      drafts: Array.isArray(candidate.drafts) ? candidate.drafts : [],
    }
  } catch (error) {
    console.error('Could not read Learniverse demo progress from local storage.', error)
    return emptyProgress
  }
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function markActive(progress: DemoProgress): Pick<DemoProgress, 'streak' | 'lastActive'> {
  const today = todayKey()
  if (progress.lastActive === today) return { streak: progress.streak, lastActive: today }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  return {
    streak: progress.lastActive === yesterday ? progress.streak + 1 : 1,
    lastActive: today,
  }
}

const ProgressContext = createContext<ProgressContextValue | null>(null)

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState(readProgress)
  const [storageError, setStorageError] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
      setStorageError(null)
    } catch (error) {
      console.error('Could not save Learniverse demo progress.', error)
      setStorageError('Progress could not be saved in this browser. Your current session will still work.')
    }
  }, [progress])

  const completeMission = useCallback((missionId: string) => {
    const mission = getMission(missionId)
    if (!mission) throw new Error(`Unknown mission: ${missionId}`)

    setProgress((current) => {
      if (current.completedMissions.includes(missionId)) return current
      const completedMissions = [...current.completedMissions, missionId]
      const topicMissionIds = mission.topic.missions.map((item) => item.id)
      const topicCompleted = topicMissionIds.every((id) => completedMissions.includes(id))
      const newlyCompletedTopic = topicCompleted && !current.completedTopics.includes(mission.topic.id)
      const completedTopics = newlyCompletedTopic
        ? [...current.completedTopics, mission.topic.id]
        : current.completedTopics
      const badges = [...current.badges]
      if (newlyCompletedTopic) badges.push(`planet:${mission.topic.id}`)
      const active = markActive(current)

      return {
        ...current,
        completedMissions,
        completedTopics,
        badges,
        xp: current.xp + mission.xp + (newlyCompletedTopic ? 80 : 0),
        ...active,
      }
    })
  }, [])

  const completeStar = useCallback((universeId: string) => {
    if (!universes.some((universe) => universe.id === universeId)) {
      throw new Error(`Unknown universe: ${universeId}`)
    }

    setProgress((current) => {
      if (current.completedStars.includes(universeId)) return current
      const badges = current.badges.includes(`mastery:${universeId}`)
        ? current.badges
        : [...current.badges, `mastery:${universeId}`]
      return {
        ...current,
        completedStars: [...current.completedStars, universeId],
        badges,
        xp: current.xp + 250,
        ...markActive(current),
      }
    })
  }, [])

  const setUser = useCallback((user: DemoUser | null) => {
    setProgress((current) => ({ ...current, user }))
  }, [])

  const recordVisit = useCallback((topicId: string) => {
    if (!getTopic(topicId)) throw new Error(`Unknown planet: ${topicId}`)
    setProgress((current) => {
      if (current.visitedTopics.at(-1) === topicId) return current
      return {
        ...current,
        visitedTopics: [...current.visitedTopics.filter((id) => id !== topicId), topicId],
        ...markActive(current),
      }
    })
  }, [])

  const createDraft = useCallback((name: string, description: string) => {
    const id = `custom-${Date.now().toString(36)}`
    setProgress((current) => ({
      ...current,
      drafts: [...current.drafts, { id, name, description, planets: [], published: false, updatedAt: todayKey() }],
    }))
    return id
  }, [])

  const addDraftPlanet = useCallback((draftId: string, planet: Omit<CreatorPlanet, 'id' | 'missions'>) => {
    const id = `${draftId}-planet-${Date.now().toString(36)}`
    setProgress((current) => ({
      ...current,
      drafts: current.drafts.map((draft) =>
        draft.id === draftId
          ? {
              ...draft,
              published: false,
              updatedAt: todayKey(),
              planets: [...draft.planets, { ...planet, id, missions: [] }],
            }
          : draft,
      ),
    }))
    return id
  }, [])

  const addDraftMission = useCallback((draftId: string, planetId: string, mission: Omit<CreatorMission, 'id'>) => {
    setProgress((current) => ({
      ...current,
      drafts: current.drafts.map((draft) =>
        draft.id !== draftId
          ? draft
          : {
              ...draft,
              published: false,
              updatedAt: todayKey(),
              planets: draft.planets.map((planet) =>
                planet.id === planetId
                  ? { ...planet, missions: [...planet.missions, { ...mission, id: `${planetId}-mission-${Date.now().toString(36)}` }] }
                  : planet,
              ),
            },
      ),
    }))
  }, [])

  const publishDraft = useCallback((draftId: string) => {
    setProgress((current) => ({
      ...current,
      drafts: current.drafts.map((draft) =>
        draft.id === draftId ? { ...draft, published: true, updatedAt: todayKey() } : draft,
      ),
    }))
  }, [])

  const value = useMemo<ProgressContextValue>(() => ({
    progress,
    storageError,
    level: Math.floor(progress.xp / 300) + 1,
    completeMission,
    completeStar,
    setUser,
    recordVisit,
    createDraft,
    addDraftPlanet,
    addDraftMission,
    publishDraft,
  }), [progress, storageError, completeMission, completeStar, setUser, recordVisit, createDraft, addDraftPlanet, addDraftMission, publishDraft])

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

export function useProgress() {
  const context = useContext(ProgressContext)
  if (!context) throw new Error('useProgress must be used inside ProgressProvider.')
  return context
}

export function isUniverseComplete(completedTopics: string[], universeId: string) {
  const universe = universes.find((item) => item.id === universeId)
  return Boolean(universe?.topics.every((topic) => completedTopics.includes(topic.id)))
}

export function isTopicComplete(completedTopics: string[], topicId: string) {
  return completedTopics.includes(topicId) && Boolean(getTopic(topicId))
}

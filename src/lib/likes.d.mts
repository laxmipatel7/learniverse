import type { CosmicStore, UniverseDocument } from '../data/multiverse'

export function dedupeIds(ids: string[]): string[]
export function normalizeLikeCount(value: unknown): number
export function computeOptimisticLikeTransition(
  currentLikes: string[],
  universeId: string,
  currentCount: number,
): {
  wasLiked: boolean
  nextLiked: boolean
  previousLikes: string[]
  nextLikes: string[]
  previousCount: number
  nextCount: number
}
export function resolveUniverseLikeCount(input: {
  universeId: string
  universeLikeCount?: number
  likeCounts: Record<string, number>
  currentLikes: string[]
  cloudConfigured: boolean
}): number
export function mergePublicUniverses(
  ownUniverses: UniverseDocument[],
  remoteUniverses: UniverseDocument[],
  localSampleUniverses?: UniverseDocument[],
): UniverseDocument[]
export function workspaceSyncSnapshot(store: CosmicStore): string

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  computeOptimisticLikeTransition,
  dedupeIds,
  mergePublicUniverses,
  normalizeLikeCount,
  resolveUniverseLikeCount,
  workspaceSyncSnapshot,
} from './likes.mjs'

test('dedupeIds removes duplicates and empty values', () => {
  assert.deepEqual(dedupeIds(['u1', 'u1', '', 'u2', 'u2']), ['u1', 'u2'])
})

test('normalizeLikeCount handles numbers, numeric strings, negatives, and invalid values', () => {
  assert.equal(normalizeLikeCount(5), 5)
  assert.equal(normalizeLikeCount('12'), 12)
  assert.equal(normalizeLikeCount(3.9), 3)
  assert.equal(normalizeLikeCount(-2), 0)
  assert.equal(normalizeLikeCount(null), 0)
  assert.equal(normalizeLikeCount('bad'), 0)
})

test('computeOptimisticLikeTransition handles like, unlike, rollback state, and deduplication', () => {
  const liked = computeOptimisticLikeTransition(['u1', 'u1'], 'u2', 3)
  assert.equal(liked.wasLiked, false)
  assert.equal(liked.nextLiked, true)
  assert.deepEqual(liked.previousLikes, ['u1'])
  assert.deepEqual(liked.nextLikes, ['u1', 'u2'])
  assert.equal(liked.previousCount, 3)
  assert.equal(liked.nextCount, 4)

  const unliked = computeOptimisticLikeTransition(['u1', 'u2'], 'u2', 4)
  assert.equal(unliked.wasLiked, true)
  assert.equal(unliked.nextLiked, false)
  assert.deepEqual(unliked.nextLikes, ['u1'])
  assert.equal(unliked.previousCount, 4)
  assert.equal(unliked.nextCount, 3)

  const floor = computeOptimisticLikeTransition(['u2'], 'u2', 0)
  assert.equal(floor.nextCount, 0)
})

test('resolveUniverseLikeCount never double-counts current user like in cloud mode', () => {
  // Simulates refresh: DB returned total=1 including current user, store.likes loaded after fetch.
  assert.equal(resolveUniverseLikeCount({
    universeId: 'u1',
    universeLikeCount: 1,
    likeCounts: {},
    currentLikes: ['u1'],
    cloudConfigured: true,
  }), 1)

  // Authoritative likeCounts entry overrides stale universeLikeCount.
  assert.equal(resolveUniverseLikeCount({
    universeId: 'u1',
    universeLikeCount: 0,
    likeCounts: { u1: 7 },
    currentLikes: ['u1'],
    cloudConfigured: true,
  }), 7)

  // After unlike confirmed at 0 in DB.
  assert.equal(resolveUniverseLikeCount({
    universeId: 'u1',
    universeLikeCount: 1,
    likeCounts: { u1: 0 },
    currentLikes: [],
    cloudConfigured: true,
  }), 0)

  // Local/demo mode still adds optimistic +1 for sample universes.
  assert.equal(resolveUniverseLikeCount({
    universeId: 'sample-1',
    universeLikeCount: 10,
    likeCounts: {},
    currentLikes: ['sample-1'],
    cloudConfigured: false,
  }), 11)
})

test('mergePublicUniverses preserves remote likeCount when owned universe omits it', () => {
  const own = [{ id: 'u1', visibility: 'public', name: 'My World' }]
  const remote = [
    { id: 'u1', visibility: 'public', name: 'My World', likeCount: 9 },
    { id: 'u2', visibility: 'public', name: 'Other World', likeCount: 4 },
  ]
  const merged = mergePublicUniverses(own, remote, [])
  const u1 = merged.find((item) => item.id === 'u1')
  const u2 = merged.find((item) => item.id === 'u2')
  assert.equal(u1.likeCount, 9)
  assert.equal(u2.likeCount, 4)

  // Explicit numeric likeCount on owned universe is kept (e.g. from loadCloudWorkspace).
  const ownWithCount = [{ id: 'u1', visibility: 'public', name: 'My World', likeCount: 11 }]
  const merged2 = mergePublicUniverses(ownWithCount, remote, [])
  assert.equal(merged2.find((item) => item.id === 'u1').likeCount, 11)
})

test('workspaceSyncSnapshot ignores likes changes so full workspace sync never reverts direct like writes', () => {
  const before = { profile: { id: 'p1' }, universes: [], likes: ['u1'] }
  const after = { profile: { id: 'p1' }, universes: [], likes: ['u1', 'u2'] }
  const renamed = { profile: { id: 'p1', name: 'New' }, universes: [], likes: ['u1', 'u2'] }
  assert.equal(workspaceSyncSnapshot(before), workspaceSyncSnapshot(after))
  assert.notEqual(workspaceSyncSnapshot(after), workspaceSyncSnapshot(renamed))
})

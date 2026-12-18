import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isAllowedUniverseMediaPath,
  isShareToken,
  sharePayload,
} from './security.mjs'

test('accepts UUID share tokens and rejects other input', () => {
  assert.equal(isShareToken('d9428888-122b-4c5a-8b2f-5a57d9c4d2a1'), true)
  assert.equal(isShareToken('private-universe-id'), false)
  assert.equal(isShareToken(''), false)
})

test('only accepts cover and known object assets in the requested universe', () => {
  const ownerId = 'c0a80123-4567-489a-8abc-123456789abc'
  const universeId = 'universe-owned'
  const objectIds = new Set(['planet-one'])

  assert.equal(isAllowedUniverseMediaPath(`${ownerId}/${universeId}/cover.webp`, ownerId, universeId, objectIds), true)
  assert.equal(isAllowedUniverseMediaPath(`${ownerId}/${universeId}/planet-one/object.png`, ownerId, universeId, objectIds), true)
  assert.equal(isAllowedUniverseMediaPath(`${ownerId}/another-universe/cover.webp`, ownerId, universeId, objectIds), false)
  assert.equal(isAllowedUniverseMediaPath(`${ownerId}/${universeId}/other-planet/object.png`, ownerId, universeId, objectIds), false)
  assert.equal(isAllowedUniverseMediaPath('another-owner/universe-owned/cover.webp', ownerId, universeId, objectIds), false)
  assert.equal(isAllowedUniverseMediaPath(`${ownerId}/${universeId}/../cover.webp`, ownerId, universeId, objectIds), false)
  assert.equal(isAllowedUniverseMediaPath(`${ownerId}/${universeId}/planet-one/library.pdf`, ownerId, universeId, objectIds), false)
})

test('share payload omits tokens, owner identity fields, and private storage paths', () => {
  const payload = sharePayload({
    universe: {
      id: 'universe-owned',
      owner_id: 'owner-id',
      share_token: 'must-not-escape',
      shareToken: 'must-not-escape',
      cover_image_path: 'private/cover.webp',
    },
    objects: [{ id: 'planet-one', image_path: 'private/planet.webp' }],
    owner: {
      id: 'owner-id',
      email: 'private@example.test',
      share_token: 'must-not-escape',
      shareToken: 'must-not-escape',
      username: 'starlight',
      display_name: 'Starlight',
    },
  }, new Map([
    ['private/cover.webp', 'https://storage.example/cover?token=short-lived'],
    ['private/planet.webp', 'https://storage.example/planet?token=short-lived'],
  ]))

  const serialized = JSON.stringify(payload)
  assert.doesNotMatch(serialized, /must-not-escape|share_token|owner_id|private\/|_path|private@example\.test/)
  assert.equal(payload.universe.cover_image_url, 'https://storage.example/cover?token=short-lived')
  assert.equal(payload.objects[0].image_url, 'https://storage.example/planet?token=short-lived')
})

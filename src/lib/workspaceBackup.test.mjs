import assert from 'node:assert/strict'
import test from 'node:test'
import {
  restoreWorkspaceBackup,
  serializeWorkspaceBackup,
} from './workspaceBackup.mjs'

const ownerId = 'c0a80123-4567-489a-8abc-123456789abc'
const otherOwnerId = 'd0a80123-4567-489a-8abc-123456789abc'
const signedCover = `https://project.supabase.co/storage/v1/object/sign/universe-media/${ownerId}/universe-one/cover.webp?token=short-lived`

function workspace() {
  return {
    profile: {
      id: ownerId,
      username: 'starlight',
      name: 'Starlight',
      email: 'star@example.test',
      bio: 'A creator',
      avatar: 'CE',
      avatarPath: `${ownerId}/profile/avatar.png`,
      avatarUrl: `https://project.supabase.co/storage/v1/object/sign/universe-media/${ownerId}/profile/avatar.png?token=avatar-token`,
      avatarColor: '#9e91b4',
      publicProfile: true,
    },
    universes: [{
      id: 'universe-one',
      ownerId,
      ownerName: 'Starlight',
      name: 'Test universe',
      description: '',
      category: 'Science',
      themeId: 'deepfield',
      backgroundColor: '#050911',
      coverImage: signedCover,
      coverImagePath: `${ownerId}/universe-one/cover.webp`,
      visibility: 'private',
      allowRemix: false,
      collectionIds: [],
      objects: [{
        id: 'planet-one',
        parentId: 'star-one',
        type: 'planet',
        name: 'Planet One',
        description: '',
        notes: '',
        color: '#91b6d6',
        size: 1,
        position: { x: 0, y: 0, z: 0 },
        hasAtmosphere: false,
        imageData: `https://project.supabase.co/storage/v1/object/sign/universe-media/${ownerId}/universe-one/planet-one/object.webp?token=object-token`,
        imagePath: `${ownerId}/universe-one/planet-one/object.webp`,
        tags: [],
        links: [],
      }],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
      shareToken: 'legacy-bearer-token',
    }],
    library: [{
      id: 'entry-one',
      title: 'Field note',
      kind: 'note',
      category: 'Science',
      description: '',
      content: '',
      tags: [],
      objectId: 'planet-one',
      imageData: `https://project.supabase.co/storage/v1/object/sign/universe-media/${ownerId}/entry-one/attachment.webp?token=attachment-token`,
      attachmentPath: `${ownerId}/entry-one/attachment.webp`,
      links: [],
      favorite: false,
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    }],
    bookmarks: [],
    likes: [],
    follows: [],
    collections: [],
    recentlyViewed: [],
    preferences: { defaultVisibility: 'private', reducedMotion: false, onboardingStatus: 'new' },
  }
}

test('serialized backups omit temporary media URLs and credentials but keep durable paths', () => {
  const source = workspace()
  source.profile.avatarImageData = 'data:image/png;base64,ZmFrZQ=='
  source.profile.access_token = 'auth-token'
  source.profile.bearerToken = 'bearer-token'
  source.profile.session_token = 'session-token'
  source.library[0].content = `Field note: ${signedCover} https://learniverse.example/share/00000000-0000-4000-8000-000000000001`
  source.library[0].links = ['https://learniverse.example/help']

  const serialized = serializeWorkspaceBackup(source)
  const parsed = JSON.parse(serialized)

  assert.doesNotMatch(serialized, /short-lived|avatar-token|object-token|attachment-token|legacy-bearer-token|auth-token|bearer-token|session-token|storage\/v1\/object\/sign/)
  assert.equal(parsed.profile.avatarUrl, undefined)
  assert.equal(parsed.profile.avatarPath, `${ownerId}/profile/avatar.png`)
  assert.equal(parsed.profile.avatarImageData, 'data:image/png;base64,ZmFrZQ==')
  assert.equal(parsed.universes[0].coverImage, '')
  assert.equal(parsed.universes[0].coverImagePath, `${ownerId}/universe-one/cover.webp`)
  assert.equal(parsed.universes[0].objects[0].imageData, '')
  assert.equal(parsed.universes[0].objects[0].imagePath, `${ownerId}/universe-one/planet-one/object.webp`)
  assert.equal(parsed.library[0].imageData, '')
  assert.equal(parsed.library[0].attachmentPath, `${ownerId}/entry-one/attachment.webp`)
  assert.doesNotMatch(parsed.library[0].content, /short-lived|\/share\//)
  assert.deepEqual(parsed.library[0].links, ['https://learniverse.example/help'])
})

test('restoring legacy backups drops expired URLs and foreign paths while preserving relationships and data URLs', () => {
  const source = workspace()
  source.profile.avatarImageData = 'data:image/png;base64,ZmFrZQ=='
  source.universes[0].coverImage = signedCover
  source.universes[0].coverImagePath = `${otherOwnerId}/universe-one/cover.webp`
  source.universes[0].objects[0].imageData = `https://project.supabase.co/storage/v1/object/sign/universe-media/${ownerId}/universe-one/planet-one/object.webp?token=expired`
  source.universes[0].shareToken = 'legacy-bearer-token'

  const restored = restoreWorkspaceBackup(JSON.stringify(source), ownerId)
  const serialized = JSON.stringify(restored)

  assert.doesNotMatch(serialized, /short-lived|expired|legacy-bearer-token|storage\/v1\/object\/sign/)
  assert.equal(restored.profile.id, ownerId)
  assert.equal(restored.profile.avatarImageData, 'data:image/png;base64,ZmFrZQ==')
  assert.equal(restored.universes[0].ownerId, ownerId)
  assert.equal(restored.universes[0].objects[0].parentId, 'star-one')
  assert.equal(restored.universes[0].objects[0].imageData, '')
  assert.equal(restored.universes[0].coverImagePath, undefined)
  assert.equal(restored.library[0].objectId, 'planet-one')
  assert.equal(restored.library[0].attachmentPath, `${ownerId}/entry-one/attachment.webp`)
})

test('restoring rejects malformed backup documents', () => {
  assert.throws(
    () => restoreWorkspaceBackup('{"profile":{}}', ownerId),
    /not a Learniverse workspace backup/,
  )
})

test('sanitizing drops SVG data URLs and jpeg paths while normalizing nested restored fields', () => {
  const source = workspace()
  source.profile.avatarImageData = 'data:image/svg+xml;base64,PHN2Zz4='
  source.profile.username = '!'
  source.universes[0].coverImagePath = `${ownerId}/universe-one/cover.jpeg`
  source.universes[0].visibility = 'invalid-visibility'
  source.universes[0].allowRemix = true
  source.universes[0].objects[0].size = 999
  source.universes[0].objects[0].position = { x: 'bad', y: 2, z: null }
  source.library[0].kind = 'unknown'

  const restored = restoreWorkspaceBackup(JSON.stringify(source), ownerId)

  assert.equal(restored.profile.avatarImageData, '')
  assert.equal(restored.profile.username, 'explorer')
  assert.equal(restored.universes[0].coverImagePath, undefined)
  assert.equal(restored.universes[0].visibility, 'private')
  assert.equal(restored.universes[0].allowRemix, false)
  assert.equal(restored.universes[0].objects[0].size, 1)
  assert.deepEqual(restored.universes[0].objects[0].position, { x: 0, y: 2, z: 0 })
  assert.equal(restored.library[0].kind, 'note')
})

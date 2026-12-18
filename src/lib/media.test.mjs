import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMediaStoragePath,
  dataUrlToBytes,
  extractStoragePathFromSignedUrl,
  isDataImageUrl,
  isDurableOwnedMediaPath,
  isTemporarySignedUrl,
  parseImageDataUrl,
  resolveUploadedMediaState,
} from './media.mjs'

const ownerId = 'c0a80123-4567-489a-8abc-123456789abc'
const otherOwnerId = 'd0a80123-4567-489a-8abc-123456789abc'

test('parseImageDataUrl and isDataImageUrl accept supported raster formats and reject SVG/BMP', () => {
  const png = parseImageDataUrl('data:image/png;base64,aGVsbG8=')
  assert.deepEqual(png, { contentType: 'image/png', extension: 'png', base64: 'aGVsbG8=' })
  const jpeg = parseImageDataUrl('data:image/jpeg;base64,aGVsbG8=')
  assert.equal(jpeg.extension, 'jpg')
  assert.equal(jpeg.contentType, 'image/jpeg')
  assert.equal(isDataImageUrl('data:image/webp;base64,aGVsbG8='), true)
  assert.equal(isDataImageUrl('data:image/gif;base64,aGVsbG8='), true)
  assert.equal(isDataImageUrl('data:image/avif;base64,aGVsbG8='), true)
  assert.equal(isDataImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false)
  assert.equal(isDataImageUrl('data:image/bmp;base64,aGVsbG8='), false)
  assert.equal(isDataImageUrl('https://example.com/image.png'), false)
})

test('dataUrlToBytes decodes base64 without fetch and throws on invalid input', () => {
  const decoded = dataUrlToBytes('data:image/png;base64,aGVsbG8=')
  assert.equal(decoded.contentType, 'image/png')
  assert.equal(decoded.extension, 'png')
  assert.deepEqual([...decoded.bytes], [104, 101, 108, 108, 111])
  assert.throws(() => dataUrlToBytes('data:image/svg+xml;base64,PHN2Zz4='), /JPG, PNG, WebP, GIF, or AVIF/)
})

test('buildMediaStoragePath and isDurableOwnedMediaPath match Storage RLS structure', () => {
  const cover = buildMediaStoragePath(ownerId, 'universe-1', 'cover', 'webp')
  const obj = buildMediaStoragePath(ownerId, 'universe-1/planet-1', 'object', 'png')
  const avatar = buildMediaStoragePath(ownerId, 'profile', 'avatar', 'jpg')
  const attachment = buildMediaStoragePath(ownerId, 'entry-1', 'attachment', 'avif')

  assert.equal(cover, `${ownerId}/universe-1/cover.webp`)
  assert.equal(obj, `${ownerId}/universe-1/planet-1/object.png`)
  assert.equal(avatar, `${ownerId}/profile/avatar.jpg`)
  assert.equal(attachment, `${ownerId}/entry-1/attachment.avif`)

  assert.equal(isDurableOwnedMediaPath(cover, ownerId), true)
  assert.equal(isDurableOwnedMediaPath(obj, ownerId), true)
  assert.equal(isDurableOwnedMediaPath(cover, otherOwnerId), false)
  assert.equal(isDurableOwnedMediaPath(`${ownerId}/universe-1/cover.jpeg`, ownerId), false)
  assert.equal(isDurableOwnedMediaPath(`${ownerId}/universe-1/../cover.webp`, ownerId), false)
  assert.equal(isDurableOwnedMediaPath(`${ownerId}/universe-1/planet-1/extra.png`, ownerId), false)
  assert.throws(() => buildMediaStoragePath(ownerId, '../evil', 'cover', 'png'))
})

test('signed URL detection and path extraction support refresh-on-expiry', () => {
  const signed = `https://proj.supabase.co/storage/v1/object/sign/universe-media/${ownerId}/universe-1/cover.webp?token=abc`
  assert.equal(isTemporarySignedUrl(signed), true)
  assert.equal(extractStoragePathFromSignedUrl(signed), `${ownerId}/universe-1/cover.webp`)
  assert.equal(isTemporarySignedUrl('https://images.unsplash.com/photo-123'), false)
  assert.equal(extractStoragePathFromSignedUrl('https://images.unsplash.com/photo-123'), null)
})

test('resolveUploadedMediaState prefers durable storage path and signed URL', () => {
  assert.deepEqual(
    resolveUploadedMediaState('old/path.png', `${ownerId}/u/cover.webp`, 'https://signed.example/cover', 'data:image/webp;base64,abc'),
    { path: `${ownerId}/u/cover.webp`, url: 'https://signed.example/cover' },
  )
})

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  displayLikeCount,
  isValidHexColor,
  normalizeUsername,
  safeExternalUrl,
  sortObjectsTopologically,
  validateImageFile,
} from './validation.mjs'

test('validateImageFile allows only supported raster image types under 1.5 MB', () => {
  assert.equal(validateImageFile({ type: 'image/png', size: 1024 }), null)
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 1_500_000 }), null)
  assert.equal(validateImageFile({ type: 'image/webp', size: 5000 }), null)
  assert.equal(validateImageFile({ type: 'image/gif', size: 5000 }), null)
  assert.equal(validateImageFile({ type: 'image/avif', size: 5000 }), null)
  assert.match(validateImageFile({ type: 'image/svg+xml', size: 100 }), /JPG, PNG, WebP, GIF, or AVIF/)
  assert.match(validateImageFile({ type: 'image/bmp', size: 100 }), /JPG, PNG, WebP, GIF, or AVIF/)
  assert.match(validateImageFile({ type: 'image/png', size: 1_500_001 }), /1\.5 MB/)
})

test('safeExternalUrl allows only http/https and returns null for invalid or unsafe links', () => {
  assert.equal(safeExternalUrl('https://example.com/path'), 'https://example.com/path')
  assert.equal(safeExternalUrl(' http://example.com '), 'http://example.com/')
  assert.equal(safeExternalUrl('javascript:alert(1)'), null)
  assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), null)
  assert.equal(safeExternalUrl('not a url'), null)
  assert.equal(safeExternalUrl(''), null)
})

test('displayLikeCount avoids double-counting the current user like in cloud mode', () => {
  assert.equal(displayLikeCount({ likeCount: 5, initiallyLiked: true }, true), 5)
  assert.equal(displayLikeCount({ likeCount: 5, initiallyLiked: true }, false), 4)
  assert.equal(displayLikeCount({ likeCount: 5, initiallyLiked: false }, true), 6)
  assert.equal(displayLikeCount({ likeCount: 5, initiallyLiked: false }, false), 5)
  assert.equal(displayLikeCount({ likeCount: 0, initiallyLiked: true }, false), 0)
  // Local sample mode without initiallyLiked adds +1 optimistically.
  assert.equal(displayLikeCount({ likeCount: 10 }, true), 11)
  assert.equal(displayLikeCount({ likeCount: 10 }, false), 10)
})

test('sortObjectsTopologically always places parents before children even when unordered', () => {
  const objects = [
    { id: 'moon-1', parentId: 'planet-1', type: 'moon' },
    { id: 'ring-1', parentId: 'planet-1', type: 'ring' },
    { id: 'planet-1', parentId: 'star-1', type: 'planet' },
    { id: 'planet-2', parentId: 'star-1', type: 'planet' },
    { id: 'star-1', parentId: null, type: 'star' },
    { id: 'star-2', parentId: null, type: 'star' },
    { id: 'orphan-moon', parentId: 'missing', type: 'moon' },
  ]

  const ordered = sortObjectsTopologically(objects)
  const indexOf = (id) => ordered.findIndex((item) => item.id === id)

  assert.equal(ordered.length, objects.length)
  assert.ok(indexOf('star-1') < indexOf('planet-1'))
  assert.ok(indexOf('star-1') < indexOf('planet-2'))
  assert.ok(indexOf('planet-1') < indexOf('moon-1'))
  assert.ok(indexOf('planet-1') < indexOf('ring-1'))
  assert.ok(indexOf('orphan-moon') >= 0)
})

test('sortObjectsTopologically terminates cleanly on cycles', () => {
  const cyclic = [
    { id: 'a', parentId: 'b', type: 'planet' },
    { id: 'b', parentId: 'a', type: 'planet' },
  ]
  const ordered = sortObjectsTopologically(cyclic)
  assert.equal(ordered.length, 2)
})

test('isValidHexColor and normalizeUsername handle edge cases', () => {
  assert.equal(isValidHexColor('#a1b2c3'), true)
  assert.equal(isValidHexColor('#fff'), false)
  assert.equal(isValidHexColor('rgb(0,0,0)'), false)
  assert.equal(normalizeUsername('  Hello_World! 2026  '), 'hello_world2026')
  assert.equal(normalizeUsername('!!!a!!!'), 'a')
})

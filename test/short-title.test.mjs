import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shortTitle, displayShortTitle } from '../app/utils/short-title.ts'

test('uses the last non-empty short title', () => {
  assert.equal(shortTitle({ short_titles: ['Longer title', 'Short title', '', null] }), 'Short title')
  assert.equal(shortTitle({ short_titles: [], metadata: { short_titles: ['From metadata'] } }), 'From metadata')
})

test('falls back to the original title or default', () => {
  assert.equal(displayShortTitle({ title: 'Original', short_titles: [null, ''] }, 'Untitled'), 'Original')
  assert.equal(displayShortTitle({}, 'Untitled'), 'Untitled')
})

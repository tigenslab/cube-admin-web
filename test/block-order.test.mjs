import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareBlockPosition, firstRootBlock } from '../app/utils/block-order.ts'

test('orders siblings by position with missing positions last', () => {
  const blocks = [{ id: 'missing' }, { id: 'two', position: 2 }, { id: 'one', position: 1 }]
  assert.deepEqual(blocks.sort(compareBlockPosition).map(block => block.id), ['one', 'two', 'missing'])
})

test('first root ignores children even when they have earlier positions', () => {
  const blocks = [{ id: 'child', ancestry: 'parent', position: 0 }, { id: 'second', position: 2 }, { id: 'first', position: 1 }]
  assert.equal(firstRootBlock(blocks).id, 'first')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeBangladeshPhone } from '../src/utils/phone.js'

test('normalizes local Bangladesh phone format', () => {
  assert.equal(normalizeBangladeshPhone('01712345678'), '+8801712345678')
})

test('accepts and preserves international Bangladesh phone format', () => {
  assert.equal(normalizeBangladeshPhone('+8801712345678'), '+8801712345678')
})

test('rejects invalid Bangladesh phone format', () => {
  assert.throws(
    () => normalizeBangladeshPhone('1712345678'),
    /valid Bangladesh mobile/,
  )
})

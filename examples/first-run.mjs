import assert from 'node:assert/strict'
import { load } from '../node.mjs'

const api = await load()
const patch = api.encode(Uint8Array.of(1, 0, 1, 1), 2, 2)
// Shapes are height then width. Offsets are x then y.
const canvas = api.paste(patch, 2, 2, 2, 1, 4, 6)
const area = api.area(canvas, 4, 6)
assert.equal(area, 3)
assert.deepEqual(api.crop(canvas, 4, 6, 2, 1, 2, 2), patch)
console.log(area + ' foreground pixels')

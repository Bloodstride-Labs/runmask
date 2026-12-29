import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
let seed = 7811
function next() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed
}
import {createRunmask} from '../web/runmask.mjs'
const rm = await createRunmask(await readFile(new URL('../web/runmask.wasm', import.meta.url)))
const counts = (mask, h, w) => {
  const runs = [0]
  for (let i = 0; i < mask.length; i++) {
    const on = mask[(i % h) * w + Math.floor(i / h)] !== 0
    if (on !== (runs.length % 2 === 0)) runs.push(0)
    runs[runs.length - 1]++
  }
  return Uint32Array.from(runs)
}
for (let id=0; id<550; id++) {
  const h=next()%47+1, w=next()%61+1
  const a=Uint8Array.from({length:h*w+3},()=>next()%5===0 ? 255 : 0).subarray(3)
  const b=Uint8Array.from(a,()=>next()%3===0 ? 0 : 1)
  if (id < 2) a.fill(id)
  const x=rm.encode(a,h,w), y=rm.encode(b,h,w)
  assert.deepEqual(x,counts(a,h,w))
  assert.deepEqual(rm.expand(rm.compress(x,h,w),h,w),x)
  const indices = [...a.keys()].filter(i=>a[i])
  const xs=indices.map(i=>i%w), ys=indices.map(i=>Math.floor(i/w))
  const x0=Math.min(...xs), y0=Math.min(...ys)
  assert.deepEqual([...rm.bounds(x,h,w)], indices.length ?
    [x0,y0,Math.max(...xs)-x0+1,Math.max(...ys)-y0+1] : [0,0,0,0])
  assert.deepEqual(rm.decode(x,h,w),a.map(v=>Number(!!v)))
  assert.equal(rm.area(x,h,w),a.filter(Boolean).length)
  const both=b.filter((v,i)=>v && a[i]).length
  const either=b.filter((v,i)=>v || a[i]).length
  assert.deepEqual([...rm.overlap(x,y,h,w)],[both,either])
}
for (const invalid of [[0],[0,0,4],[3],[6],[4294967295],[]]) {
  const stream=Uint32Array.from(invalid)
  assert.throws(()=>rm.decode(stream,2,2))
  assert.throws(()=>rm.area(stream,2,2))
  assert.throws(()=>rm.overlap(stream,Uint32Array.of(4),2,2))
}
assert.throws(()=>rm.encode(new Uint8Array(1),0,2))
assert.throws(()=>rm.decode(Uint32Array.of(1),-1,1))
assert.throws(()=>rm.encode(new Uint8Array(2),1,1))
console.log('550 mask pairs, column order, normalization, area, intersection/union and rejection checks passed')

const known = Uint32Array.of(0,2,1,1,2)
assert.equal(rm.compress(known,2,3),'021O1')
assert.deepEqual(rm.expand('021O1',2,3),known)
assert.deepEqual([...rm.bounds(known,2,3)],[0,0,2,2])
for (const text of ['', 'P', 'p', '000', '1', 'PPPPPPP0', 'O', '0é']) {
  assert.throws(()=>rm.expand(text,2,3))
}
for(const n of [1,15,16,31,32,512,65537,2147483646]){
  const all = Uint32Array.of(0,n)
  assert.deepEqual(rm.expand(rm.compress(all,1,n),1,n),all)
  assert.deepEqual([...rm.bounds(all,1,n)],[0,0,n,1])
  assert.deepEqual([...rm.bounds(Uint32Array.of(n),1,n)],[0,0,0,0])
}
console.log('COCO strings, signed deltas, malformed runs, extreme sizes and exact boxes passed')

// Non-square dense mask: compress -> expand -> crop -> paste onto offset canvas
{
  const h = 5, w = 7
  const mask = new Uint8Array(h * w)
  const fg = [[1, 2], [1, 4], [2, 3], [3, 2], [3, 5]] // [row, col]
  for (const [r, c] of fg) mask[r * w + c] = 1

  const compressed = rm.compress(rm.encode(mask, h, w), h, w)
  const expanded = rm.expand(compressed, h, w)
  const [bx, by, bw, bh] = rm.bounds(expanded, h, w)
  assert.deepEqual([bx, by, bw, bh], [2, 1, 4, 3])

  const decoded = rm.decode(expanded, h, w)
  const crop = new Uint8Array(bh * bw)
  for (let r = 0; r < bh; r++) {
    for (let c = 0; c < bw; c++) {
      crop[r * bw + c] = decoded[(by + r) * w + (bx + c)]
    }
  }
  assert.deepEqual([...rm.bounds(rm.encode(crop, bh, bw), bh, bw)], [0, 0, bw, bh])

  const canvasH = 9, canvasW = 11, dstX = 3, dstY = 2
  const restored = new Uint8Array(canvasH * canvasW)
  for (let r = 0; r < bh; r++) {
    for (let c = 0; c < bw; c++) {
      restored[(dstY + r) * canvasW + (dstX + c)] = crop[r * bw + c]
    }
  }

  const expected = new Uint8Array(canvasH * canvasW)
  for (const [r, c] of fg) {
    expected[(dstY + (r - by)) * canvasW + (dstX + (c - bx))] = 1
  }
  assert.deepEqual(restored, expected)
  assert.deepEqual([...rm.bounds(rm.encode(restored, canvasH, canvasW), canvasH, canvasW)], [dstX, dstY, bw, bh])
}

// All-background non-square mask edge case
{
  const h = 5, w = 7
  const empty = new Uint8Array(h * w)
  const expanded = rm.expand(rm.compress(rm.encode(empty, h, w), h, w), h, w)
  assert.deepEqual([...rm.bounds(expanded, h, w)], [0, 0, 0, 0])
  assert.equal(rm.area(expanded, h, w), 0)
  assert.deepEqual(rm.decode(expanded, h, w), empty)
}
console.log('Compressed crop restored onto offset canvas and all-background edge case passed')

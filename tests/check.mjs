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

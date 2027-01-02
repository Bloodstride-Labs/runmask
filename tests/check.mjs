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
  const padded=new Uint8Array((h+2)*(w+3))
  for(let r=0;r<h;r++)padded.set(a.subarray(r*w,r*w+w),(r+1)*(w+3)+2)
  const placed=rm.paste(x,h,w,2,1,h+2,w+3)
  assert.deepEqual(placed,counts(padded,h+2,w+3))
  assert.deepEqual(rm.crop(placed,h+2,w+3,2,1,w,h),x)
  assert.deepEqual(rm.paste(x,h,w,0,0,h,w),x)
  const left=id%w,top=Math.floor(id/3)%h
  const width=1+id%(w-left),height=1+id%(h-top)
  const clipped=Uint8Array.from({length:width*height},(_,j)=>a[(top+Math.floor(j/width))*w+left+j%width])
  assert.deepEqual(rm.crop(x,h,w,left,top,width,height),counts(clipped,height,width))
  assert.deepEqual(rm.crop(x,h,w,0,0,w,h),x)
  const cm=rm.confusion(x,y,h,w),err=rm.errors(x,y,h,w)
  assert.equal(cm.tp+cm.fp+cm.fn+cm.tn,h*w)
  assert.equal(cm.fp,a.filter((v,i)=>!v&&b[i]).length)
  assert.equal(cm.fn,a.filter((v,i)=>v&&!b[i]).length)
  assert.equal(rm.area(err.falsePositives,h,w),cm.fp)
  assert.equal(rm.area(err.falseNegatives,h,w),cm.fn)
  for(const [op,fn] of [['union',(p,q)=>p||q],['intersection',(p,q)=>p&&q],
      ['difference',(p,q)=>p&&!q],['xor',(p,q)=>!!p!==!!q]]){
    const expected=a.map((p,i)=>Number(!!fn(p,b[i])))
    assert.deepEqual(rm.combine(x,y,h,w,op),counts(expected,h,w))
  }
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

// Swapping the masks exchanges the error pixels but preserves the overlap.
{
  const h = 2, w = 3
  const reference = rm.encode(Uint8Array.of(1, 1, 0, 0, 0, 0), h, w)
  const prediction = rm.encode(Uint8Array.of(0, 1, 0, 0, 1, 0), h, w)
  const atZero = Uint8Array.of(1, 0, 0, 0, 0, 0)
  const atFour = Uint8Array.of(0, 0, 0, 0, 1, 0)

  const forward = rm.errors(reference, prediction, h, w)
  assert.deepEqual(rm.decode(forward.falsePositives, h, w), atFour)
  assert.deepEqual(rm.decode(forward.falseNegatives, h, w), atZero)
  assert.deepEqual([...rm.overlap(reference, prediction, h, w)], [1, 3])

  const reversed = rm.errors(prediction, reference, h, w)
  assert.deepEqual(rm.decode(reversed.falsePositives, h, w), atZero)
  assert.deepEqual(rm.decode(reversed.falseNegatives, h, w), atFour)
  assert.deepEqual([...rm.overlap(prediction, reference, h, w)], [1, 3])
}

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

  // Exercise both RLE operations before returning to dense pixels.
  const crop = rm.crop(expanded, h, w, bx, by, bw, bh)
  assert.deepEqual([...rm.bounds(crop, bh, bw)], [0, 0, bw, bh])
  assert.equal(rm.area(crop, bh, bw), fg.length)

  const canvasH = 9, canvasW = 11, dstX = 3, dstY = 2
  const placed = rm.paste(crop, bh, bw, dstX, dstY, canvasH, canvasW)
  const restored = rm.decode(placed, canvasH, canvasW)

  const expected = new Uint8Array(canvasH * canvasW)
  for (const [r, c] of fg) {
    expected[(dstY + (r - by)) * canvasW + (dstX + (c - bx))] = 1
  }
  assert.deepEqual(restored, expected)
  assert.deepEqual([...rm.bounds(placed, canvasH, canvasW)], [dstX, dstY, bw, bh])
}

// All-background non-square mask edge case
{
  const h = 5, w = 7
  const empty = new Uint8Array(h * w)
  const expanded = rm.expand(rm.compress(rm.encode(empty, h, w), h, w), h, w)
  assert.deepEqual([...rm.bounds(expanded, h, w)], [0, 0, 0, 0])
  assert.equal(rm.area(expanded, h, w), 0)
  assert.deepEqual(rm.decode(expanded, h, w), empty)
  // An empty foreground has a zero-size box. Crop an explicit positive
  // rectangle instead and verify that placement adds no foreground.
  const crop = rm.crop(expanded, h, w, 1, 1, 4, 3)
  const placed = rm.paste(crop, 3, 4, 3, 2, 9, 11)
  assert.deepEqual([...rm.bounds(placed, 9, 11)], [0, 0, 0, 0])
  assert.deepEqual(rm.decode(placed, 9, 11), new Uint8Array(99))
}
console.log('Compressed crop restored onto offset canvas and all-background edge case passed')
assert.throws(()=>rm.crop(Uint32Array.of(4),2,2,1,0,2,2))
assert.throws(()=>rm.crop(Uint32Array.of(4),2,2,0,0,0,1))
assert.deepEqual([...rm.crop(Uint32Array.of(0,2000000000),100000,20000,17,42,2,3)],[0,6])

assert.throws(()=>rm.paste(Uint32Array.of(4),2,2,1,0,2,2))
assert.deepEqual([...rm.paste(Uint32Array.of(0,1),1,1,19999,99999,100000,20000)],[1999999999,1])

// Independent dense placement and paste+overlap serve as separate references.
{
  const H=23,W=29,pairs=[],expected=[]
  function detection(index) {
    const height=1+next()%H,width=1+next()%W
    const x=next()%(W-width+1),y=next()%(H-height+1)
    const local=Uint8Array.from({length:height*width},(_,j)=>
      index%9===0?0:index%9===1?1:index%9===2?j%2:Number(next()%7<3))
    const dense=new Uint8Array(W*H)
    for(let row=0;row<height;row++)
      dense.set(local.subarray(row*width,(row+1)*width),(row+y)*W+x)
    const rle=rm.encode(local,height,width)
    const pad=Uint32Array.of(123,...rle,123)
    return {mask:{counts:pad.subarray(1,-1),height,width,x,y},dense,
            full:rm.paste(rle,height,width,x,y,H,W)}
  }
  for(let i=0;i<600;i++){
    const a=detection(i),b=detection(i+4)
    let both=0,either=0
    for(let p=0;p<H*W;p++){
      both+=a.dense[p]&b.dense[p]
      either+=a.dense[p]|b.dense[p]
    }
    assert.deepEqual([...rm.overlap(a.full,b.full,H,W)],[both,either])
    pairs.push([a.mask,b.mask])
    expected.push(both,either)
  }
  assert.deepEqual(rm.offsetBatch(pairs,H,W),Uint32Array.from(expected))
  assert.deepEqual(rm.offsetBatch(pairs.map(([a,b])=>[b,a]),H,W),Uint32Array.from(expected))
  assert.deepEqual(rm.offsetBatch([],H,W),new Uint32Array())
  const mask={counts:Uint32Array.of(0,4),height:2,width:2,x:0,y:0}
  for(const invalid of [{x:-1},{y:1.5},{x:W-1},{height:0},{counts:Uint32Array.of(2,0,2)},
                        {counts:Uint32Array.of(3)},{counts:[0,4]}]){
    assert.throws(()=>rm.offsetBatch([[mask,mask],[mask,{...mask,...invalid}]],H,W))
  }
  assert.throws(()=>rm.offsetBatch([[mask]],H,W))
  const wide={counts:Uint32Array.of(0,1000000000),height:1,width:1000000000,x:0,y:0}
  assert.deepEqual([...rm.offsetBatch([[wide,{...wide,x:1}]],1,1000000001)],[999999999,1000000001])
}
console.log('600 paired offset scenes passed in both orders, including dense and pasted references')

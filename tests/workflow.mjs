import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {run} from '../tools/audit.mjs'
const raw=await readFile(new URL('../examples/input.json',import.meta.url))
const input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))

const [first,empty]=run(input)
assert.equal(first.iou,1/3)
assert.equal(first.dice,.5)
assert.equal(first.reference.area,2)
assert.equal(empty.iou,null)
assert.equal(run([{...input[1],prediction:'6'}])[0].union,0)
assert.throws(()=>run([input[0],input[0]]))
assert.throws(()=>run([{...input[0],prediction:[-1,7]}]))
assert.throws(()=>run([{...input[0],prediction:[4]}]))

console.log('runmask workflow checks passed')

const {summarize}=await import('../tools/audit.mjs')
const report=summarize([{...input[0],category:'x'},{...input[1],category:'blank'},
  {id:'missing',category:'x',size:[2,3],reference:[0,6]}])
assert.equal(report.total.microIoU,1/9)
assert.equal(report.total.macroIoU,1/6)
assert.equal(report.categories[1].macroIoU,null)
assert.equal(report.rows[2].missingPrediction,true)
assert.equal(report.categories.reduce((v,c)=>v+c.union,0),report.total.union)

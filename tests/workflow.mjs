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

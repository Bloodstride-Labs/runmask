import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const read=path=>readFile(new URL('../'+path,import.meta.url))
const binary=await read('web/runmask.wasm')
const expected=(await read('web/runmask.wasm.sha256')).toString().trim().split(/\s+/)[0]
assert.equal(createHash('sha256').update(binary).digest('hex'),expected)
const src=(await read('native/lib.blood')).toString()
const declared=(await read('native/package.blood')).toString()
const names=Array.from(src.matchAll(/@export\("([^"]+)"\)/g),m=>m[1]).sort()
const symbols=JSON.parse(declared.match(/symbols:\s*(\[[^\]]+\])/)[1]).sort()
assert.ok(names.length>0)
assert.deepEqual(names,symbols)
const mod=await WebAssembly.compile(binary)
assert.deepEqual(WebAssembly.Module.imports(mod),[])
const exports=WebAssembly.Module.exports(mod).filter(e=>e.kind==='function' && e.name.startsWith('rm_'))
assert.deepEqual(exports.map(e=>e.name).sort(),names)
console.log('Verified Wasm digest, zero imports and',names.length,'Blood exports')

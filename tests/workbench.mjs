import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execute} from '../web/workbench/operation.mjs'
import {config} from '../web/workbench/config.mjs'
const sample=Object.fromEntries(config.fields.map(f=>[f.id,f.value]))
const check=(values={})=>execute({...sample,sample:true,...values},url=>readFile(url))
const result=await check()
assert.ok(result.report!==undefined||result.file)

assert.equal(result.report.micro,5/7)
assert.equal(result.report.macro,2/3)
assert.deepEqual(result.report.flagged,['door'])
assert.equal((await check({doc:JSON.stringify([JSON.parse(sample.doc)[2]])})).report.micro,null)
await assert.rejects(check({doc:'[]'}))

console.log('Runmask workbench checks passed')

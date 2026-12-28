import assert from 'node:assert/strict'
import {load} from '@bloodstride-labs/runmask'
const api=await load()
assert.equal(api.area(api.encode(Uint8Array.of(1,0),1,2),1,2),1)
import {run} from '@bloodstride-labs/runmask/workflow'
assert.equal(typeof run,'function')

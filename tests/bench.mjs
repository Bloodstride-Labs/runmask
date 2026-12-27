import { readFile } from 'node:fs/promises'
import { createRunmask } from '../web/runmask.mjs'
import { cpus, platform } from 'node:os'
import { performance } from 'node:perf_hooks'

const lib = await createRunmask(await readFile(new URL('../web/runmask.wasm', import.meta.url)))
const input = Uint8Array.from({length: 512 * 512}, (_, i) => ((i >> 5) ^ (i >> 14)) & 1)
const streams = lib.encode(input, 512, 512)
const cases = {
  encode512: () => lib.encode(input, 512, 512).length,
  decode512: () => lib.decode(streams, 512, 512).length,
  overlapSelf512: () => lib.overlap(streams, streams, 512, 512)[0]
}
console.log(JSON.stringify({cpu:cpus()[0]?.model,platform:platform(),node:process.version}))
for (const [name, run] of Object.entries(cases)) {
  const expected = run()
  for (let i=0; i<10; i++) run()
  const ms = []
  for (let i=0; i<51; i++) {
    const start = performance.now()
    const result = run()
    ms.push(performance.now() - start)
    if (result !== expected) throw Error('Inconsistent result')
  }
  const sorted = [...ms].sort((a,b)=>a-b)
  console.log(JSON.stringify({name,median_ms:sorted[25],p95_ms:sorted[48],ms}))
}

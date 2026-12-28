import {readFile} from 'node:fs/promises'
import {createRunmask} from './web/runmask.mjs'
export {createRunmask}
export async function load(){
  return createRunmask(await readFile(new URL('./web/runmask.wasm',import.meta.url)))
}

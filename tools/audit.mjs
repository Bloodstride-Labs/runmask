import {readFile,stat} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createRunmask} from '../web/runmask.mjs'
const api=await createRunmask(await readFile(new URL('../web/runmask.wasm',import.meta.url)))

export function run(pairs){
  if(!Array.isArray(pairs)||pairs.length>10000)throw RangeError('Expected up to 10000 pairs')
  const seen=new Set()
  return pairs.map(({id,size,reference,prediction})=>{
    if(typeof id!=='string'||!id||seen.has(id))throw Error('Expected unique nonempty IDs')
    seen.add(id)
    if(!Array.isArray(size)||size.length!==2||!size.every(x=>Number.isInteger(x)&&x>0)||size[0]*size[1]>8000000)
      throw RangeError('Invalid mask size')
    function parse(x){
      if(typeof x==='string')return api.expand(x,...size)
      if(!Array.isArray(x)||!x.every(v=>Number.isInteger(v)&&v>=0&&v<=size[0]*size[1]))
        throw TypeError('Invalid run length')
      return Uint32Array.from(x)
    }
    const a=parse(reference),b=parse(prediction)
    const [intersection,union]=api.overlap(a,b,...size)
    const describe=counts=>({area:api.area(counts,...size),box:[...api.bounds(counts,...size)]})
    return {id,reference:describe(a),prediction:describe(b),intersection,union,
      iou:union?intersection/union:null,dice:union?2*intersection/(union+intersection):null}
  })
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const [source,...options]=process.argv.slice(2)
    if(!source)throw Error('Usage: node tools/audit.mjs INPUT ')
    const info=await stat(source)
    if(!info.isFile()||info.size>8*1024*1024)throw Error('Expected a regular file within the size limit')
    const raw=await readFile(source)
    if(raw.length>8*1024*1024)throw Error('File grew beyond the size limit')
    const input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))
    console.log(JSON.stringify(run(input,...options)))
  }catch(error){
    console.error(error.message)
    process.exitCode=1
  }
}

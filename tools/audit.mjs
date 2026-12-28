import {processData} from '../web/workbench/bridge.mjs'
import {readFile,stat} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createRunmask} from '../web/runmask.mjs'
const api=await createRunmask(await readFile(new URL('../web/runmask.wasm',import.meta.url)))

export const run=(...args)=>processData(api,...args)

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

// Treat one pair as one image-level observation of the specified category.
export function summarize(pairs){
  if(!Array.isArray(pairs))throw TypeError('Expected a list of pairs')
  const normalized=pairs.map(pair=>{
    const category=pair.category??'uncategorized'
    if(typeof category!=='string'||!category)throw TypeError('Expected a nonempty category')
    if(pair.prediction!==undefined)return pair
    if(!Array.isArray(pair.size)||pair.size.length!==2||!pair.size.every(x=>Number.isInteger(x)&&x>0))
      throw RangeError('Invalid dimensions')
    return {...pair,prediction:[pair.size[0]*pair.size[1]]}
  })
  const rows=run(normalized)
  const categories=new Map()
  function score(items){
    const total=items.reduce((t,x)=>t+x.intersection,0)
    const union=items.reduce((t,x)=>t+x.union,0)
    const nonempty=items.filter(x=>x.union)
    return {images:items.length,empty:items.length-nonempty.length,intersection:total,union,
      microIoU:union?total/union:null,
      macroIoU:nonempty.length?nonempty.reduce((a,x)=>a+x.iou,0)/nonempty.length:null}
  }
  rows.forEach((row,i)=>{
    row.category=normalized[i].category??'uncategorized'
    row.missingPrediction=pairs[i].prediction===undefined
    if(!categories.has(row.category))categories.set(row.category,[])
    categories.get(row.category).push(row)
  })
  return {rows,total:score(rows),categories:Array.from(categories,([category,list])=>({category,...score(list)}))}
}

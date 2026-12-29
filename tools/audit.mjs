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

// Greedy maximum-IoU assignment within each category, ties by source order.
export function matchObjects(images,{threshold=0.5,maxComparisons=100000}={}){
  if(!Array.isArray(images)||!Number.isFinite(threshold)||threshold<=0||threshold>1||
     !Number.isSafeInteger(maxComparisons)||maxComparisons<1)throw RangeError('Invalid matching options')
  const ids=new Set()
  let compared=0
  const valid=id=>(typeof id==='string'&&id.length>0)||Number.isSafeInteger(id)
  return images.map(({id,size,references,predictions})=>{
    if(!valid(id)||ids.has(id)||!Array.isArray(size)||size.length!==2||
       !Array.from(size).every(n=>Number.isInteger(n)&&n>0)||size[0]*size[1]>8000000)
      throw RangeError('Invalid image ID or size')
    ids.add(id)
    function parse(items){
      if(!Array.isArray(items)||items.length>10000)throw RangeError('Invalid annotation batch')
      const seen=new Set()
      return Array.from(items,({id,category,counts})=>{
        if(!valid(id)||!valid(category)||seen.has(id))throw Error('Invalid or duplicate annotation ID')
        seen.add(id)
        if(typeof counts==='string')counts=api.expand(counts,...size)
        else{
          if(!Array.isArray(counts)||!Array.from(counts).every(n=>Number.isInteger(n)&&n>=0&&n<=size[0]*size[1]))
            throw TypeError('Invalid counts')
          counts=Uint32Array.from(counts)
        }
        api.area(counts,...size)
        return {id,category,counts}
      })
    }
    const left=parse(references),right=parse(predictions),groups=new Map(),candidates=[]
    for(const b of right){
      if(!groups.has(b.category))groups.set(b.category,[])
      groups.get(b.category).push(b)
    }
    for(const a of left)for(const b of groups.get(a.category)??[]){
      if(++compared>maxComparisons)throw RangeError('Comparison limit exceeded')
      const [intersection,union]=api.overlap(a.counts,b.counts,...size)
      if(union&&intersection/union>=threshold)candidates.push({reference:a.id,prediction:b.id,category:a.category,iou:intersection/union})
    }
    candidates.sort((a,b)=>b.iou-a.iou)
    const usedA=new Set(),usedB=new Set(),matches=[]
    for(const item of candidates){
      if(usedA.has(item.reference)||usedB.has(item.prediction))continue
      usedA.add(item.reference);usedB.add(item.prediction);matches.push(item)
    }
    return {id,matches,unmatchedReferences:left.filter(x=>!usedA.has(x.id)).map(x=>x.id),
      unmatchedPredictions:right.filter(x=>!usedB.has(x.id)).map(x=>x.id)}
  })
}

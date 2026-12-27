const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
for(const path of process.argv.slice(2)){
 const model=path.includes('site/')?path.split('/')[1]:require('node:path').basename(process.cwd())
 for(const reduced of [false,true]){
  const frames=new Map(),toggle={},points=[]
  let handle=0
  const ctx={moveTo(x,y){assert(Number.isFinite(x+y));points.push(x,y)},lineTo(){},clearRect(){points.length=0},beginPath(){},closePath(){},fill(){},stroke(){}}
  const canvas={dataset:{model},getContext:()=>ctx}
  vm.runInNewContext(fs.readFileSync(path,'utf8'),{
   document:{getElementById:id=>id==='volume'?canvas:toggle,addEventListener(){}},
   matchMedia:()=>({matches:reduced}),IntersectionObserver:class{observe(){}},
   requestAnimationFrame:cb=>{frames.set(++handle,cb);return handle},cancelAnimationFrame:id=>frames.delete(id)
  })
  assert(points.length>100,'missing initial geometry')
  if(reduced){assert.equal(frames.size,0);toggle.onclick()}
  const before=points.slice()
  for(const time of [10,60]){
   assert.equal(frames.size,1)
   const [id,draw]=frames.entries().next().value
   frames.delete(id)
   draw(time)
  }
  assert.notDeepEqual(before,points)
  toggle.onclick()
  assert.equal(frames.size,0)
  assert.equal(toggle.textContent,'Play rotation')
 }
 console.log(path,'initial frame, movement, pause and reduced motion passed')
}

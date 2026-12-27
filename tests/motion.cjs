const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
for(const file of process.argv.slice(2)){
 const src=fs.readFileSync(file,'utf8').split('document.querySelectorAll(\'[data-copy]')[0]
 let pixels,frame=0,id=0,cb
 const ctx={createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(image){pixels=Buffer.from(image.data);frame++}}
 const button={setAttribute(){}},canvas={getContext:()=>ctx}
 const document={querySelector:x=>['#volume','#stack','#sculpture','#flare','.art canvas'].includes(x)?canvas:button,addEventListener(){}}
 vm.runInNewContext(src,{atob,document,matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{cb=fn;return ++id},cancelAnimationFrame:()=>{},IntersectionObserver:class{observe(){}}})
 const first=pixels
 assert(first&&first.some(v=>v>0))
 cb(100);cb(200)
 assert(!pixels.equals(first))
 button.onclick()
 assert.equal(button.textContent,'Play rotation')
 console.log(file,canvas.width,canvas.height,frame)
 if(process.env.PREVIEW)fs.writeFileSync(file.split('/')[0]+'.raw',first)
}

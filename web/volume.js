// Project a rotating voxel model with a depth-sorted painter's pass.
(() => {
 const canvas=document.getElementById('volume'),ctx=canvas.getContext('2d')
 const style=canvas.dataset.model, toggle=document.getElementById('rotate')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let pause=reduce.matches,visible=true,t=0,last=0,raf=0,tilt=0
 const tau=2*Math.PI, sin=Math.sin,cos=Math.cos
 const points=[]
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
   if(style==='runmask'){
     const d=i*i+j*j
     if(d<=41 && d>=8)points.push([i,j,1.6*sin(i*.6)*cos(j*.5)])
   }else if(style==='peakstride'){
     const a=(i+6)*tau/13
     const height=Math.round(1+5*Math.abs(sin(a*2+.7)))
     if(Math.abs(j)<=height)points.push([4.35*cos(a),j,4.35*sin(a)])
   }else if(i%2===0 && j%2===0 && Math.abs(i)<6 && Math.abs(j)<6){
     for(let y=0;y<2+((i+7)*(j+7))%8;y++)points.push([i,y-3,j])
   }
 }
 const corners=Array.from({length:8},(_,k)=>[k&1?1:-1,k&2?1:-1,k&4?1:-1])
 const faces=[[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[0,4,5,1],[2,6,7,3]]
 function draw(){
   ctx.clearRect(0,0,720,640)
   const yaw=.6+t*.52,pitch=.43+.13*sin(t*.67)+tilt
   const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch)
   const queue=[]
   for(const [x,y,z] of points){
     const h=y+.22*sin(t*2+x*.7+z*.4)
     const v=corners.map(([a,b,c])=>{
       const X=x+.43*a,Y=h+.43*b,Z=z+.43*c
       const u=X*cy+Z*sy,q=Z*cy-X*sy,d=q*cp+Y*sp,s=1010/(29-d)
       return [360+u*s,325-(Y*cp-q*sp)*s,d]
     })
     for(let axis=0;axis<3;axis++){
       const f=faces[axis*2+Number([cy*cp,-sy*cp,sp][axis]>0)]
       const depth=f.reduce((s,i)=>s+v[i][2],0)/4
       queue.push([depth,f,v,axis,y])
     }
   }
   queue.sort((a,b)=>a[0]-b[0])
   for(const [z,f,v,axis,y] of queue){
     const l=Math.max(12,Math.min(80,[39,25,58][axis]+z*2+y*1.3))
     ctx.beginPath()
     f.forEach((k,i)=>i?ctx.lineTo(v[k][0],v[k][1]):ctx.moveTo(v[k][0],v[k][1]))
     ctx.closePath()
     ctx.fillStyle='hsl('+[5,353,12][axis]+' 93% '+l+'%)'
     ctx.fill()
     ctx.strokeStyle='rgba(255,146,113,.4)'
     ctx.stroke()
   }
 }
 function frame(now){
   if(last)t+=Math.min(now-last,70)/1000
   last=now
   draw()
   raf=requestAnimationFrame(frame)
 }
 function sync(){
   cancelAnimationFrame(raf);last=0
   toggle.textContent=pause?'Play rotation':'Pause rotation'
   draw()
   if(!pause&&visible&&!document.hidden)raf=requestAnimationFrame(frame)
 }
 toggle.onclick=()=>{pause=!pause;sync()}
 canvas.onpointermove=e=>{if(!pause)tilt=.34*(e.offsetY/canvas.clientHeight-.5)}
 canvas.onpointerleave=()=>{tilt=0}
 reduce.onchange=()=>{pause=reduce.matches;sync()}
 document.addEventListener('visibilitychange',sync)
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(canvas)
 sync()
})();

// Use the same floor rectangles and individual treads that built the stone meshes.
function walkFloor(){
 const radius=.195
 const offsets=Array.from({length:12},(_,i)=>[radius*cos(i*tau/12),radius*sin(i*tau/12)])
 function floorAt(x,z){
  return walkSurfaces.find(s=>x>=s.x1-1e-6&&x<=s.x2+1e-6&&z>=s.z1-1e-6&&z<=s.z2+1e-6)
 }
 const fits=(x,z)=>!!floorAt(x,z)&&offsets.every(([a,b])=>floorAt(x+a,z+b))
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
 function visible(a,b){
  const n=Math.ceil(distance(a,b)/.05)
  for(let i=1;i<n;i++)if(!fits(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false
  return true
 }
 // Corners at the T junction, landings and entrance throat. Route only when the
 // straight line would cross a gap, never around incorrect symbols.
 const corners=[[3.36,1.53],[3.36,2.74],[3.36,-.22],[3.36,-1.42],
  [1.32,-.77],[2.53,-1.39],[1.23,-2.13],[1.23,-3.59],[-1.33,-2.22],[-1.33,-3.72],
  [approachPath.x1+.26,approachPath.z2-.28],[approachPath.x2-.26,approachPath.z2-.28],
  [-2.68,approachPath.z2-.28],[-1.32,approachPath.z2-.28],
  [-3.09,-12.3],[-.72,-12.3],[-.72,-12.8],[-1.34,-14.6],[-.42,-14.6],[-.42,-15.1],[-.26,-14.75]]
  .map(([x,z])=>({x,z})).filter(p=>fits(p.x,p.z))
 const links=corners.map(a=>corners.filter(b=>a!==b&&visible(a,b)))
 function route(from,to){
  if(!fits(to.x,to.z))return []
  if(visible(from,to))return [to]
  const queue=new Set([from,...corners,to]),cost=new Map([[from,0]]),prev=new Map()
  while(queue.size){
   let a,best=Infinity
   for(const p of queue)if(cost.get(p)<best){a=p;best=cost.get(p)}
   if(!a)return []
   if(a===to){
    const path=[]
    while(a!==from){path.unshift(a);a=prev.get(a)}
    return path
   }
   queue.delete(a)
   const next=a===from?corners.filter(p=>visible(a,p)):links[corners.indexOf(a)]
   for(const b of a!==from&&visible(a,to)?[...next,to]:next){
    const d=best+distance(a,b)
    if(queue.has(b)&&d<(cost.get(b)??Infinity)){cost.set(b,d);prev.set(b,a)}
   }
  }
  return []
 }
 const ray=new T.Raycaster(),ndc=new T.Vector2()
 function pick(clientX,clientY){
  ndc.set(clientX/innerWidth*2-1,1-clientY/innerHeight*2)
  ray.setFromCamera(ndc,camera)
  const {origin,direction}=ray.ray
  let best=Infinity,point=null
  for(const {x1,x2,z1,z2,y} of walkSurfaces){
   const d=(y-origin.y)/direction.y
   if(d<0||d>=best)continue
   const x=origin.x+d*direction.x,z=origin.z+d*direction.z
   if(x<x1||x>x2||z<z1||z>z2)continue
   best=d;point={x,z,y}
  }
  if(!point||fits(point.x,point.z))return point
  // A click on a lip targets the nearest safe spot on that same ledge.
  for(const [dx,dz] of offsets){
   const x=point.x+dx*1.1,z=point.z+dz*1.1
   if(fits(x,z))return {x,z,y:floorAt(x,z).y}
  }
  return null
 }
 // The footprint must be mostly inside one tile. Keeping a seam margin
 // prevents a glancing corner from counting as two simultaneous presses.
 const [x1,x2,z1,z2]=paverBounds,dx=(x2-x1)/2,dz=(z2-z1)/paverRows.length
 function contact(x,z){
  const lane=floor((x-x1)/dx),row=floor((z-z1)/dz)
  if(lane<0||lane>=2||row<0||row>=paverRows.length)return null
  const a=carvedTiles[lane*paverRows.length+row]
  return abs(x-a.x)<dx/2-radius*.55&&abs(z-a.z)<dz/2-radius*.55?a:null
 }
 return {radius,fits,floorAt,contact,route,pick}
}

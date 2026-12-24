// The way folds back on itself, as in Scene_2, Scene_6 and Scene09: square decks joined by straight
// stairs. From the beach it runs left, turns on a wide platform, runs right one level down, turns
// again and comes back left to the crash site. Each run lies in front of and below the last one.
// Everything is laid out on the shared .94 m paving pitch, in whole pavers: [x1,x2,z1,z2].
const P=.94,G=P/2,R2=Math.SQRT1_2,world=(u,w)=>[(u+w)*R2,(w-u)*R2]
const hash=(i,j,k=0)=>{const v=sin(i*127.1+j*311.7+k*74.7)*43758.5453;return v-floor(v)}
const wave=(x,z)=>sin(x*.9+z*.37)*.5+sin(z*1.31-x*.52)*.31+sin(x*2.3+z*1.9)*.19
const levels=[.32,-1.05,-2.6,-4.5]
const decks=[
 [[-8,5,-26,-10],[5,8,-26,-9],[8,10,-26,-12],[-15,-8,-26,-17]],
 [[-9,5,-10,-4],[-2,6,-9,-2],[-17,-9,-9,-4],[-19,-12,-8,2],[-18,-13,2,3]],
 [[-12,-2,-4,0],[-4,9,-2,2],[6,8,-3,-2],[-9,-4,0,1]],
 [[-1,7,2,9],[-7,8,9,15],[-5,6,15,16],[-15,-6,6,17],[-13,-7,5,6],[-14,-6,17,18]]
]
// axis of descent, start, run, centre across, half width
const stairs=[{ax:'z',at:-10*P,run:2.35,c:2.82,w:1.41,k:0},{ax:'x',at:-12*P,run:2.7,c:-1.88,w:1.41,k:1},{ax:'z',at:2*P,run:3.36,c:3.29,w:1.41,k:2}]
const crash={x:-9,z:10.6,y:levels[3],R:3.9,yaw:.62}
const lane=[[.8,-20.5,0],[2.8,-12.5,0],[2.8,-9.4,0],[2.8,-5,1],[-3,-6.5,1],[-11,-6.2,1],[-14.6,-4.6,1],[-14.6,-1.9,1],[-11.3,-1.9,1],[-8.5,-1.9,2],[-3.4,-1.5,2],[0,0,2],[3.3,0,2],[3.3,1.88,2],[3.3,5.3,3],[3,8.8,3],[.4,11.6,3],[-5.4,11.2,3]]
const reach=[0];for(let i=1;i<lane.length;i++)reach.push(reach[i-1]+hypot(lane[i][0]-lane[i-1][0],lane[i][1]-lane[i-1][1]))
function onLane(x,z,k){
 let d=1e9,t=0
 for(let i=1;i<lane.length;i++){
  if(lane[i][2]!==k&&lane[i-1][2]!==k)continue
  const [a,b]=lane[i-1],dx=lane[i][0]-a,dz=lane[i][1]-b,q=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)),e=hypot(x-a-q*dx,z-b-q*dz)
  if(e<d){d=e;t=(reach[i-1]+q*(reach[i]-reach[i-1]))/reach.at(-1)}
 }
 return {d,t}
}
// 1 at the shore, 0 in the waste. It drives soil, moss, leaves, paving and dead wood.
const life=t=>clamp(1-(t-.15)/.5)
const shoreline=x=>-21.6+.5*sin(x*.55+1)+.3*sin(x*1.32)
const seabed=d=>.08-.2*d-.02*d*d
// Square outcrops on the decks: [x, z, reach, rise]. The walk bends round them.
const outcrops=[[-5.4,-8.4,1,1.3],[-17,-3,.95,1.7],[-9.2,-7.9,.7,.9],[-.1,4.3,.85,1.6],[-4.3,13.4,.95,1.2],[6.7,10.4,.8,1.5],[-6.8,-12.6,.95,1.2],[6.6,-10.6,.8,.9]]
const cells=[],shoulders=[],cellAt=new Map(),at=(i,j)=>cellAt.get(i+':'+j),cellOn=(x,z)=>at(floor(x/G),floor(z/G))
const onStair=(x,z,k,m=0)=>stairs.find(s=>s.k+1===k&&(s.ax==='z'?abs(x-s.c)<s.w+m&&z>s.at-m&&z<s.at+s.run+m:abs(z-s.c)<s.w+m&&x>s.at-m&&x<s.at+s.run+m))
function makeField(){
 const plan=new Map(),key=(a,b)=>a+':'+b
 decks.forEach((rects,k)=>{for(const [a,b,c,d] of rects)for(let i=a;i<b;i++)for(let j=c;j<d;j++)if(!plan.has(key(i,j)))plan.set(key(i,j),k)})
 // Fray the outline block by block, away from the walk: some corners have fallen, others jut out.
 const near=[[1,0],[-1,0],[0,1],[0,-1]],edits=[]
 for(let i=-21;i<13;i++)for(let j=-26;j<19;j++){
  const k=plan.get(key(i,j)),x=(i+.5)*P,z=(j+.5)*P,around=near.map(([a,b])=>plan.get(key(i+a,j+b)))
  if(k!==undefined){
   const open=around.filter(o=>o===undefined).length,lower=around.find(o=>o>k)
   const safe=onLane(x,z,k).d>1.75&&![0,1,2,3].some(q=>onStair(x,z,q,1))
   if(!safe||k===0&&(z<shoreline(x)+2||x>7.5&&z<-15))continue
   if(open&&hash(i,j,31)<(open>1?.62:.27))edits.push([i,j,undefined,k])
   else if(lower!==undefined&&hash(i,j,32)<.3)edits.push([i,j,lower])
  }else{
   const own=around.filter(o=>o!==undefined)
   if(own.length&&hash(i,j,33)<.24&&!(z<shoreline(x)+2))edits.push([i,j,max(...own)])
  }
 }
 for(const [i,j,k,was] of edits){if(k===undefined){plan.delete(key(i,j));shoulders.push({x:(i+.5)*P,z:(j+.5)*P,h:levels[was]-.45-1.3*hash(i,j,34),k:was})}else plan.set(key(i,j),k)}
 for(const [id,k] of plan){
  const [pi,pj]=id.split(':').map(Number)
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){
   const i=pi*2+a,j=pj*2+b,x=(i+.5)*G,z=(j+.5)*G
   if(k===0&&z<shoreline(x)-1.5)continue
   const s=onStair(x,z,k),{d:dist,t}=onLane(x,z,k)
   const wade=z-shoreline(x),h=k?levels[k]:wade<0?seabed(-wade):.08+.24*clamp(wade/2.6)
   const cell={i,j,x,z,k,h,t,kind:k?'land':'beach',stair:!!s,mid:1-clamp(dist/(k?2:3)),burn:0}
   if(s)cell.h=levels[k-1]+(levels[k]-levels[k-1])*clamp(((s.ax==='z'?z:x)-s.at)/s.run)
   if(k===3){
    const dx=x-crash.x,dz=z-crash.z,lx=dx*cos(crash.yaw)-dz*sin(crash.yaw),lz=dx*sin(crash.yaw)+dz*cos(crash.yaw)
    cell.burn=clamp(1.3-hypot(dx,dz)/crash.R);cell.bed=abs(lz)<1.1&&lx>-2.2&&lx<2.8
   }
   if(!s)for(const [u,v,R,H] of outcrops){
    const e=max(abs(x-u),abs(z-v))*.7+hypot(x-u,z-v)*.3
    if(e<R*1.05&&dist>1)Object.assign(cell,{block:true,h:h+max(.3,H*(1.05-.62*pow(e/R,2))*(.72+.4*hash(i,j,15)))})
   }
   cells.push(cell);cellAt.set(i+':'+j,cell)
  }
 }
 for(const c of cells){
  c.rim=9
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const o=at(c.i+a,c.j+b);if(!o||o.k!==c.k)c.rim=min(c.rim,max(abs(a),abs(b)))}
 }
 // Broken stones left standing along the brinks.
 for(const c of cells)if(c.k&&!c.stair&&!c.block&&!c.bed&&c.rim===1&&c.mid<.05&&!onStair(c.x,c.z,c.k,.5)&&!onStair(c.x,c.z,c.k+1,.6)&&hypot(c.x-crash.x,c.z-crash.z)>crash.R+1.4&&hash(c.i,c.j,13)<(c.k===3?.1:.18))Object.assign(c,{block:true,h:c.h+.25+.6*hash(c.i,c.j,17)})
}
const isGround=c=>!!c
const nearest=(x,z,ok=()=>true)=>cells.reduce((a,b)=>ok(b)&&(!a||hypot(b.x-x,b.z-z)<hypot(a.x-x,a.z-z))?b:a,null)

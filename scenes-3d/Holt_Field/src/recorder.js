// What he really did: the speed over time, the boot prints on the ground, and how long starts, stops and turns took.
const STATES={idle:['待機','#5b6673'],start:['起步','#d99a3a'],move:['移動','#3f9d7a'],stop:['停步','#b8576a'],use:['使用','#7a6bc0']}
function recorder(strip,facts){
 const SPAN=8,TOP=4,g=strip.getContext('2d'),samples=[];let now=0,run=null,ghost=null
 const PRINTS=1200,M=new T.Matrix4(),C=new T.Color()
 // One boot print, as big as Holt's sole (31 x 13 cm), toe up, right foot; the left one is mirrored.
 function sole(){
  const c=document.createElement('canvas');c.width=128;c.height=256;const q=c.getContext('2d'),k=256/.34,X=m=>64+m*k,Y=m=>128-(m-.07)*k
  // [along the foot from the ankle, inner side, outer side] in metres
  const part=rows=>{q.beginPath();rows.forEach(([a,l],i)=>i?q.lineTo(X(l),Y(a)):q.moveTo(X(l),Y(a)));[...rows].reverse().forEach(([a,,r])=>q.lineTo(X(r),Y(a)));q.closePath()}
  const front=[[.222,-.03,.036],[.205,-.045,.05],[.18,-.053,.059],[.14,-.059,.066],[.09,-.062,.069],[.05,-.056,.067],[.034,-.044,.06]],heel=[[.012,-.047,.056],[-.01,-.055,.062],[-.045,-.055,.062],[-.07,-.048,.053],[-.084,-.03,.034]]
  q.lineJoin='round'
  for(const r of [front,heel]){part(r);q.strokeStyle='rgba(18,22,28,.9)';q.lineWidth=11;q.stroke();q.fillStyle='#fff';q.fill()}
  q.strokeStyle='rgba(18,22,28,.5)';q.lineWidth=5
  for(const a of [.18,.14,.1,.066,-.02,-.05]){q.beginPath();q.moveTo(X(-.04),Y(a));q.lineTo(X(.003),Y(a+.012));q.lineTo(X(.046),Y(a));q.stroke()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
 }
 const shape=new T.PlaneGeometry(.17,.34).rotateX(-Math.PI/2).rotateY(Math.PI).translate(0,0,.07),mark=sole()
 const prints=(color,opacity,y)=>{
  const m=new T.MeshBasicMaterial({map:mark,color,transparent:true,opacity,depthWrite:false,toneMapped:false,side:T.DoubleSide}),o=new T.InstancedMesh(shape.clone(),m,PRINTS)
  o.geometry.setAttribute('left',new T.InstancedBufferAttribute(new Float32Array(PRINTS).fill(1),1))
  m.onBeforeCompile=s=>{
   s.vertexShader='attribute float left;varying float vLeft;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLeft=left;')
   s.fragmentShader='varying float vLeft;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.a*=vLeft;')
  }
  o.count=0;o.frustumCulled=false;o.userData.capsule=true;o.position.y=y;o.name='Trail';scene.add(o);return o}
 // A print goes after 5 seconds. Those of a fixed test stay to be compared until he next walks by hand.
 const STAY=5,FADE=.6,born=new Float64Array(PRINTS);let oldest=0,pinned=false,ghostFrom=0
 const leftAt=t=>Math.max(0,Math.min(1,1-(now-t-STAY)/FADE))
 function release(){if(!pinned)return;pinned=false;ghostFrom=now;for(let k=oldest;k<n;k++)born[k%PRINTS]=now}
 function age(){
  if(pinned)return
  oldest=Math.max(oldest,n-PRINTS)
  const a=trail.geometry.attributes.left
  for(let k=oldest;k<n;k++){
   const i=k%PRINTS,l=leftAt(born[i]);if(l===1)break
   a.setX(i,l);a.needsUpdate=true;if(!l)oldest=k+1
  }
  if(before.count){before.material.opacity=.6*leftAt(ghostFrom);if(!before.material.opacity)before.count=0}
 }
 const trail=prints('#fff',1,.02),before=prints('#39424b',.6,.016);let n=0
 const put=(o,i,[x,z,yaw,side])=>{M.makeRotationY(yaw).scale(C3.set(side,1,1)).setPosition(x,0,z);o.setMatrixAt(i,M);o.instanceMatrix.needsUpdate=true},C3=new T.Vector3()
 // A colour for every km/h: [from this speed, colour].
 const TIERS=[[0,'#5b4bd6'],[2,'#3f6df0'],[3,'#2f9bff'],[4,'#1fc7ea'],[5,'#17cfae'],[6,'#2fc65a'],[7,'#86d62f'],[8,'#d4e12a'],[9,'#ffd21f'],[10,'#ffab1a'],[11,'#ff7d1c'],[12,'#ff4a2a'],[13,'#e8206a'],[14,'#c026d3']]
 const tierOf=v=>{const k=v*3.6+.05;let i=0;while(i+1<TIERS.length&&k>=TIERS[i+1][0])i++;return i}
 const legend=$('#speeds'),cells=[];for(const [from,color] of TIERS){const e=document.createElement('span');e.textContent=from?from+(from===14?'+':''):'<2';e.style.setProperty('--c',color);legend.append(e);cells.push(e)}
 let lit=-1;const light=i=>{if(i===lit)return;cells[lit]?.classList.remove('is-now');cells[i]?.classList.add('is-now');lit=i}
 // A print is left where a boot comes to lie flat: ankle and toe joint are then both at their lowest
 // (12 and 4 cm). It has to leave the ground again before the next one counts.
 let boots=null;const A=new T.Vector3(),B=new T.Vector3()
 function findBoots(){
  const bone=name=>{let b=null;window.holt?.root.traverse(o=>{if(!b&&o.isBone&&o.name.replace(/.*:/,'')===name)b=o});return b}
  boots=[['Left',-1],['Right',1]].map(([s,side])=>({foot:bone(s+'Foot'),toe:bone(s+'ToeBase'),side,up:false}))
  if(boots.some(b=>!b.foot||!b.toe)){console.warn('找不到腳的骨架，畫不出腳印');boots=[]}
 }
 function step(v,floor){
  if(!boots)findBoots()
  for(const b of boots){
   b.foot.getWorldPosition(A);b.toe.getWorldPosition(B);const ankle=A.y-floor,toe=B.y-floor
   if(toe>.052)b.up=true
   else if(b.up&&ankle<.128&&toe<.045){
    if(run?.t1)release()
    b.up=false;const at=[A.x,A.z,Math.atan2(B.x-A.x,B.z-A.z),b.side],i=n++%PRINTS
    born[i]=now;trail.geometry.attributes.left.setX(i,1);trail.geometry.attributes.left.needsUpdate=true
    put(trail,i,at);trail.setColorAt(i,C.set(TIERS[tierOf(v)][1]));trail.instanceColor.needsUpdate=true;trail.count=Math.min(PRINTS,n)
    if(run&&!run.t1)run.path.push(at)
   }
  }
 }
 function clearTrail(){n=oldest=0;pinned=false;trail.count=before.count=0;for(const b of boots||[])b.up=false}
 const old=new Map()
 function begin(name){
  ghost=old.get(name)||null;clearTrail();run={name,t0:now,list:[],path:[]};pinned=true;before.material.opacity=.6
  if(ghost)ghost.path.forEach((at,i)=>{if(i<PRINTS){put(before,i,at);before.count=i+1}})
 }
 function end(done){if(run&&done){old.set(run.name,run);run.t1=now}else if(run){release();ghost=null;before.count=0;run=null}}
 let start=null,stop=null,turn=null,prev={target:0,v:0}
 const set=(k,v)=>{facts.querySelector(`[data-fact=${k}]`).textContent=v}
 function sample(dt,s){
  now+=dt;const row={t:now,...s};samples.push(row);while(samples.length&&samples[0].t<now-60)samples.shift()
  step(s.v,s.floor);age();light(s.v>.02?tierOf(s.v):-1)
  if(run&&!run.t1)run.list.push([now-run.t0,s.v])
  const go=s.target>0
  if(go&&!start&&!(prev.target>0)&&prev.v<.05)start={t:now-dt,x:s.x,z:s.z,d:0}
  if(!go)start=null
  if(start&&!start.done){start.d+=s.v*dt;if(s.v>=s.target*.95){set('start',`${(now-start.t).toFixed(2)} 秒　${start.d.toFixed(2)} 公尺`);start.done=true}}
  if(!go&&!stop&&prev.v>.05)stop={t:now-dt,d:0}
  if(go)stop=null
  if(stop){stop.d+=s.v*dt;if(s.v<.02){set('stop',`${(now-stop.t).toFixed(2)} 秒　${stop.d.toFixed(2)} 公尺`);stop=null}}
  const off=Math.abs(s.off)*180/Math.PI,left=Math.abs(s.left)*180/Math.PI
  if(go&&!turn&&off>40)turn={t:now-dt,a:off}
  if(turn){turn.a=Math.max(turn.a,off);if(!go)turn=null;else if(left<4){set('turn',`${turn.a.toFixed(0)} 度　${(now-turn.t).toFixed(2)} 秒`);turn=null}}
  prev=s
  set('now',`${(s.v*3.6).toFixed(1)} km/h　${STATES[s.state]?.[0]||s.state}`)
 }
 function draw(){
  const r=Math.min(2,devicePixelRatio),w=strip.clientWidth,h=strip.clientHeight;if(!w)return
  if(strip.width!==Math.round(w*r)||strip.height!==Math.round(h*r)){strip.width=Math.round(w*r);strip.height=Math.round(h*r)}
  g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h)
  const L=34,B=20,bar=6,test=run&&(!run.t1||now-run.t1<30),t0=test?run.t0:now-SPAN,span=test?Math.max(SPAN,(run.t1||now)-run.t0):SPAN,t1=t0+span
  let most=2.5;for(const s of samples)if(s.t>=t0)most=Math.max(most,s.v*1.1,s.target*1.1)
  const X=t=>L+(t-t0)/span*(w-L-8),Y=v=>h-B-bar-v/most*(h-B-bar-TOP)
  g.font='11px "Microsoft JhengHei",sans-serif';g.lineWidth=1
  for(let k=0;k*2/3.6<=most;k++){const y=Y(k*2/3.6);g.strokeStyle='rgba(255,255,255,.1)';g.beginPath();g.moveTo(L,y);g.lineTo(w-8,y);g.stroke();g.fillStyle='#9fb0be';g.textAlign='right';g.fillText(k*2,L-5,y+4)}
  g.textAlign='center';for(let k=0;k<=span;k++){const x=X(t0+k);g.fillStyle='#9fb0be';g.fillText(test?k+' 秒':'',x,h-4);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x,TOP,1,h-B-TOP)}
  const list=samples.filter(s=>s.t>=t0&&s.t<=(test&&run.t1||Infinity))
  for(let i=1;i<list.length;i++){g.fillStyle=STATES[list[i].state]?.[1]||'#888';g.fillRect(X(list[i-1].t),h-B-bar,Math.max(1,X(list[i].t)-X(list[i-1].t)+.5),bar)}
  const curve=(pts,color,width,dash)=>{g.beginPath();pts.forEach(([t,v],i)=>i?g.lineTo(X(t),Y(v)):g.moveTo(X(t),Y(v)));g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash||[]);g.stroke();g.setLineDash([])}
  if(test&&ghost)curve(ghost.list.map(([t,v])=>[t+t0,v]),'rgba(214,222,230,.55)',2)
  curve(list.map(s=>[s.t,s.target]),'#ffd166',1.3,[5,4]);curve(list.map(s=>[s.t,s.v]),'#6fe3ff',2.4)
 }
 return {sample,draw,begin,end,clearTrail,get running(){return !!run&&!run.t1},get run(){return run},get ghost(){return ghost}}
}

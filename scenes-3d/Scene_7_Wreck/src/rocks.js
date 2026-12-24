// Terrain from the shared slab() blocks: square columns packed into one mass, soil drifted over
// them, straight stairs and dense square stone pillars.
const pillars=[],crowns=[]
const soilSkin=hazy(std(0xffffff,{map:soilMap,bumpMap:soilMap,bumpScale:.05,vertexColors:true,roughness:.95}),{moss:true,ground:true}),soil=new Batch(soilSkin,ruins,'Drifted soil')
const mass=new Batch(hazy(std(0x77737c,{map:cliffMap,vertexColors:true,side:T.DoubleSide}),{stone:'wall'}),ruins,'Foundation')
const sand=new C(0xffe2ad),dust=new C(0xd6c3bd),loam=new C(0xe2bf8a),chill=new C(0xb3a6ba),scorch=new C(0x4b4249)
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const solid=c=>c&&!c.stair&&!c.block&&!c.bed
function buildDecks(){
 seed=71077
 const white=new C(0xffffff)
 // Square columns: broad ones inside, narrow ones where the mass breaks off.
 for(const c of cells){
  if(c.stair||c.bed||!c.k&&c.z<shoreline(c.x)+(c.x>8.4?-.3:1.2))continue
  const pair=[at(c.i,c.j),at(c.i+1,c.j),at(c.i,c.j+1),at(c.i+1,c.j+1)],broad=!(c.i&1)&&!(c.j&1)&&pair.every(o=>solid(o)&&o.k===c.k)&&hash(c.i,c.j,41)<.62
  if(!broad&&solid(c)){const a=at(c.i-(c.i&1),c.j-(c.j&1));if(a?.broad)continue}
  c.broad=broad
  const w=broad?P:G,x=broad?c.x+G/2:c.x,z=broad?c.z+G/2:c.z,L=c.k?life(c.t):1
  const lone=c.block||c.rim<=2,h=c.h+(c.block?0:r(-.045,.035)),tint=(c.block?.84:.98)*(1-.55*c.burn)*r(.88,1.08)
  slab(x,z,w+.012,w+.012,h,lone?(c.k===3||c.rim>2?3.2:4.6):.4,0,c.block?.13:.1,tint)
  if(c.block&&r()<.7*L)patch(x,h,z,.13)
 }
 for(const c of cells){
  if(c.bed){
   // The container pressed its own trough into the ground.
   const y=c.h-.42,q=[[0,1],[1,1],[1,0],[0,0]].map(([a,b])=>soil.v([(c.i+a)*G,y,(c.j+b)*G],[(c.i+a)*G*.3,(c.j+b)*G*.3],scorch,0));soil.quad(...q)
   for(const [a,b,p,s] of [[-1,0,[0,1],[0,0]],[0,-1,[0,0],[1,0]]])if(!at(c.i+a,c.j+b)?.bed)soil.quad(...[[p,0],[p,1],[s,1],[s,0]].map(([v,d])=>soil.v([(c.i+v[0])*G,c.h+.02-d*.5,(c.j+v[1])*G],[(c.i+c.j)*.2+v[0]*.1,d*.2],scorch,0)))
  }
  const top=(c.stair?levels[c.k]:c.block?levels[c.k]:c.h)-.09
  for(const [a,b,p,q] of [[1,0,[1,1],[1,0]],[-1,0,[0,0],[0,1]],[0,1,[0,1],[1,1]],[0,-1,[1,0],[0,0]]]){
   const o=at(c.i+a,c.j+b);if(o&&(o.k<=c.k||o.stair)||!c.k&&c.z<shoreline(c.x)+.3)continue
   const X=(c.i+p[0])*G,Z=(c.j+p[1])*G,X2=(c.i+q[0])*G,Z2=(c.j+q[1])*G,s=(X+Z)*.6
   mass.quad(...[[X,top,Z,s,0],[X,-28,Z,s,9],[X2,-28,Z2,s+.28,9],[X2,top,Z2,s+.28,0]].map(v=>mass.v(v.slice(0,3),v.slice(3),white)))
  }
 }
 // Fallen corners: lower square shoulders against the wall.
 for(const s of shoulders)for(let a=0;a<2;a++)for(let b=0;b<2;b++){
  const x=s.x+(a-.5)*G,z=s.z+(b-.5)*G,h=s.h-r(0,.55)
  slab(x,z,G+.01,G+.01,h,26,1,.11,.95);slab(x,z,G,G,h+.03,.16,0,.11,.8)
  if(s.k<2&&r()<.5){patch(x,h+.03,z,.13);plants(x,h+.03,z,r(.25,.5),pick([0,1,2]))}
 }
}
// One continuous skin of sand and dust per level. It thins out at the brinks and in patches, where
// the square stones show through.
function buildDrifts(){
 seed=2207
 const step=G/2,grid=new Map(),reachable=[-2,-1,0,1,2].flatMap(a=>[-2,-1,0,1,2].map(b=>[a*.42,b*.42]))
 const point=(i,j,k)=>{
  const key=i+':'+j+':'+k;if(grid.has(key))return grid.get(key)
  const x=i*step+(hash(i,j,21)-.5)*.09,z=j*step+(hash(i,j,22)-.5)*.09,c=cellOn(x,z);let v=null
  if(solid(c)&&c.k===k){
   let near=0;for(const [a,b] of reachable){const o=cellOn(x+a,z+b);if(!solid(o)||o.k!==k)near++}
   const open=1-clamp(near/9),n=.5+.5*wave(x*1.15+2,z*1.15-5),fine=.5+.5*wave(x*4.1,z*3.7),wade=z-shoreline(x),L=k?life(c.t):1
   const base=k?levels[k]:wade<0?seabed(-wade):.08+.24*clamp(wade/2.6)
   const lift=k?-.17+open*(.18+.13*n)+.03*fine:(wade<1.6?.02:.07*open-.03)+.04*n*clamp(wade*.8)-(k?.25*smooth(.56,.72,.5+.5*wave(x*.83+k*7,z*.83+3)+.12*(fine-.5))*(1-c.burn):0)
   const tone=(k?dust.clone().lerp(loam,L):sand.clone()).multiplyScalar(.86+.2*fine+.1*n)
   if(k)tone.lerp(chill,.45*clamp((c.t-.4)*1.8));if(!k)tone.lerp(sand.clone().multiplyScalar(.95),clamp((.4-wade)*.8))
   tone.lerp(scorch,c.burn*.7)
   const wet=k?L*(1.08-.95*pow(c.mid,.8)):.95*clamp((wade-2.6)*.45)*(1-.95*c.mid)
   v={id:soil.v([x,base+lift,z],[x*.3,z*.3],tone,wet)}
  }
  grid.set(key,v);return v
 }
 for(const c of cells){
  if(!solid(c))continue
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){
   const i=c.i*2+a,j=c.j*2+b,q=[point(i,j+1,c.k),point(i+1,j+1,c.k),point(i+1,j,c.k),point(i,j,c.k)]
   if(q.every(Boolean))soil.quad(...q.map(v=>v.id))
  }
 }
}
function buildEdges(){
 seed=5519
 for(const c of cells){
  if(c.stair||!c.k&&c.z<shoreline(c.x)+.9)continue
  const L=c.k?life(c.t):1
  for(const [a,b] of [[1,0],[0,1]]){
   const o=at(c.i+a,c.j+b);if(o&&(o.stair||o.k<=c.k))continue
   if(stairs.some(s=>s.k===c.k&&(s.ax==='z'?b===1&&abs(c.x-s.c)<s.w&&abs(c.z-s.at)<.5:a===1&&abs(c.z-s.c)<s.w&&abs(c.x-s.at)<.5)))continue
   const x=c.x+a*G*.5,z=c.z+b*G*.5,base=c.k?levels[c.k]:c.h,drop=o?base-levels[o.k]:9
   if(r()<.42&&drop<3)slab(x+a*.1,z+b*.1,a?r(.26,.36):r(.42,.5),a?r(.42,.5):r(.26,.36),base-r(.25,min(1.3,drop*.55)),drop>3?26:drop+.6,1,.13)
   if(drop>3&&r()<.2){
    const X=x+a*r(.18,.34),Z=z+b*r(.18,.34),H=base-r(.7,3.6)
    slab(X,Z,r(.4,.6),r(.4,.62),H,26,1,.13)
    if(L>.3&&r()<.7*L){patch(X,H,Z,.17);plants(X,H,Z,r(.2,.42),pick([0,2,2]))}
   }
   if(r()<.45*L)vine(x+a*.12,base,z+b*.12,r(.5,min(3,drop*.9)),b?1:0)
  }
 }
}
function buildStairs(){
 seed=9917
 for(const s of stairs){
  const drop=levels[s.k]-levels[s.k+1],n=Math.ceil(drop/.165),tread=s.run/n,L=life(s.k===0?.18:s.k===1?.45:.8)
  for(let i=0;i<n;i++){
   const v=s.at+(i+.5)*tread,y=levels[s.k]-drop*i/n-.02
   for(let q=0,u=-s.w;u<s.w-.05;q++){
    const w=min(s.w-u,[.94,.7,1.18][(q+i)%3]),m=s.c+u+w/2,short=s.w-u-w<.3?s.w-u-w:0,W=w+short,M=m+short/2
    slab(s.ax==='z'?M:v,s.ax==='z'?v:M,s.ax==='z'?W+.004:tread+.03,s.ax==='z'?tread+.03:W+.004,y+r(-.014,.008),.17,0,.09,1.04)
    u+=W
   }
   const a=s.w*2-.02,b=tread+.01,H=y-levels[s.k+1]+.6
   slab(s.ax==='z'?s.c:v,s.ax==='z'?v:s.c,s.ax==='z'?a:b,s.ax==='z'?b:a,y-.15,H,1,.03,.95)
   for(const e of [-1,1])if(i%2===0){
    // Clearly higher than one step (.34 m), so the walk never catches on a stone it can half climb.
    const m=s.c+e*(s.w+.18),h=y+r(.4,.5)
    slab(s.ax==='z'?m:v+tread*.5,s.ax==='z'?v+tread*.5:m,s.ax==='z'?.35:tread*2,s.ax==='z'?tread*2:.35,h,h-levels[s.k+1]+.4,0,.12,.86)
    if(r()<L)patch(s.ax==='z'?m:v,h,s.ax==='z'?v:m,.13)
   }
  }
 }
}
// A pillar never hides walkable ground from the home view, and always stands above the way beside it.
const watch=[]
function covers(x,z,h,R,slack=0){
 let hidden=0
 for(const q of watch){
  const dx=x-q.x,dz=z-q.z
  if(max(abs(dx),abs(dz))<R+.45)return true
  const side=abs(dx-dz)*R2,front=(dx+dz)*R2
  if(side<R+.34&&front>0&&front<(h-levels[q.k])*1.192+R&&++hidden>slack)return true
 }
 return false
}
const besides=(x,z)=>{const q=watch.reduce((a,b)=>hypot(b.x-x,b.z-z)<hypot(a.x-x,a.z-z)?b:a);return {h:levels[q.k],d:hypot(q.x-x,q.z-z)}}
function pillar(x,z,H,size,n,wet,least){
 // A bundle of square columns; the crown steps down towards its rim.
 const o=(n-1)/2,shade=r(.86,1.1)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const e=n>1?max(abs(i-o),abs(j-o))/o:0,round=n>2&&abs(i-o)===o&&abs(j-o)===o
  if(round&&r()<.4)continue
  const u=x+(i-o)*size,v=z+(j-o)*size,h=max(least,H-(n>1?e*e*r(0,1.5)+r(0,.45):0))
  slab(u,v,size+.01,size+.01,h,34,1,.09,shade*r(.86,1.08))
  slab(u,v,size,size,h+.04,.2,0,.12,shade*r(.7,.86))
  if(r()<wet){patch(u,h+.04,v,size*.26);if(r()<.6)plants(u,h+.05,v,size*r(.5,1),pick([0,1,2]));if(r()<.6)vine(u+size*.49,h,v,r(.8,3.4))}
  if(r()<.07){const a=r()<.5;slab(u+(a?size*.6:0),v+(a?0:size*.6),size*r(.4,.7),size*r(.4,.7),h-r(.5,3),32,1,.12,shade)}
  crowns.push({x:u,z:v,h:h+.05,wet})
 }
}
function buildSpires(){
 for(const c of cells)if((c.i+c.j)%2===0&&(c.k>0||c.z>shoreline(c.x)+.5))watch.push(c)
 seed=918273
 const clear=(x,z,R,gap)=>!pillars.some(p=>max(abs(p.x-x),abs(p.z-z))<p.R+R+gap)&&!(z<shoreline(x)+R+1.4&&abs(x)<19)
 const put=(x,z,H,s,n,gap,slack=0)=>{
  const R=n*s/2,b=besides(x,z)
  if(!clear(x,z,R,gap)||H<b.h+1.9||covers(x,z,H,R,slack))return false
  pillar(x,z,H,s,n,.8*clamp(1.35-hypot(x-2,z+18)/19),b.h+1.5);pillars.push({x,z,R,H,over:H-b.h});return true
 }
 // The pillars drawn in the brief: [view x, view y of the crown, depth, block, blocks per side].
 for(const [px,py,w,s,n] of [[275,60,-18,.6,4],[497,35,-19.6,.6,3],[790,18,-20.2,.66,4],[868,40,-18.4,.62,3],[925,72,-19.6,.6,3],[1015,640,8.4,.52,3],[925,712,14.5,.52,3],[1345,592,7,.6,4],[1505,612,9,.6,3],[1197,768,11.4,.6,4],
  [197,745,15.5,.55,3],[384,890,23,.52,3],[722,884,22,.5,3],[40,470,3.5,.6,3],[1095,470,2.2,.6,3]]){
  const [x,z]=world((px-800)/35.5,w);let H=(.643*w-(py-500)/35.5)/.766
  for(let q=0;q<10&&!put(x,z,H,s,n,.2,2);q++)H-=.22
 }
 // Companions close to the brinks, then the dense field that sinks into the mist.
 for(let i=0;i<5000;i++){
  const c=watch[floor(r()*watch.length)],a=pick([[1,0],[-1,0],[0,1],[0,-1]]),n=pick([1,2,2,3]),s=r(.44,.68),d=n*s/2+r(.5,3.2)
  const x=c.x+a[0]*d+a[1]*r(-1,1),z=c.z+a[1]*d+a[0]*r(-1,1)
  put(x,z,besides(x,z).h+r(1.9,5.6),s,n,.12+.9*hash(i,3))
 }
 for(let i=0;i<9000&&pillars.length<330;i++){
  const u=r(-34,34),w=r(-40,31),[x,z]=world(u,w),n=pick([1,2,3,3,4]),far=clamp((-w-u*.25-9)/18)
  put(x,z,besides(x,z).h+r(2,5.4)+far*r(1,5)+(u<0&&w<4?r(0,3):0),r(.5,.74),n,.25+1.3*hash(i,5))
 }
}

// The two ends that differ from the first layout (layout.renewed): the west arm runs on
// toward Scene_5, the east arm has broken off. Same blocks and planting as the rest,
// on a random stream of their own.
const campPlants=foliage.length,campTrails=trails.length
{
 const saved=seed,{walls,towers}=layout.renewed
 seed=60612;renewing=true
 const old=new Set(poly.map((p,i)=>[...p,...poly[(i+1)%poly.length]].join()))
 const within=(x,z,[a,b,c,d])=>x>a&&x<c&&z>b&&z<d
 const {east,west}=layout.renewed
 for(let i=0;i<island.length;i++){
  let [x,z]=island[i],[X,Z]=island[(i+1)%island.length]
  if(old.has([x,z,X,Z].join())||x!==X&&z!==Z)continue
  // Sides shared with the old outline are only dressed inside the renewed zones.
  if(x===X&&x===-4.06)z=max(z,8.4)
  if(x===X&&x===-8.36||x===3.04&&z===-5.64)continue
  if(west.some(q=>within((x+X)/2,(z+Z)/2,q)))brink(x,z,X,Z)
 }
 walls.forEach(w=>masonry(...w,island))
 towers.forEach(t=>tower(...t))
 for(const [x,z,s,k] of [[-9.02,9.35,1.12,0],[-8.93,10.4,.84,1],[-9.13,11.7,1.05,0],[-8.7,13.1,.92,1],[-7.96,14.05,.86,0],
   [-4.62,9.6,.78,2],[-4.52,10.7,.9,0],[-3.86,12.5,1.02,0],[-4.02,13.6,.88,1],[-4.7,14.4,.8,2],[-9.3,8.95,.6,2]]){
  patch(x,.014,z,s*.21);plants(x,.016,z,s,k)
  for(let j=0;j<4;j++){
   const u=x+r(-.6,.6),v=z+r(-.6,.6)
   if(inside(u,v,island)){patch(u,.014,v,r(.08,.17));plants(u,.018,v,r(.2,.46),pick([2,2,0,1]))}
  }
 }

 // Broken end. A slab turned about its own centre: loose stones and slipped paving.
 function askew(x,z,w,d,y,h,ax,az,kind=0,tint=1){
  const from=surfaces.map(s=>s.p.length),turn=new T.Quaternion().setFromEuler(new T.Euler(ax,0,az)),p=vec(0,0,0)
  slab(x,z,w,d,y,h,kind,.12,tint)
  surfaces.forEach((s,i)=>{for(let k=from[i];k<s.p.length;k+=3){
   p.set(s.p[k]-x,s.p[k+1]-y,s.p[k+2]-z).applyQuaternion(turn);s.p[k]=p.x+x;s.p[k+1]=p.y+y;s.p[k+2]=p.z+z
  }})
 }
 // Snapped columns along the break, no two level, some already sunk.
 for(let i=0;i<island.length;i++){
  const [x,z]=island[i],[X,Z]=island[(i+1)%island.length]
  if(x!==X&&z!==Z||!east.some(q=>within((x+X)/2,(z+Z)/2,q)))continue
  const length=hypot(X-x,Z-z),dx=(X-x)/length,dz=(Z-z)/length,n=max(1,Math.round(length/.36))
  for(let j=0;j<n;j++){
   const t=(j+.5)*length/n,u=x+dx*t,v=z+dz*t,w=length/n+.012,k=r(.2,.34),b=r(-.1,.01),y=r(-.05,.05)
   slab(u+b*dz,v-b*dx,dx?w:k,dx?k:w,y,12.4,0,.14,r(.78,1.02))
   if(r()<.75){
    const o=r(.1,.24),h=r(-1.5,-.2)
    slab(u+dz*o,v-dx*o,r(.24,.42),r(.24,.42),h,11,r()<.35?0:1,.17,.92)
    if(r()<.3)plants(u+dz*o,h,v-dx*o,r(.2,.42),2)
   }
   if(r()<.3)vine(u+dz*.13,y,v-dx*.13,r(.7,2.7),dx?1:0)
  }
 }
 // The missing stretch: its paving broke into blocks that dropped, each lower than the last.
 for(const [x,z,w,d,y,ax,az] of [[4.86,-8.5,.76,.74,-.66,-.13,.1],[4.5,-9.38,.7,.64,-1.5,-.1,-.16],[6.72,-7.92,.56,.62,-.62,.06,-.2],[7.24,-7.3,.5,.62,-1.25,.12,-.14],[6.55,-8.86,.64,.66,-1.5,-.16,-.1],
   [7.36,-8.3,.62,.68,-2.35,.1,-.2],[5.35,-9.95,.72,.6,-1.95,-.2,.08],[3.62,-10.35,.66,.6,-2.3,-.16,.1],[6.35,-10.1,.66,.62,-3,-.1,-.1]]){
  slab(x,z,w*.94,d*.94,y-.16,11,1,.13,1.05)
  askew(x,z,w,d,y,.2,ax,az,0,.9)
  if(r()<.5)patch(x,y+.03,z,.13)
 }
 for(const [x,z,w,y] of [[7.95,-7.85,.5,-3.3],[7.2,-9.3,.58,-3.6],[8.2,-9,.6,-4.6],[7.4,-10.4,.6,-5],[5.2,-10.95,.56,-4],[4.3,-10.6,.55,-3.7],[2.7,-9.75,.5,-2.9],[6.3,-11.3,.6,-5.3],[8.7,-10.4,.6,-6]]){
  slab(x,z,w,w*r(.86,1.1),y,11,1,.15,1.05)
  if(r()<.6)plants(x,y+.02,z,r(.3,.55),pick([2,0,1]))
 }
 // Paving still caught on the lip, tipped over the drop.
 for(const [x,z,w,d,y,ax,az] of [[3.74,-9.72,.54,.48,-.1,-.42,.05],[5.82,-9.48,.46,.46,-.1,-.46,-.07],[6.52,-7.62,.36,.46,-.08,-.2,-.42],[6.84,-7.02,.42,.44,-.09,-.12,-.44],[4.22,-8.92,.4,.36,-.1,-.36,.1],[5.02,-7.92,.38,.34,-.09,-.4,.05]])
  askew(x,z,w,d,y,.15,ax,az,0,.92)
 // The parapet ends in fallen blocks.
 for(const [x,z,s,y,ax,az] of [[2.94,-7.62,.37,.31,.05,.02],[2.97,-8.02,.36,.22,.2,-.12],[3.33,-7.86,.33,.24,-.3,.34],[3.42,-8.38,.29,.2,.12,-.28],[3.62,-7.42,.24,.17,.4,.1],[6.05,-7.42,.27,.17,-.2,.3],[5.45,-8.3,.25,.17,.24,.16],[5,-7.45,.2,.13,.3,-.2]]){
  askew(x,z,s,s*r(.8,1),y,s*.78,ax,az,1,1.2)
  if(r()<.5)patch(x,y,z,.09)
 }
 for(const [x,z,s,k] of [[3.4,-6.98,.72,0],[3.72,-9.2,.42,2],[5.8,-8.95,.44,2],[6.12,-7.75,.4,2],[3.26,-8.3,.5,1]]){patch(x,.014,z,s*.2);plants(x,.016,z,s,k)}
 renewing=false;seed=saved
}

for(const surface of surfaces)surface.flush()

// Heights relative to the lagoon. The shore and the root support use the
// same half-unit columns. The lane is a continuous textured mesh over them.
const stone=(x,z,w,d,y,h,t=1.28)=>slab(x,z,w,d,y,h,0,.029,t*1.18,0)
const lane=[[8.6,.5],[5,.5],[3.6,1.9],[2,2.35],[-.34,4.75],[-2.48,4.75],[-3.6,3.63],[-3.6,1],[-5.6,1]]
function trailDist(x,z){
 let best=1e5
 for(let i=1;i<lane.length;i++){
  const [a,b]=lane[i-1],dx=lane[i][0]-a,dz=lane[i][1]-b
  const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz))
  best=min(best,(x-a-t*dx)**2+(z-b-t*dz)**2)
 }
 return sqrt(best)
}
const isle=new Map(), ridge=new Map(),spires=[]
const cellKey=(x,z)=>floor(x*2)*160+floor(z*2)
const courtAt=(x,z)=>x>=-14&&x< -6&&z>=-3&&z<5
function groundY(x,z){
 const u=clamp((x-3)/5.5)
 return .38+.135*u+(.085*sin(1.5*x+.48*z)+.057*sin(1.72*z-.31*x)+.053*cos(3.3*x+1.2*z))*(1-u)*(.27+.73*clamp(trailDist(x,z)-.8))
}
function ridgeY(x,z){return ridge.get(cellKey(x,z))??groundY(x,z)}
function layout(){
 // Back to front sections (z start, z end, west edge, east edge).
 for(let [a,b,left,right] of [
  [-19,-16,-13,-5],[-16,-13,-16,-2],[-13,-11,-16,-.5],[-11,-9,-18,2],[-9,-7,-18,3.5],
  [-7,-5.5,-19,4],[-5.5,-4,-19,5.5],[-4,-2,-19,6],[-2,-1,-19,7],[-1,2,-18,8.5],
  [2,3,-17.5,7.5],[3,4,-17,6.5],[4,5,-16,6],[5,6,-15,5.5],[6,7,-13.5,4.5],
  [7,8,-12,4],[8,9.5,-10,3],[9.5,11,-8,2.5],[11,12.5,-6,1.5],[12.5,13,-4,-.5]
 ]){
  for(let x=left+.25;x<right;x+=.5)for(let z=a+.25;z<b;z+=.5){
   if(courtAt(x,z))continue
   const k=cellKey(x,z)
   isle.set(k,[x,z])
   let h=0
   // The high spine has four buttresses that reach into the lower terraces.
   const dx=x+.03*(z+3.5),dz=z+3.5
   const shoulder=abs(dx)/3.12+abs(dz)/(dz>0?5.28:4.35)
   const f=max(abs(dx)/2.92,abs(dz)/(dz>0?4.82:3.75),shoulder*.74)
   if(f<1+r(-.055,.055)){
    h=f<.38?3.1:max(.5,3.15-3.9*(f-.36)+r(-.33,.31))
    if(f>=.38)h=Math.round(h*5)/5
   }
   if(x< -14||z< -3&&x< -6){
    const d=max(-14-x,-3-z)
    h=.53+min(4.9,d*(.84+.31*sin(2*x+z)))+r(-.26,.25)
    if(x> -14.75&&x< -11.6&&z> -4.25)h=.72
   }
   if(x> -14&&x< -11.5&&z>=-3&&z< -2.5)h=.72
   if(x< -5.3&&x> -12.5&&z>=5&&z<7)h=r(.55,1.11)
   if(x< -5.8&&x> -9&&z< -2.5)h=max(h,r(.86,1.7))
   if(z< -8&&x>=-6)h=max(h,.65+min(3.2,(-z-8)*.46)+r(0,.65))
   if(trailDist(x,z)<1.38)h=0
   if(h>.44)ridge.set(k,h)
  }
 }
}
function floorSkin(){
 // World UVs keep the same detail scale through the whole trail. Two
 // contrasting strata of the meadow atlas bias the soil at the path edge.
 const canvas=document.createElement('canvas'),N=2048
 canvas.width=canvas.height=N
 const c=canvas.getContext('2d',{willReadFrequently:true})
 c.drawImage(grass,0,0,N,N)
 const img=c.getImageData(0,0,N,N),pix=img.data, tile=pix.slice()
 const M=N-1
 for(let j=0;j<N;j++){
  let z=j/64-19
  for(let i=0;i<N;i++){
   const x=i/64-20,k=4*(j*N+i)
   const a=tile[k],b=tile[k+1],m=tile[4*(((j*3)&M)*N+((i*3)&M))+1]
   const worn=.38+.0028*a+.00135*m+.00084*b
   const grit=.00093*(m-112)
   const bias=.13*sin(x*2.7+z*1.46)+.07*cos(7.3*z-x*2.9)+.04*sin(x*16+z*7)
   const w=clamp((trailDist(x,z)-.68+bias-.0023*(a-114)+grit)*1.14)
   const d=w*w*(3-2*w), sand=clamp((x-3.9)*.23)
   pix[k]=min(255,(187+31*sand)*worn*(1-d)+(.52*a+.18*m)*d)
   pix[k+1]=min(255,(132+47*sand)*worn*(1-d)+(.77*b+.24*m)*d)
   pix[k+2]=min(255,(78+45*sand)*worn*(1-d)+(.39*b+.058*m)*d)
  }
 }
 c.putImageData(img,0,0)
 const map=tex(canvas),bumpMap=tex(relief,0,0,relief.width,relief.height,true)
 const soil=new Batch(std(0xfff8e7,{map,bumpMap,bumpScale:.055,vertexColors:true,roughness:.95}),ruins,'Island • soil')
 const grid=new Map()
 function pt(x,z){
  const k=cellKey(x,z)
  if(grid.has(k))return grid.get(k)
  const shade=.93+r(-.041,.04)-.17*clamp(trailDist(x,z)-1.15)
  const i=soil.v([x,groundY(x,z),z],[(x+20)/32,1-(z+19)/32],new C(0xffffff).multiplyScalar(shade))
  grid.set(k,i);return i
 }
 for(const [k,[x,z]] of isle){
  if(ridge.has(k)&&[1,-1,160,-160].every(n=>ridge.has(k+n)))continue
  soil.quad(pt(x-.25,z-.25),pt(x-.25,z+.25),pt(x+.25,z+.25),pt(x+.25,z-.25))
 }
 soil.flush()
}
function islandCliffs(){
 for(const [k,[x,z]] of isle){
  const border=[1,-1,160,-160].some(n=>!isle.has(k+n))
  const h=ridge.get(k)
  if(!border&&!h)continue
  const y=h??groundY(x,z)-.086
  slab(x,z,.527,.523,y,border?12+y:y+.27,h?0:1,.072,h?.86:.96)
  if(!h&&border){
   // Close the soil skin onto the supporting rocks, also in the pool.
   const top=groundY(x,z)
   for(const [step,u,v] of [[1,0,.25],[-1,0,-.25],[160,.25,0],[-160,-.25,0]]){
    if(isle.has(k+step))continue
    const g=surfaces[1],a=x+u-v,b=z+v+u,c=x+u+v,d=z+v-u
    const tint=new C(0x807743)
    g.quad(g.v([a,groundY(a,b),b],[0,0],tint),g.v([c,groundY(c,d),d],[.5,0],tint),
     g.v([c,top-.36,d],[.5,.36],tint),g.v([a,top-.36,b],[0,.36],tint))
   }
  }
  if(h&&r()<.38)patch(x,y,z,r(.09,.174))
  if(h>1.07){
   for(let [d,s] of [[1,1],[160,0]]){
    const len=y-(ridge.get(k+d)??.46)
    if(len>.42&&r()<.51)vine(x+(s?0:.23),y,z+(s?.23:0),len*r(.54,1.13),s)
   }
  }
  if(!border||x>7.9&&z>-.9&&z<1.9||courtAt(x+.5,z)||courtAt(x-.5,z)||courtAt(x,z+.5)||courtAt(x,z-.5))continue
  for(let [d,u,v] of [[1,0,.5],[160,.5,0],[-1,0,-.5],[-160,-.5,0]]){
   if(isle.has(k+d))continue
   const q=x+u,b=z+v
   const lip=q<2.8&&b>7.51
   const top=lip?r(.33,.67)+.36*clamp((b-9)*.6):r(-.13,.32)
   slab(q,b,.55,.54,top,12,lip?0:1,.088,1.35)
   if(lip)spires.push([q,top,b])
   if(top>.08&&r()<.27)plants(q,top,b,r(.26,.71),1)
  }
 }
 // Shelf terraces below sea level.
 const shelves=new Map()
 function shelf(a,b,w,d,y,scatter=.37){
  for(let i=0;i<w;i++)for(let j=0;j<d;j++){
   const x=a+.25+i*.5,z=b+.25+j*.5,k=cellKey(x,z)
   if(isle.has(k)||r()<.045)continue
   const h=y+(r()<scatter?r(-.93,-.18):r(-.051,.051))
   if(!shelves.has(k)||shelves.get(k)[2]<h)shelves.set(k,[x,z,h])
  }
 }
 for(const [x,z] of isle.values()){
  if(x<2.95||isle.has(cellKey(x+.5,z))&&isle.has(cellKey(x,z+.5))&&isle.has(cellKey(x,z-.5)))continue
  const w=r(1.55,3.73)
  for(let i=1;i<2*w;i++)for(let j=-2;j<=2;j++){
   const a=x+.5*i,b=z+.5*j,k=cellKey(a,b)
   if(isle.has(k))continue
   const h=-.13-.114*i*i+r(-.125,.04)
   if(!shelves.has(k)||shelves.get(k)[2]<h)shelves.set(k,[a,b,h])
  }
 }
 for(let p of [
  [3,6,5,6,-.53],[4.5,8.5,5,3,-1.05],[5,10,3,4,-1.66],[2.5,10,3,4,-.86],
  [1,13,4,4,-1.74],[4,14,3,2,-3.07],[6,13,4,3,-1.44],[8.5,12,4,4,-1.21],[9,9,2,5,-1.62],
  [7.5,14,2,2,-2.36],[10,14,2,3,-2.12],[11.5,13.5,4,3,-.95],[13.5,13,2,4,-1.7],
  [12,9,4,5,-1.91],[11,8.5,5,2,-.91],[12.5,8,2,4,-.65],[13,8,4,4,-2.03],[14.5,6,3,3,-.34],
  [14,5,4,2,-1.32],[15.5,5.5,3,4,-.95],[15,4,3,3,-1.18],[15,2,3,2,-1.7],
  [10,-6,3,4,-1.98],[11.5,-7,4,4,-.84],[10.5,-8,2,2,-1.33],[7,-14,4,4,-1.68],
  [3,-12,5,5,-.89],[4,-10,4,3,-.38],[4.5,-7,5,3,-1.16],[5.5,-6.5,3,5,-.69],
  [1,-15,6,5,-.4],[-1,-16,4,3,-.67],[0,-14,4,3,.31],[.5,-12.5,4,3,.35],
  [0,-19,3,4,.46],[.5,-17,4,4,-.36],[2,-17,4,4,-1.12],[1.5,-13,4,4,.28],
  [6,4.5,4,4,-.39],[8,3,5,4,-.72],[8,1.5,4,3,-.41]
 ])shelf(...p)
 for(let [x,z,h] of shelves.values()){
  slab(x,z,.513,.512,h,12,0,.061,1.26)
  if(h>.14&&r()<.56)plants(x,h,z,r(.37,1.22),pick([0,1,2]))
 }
}
function courtStairs(){
 // Short five-riser flight to the ceremonial lip, sealed on both sides.
 for(let i=0;i<5;i++)for(let j=-1;j<=1;j++){
  const x=-4.45-.33*i,z=1+j*.79
  stone(x,z,.338,.792,.52+i*.173,1.6,r(1.07,1.36))
 }
 for(let j=-1;j<=1;j++)for(let i=0;i<2;i++)stone(-6.23-i*.539,1+j*.79,.544,.796,1.32,1.9,1.16)
 for(let side of [-1,1]){
  for(let i=0;i<5;i++){
   const x=-4.6-i*.51,z=1+side*1.43,y=i*.162+.54
   slab(x,z,.534,.53,y,2,0,.112,1.13)
   if(i%2===0)patch(x,y,z,.15)
  }
 }
 // Retain the existing island's random sequence after removing the crossing.
 seed=1090451023
}

// Standalone corbel arcade. Separate batches keep even the narrow crest
// outside the preview's ground bake. Only the feet enter the lagoon.
function offshoreArches(){
 const parent=group('Offshore arcade',ruins)
 const blocks=surfaces.map(s=>new Batch(s.m,parent,'Offshore arch • '+s.name))
 const saved=surfaces.splice(0,surfaces.length,...blocks)
 const start=12.96,z=3.54,span=3.28
 const block=(x,w,d,top,h,shade=1.29)=>stone(x,z,w,d,top,h,shade)
 for(let i=0;i<=3;i++){
  const x=start+i*span
  slab(x,z,1.1,1.14,-.29,11.6,1,.058,.88)
  block(x,1.01,1.05,.18,.49,.78)
  block(x,.9,.95,.33,.17,1.08)
  for(let j=0;j<5;j++)block(x,.705,.78,.81+.48*j,.488,1.05+j*.051)
  for(const s of [-1,1]){
   stone(x,z+s*.39,.42,.062,2.7,2.35,1.1)
   stone(x,z+s*.425,.22,.028,2.62,2.21,.73)
  }
  block(x,.81,.91,2.81,.105,.88)
  block(x,.99,.98,2.99,.19,1.49)
  block(x,.85,.82,4.23,1.25,1.13)
  block(x,1.01,.95,4.36,.14,1.44)
  block(x,.87,.81,4.54,.19,1.27)
  block(x,.68,.66,4.61,.08,1.52)
  if(i!==2)patch(x,4.61,z,.215)
  for(let j=0;j<3;j++)vine(x+r(-.31,.34),4.53,z+.36,r(.9,2.52),1)
  if(i===3)continue
  for(const sign of [-1,1]){
   for(let j=0;j<5;j++){
    const width=[.248,.437,.596,.746,.886][j]
    block(x+span*.5+sign*(span*.5-.416-width*.5),width+.02,.69,3.193+j*.196,.207,1.23)
   }
  }
  block(x+span/2,.713,.79,4.04,.493,1.53)
  block(x+span/2,span-.837,.73,4.214,.258,1.19)
  for(let j=0;j<4;j++){
   const u=x+.5+(j+.5)*(span-1)/4
   block(u,(span-1)/4+.012,.846,4.327,.126,1.38)
   if(r()<.48)patch(u,4.32,z,.117)
  }
 }
 surfaces.splice(0,surfaces.length,...saved)
 for(const b of blocks)b.flush()
}
function buildIsland(){
 layout()
 floorSkin()
 islandCliffs()
 courtStairs()
}

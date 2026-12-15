// The landings and roads share a continuous ground projection, including the two exits.
const meadow=tex(grass),bump=tex(relief,0,0,relief.width,relief.height,true)
const lawn=commonShader(std(0xf3e8df,{map:meadow,bumpMap:bump,bumpScale:.009,side:T.DoubleSide}))
// The east bank starts at the stern and ends at the lamp approach.
// One continuous soil mesh wraps around the orchard and the survey clearing.
const eastBank=[[-6.9,-9.4],[-6.26,-9.4],[-6.26,-13.9],[-1.2,-13.9],[-1.2,-12.9],[1.5,-12.9],[1.5,-11.4],[3.25,-11.4],[3.25,-8.34],[4.48,-8.34],[4.48,-5.79],[5.06,-5.79],[5.06,-5.32],[6.77,-5.32],[6.77,-4.2],[7.27,-4.2],[7.27,-2.75],[6.99,-2.75],[6.99,0.01],[7.6,0.01],[7.6,0.82],[7.29,0.82],[7.29,2.92],[7.68,2.92],[7.68,5.15],[5.28,5.15],[5.28,5.5],[4.09,5.5],[4.09,7.25],[1.48,7.25],[1.48,6.54],[-0.63,6.54],[-0.63,6.78],[-1.5,6.78],[-1.5,6.24]]
const westBank=[
 [-2.52,6.24],[-2.52,8.34],[-3.76,8.34],[-3.76,8.62],[-5.55,8.62],
 [-5.55,8.32],[-6.97,8.32],[-6.97,6.49],[-8.51,6.49],[-8.51,6.23],
 [-9.55,6.23],[-9.55,4.07],[-11.16,4.07],[-11.16,2.54],[-10.96,2.54],
 [-10.96,.48],[-11.19,.48],[-11.19,-1.96],[-9.06,-1.96],[-9.06,-4.24],
 [-7.84,-4.24],[-7.84,-4.81],[-6.9,-4.81]
]
const plateau=[...eastBank,...westBank]
const bankStart=()=>[foliage.length,trails.length]
let westRim,roadsStart,westVerge,vergeEnd
const swRoad=[[1.43,7.63],[4.09,7.63],[4.09,11.8],[4.36,11.8],[4.36,16.7],[1.15,16.7],[1.15,10.33],[1.43,10.33]]
const sRoad=[[8.69,3.23],[9.2,3.23],[9.2,2.79],[10.95,2.79],[10.95,3.14],[11.65,3.14],[11.65,5.95],[10.72,5.95],[10.72,5.46],[9.05,5.46],[9.05,4.98],[8.69,4.98]]
function inside(x,z,path=plateau){
 let b=false
 for(let i=0,k=path.length-1;i<path.length;k=i++){
  let [a,c]=path[i],[d,e]=path[k]
  if((c>z)!=(e>z)&&x<a+(d-a)*(z-c)/(e-c))b=!b
 }
 return b
}
function land(poly,y,openEdge=null){
 const shape=new T.Shape(poly.map(([x,z])=>new T.Vector2(x,-z)))
 const g=new T.ShapeGeometry(shape);g.rotateX(-pi/2)
 let p=g.attributes.position
 for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,p.getX(i)/32+.5,.5-p.getZ(i)/32)
 const plane=mesh(g,lawn,ruins,'Forest duff • clay and worn soil');plane.position.y=y
 // Closed central mass behind the split basalt columns
 let core=new T.ExtrudeGeometry(shape,{depth:12,bevelEnabled:false});core.rotateX(-pi/2)
 mesh(core,commonShader(std(0x212638,{map:stoneMaps[1]})),ruins,'Igneous bedrock').position.y=y-12.066
 for(let i=0;i<poly.length;i++){
  if(poly===plateau&&i===eastBank.length-1){westRim=bankStart();seed=373144}
  const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length],dx=c-a,dz=d-b,l=hypot(dx,dz),nx=dz/l,nz=-dx/l
  if(openEdge?.(a,b,c,d))continue
  let count=Math.ceil(l/.41)
  for(let j=0;j<count;j++){
   let t=(j+.5)/count,x=a+t*dx,z=b+t*dz
   const passage=(z>=7.23&&z<8&&x>=1.4&&x<4.1)||(x>=7.66&&x<=8.7&&z>3.2&&z<5.01)
   let offset=r(-.09,.06),w=l/count+r(.004,.048),k=r(.25,.54),h=passage?-.07:r(-.023,.076)
   // Move the old end cap intact to the outside of the bend. This keeps
   // the path open and preserves the random sequence of the original cliffs.
   if(poly===sRoad&&a===11.65&&c===11.65)x=15.37
   let X=x+nx*offset,Z=z+nz*offset
   slab(X,Z,nx?k:w,nx?w:k,y+h,11,0,.11,.77)
   if(passage)continue
   if(r()<.68){
    let step=y-r(.72,5.51)
    slab(X+nx*.23,Z+nz*.23,r(.31,.59),r(.31,.58),step,10,1,.09)
    if(r()<.41)plants(X+nx*.3,step,Z+nz*.3,r(.37,.76),pick([2,0]))
   }
   if(r()<.36)vine(X+nx*k*.48,y+h,Z+nz*k*.48,r(.66,3.57),nz?1:0)
   if(r()<.47)patch(X,y+h,Z,r(.098,.247))
   if(r()<.205)plants(X-.07*nx,y+h,Z-.07*nz,r(.29,.75),pick([2,2,1,0]))
  }
 }
}
// Preserve the existing east cliff and road random streams independently.
seed=2341460917
land(plateau,0)
roadsStart=bankStart()
seed=3326348621
land(swRoad,-.26);land(sRoad,-.82)
for(let i=0;i<6;i++){
 let x=7.68+.169*(i+.5)
 slab(x,4.103,.173,1.76,-.123*(i+1),.225,0,.066,1.22,0)
 slab(x,4.103,.18,1.76,-.12*(i+1)-.19,11,1,.07)
}
for(let i=0;i<2;i++)for(let j=0;j<4;j++){
 const x=1.48+.652*(j+.5)
 slab(x,7.25+.19*(i+.5),.659,.195,-.107*(i+1),.226,0,.052,1.42,0)
 slab(x,7.25+.19*(i+.5),.659,.2,-.107*(i+1)-.21,11,1,.06)
}
for(let j=0;j<18;j++){
 let z=7.19+.45*j
 for(let x of [1.36,4.13]){
  if(x>3&&j>5)continue
  let y=j===0?.55:j===1?.19:r(-.048,.07)
  slab(x,z,.27,.45,y,.82,1,.1,.86);slab(x,z,.267,.45,y+.048,.087,0,.12)
  if(j%4===0)patch(x,y+.04,z,.119)
 }
}
// Setbacks along the back wall keep the skyline interrupted.
for(let j=0;j<34;j++){
 let z=3.09-j*.412,x=z>2.54?-11.03:z>.48?-10.84:z>-1.96?-11.07:z>-4.24?-8.93:z>-4.81?-7.73:-6.89
 let y=.31+.37*sin(z*2.75)+r(-.17,.24)
 if(j%7===0)y+=.46
 y=max(.03,y)
 slab(x,z,.45,.438,y,8,1,.08,1.16)
 slab(x,z,.453,.442,y+.043,.091,0,.07,.82)
 patch(x,y+.04,z,.23)
 if(j%3===2)plants(x,y+.04,z,.34,2)
}
// Cantilevered colonnades disappearing into the cloud sea
function tower(x,z,y,s=1){
 const b=s*r(.86,1.26)
 slab(x,z,b,b,y,22,1,.082,r(.62,1.27))
 for(let i=0;i<8;i++){
  let a=i*pi*.25,k=r(.29,.62)*s
  let X=x+cos(a)*b*.61,Z=z+sin(a)*b*.61,h=y-r(.16,3.42)
  slab(X,Z,k,k,h,22,1,.087,r(.67,1.38))
  if(i%4===0&&h>-.7)patch(X,h,Z,.13)
 }
}
for(let [x,z,h,s] of [[-11.92,1.24,.43,1.03],[-11.77,-1.71,.82,.61],[-9.92,-4.55,1.42,.84],[-8.15,-6.1,.36,1.29],[-10.26,5.46,-2.51,.86],[8.85,-1.44,-2.3,.86],[9.48,-4.55,-2.86,1.24],[6.3,9.9,-2.43,.88],[-9.28,-9,3.41,2.16]])tower(x,z,h,s)
for(let i=0;i<80;i++){
 let a=tau*i/80,rho=r(14.2,22.6),x=rho*cos(a),z=rho*sin(a)
 if(x<0 && x-z < -3.7 && x+z < -6)continue
 if(abs(x-2.5)<3&&z>0)continue
 tower(x,z,x+z<-7?r(-6,.86):r(-10,-6),r(.58,1.63))
}
for(let i=0;i<31;i++){
 let x=r(-7.77,1.19),z=r(-15.4,-12.9),h=r(-.7,.03)
 slab(x,z,1.96,1.76,h,14,1,.09)
 plants(x,h,z,r(.8,1.6),0)
}
// Insets of shoots, cliff ivy and thin, wind-blown patches on the broken side lanes
for(let j=0;j<74;j++){
 let x=r(-6.95,7.25),z=r(-9,6.3)
 // Keep this scatter pass within the original camp.
 if(z>6&&x< -4.12||z>4.55&&x< -5.71||z>3.5&&x< -6.89||z< -3.2&&x< -6.9)continue
 if(!inside(x,z)||!((x<-4.8)||(z>4.61)||(x>6.3)||(z< -8.2)))continue
 plants(x,.018,z,r(.08,.26),2)
}
for(let j=0;j<23;j++){
 let x=r(-6.54,-4.16),z=r(-12.2,-5.37)
 plants(x,.02,z,r(.43,1.49),pick([0,1,2]))
}
for(let [x,z] of [[-9.16,5.31],[-6.71,7.6],[-10.41,-.12],[-8.73,-3.6],[6.82,4.98],[4.31,5.33],[6.15,-4.84],[.97,6.18],[3.44,-7.96],[3.14,-10.44]]){
 plants(x,.02,z,r(.32,.63),pick([1,0]))
}
// Scattered rubble and low shrubs around disused portions of the ramparts.
for(let [x,z] of [[-.59,6.15],[-1.47,5.74],[.58,6.02],[1.16,5.61],[4.7,5.14],[5.61,4.92],[-4.739,8.19],[-9.94,3.87],[-5.94,-2.14],[6.45,-2.81],[6.56,-3.4],[7.18,.63],[3.92,-7.92]]){
 const h=r(.117,.347)
 slab(x,z,.249,.276,h,h+.15,1,.072)
 slab(x,z,.246,.28,h+.043,.073,0,.091)
 for(let j=0;j<6;j++){
  let a=r(0,tau),k=r(.16,.376),s=r(.027,.14)
  slab(x+k*cos(a),z+k*sin(a),s,s*r(.63,1.45),s*.44,s*1.4,0,.2,.918)
 }
 plants(x+.098,.027,z-.087,r(.179,.31),2)
}

// Fronds and cliff gardens use the same model radii as the cataract scene.
// Keep the canopies behind the wreck and the approach to the hatch open.
{
 const state=seed;seed=104412
 function ledge(x,y,z,sz,k,facing=0){
  let w=sz*r(.44,.72)
  slab(x,z,w,.83*w,y,12,1,.16,1.13)
  for(let t=0;t<3;t++){
   let b=t*2.4,l=w*.36,X=x+l*cos(b),Z=z+l*sin(b)
   slab(X,Z,w*.55,w*.5,y-r(.061,.48),11,1,.12)
  }
  patch(x,y,z,.45*sz)
  plants(x,y+.016,z,sz,k)
  plants(x-.201,y-.018,z-.224,sz*.58,k===1?0:1)
  for(let i=0;i<3;i++)vine(x+w*(facing?r(-.32,.32):.48),y-.02,z+w*(facing?.43:r(-.38,.38)),r(1.35,3.49),facing)
 }
 for(const a of [
  [-5.44,-.12,8.71,1.22,1,1],[-3.18,-.31,8.43,1.46,0,1],[-1.59,-.74,6.88,1.13,1,1],
  [-.34,-.12,6.89,.73,0,1],[.82,-.84,8.51,1.18,1,1],[1.03,-.23,10.11,1.52,0,1],
  [4.46,-.76,8.52,1.05,0],[4.59,-.48,10.8,1.32,1],[4.76,-.19,7.17,1.07,1],
  [5.24,-1.56,6.89,.94,3,1],[6.22,-.11,5.64,1.18,0,1],[7.21,-1.16,5.82,1.23,1,1],
  [8.96,-1.06,5.72,.85,0,1],[10.42,-1.79,6.15,1.25,1,1],
  [7.84,-.11,2.55,1.18,1],[7.82,-.42,.48,1.38,0],[8.33,-1.71,.73,1.06,3],
  [7.48,-.53,-2.56,1.08,0],[7.11,-.06,-4.73,1.14,1],[6.35,-.022,-5.71,1.34,0],
  [4.69,.38,-7.23,1.28,1],[4.24,.77,-8.89,1.61,0],[3.91,.32,-10.54,1.48,1],
  [3.44,.86,-11.64,1.5,0],[2.42,.01,-11.28,1.22,1],[-11.16,.43,1.92,1.03,0],
  [-11.16,.7,-.48,.85,1],[-9.02,.83,-3.96,.91,0],[-6.92,.62,-5.71,1.36,1],
  [-9.75,-.11,4.57,1.49,1],[-9.55,-1.82,6.53,1.66,0],[9.34,-2.5,-3.84,1.84,0],
  [6.15,-2.52,9.53,1.75,1],[8.49,-2.85,9.64,1.42,0]
 ])ledge(...a)
 for(const a of [[-6.83,6.69,.76,0],[-4.35,8.46,.69,1],[-1.88,5.87,.72,0],[.69,6.33,.69,1],
  [-10.7,1.07,.98,0],[-8.97,-3.23,.78,1],[4.57,5.32,.65,0],[6.6,4.88,.72,1],[6.99,1.72,.73,0],
  [6.18,-4.56,.95,1],[4.55,-5.21,.63,0],[3.16,-9.62,.24,0],[-3.95,-6,1.05,1],[-5.82,-4.42,1.11,0]
 ])plants(a[0],.022,a[1],a[2],a[3])
 for(let j=0;j<23;j++){
  let x=r(-6.8,-4.1),z=r(-11.5,-6.5),y=r(.14,1.68)
  slab(x,z,1.03,1.02,y,13,1,.142)
  plants(x,y,z,r(1.04,1.79),pick([1,0,0]))
  vine(x+.49,y,z,r(1.2,2.64))
 }
 // Windward verge, rooted basalt buttresses and broken cliff crowns.
 seed=3673586542
 for(let i=0;i<plateau.length;i++){
  if(i===eastBank.length-1){westVerge=bankStart();seed=545973}
  let [x,z]=plateau[i],[a,b]=plateau[(i+1)%plateau.length]
  let len=hypot(a-x,b-z),dx=(a-x)/len,dz=(b-z)/len
  for(let j=.07;j<len;j+=r(.12,.39)){
   let X=x+j*dx,Z=z+j*dz
   if(Z>7.21&&X>1.38&&X<4.12||X>7.6&&Z>3.1&&Z<5.09)continue
   let l=r(.015,.39),h=r(.021,.068)
   patch(X-dz*l,h,Z+dx*l,r(.089,.274))
   if(r()<.51)plants(X-dz*l,h,Z+dx*l,r(.137,.397),2)
   if((dz>0||dx<0)&&r()<.49){
    let v=r(.31,.68),h=-r(.36,3.31)
    slab(X+dz*.27,Z-dx*.27,v,v*.92,h,13,1,.12)
    patch(X+dz*.27,h,Z-dx*.27,r(.11,.33))
    if(r()<.52)vine(X+dz*(.27+v*.49),h,Z-dx*(.27+v*.49),r(.9,3.82),dx?1:0)
   }
  }
 }
 vergeEnd=bankStart()
 seed=state
}
// Staggered miniature columns at the sky-facing edge; a cool veil separates
// the second ridge and the silhouetted shards from the playable cliff.
{
 const restore=seed;seed=543018
 for(const [x,z,y,radius] of [
  // Western spires, staggered in depth to clear the orchard at 40 degrees.
  [-13.27,-3.71,-.21,1.04],[-12.69,-5.53,-.63,.58],[-12.38,-7.68,-1.8,1.24],
  [-10.77,-6.42,-1.24,.78],[-14.37,-3.26,-.83,.74],[-11.71,-2.95,-.71,.55],
  [-15.43,1.07,-2.86,.88],[-14.96,-.32,-1.52,.6],[-13.86,-.75,-.29,.93],
  [-14.06,2.99,-2.81,.62],[-12.54,4.17,-2.35,.9],[-11.45,5.08,-3.37,.7],
  [9.55,-7.34,-4.32,.47],[9.34,-9.55,-2.3,.82],[6.74,-11.51,-4.3,.74],
  [8.17,-9.24,-1.1,.39],[10.83,-6.39,-5.7,.63],[10.52,-1.46,-3.83,.37]
 ]){
  const d=radius*.64
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   let dist=hypot(i,j)
   if(dist>2.3||dist>1.8&&r()<.27)continue
   let X=x+d*i,Z=z+d*j,h=y-(x<0 ? .8 : .44)*dist-r(.11,.72)*dist
   let w=d*r(1.012,1.146)
   slab(X,Z,w,w,h,16,1,.072,r(.5,.91))
   if(r()>.39){
    const r1=w*.451
    slab(X-w*.187,Z+w*.147,r1,w*.427,h+.082,.20,1,.09,.81)
   }
   if(dist<1.6&&r()<.49)patch(X+.05,h+.015,Z-.04,r(.06,.17))
  }
 }
 // Lichen and undergrowth at the base of the mineral seam.
 for(let i=0;i<35;i++){
  const a=.21+i*2.4,d=r(.79,1.31)
  if(cos(a)>.44&&sin(a)>.05)continue
  let x=-5.78+d*cos(a),z=-2.08+d*sin(a)
  if(!inside(x,z))continue
  patch(x,.014,z,r(.063,.184))
  plants(x,.027,z,r(.15,.43),i%6?2:0)
 }
 seed=restore
}
// Extend the lower spur along +X, then go down the +Z flight shared with
// Scene_6. The six stair rows overlap its north entry in local coordinates.
const approachStart=[foliage.length,trails.length]
{
 const saved=seed
 seed=306614
 const top=-.82,rise=.137,run=.306,base=top-6*rise
 const cx=13.63,lip=7.16
 const join=group('Scene_6 • north stair datum',ruins,cx+4.61,base,lip+14.746)
 join.userData={targetScene:'Scene_6',steps:6,rise,run,width:3.123}
 const bend=[[11.65,3.14],[12.35,3.14],[12.35,2.77],[14.91,2.77],[14.91,3.14],[15.37,3.14],
  [15.37,5.95],[15.53,5.95],[15.53,lip],[11.8,lip],[11.8,5.95],[11.65,5.95]]
 land(bend,top,(x,z,X,Z)=>z===lip&&Z===lip||x===X&&(x===11.65||x===15.37))
 const foot=[[11.8,lip],[15.53,lip],[15.53,9.52],[15.21,9.52],[15.21,10.32],[11.8,10.32]]
 land(foot,base,(x,z,X,Z)=>z===lip&&Z===lip||Z===10.32&&z===10.32)
 // Match the random state at the start of Scene_6's northern stair flight
 // so the chipped edges and the texture offsets line up as well.
 const bankSeed=seed
 seed=2133755406
 for(let i=0;i<6;i++){
  const z=join.position.z-13.06-i*run
  for(let j=0;j<3;j++)slab(join.position.x-5.65+j*1.04,z,1.043,.312,
     base+rise*(i+1),.21+i*rise,0,.12,.89)
 }
 seed=bankSeed
 // Solid footing under the rough treads prevents slivers of sky in the joints.
 for(let i=0;i<6;i++)slab(cx,join.position.z-13.06-i*run,3.13,.335,base+rise*(i+1)-.058,.37+i*rise,1,.048)
 // Leave the far end flush for the next terrain, without a raised rim.
 for(let i=0;i<9;i++)slab(11.99+i*.379,10.32,.39,.29,base-.038,11,0,.089,.8)
 for(const x of [11.92,15.36]){
  for(let i=0;i<6;i++){
   const z=lip+.153+i*run,y=top-i*rise
   slab(x,z,.329,.322,y+.062,2.21,1,.084)
   if(i%2===0)patch(x,y+.07,z,.122)
  }
  slab(x,lip-.16,.413,.413,top+.13,1.25,1,.093)
  slab(x,lip-.16,.424,.421,top+.184,.09,0,.09,.92)
 }
 for(const [x,z,size,k] of [[12.58,2.96,.71,1],[14.59,3.04,.83,0],[15.12,5.81,.54,2],[12.13,6.25,.47,0],[15.15,6.56,.43,1]]){
  patch(x,top+.017,z,size*.37);plants(x,top+.032,z,size,k)
 }
 for(let i=0;i<6;i++){
  const z=5.97+i*.639,y=top-r(.65,2.45)
  slab(15.57,z,.695,.68,y,12,1,.17)
  plants(15.74,y,z,r(.44,.91),i===2?3:i%2)
  vine(15.88,y,z,r(1.41,3.59))
 }
 seed=saved
}
// A high basalt shoulder beyond the stern, with sheltered terraces facing camp.
const ridgePalms=[]
{
 const saved=seed
 seed=553512
 function outcrop(x,z,y,w,d,fern,curtain,crown=1){
  if(!fern){z+=.74;y-=.54}
  slab(x,z,w,d,y,19,1,.105,1.38)
  const front=z+d*.5,right=x+w*.5
  for(let i=0;i<3;i++){
   const u=r(.28,.62),a=x+w*(i-1)*.31,h=y-r(.4,2.65)
   slab(a,front+.04,w*.379,u,h,16,1,.104,r(.87,1.43))
   if(i===1||r()<.44){
    patch(a,h,front+.09,.19)
    plants(a,h,front+.09,r(.34,.69),i%2)
    vine(a,h,front+u*.5+.04,r(1.2,3.32),1)
   }
  }
  for(let i=0;i<4;i++){
   const a=x+r(-.4,.4)*w,b=front-r(.1,.34)*d
   patch(a,y+.002,b,r(.13,.32))
   plants(a,y,b,r(.23,.55),i===0?1:2)
  }
  if(fern){
   ridgePalms.push([x,z,fern,1.48*crown,fern>2?0:1,y])
   plants(x+.21,y,z+.26,1.32*crown,0)
   plants(x-.38,y,z+.34,1.15*crown,1)
  }
  for(let i=0;i<curtain;i++){
   const side=i%3!==0
   vine(side?x+w*r(-.4,.4):right,y,side?front:z+d*r(-.35,.39),r(.76,4.78),side)
  }
 }
 for(const row of [
  [2.8,-16.15,7.6,2.08,2.13,0,9],[4.42,-15.93,7.48,1.39,1.9,0,7],
  [5.57,-15.46,6.35,1.16,1.55,0,6],[3.98,-14.66,6.16,1.72,1.42,0,8],
  [2.33,-14.74,5.07,1.71,1.49,0,5],[5.13,-14.35,4.28,1.26,1.43,0,5],
  [6.21,-14.8,3.17,1.08,1.39,0,5],[5.93,-13.46,1.48,1.38,1.7,0,4],
  [-4.16,-14.57,1.13,1.83,1.82,2.4,3],[-2.41,-14.95,1.73,1.92,1.63,2.7,3],
  [-.71,-14.93,2.31,1.85,1.89,2.59,4],[.74,-14.34,2.18,1.68,1.81,2.15,4],
  [1.19,-13.06,1.62,1.58,1.58,2.54,4,.6],[2.79,-13.12,2.41,1.88,1.84,1.53,4],
  [4.28,-12.92,2.32,1.59,1.85,1.78,4],[4.48,-11.34,1.43,1.82,1.71,1.92,5],
  [5.02,-9.98,.26,1.43,1.51,1.68,5]
 ])outcrop(...row)
 plants(.34,2.31,-14.4,1.58,1)
 plants(-.43,2.31,-14.51,1.32,0)
 plants(2.54,7.06,-15.48,.97,0)
 plants(3.28,7.06,-15.16,.71,1)
 for(let i=0;i<7;i++){
  const x=5.13+r(-.47,.47),z=-12.89
  vine(x,3.74,z,r(2.6,5.25),1)
 }
 seed=saved
}
for(let s of surfaces)s.flush()


const {seedShape:poly,shape:island,walls,towers}=layout
function inside(x,z,poly=layout.seedShape){
 let b=false
 for(let i=0,k=poly.length-1;i<poly.length;k=i++){
  const [a,c]=poly[i],[d,e]=poly[k]
  if((c>z)!=(e>z)&&x<a+(d-a)*(z-c)/(e-c))b=!b
 }
 return b
}
const meadow=tex(grass),bump=tex(relief,0,0,relief.width,relief.height,true)
const lawn=commonShader(std(0xe6efe0,{map:meadow,bumpMap:bump,bumpScale:.019,side:T.DoubleSide}))
const outline=new T.Shape(island.map(([x,z])=>new T.Vector2(x,-z)))
const plane=new T.ShapeGeometry(outline);plane.rotateX(-pi/2)
const pp=plane.attributes.position
for(let i=0;i<pp.count;i++)plane.attributes.uv.setXY(i,.5+pp.getX(i)/32,.5-pp.getZ(i)/32)
mesh(plane,lawn,ruins,'Buried way • 0.94')
const mass=new T.ExtrudeGeometry(outline,{depth:13.6,bevelEnabled:false});mass.rotateX(-pi/2)
mesh(mass,commonShader(std(0x283346,{map:stoneMaps[1]})),ruins,'Foundation').position.y=-13.622
// Broken perimeter with projecting basalt and lower shelves for rooted plants.
function brink(x,z,X,Z){
 let len=hypot(X-x,Z-z),dx=(X-x)/len,dz=(Z-z)/len,n=Math.ceil(len/.42)
 for(let j=0;j<n;j++){
  let t=(j+.5)*len/n,u=x+t*dx,v=z+t*dz
  let spill=abs(u+.53)<.49&&v>4.82&&v<4.91
  let w=len/n+.019,h=spill?-.11:r(.007,.092),d=r(.26,.45),b=r(-.09,.02)
  slab(u+b*dz,v-b*dx,dx?w:d,dx?d:w,h,12.4,0,.12,.83)
  if(spill)continue
  if(r()<.51)patch(u,h,v,r(.067,.212))
  if(r()<.39)vine(u+dz*.136,h,v-dx*.136,r(.62,3.54),dx?1:0)
  if(r()<.44){
   let X=u+dz*.2,Z=v-dx*.2,H=r(-3.82,-.53)
   slab(X,Z,r(.37,.58),r(.36,.63),H,11,1,.17)
   if(r()<.57){plants(X,H,Z,r(.35,.76),pick([2,2,0,1]));patch(X,H,Z,.18)}
  }
 }
}
poly.forEach((p,i)=>brink(...p,...poly[(i+1)%poly.length]))
// Discontinuous courses, irregular headers and caps.
function masonry(x,z,X,Z,rows,width,area=poly){
 const d=hypot(X-x,Z-z)||.001,dx=(X-x)/d,dz=(Z-z)/d
 const n=max(1,Math.round(d/.39))
 for(let i=0;i<n;i++){
  const courses=max(1,rows-(r()<.21?1:0)),q=(i+.5)*d/n
  const u=x+dx*q,v=z+dz*q
  for(let k=0;k<courses;k++){
   const w=d/n+r(-.009,.01),size=width*.386+r(-.025,.014)
   const h=(k+1)*.328+r(-.012,.008)
   slab(u+r(-.009,.009),v+r(-.009,.009),dx?w:size,dx?size:w,h,.349,k===courses-1?0:1,.094,k===courses-1?.91:1.3,1)
  }
  let h=courses*.328
  if(r()<.63)patch(u,h+.006,v,r(.092,.23))
  if(r()<.31)plants(u,h,v,r(.13,.368),2)
  if(r()<.36)vine(u+abs(dz)*width*.189,h,v+abs(dx)*width*.189,r(.32,1.64),dx?1:0)
  for(let side of [-1,1]){
   let a=u+dz*side*(width*.21+.065),b=v-dx*side*(width*.21+.065)
   if(!inside(a,b,area))continue
   if(r()<.67)patch(a,.006,b,r(.12,.243))
   if(r()<.38)plants(a,.018,b,r(.19,.47),2)
  }
 }
}
walls.forEach(w=>masonry(...w))
function tower(x,z,n){
 for(let i=0;i<n;i++){
  for(let j=0;j<2;j++){
   let w=i%2===0?1:0,h=.342*(i+1),p=(j-.5)*.362
   slab(x+p*w,z+p*(1-w),w?.353:.734,w?.737:.357,h,.365,0,.098,i===n-1?1.01:.83,1)
  }
 }
 patch(x,.342*n,z,.287)
 if(n>2){vine(x+.35,.342*n,z,r(.71,n*.36));vine(x,.342*n,z+.35,r(.65,n*.4),1)}
}
towers.forEach(t=>tower(...t))
for(const [x,z,w,h] of [[-2.64,3.16,.63,.46],[-.06,-5.83,.78,.66],[-.51,-5.81,.37,.31],[-6.77,.55,.42,.26],[-4.28,-1.91,.42,.62],[-2.2,3.22,.27,.32],[.18,-5.11,.21,.18],[.52,-2.2,.37,.115]]){
 slab(x,z,w,w*.88,h,h+.09,0,.134,.85);patch(x,h,z,.16);plants(x,.01,z+.21,.42,2)
}
// Headwaters sit on a second separated massif.
slab(-15.54,-3.28,5.08,3.91,.009,13,1,.027)
for(let j=0;j<10;j++){
 const z=-5.03+j*.391,skip=abs(z+3.36)<.41
 slab(-13.15,z,.49,.402,skip?-.066:r(.102,.256),13,0,.088,.85)
 if(!skip){
  patch(-13.11,.18,z,.21);vine(-12.92,.145,z,r(1,3.83))
  if(r()<.38)plants(-13.22,.184,z,.42,2)
 }
}
for(let i=0;i<9;i++)for(let k of [-1,1]){
 let z=-3.36+k*.788,x=-13.54-i*.53
 slab(x,z,.54,.62,r(.11,.25),1,0,.092,.86)
 if(r()<.62)plants(x,.156,z,r(.36,.91),pick([0,2,1]))
}
for(let s of [-1,1])for(let i=0;i<3;i++){
 let x=-.55+.599*s,z=4.72-.34*i
 slab(x,z,.375,.34,.075,.32,0,.097,.88)
 if(i===0)vine(x,.09,z+.165,r(1.82,2.79),1)
}
// A submerged apron, then the outflow carried onward into the blue gorge.
for(let [x,z,w,d,y] of [[-.84,7.81,5.9,5.68,-3.95],[-11.47,-2.28,3.18,4.95,-3.99]]){
 slab(x,z,w,d,y,10,1,.04)
}
function crag(x,y,z,w,d,plant=true){
 slab(x,z,w,d,y,12,1,.125,1.2)
 slab(x,z,w,d,y+.035,.19,0,.128,.68)
 if(plant){patch(x,y+.038,z,w*.34);plants(x,y+.048,z,r(.45,.97),pick([0,1,2]))}
 if(r()<.86)vine(x+w*.48,y,z,r(1.21,3.67))
}
for(const p of [[1.84,-.46,10.37,1.34,1.22],[1.78,-1.34,9.34,1.3,1.02],[1.17,-.88,10.68,.73,1.13],[2.61,-1.44,10.21,.72,1.09],[2.4,-2.1,9.27,.68,1.1],[1.45,-2.7,8.55,.61,.85],[-4.37,-1.71,8.78,1,1],[-11.96,-.79,-5.11,.72,.76],[-12.36,-1.43,-1.66,.86,.96]])crag(...p)
for(let j=0;j<60;j++){
 let a=j*2.4,d=r(16,24),x=d*cos(a),z=d*sin(a),h=r(-8.4,-2.26)
 if(x+z<-7)h+=r(1.1,5.4)
 if(x+z>6)h-=3.68
 if(inside(x,z))continue
 for(let i=0;i<4;i++){
  let u=x+.81*(i%2),v=z+.82*floor(i/2),t=h+r(-2.92,.35)
  slab(u,v,.877,.882,t,15,1,.109,.69)
  if(i===0&&r()<.55)plants(u,t,v,.72,1)
 }
}
// Shelves around each plunge basin. Back and side stones sink past the waterline,
// leaving two uninterrupted spillways at the downstream edges.
seed=6703
function bank(x,z,w,d,y){
 slab(x,z,w,d,y,9,1,.18,1.17)
 slab(x,z,w*1.03,d*1.02,y+.039,.17,0,.165,.62)
 if(y< -3.64)return
 patch(x,y+.044,z,min(w,d)*r(.25,.49))
 if(r()<.47)plants(x,y+.05,z,r(.38,.84),pick([1,0,2,2]))
 if(r()<.32)vine(x+w*.48,y,z,r(.59,1.6))
}
for(let j=0;j<11;j++){
 let z=4.83+j*.58
 for(let x of [-3.41,2.24]){
  bank(x+r(-.15,.15),z,r(.77,1.17),.79,r(-3.66,-2.39))
  if(r()<.52)bank(x-Math.sign(x)*.53,z+.13,.61,.62,r(-3.87,-3.33))
 }
}
for(let i=0;i<6;i++)bank(-3.26+i*.37,4.8+r(-.03,.13),.51,.72,r(-3.31,-2.26))
for(let x of [-13,-12.34,-11.68,-11.02,-10.36]){
 for(let z of [-5.42,-1.31])bank(x,z+r(-.11,.11),.84,r(.69,1.12),r(-3.54,-2.72))
}
for(let p of [[-1.76,6.99,.74,.61,-3.51],[-1.69,7.39,.56,.51,-3.71],[-.71,8.94,.83,.72,-3.21],[-.21,9.1,.51,.55,-3.57],[.46,6.39,.49,.51,-3.58],[-2.29,9.81,.45,.43,-3.61],[-11.4,-4.05,.63,.52,-3.38]])bank(...p)
// The water emerges through the cleft under the stone lip.
for(const [x,z,w,d,y] of [[-.87,3.57,.56,.53,.32],[-.49,3.44,.45,.49,.22],[-.21,3.52,.57,.55,.46],[-1.04,3.94,.32,.43,.19],[-.05,3.9,.34,.39,.14]]){
 slab(x,z,w,d,y,.53,0,.19,.62)
 patch(x,y,z,w*.58);plants(x,y,z,w*.86,2)
}
for(let k of [-1,1]){
 for(let i=0;i<4;i++){
  let x=-.54+k*(.55+.105*i)
  vine(x,.073,4.99,r(.85,3.75),1)
  plants(x,.069,4.78,r(.16,.34),2)
 }
}
for(let i=0;i<24;i++){
 const d=i%2===0?-1:1, u=d*r(12.5,19.2),v=r(-10.5,4.8)
 const x=u+v,z=v-u,h=r(-6.82,-2.56)+max(0,-v)*.36
 if(inside(x,z))continue
 for(let j=0;j<3;j++)crag(x+j*.71,h+r(-1.79,.18),z+r(-.46,.46),r(.82,1.32),r(.83,1.52),j===1)
}
// The northern trail continues upwards through the opening in the parapet.
for(let i=0;i<6;i++)for(let j=0;j<3;j++){
 slab(-5.65+1.04*j,-13.06-i*.306,1.043,.312,.137*(i+1),.21+i*.137,0,.12,.89)
}
for(let i=0;i<3;i++){
 const v=-9.35-.361*i
 slab(-.05,v,.91,.43,.037,11,1,.09)
 vine(.35,.04,v,r(1.35,3.45))
}


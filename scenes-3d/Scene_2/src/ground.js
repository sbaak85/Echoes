const {main,left,bridge,pool,walls,towers}=layout
const decks=[[main,0],[left,.54],[bridge,-.79],[pool,-2.21]]
function inside(x,z,poly=main){
 let b=false
 for(let i=0,k=poly.length-1;i<poly.length;k=i++){
  const [a,c]=poly[i],[d,e]=poly[k]
  if((c>z)!=(e>z)&&x<a+(d-a)*(z-c)/(e-c))b=!b
 }
 return b
}
const {campTurn}=layout
const campOutline=[...campTurn.map(([x,z])=>[x,z]),...campTurn.map(([,,x,z])=>[x,z]).reverse()]
function campHeight(z){
 for(let i=3;i<campTurn.length;i++){
  const [,a,,,h]=campTurn[i-1],[,b,,,H]=campTurn[i]
  if(z>=b)return h+(H-h)*clamp((a-z)/(a-b))
 }
 return campTurn.at(-1)[4]
}
function floorAt(x,z){
 if(x>=13.21&&inside(x,z,campOutline))return campHeight(z)
 for(const [shape,y] of decks)if(inside(x,z,shape))return y
 return null
}
const meadow=tex(grass),bump=tex(relief,0,0,relief.width,relief.height,true)
const lawn=commonShader(std(0xf0f3cb,{map:meadow,bumpMap:bump,bumpScale:.022,side:T.DoubleSide}))
const footing=commonShader(std(0x233445,{map:stoneMaps[1]}))
function stairOpening(x,z){
 return x>=-4.36&&x<=-3.21&&z>=1.51&&z<=4.33||x>=-1.39&&x<=1.23&&z>=3.57&&z<=4.98
}
// Stream boundaries keep the established highland vegetation and stonework
// stable as the shape of the lower terrace changes.
let uplandPlants,uplandTrails
for(const [poly,y] of decks){
 const outline=new T.Shape(poly.map(([x,z])=>new T.Vector2(x,-z)))
 const plane=new T.ShapeGeometry(outline);plane.rotateX(-pi/2)
 const pp=plane.attributes.position
 for(let i=0;i<pp.count;i++)plane.attributes.uv.setXY(i,.5+pp.getX(i)/32,.5-pp.getZ(i)/32)
 mesh(plane,lawn,ruins,'Buried way • '+y).position.y=y
 const mass=new T.ExtrudeGeometry(outline,{depth:13.6,bevelEnabled:false});mass.rotateX(-pi/2)
 mesh(mass,footing,ruins,'Foundation').position.y=y-13.614
 for(let i=0;i<poly.length;i++){
  let [x,z]=poly[i],[X,Z]=poly[(i+1)%poly.length],len=hypot(X-x,Z-z),dx=(X-x)/len,dz=(Z-z)/len,n=Math.ceil(len/.419)
  for(let j=0;j<n;j++){
   let t=(j+.5)*len/n,u=x+t*dx,v=z+t*dz
   // Move the former end wall intact to the outside of the bend, preserving the random stream.
   if(poly===main&&x===13.21&&X===13.21)u=17.52
   if(stairOpening(u,v)||u>1.33&&u<2.26&&v===2.64)continue
   if(poly===pool&&u>7.53&&v<5.33)continue
   const wild=v<-2.3||poly===pool,size=wild?r(.41,.83):r(.28,.51)
   let w=len/n+.035,h=y+r(-.01,wild?.17:.073),b=r(-.054,.08)
   slab(u+b*dz,v-b*dx,dx?w:size,dx?size:w,h,12,0,.127,.78)
   if(r()<.68)patch(u,h,v,r(.096,.259))
   if(r()<.51)vine(u+dz*size*.42,h,v-dx*size*.42,r(.45,3.21),dx?1:0)
   if(r()<.39){
    const a=u+dz*.23,c=v-dx*.23,H=y-r(.53,3.2)
    slab(a,c,r(.4,.56),r(.45,.73),H,11,1,.17)
    if(r()<.63){plants(a,H,c,r(.21,.66),pick([2,2,0,1]));patch(a,H,c,.18)}
   }
   if(r()<.36)plants(u,h,v,r(.22,.52),pick([0,2,2,1]))
  }
 }
}
uplandPlants=foliage.length;uplandTrails=trails.length
seed=3619049184
// Load-bearing steps are built into the cliff, with staggered joints.
for(let i=0;i<5;i++){
 let u=-4.35+.226*(i+.5)
 for(let j=0;j<4;j++)slab(u,1.87+.699*j,.238,.701,(5-i)*.108,12.6,0,.072,.91,0)
}
for(let i=0;i<6;i++){
 const v=3.58+1.39*(i+.5)/6
 for(let j=0;j<4;j++)slab(-1.055+.65*j,v,.656,.241,-i*.79/6,11.4,0,.055,1.02,0)
}
// Parapets follow the two elevations down towards the rope anchors.
function level(x,z){
 if(x<-3.21&&z>1.51)return clamp((-x-3.22)/1.13)*.54
 if(x<1.25&&z>3.58)return -.79*clamp((z-3.58)/1.39)
 return 0
}
for(let [x,z,X,Z,n,w] of walls){
 const d=hypot(X-x,Z-z),size=Math.round(d/.39)
 for(let i=0;i<size;i++){
  const t=(i+.5)/size,a=x+(X-x)*t,c=z+(Z-z)*t,y=level(a,c),h=n-(n>1&&r()<.2?1:0)
  for(let k=0;k<h;k++)slab(a,c,x===X?.298:d/size,z===Z?.298:d/size,y+.256*(k+1),.38,0,.08,.78)
  if(r()<.66)patch(a,y+h*.256,c,.17)
  if(r()<.35)vine(a+.12,y+h*.256,c+.1,r(.45,2.21),x===X?0:1)
 }
}
for(let [x,z,n] of [...towers,[-1.32,6.89,2],[-1.32,8.59,2],[1.18,6.75,2],[1.18,8.56,2],[1.18,10.1,2]]){
 let y=level(x,z)
 for(let i=0;i<n;i++)slab(x,z,.398,.395,y+.284*(i+1),.312,0,.09,.83)
 slab(x,z,.45,.45,y+.284*n+.088,.146,0,.12,.94)
 slab(x,z,.139,.139,y+.284*n+.123,.083,1,.11)
}
for(let i=0;i<57;i++){
 const x=r(-3.6,4),z=r(-7.55,-2.02)
 if(!inside(x,z)||inside(x-.56,z-.56)&&inside(x+.67,z+.65))continue
 slab(x,z,r(.32,.75),r(.31,.73),r(.057,.23),.39,0,.168,.7)
}
const garden=[
 // x, z, mature size. Each row is offset to keep the seedheads legible.
 [-2.13,-5.32,.71],[-1.2,-6.3,.52],[-.31,-5.86,.71],[.73,-6.28,.55],[1.69,-5.82,.74],[2.77,-5.86,.55],
 [-1.81,-4.12,.51],[-.71,-4.56,.78],[.27,-4.1,1.18],[1.33,-4.83,.63],[2.09,-4.65,1.03],[3.21,-4.99,.67],
 [-1.04,-3.04,.52],[-.23,-2.48,.64],[.79,-3.04,.68],[1.84,-3.47,1.29],[2.78,-3.18,.84],[3.41,-4.05,.59],
 [.34,-1.97,.42],[1.54,-2.17,.47],[2.45,-2.36,.54]
]
for(let [x,z,s] of garden){
 patch(x,.013,z,.35*s)
 for(let j=0;j<5;j++){
  let u=x+r(-.59,.59),v=z+r(-.59,.59)
  if(inside(u,v))plants(u,.016,v,r(.22,.54),pick([0,2,2,1]))
 }
}
for(let [x,z,s,k] of [[-2.32,-4.47,.81,1],[-2.16,-3.58,.78,0],[-3.34,-3.4,.76,1],[1.56,-6.49,1,0],[-.33,-6.71,.85,1],[3.91,-5.1,.72,1],[2.63,-2.83,.7,2],[-1.83,-1.26,.61,1],[4.23,1.9,.63,0],[-.96,8.06,.57,0],[6.86,-1.43,.81,1],[10.4,1.4,.73,1],[1.48,3.71,.59,0],[3.73,2.59,.59,0]])plants(x,floorAt(x,z)||0,z,s,k)
// Dark rock needles in overlapping tiers beyond the rim.
seed=15512
function needle(x,z,y,size,green){
 for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
  const u=x+i*size*.94,v=z+j*size*.94,h=y-(abs(i)+abs(j))*r(.8,2.64)+r(-.41,.41)
  slab(u,v,size,size,h,21,1,.082,r(.45,.95))
  if(h>-5){
   slab(u,v,size,size,h+.027,.13,0,.112,.29)
   if(y>-3.4){
    for(let n=0;n<4;n++){
     let a=u+((n%2)-.5)*size*.46,b=v+(floor(n/2)-.5)*size*.46
     slab(a,b,size*.495,size*.49,h+r(.06,.19),.23,0,.093,.29)
    }
    for(let n=0;n<3;n++){
     let a=u+(n===0?.53:r(-.5,.5))*size,b=v+(n>0?.53:r(-.5,.5))*size,H=h-r(.22,2.68)
     slab(a,b,size*r(.25,.51),size*r(.28,.47),H,13,1,.18,.61)
     if(r()<.29)plants(a,H,b,size*r(.22,.53),2)
    }
   }
   if(r()<green)plants(u,h+.104,v,size*r(.41,.94),2)
   if(r()<green*.54)vine(u+size*.49,h,v,r(.92,3.84))
  }
 }
}
for(const p of [[-13.9,-3.83,-1.94,.59],[-11.45,-4.12,.51,.48],[-11.6,-7.14,1.24,.66],[-9.86,-9.18,-.62,.63],[-7.32,-11.8,1.09,.63],[-4.74,-13.76,-.12,.61],[-3.46,-14.79,-1.36,.77],[-11.49,-1.36,-2.21,.6],[-8.45,-4.72,.68,.72],[-8.8,-5.5,-.54,.83],[-4.49,-9.49,-.93,.62],[-5.7,-9.45,-.38,.52],[-10.21,-3.15,-2.57,.61],[-.31,-11.58,.41,.69],[-12.7,-6.32,-3,.46]])needle(...p,.38)
for(let i=0;i<46;i++){
 const a=i*2.4,d=r(17.2,28),x=d*cos(a),z=d*sin(a),rise=-x-z
 if(rise>20&&x-z<-6)continue
 needle(x,z,r(-6.8,-3.62)-max(rise-25,0)*.49,r(.49,1.15),.17)
}

// Continue the existing dirt track around the corner. Project along the path,
// so the atlas does not wrap at x=16. The first row shares the plateau UVs.
{
 const road=new T.BufferGeometry(),pos=[],uv=[],indices=[]
 let length=0
 for(let i=0;i<campTurn.length;i++){
  const [a,b,c,d,y]=campTurn[i]
  if(i){
   const [A,B,C,D]=campTurn[i-1]
   length+=hypot(a+c-A-C,b+d-B-D)*.5
   const k=i*2
   indices.push(k-2,k-1,k,k,k-1,k+1)
  }
  pos.push(a,y,b,c,y,d)
  for(const edge of [-1.8,1.9]){
   const offset=length*.05
   uv.push(.5+(13.21-length)/32,.5-(edge-offset)/32)
  }
 }
 road.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 road.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 road.setIndex(indices);road.computeVertexNormals()
 mesh(road,lawn,ruins,'Camp approach • Scene_3')
 // Follow the road grade exactly along the cliff face. Keep both mouths free of coping.
 const rock=new T.BufferGeometry(),verts=[],walls=[],wallUV=[]
 const ring=[]
 for(let i=0;i<campTurn.length;i++)ring.push(2*i)
 for(let i=campTurn.length-1;i>=0;i--)ring.push(2*i+1)
 for(let j=0;j<ring.length;j++){
  const a=ring[j]*3,b=ring[(j+1)%ring.length]*3,k=verts.length/3
  for(const k0 of [a,b]){
   const [x,y,z]=pos.slice(k0,k0+3)
   verts.push(x,y,z,x,-13.614,z)
   wallUV.push(x+z,0,x+z,10)
  }
  walls.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 rock.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 rock.setAttribute('uv',new T.Float32BufferAttribute(wallUV,2))
 rock.setIndex(walls);rock.computeVertexNormals()
 mesh(rock,footing,ruins,'Camp approach • foundation')
 const saved=seed
 seed=230312
 function verge(x,z,X,Z,nx,nz){
  const count=Math.ceil(hypot(X-x,Z-z)/.39)
  for(let j=0;j<count;j++){
   const t=(j+.5)/count,u=x+(X-x)*t,v=z+(Z-z)*t,h=campHeight(v)+r(.008,.071)
   slab(u,v,r(.39,.49),r(.39,.49),h,12,0,.118,.78)
   if(r()<.73)patch(u,h,v,r(.1,.21))
   if(r()<.61)vine(u+nx*.19,h,v+nz*.19,r(.65,3.5),nz?1:0)
   if(r()<.38)plants(u,h,v,r(.21,.49),pick([0,1,2]))
   if(r()<.36)slab(u+nx*.22,v+nz*.22,.54,.53,h-r(.64,2.7),11,1,.15)
  }
 }
 verge(13.21,-1.8,14.31,-1.8,0,-1)
 verge(13.21,1.9,17.52,1.9,0,1)
 verge(14.31,-1.8,14.31,-5.8,-1,0)
 verge(17.52,-1.8,17.52,-5.8,1,0)
 for(const [x,z,s,k] of [[14.29,-1.74,.68,1],[16.91,1.6,.74,0],[17.41,-3.64,.51,2],[14.39,-4.42,.42,0]]){
  plants(x,campHeight(z)+.08,z,s,k)
 }
 seed=saved
}

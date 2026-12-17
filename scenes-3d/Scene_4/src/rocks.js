// Rock bodies share the terrain shader, so arch, chockstone and boulders carry
// the same horizontal strata as the walls they broke from.
const rockMat=terrainMaterial()
function blob(x,y,z,sx,sy,sz,{rot=r(0,tau),rough=.22,detail=3,flat=0,name='Boulder'}={}){
 const g=new T.IcosahedronGeometry(1,detail),P=g.attributes.position,o=r(0,100)
 for(let i=0;i<P.count;i++){
  const vx=P.getX(i),vy=P.getY(i),vz=P.getZ(i)
  let k=1+(fbm(vx*1.3+o,vz*1.3+vy*.7,3)-.5)*rough*2
  if(flat&&vy>0)k*=1-flat*vy*vy
  // chiselled facets: snap the radius toward a few plane cuts
  P.setXYZ(i,vx*k,vy*k,vz*k)
 }
 g.computeVertexNormals()
 const c=new Float32Array(P.count*3).fill(1);for(let i=0;i<P.count;i++){const a=.72+.28*sstep(-1,.6,P.getY(i));c[i*3]=c[i*3+1]=c[i*3+2]=a}
 g.setAttribute('color',new T.BufferAttribute(c,3))
 const m=new T.Mesh(g,rockMat);m.name=name
 m.scale.set(sx,sz,sy);m.rotation.y=rot;m.position.copy(W(x,y,z))
 m.castShadow=m.receiveShadow=true;G.rocks.add(m);return m
}
// tube of rock along a curve, radius varying along it, flattened into a slab
function rockTube(pts,radius,flatten=.7,name='Rock span'){
 const curve=new T.CatmullRomCurve3(pts),seg=90,ring=18
 const fr=curve.computeFrenetFrames(seg,false),pos=[],col=[],idx=[]
 for(let i=0;i<=seg;i++){
  const t=i/seg,p=curve.getPointAt(t),rr=radius(t)
  // stable frame: binormal horizontal, normal mostly vertical
  const tg=curve.getTangentAt(t),side=new V().crossVectors(tg,new V(0,1,0)).normalize(),up=new V().crossVectors(side,tg).normalize()
  for(let k=0;k<=ring;k++){
   const a=k/ring*tau,n=fbm(t*14+k*.31,k*.7+3,3)
   const rad=rr*(1+(n-.5)*.42)
   const v=p.clone().addScaledVector(up,cos(a)*rad*flatten).addScaledVector(side,sin(a)*rad)
   pos.push(v.x,v.y,v.z);const ao=.75+.25*max(0,cos(a));col.push(ao,ao,ao)
  }
 }
 for(let i=0;i<seg;i++)for(let k=0;k<ring;k++){const a=i*(ring+1)+k,b=a+ring+1;idx.push(a,b,a+1,a+1,b,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals()
 const m=new T.Mesh(g,rockMat);m.name=name;m.castShadow=m.receiveShadow=true;G.rocks.add(m);return m
}

// ---------------------------------------------------------------- natural arch
{
 const y=ARCH_Y,zw=9.2,xw=wallX(y,-1,zw)-1.8,xe=wallX(y,1,zw)+1.8,c=(xw+xe)/2
 const pts=[]
 for(let i=0;i<=10;i++){const t=i/10,x=lerp(xw-.8,xe+.8,t);pts.push(W(x,y+sin(t*pi*1.3)*.5,zw-3.4+pow(sin(t*pi),.6)*4.2))}
 rockTube(pts,t=>.95+1.7*pow(abs(t-.5)*2,2.2),.8,'Natural arch')
 // rubble shed by the arch, kept against the walls
 for(const [s,yy] of [[-1,y+.8],[1,y-1.1],[1,y+1.4]])blob(wallX(yy,s,.4)-s*.7,yy,.1,r(.55,.85),r(.5,.8),r(.4,.6),{flat:.5})
}

// ---------------------------------------------------------------- chockstone over the slot
const CHOCK={y:20.6,z:6.6}
{
 const xl=wallX(CHOCK.y,-1,CHOCK.z),xr=wallX(CHOCK.y,1,CHOCK.z)
 CHOCK.xl=xl;CHOCK.xr=xr
 blob((xl+xr)/2,CHOCK.y,CHOCK.z+.3,(xr-xl)/2+.75,1.35,1.25,{rot:.08,rough:.32,detail:4,name:'Chockstone'})
}

// ---------------------------------------------------------------- boulders along the wall feet
{
 let n=0
 for(let k=0;k<200&&n<34;k++){
  const y=r(-26,17),side=r()<.5?-1:1
  if(abs(y-CLIFF_Y)<1.5)continue
  const fx=floorZ(y),wx=wallX(y,side,fx+1.2),x=wx-side*r(.4,1.4)
  if(!inBox(x,y,1))continue
  if(POOLS.some(([px,py,pr])=>hypot(x-px,y-py)<pr+.8))continue
  const s=r(.25,.8)
  blob(x,y,H(x,y)+s*.25,s*r(1,1.6),s*r(.8,1.3),s*r(.55,.9),{flat:.4})
  n++
 }
 // talus where the west ledge meets the floor, banked against the back wall so the
 // ledge's descent onto the canyon floor stays a clear walkway (same r() sequence as before)
 for(let k=0;k<16;k++){const y=r(11,14.5),o=r(-.6,.8),s=r(.3,.75)*.72,x=wallX(y,-1,ledgeZ(y)+1.4)+.1+(o+.6)*.25;blob(x,y,H(x,y)+s*.2,s*1.3,s,s*.7,{flat:.4})}
 // cliff foot below the ladder drop
 for(let k=0;k<9;k++){const x=cx(CLIFF_Y)+r(-5,5),y=CLIFF_Y+r(.4,1.6);if(abs(x-cx(CLIFF_Y)+1.2)<1.1)continue;const s=r(.3,.7);blob(x,y,H(x,y)+s*.2,s*1.3,s,s*.7,{flat:.4})}
 // weathered pinnacles on the rims
 for(const [x,y,h] of [[-13,-6,4.5],[-11.5,12,3.2],[13,-13,5.2],[14,1,3.6],[11,8,2.6],[-12,-18,3],[-9,3,2.4]]){
  if(!inBox(x,y,2))continue
  // hoodoo: stacked, narrowing drums with a wider cap stone
  const z=H(x,y);let zz=z-.3
  for(let k=0;k<3;k++){const s=1.25-k*.22,hh=h/3;blob(x,y,zz+hh*.5,s,s*r(.85,1.1),hh*.62,{rough:.2,flat:0});zz+=hh*.85}
  blob(x+r(-.2,.2),y,zz+.25,1.15,1.05,.42,{rough:.25,flat:.5})
 }
}

// ---------------------------------------------------------------- basalt promontory (east wall)
const BASALT={y0:5,y1:12}
{
 const mat=new T.MeshStandardMaterial({...TX.basalt,roughness:.85,normalScale:new T.Vector2(1.2,1.2)})
 mat.map.repeat.set(.6,2.2);mat.normalMap.repeat.set(.6,2.2)
 const cols=[],rad=.42,dx=rad*1.73,dy=rad*1.5
 for(let j=0;;j++){
  const y=BASALT.y0+j*dy;if(y>BASALT.y1)break
  const x0=wallX(y,1,.8)-2.6
  for(let i=0;i<14;i++){
   const x=x0+i*dx+(j%2)*dx/2,ground=H(x,y)
   const edge=sstep(BASALT.y0,BASALT.y0+2.2,y)*(1-sstep(BASALT.y1-2.2,BASALT.y1,y))
   const top=.35+max(0,x-x0)*1.05*(.35+.65*edge)+(fbm(x*2,y*2)-.5)*.5+(r()<.1?-.5:0)
   if(top<ground+.25||top<.4)continue
   cols.push([x,y,ground-1.2,top])
  }
 }
 const g=new T.CylinderGeometry(rad*.97,rad,1,6)
 const im=new T.InstancedMesh(g,mat,cols.length),M=new T.Matrix4(),q=new T.Quaternion(),cc=new C()
 cols.forEach(([x,y,b,t],i)=>{
  q.setFromAxisAngle(new V(0,1,0),r(-.06,.06))
  M.compose(W(x,y,(b+t)/2),q,new V(1,t-b,1));im.setMatrixAt(i,M)
  im.setColorAt(i,cc.setRGB(1,1,1).multiplyScalar(r(1.7,2.3)))
 })
 im.name='Basalt columns';im.castShadow=im.receiveShadow=true;G.rocks.add(im)
 BASALT.cols=cols
}

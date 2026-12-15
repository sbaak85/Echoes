// Rock bodies share the terrain shader so they match the crater walls.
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


// ---------------------------------------------------------------- rim blocks: shattered basalt thrown up by the impact
{
 for(let k=0;k<46;k++){
  const a=r(-pi,pi);if(abs(angDiff(a,PATH.a0-.02))<.3)continue
  const rr=RIM_R+r(-.2,1.6),x=cos(a)*rr,y=sin(a)*rr
  if(!inBox(x,y,1.2))continue
  const s=r(.5,1.3)
  const m=blob(x,y,H(x,y)+s*.2,s*r(1,1.6),s*r(.7,1.1),s*r(.6,1.2),{rough:.28,flat:.3,name:'Rim block'})
  m.rotation.set(r(-.3,.3),r(0,tau),r(-.3,.3))
 }
 // a few outliers flung onto the outer plain
 for(let k=0;k<14;k++){const [x,y]=randPoint(1.5),rr=hypot(x,y);if(rr<RIM_R+3)continue;const s=r(.3,.8);blob(x,y,H(x,y)+s*.2,s*1.3,s,s*.7,{flat:.4})}
}
// ---------------------------------------------------------------- fallen blocks below the collapsed ledge
{
 const p=pathAt(PATH.gapS)
 for(let k=0;k<7;k++){
  const rr=p.r-r(1.6,4.2),a=p.a+r(-.12,.12),x=cos(a)*rr,y=sin(a)*rr,s=r(.35,.85)
  blob(x,y,H(x,y)+s*.25,s*1.3,s,s*.8,{flat:.3,name:'Collapsed ledge block'})
 }
}
// ---------------------------------------------------------------- floor scatter, kept off the ledge and away from the pool edge
{
 for(let k=0,n=0;k<300&&n<26;k++){
  const a=r(-pi,pi),rr=r(POOL_R+2.6,FLOOR_R+1.4),x=cos(a)*rr,y=sin(a)*rr
  if(abs(angDiff(a,NEST.a))<.35)continue
  const s=r(.2,.55);blob(x,y,H(x,y)+s*.2,s*1.3,s,s*.7,{flat:.4});n++
 }
}
// ---------------------------------------------------------------- roof slab over the creature's alcove
{
 const a=NEST.a,rr=NEST.r1-1.3,x=cos(a)*rr,y=sin(a)*rr
 const m=blob(x,y,3.1,2.1,2.6,.9,{rough:.25,flat:.2,name:'Alcove lintel'});m.rotation.y=-a
 for(const s of [-1,1]){const aa=a+s*(NEST.half+.07),xx=cos(aa)*(NEST.r1-1.6),yy=sin(aa)*(NEST.r1-1.6);blob(xx,yy,1.4,.7,.7,1.6,{rough:.2,name:'Alcove jamb'})}
}

// ---------------------------------------------------------------- kerb of stones along the ledge's open edge
{
 for(let s=.01;s<.995;s+=.018){
  if(abs((s-PATH.gapS)*PATH.span*pathAt(s).r)<PATH.gapLen/2+.4)continue
  const [x,y]=ledgePoint(s,-1.12),sz=r(.16,.3)
  blob(x,y,H(x,y)+sz*.3,sz*1.3,sz,sz*.8,{flat:.4,rough:.25,detail:1,name:'Ledge kerb'})
 }
}

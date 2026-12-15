// Rope ladder at the north cliff, glow-stick ledges at the slot, and the three
// echo crystal veins that pulse with the distress pattern (3 short, 2 long).
const wood=new T.MeshStandardMaterial({color:0x7a5638,roughness:.9})
const rope=new T.MeshStandardMaterial({color:0xb79a6a,roughness:1})
function tube(points,rad,mat,name){const c=new T.CatmullRomCurve3(points);const m=new T.Mesh(new T.TubeGeometry(c,Math.max(8,points.length*10),rad,6),mat);m.name=name;m.castShadow=true;G.props.add(m);return m}

// ---------------------------------------------------------------- rope ladder
const LADDER={x:cx(CLIFF_Y)-1.2}
{
 const x=LADDER.x,yTop=CLIFF_Y-.55,zTop=H(x,yTop)
 // find the cliff foot directly south of the edge
 let yb=CLIFF_Y;while(H(x,yb)>.25&&yb<CLIFF_Y+3)yb+=.05
 const top=[yTop+.35,zTop+.05],bot=[yb+.55,H(x,yb+.55)]
 LADDER.yTop=yTop;LADDER.yBot=bot[0]
 // two stakes driven into the upper floor, ropes tied round them
 for(const s of [-1,1]){
  const sx=x+s*.42,sy=yTop-1.3,sz=H(sx,sy)
  const st=new T.Mesh(new T.CylinderGeometry(.05,.07,1.1,7),wood);st.position.copy(W(sx,sy,sz+.35));st.rotation.x=.25;st.castShadow=true;G.props.add(st)
  const pts=[W(sx,sy+.05,sz+.68),W(sx,yTop-.2,zTop+.12),W(sx,top[0],top[1]),W(sx,lerp(top[0],bot[0],.5)+.05,lerp(top[1],bot[1],.5)),W(sx,bot[0],bot[1]+.02)]
  tube(pts,.022,rope,'Ladder rope')
 }
 const n=floor((top[1]-bot[1])/.34)
 for(let i=1;i<n;i++){
  const t=i/n,yy=lerp(top[0],bot[0],t)+sin(t*pi)*.05,zz=lerp(top[1],bot[1],t)
  const rung=new T.Mesh(new T.CylinderGeometry(.028,.028,.9,6),wood);rung.rotation.z=pi/2;rung.position.copy(W(x,yy,zz));rung.castShadow=true;G.props.add(rung)
 }
 // coil of spare rope at the top
 const coil=new T.Mesh(new T.TorusGeometry(.22,.05,6,16),rope);coil.rotation.x=pi/2;coil.position.copy(W(x+1.1,yTop-1.6,H(x+1.1,yTop-1.6)+.05));coil.scale.z=.6;G.props.add(coil)
}

// ---------------------------------------------------------------- glow-stick ledges at the slot
const BEACONS=[]
{
 const y=17.6
 for(const s of [-1,1]){
  const x=wallX(y,s,.5)-s*.55,z=H(x,y)
  const m=blob(x,y,z+.25,.55,.5,.38,{flat:.9,rough:.12,name:'Glow-stick ledge'})
  BEACONS.push(W(x,y,z+.72))
 }
}

// ---------------------------------------------------------------- echo crystal veins
const crystalMat=[],ECHO=[]
{
 const sites=[
  {y:-8.5,side:1,z:.9,label:'谷底'},
  {y:-2,side:-1,z:ledgeZ(-2)+1.3,label:'西岩棚'},
  {y:ARCH_Y+1.8,side:-1,z:1.1,label:'石拱下'},
 ]
 const g=new T.CylinderGeometry(.6,1,1,6,1);g.translate(0,.5,0)
 const tip=new T.ConeGeometry(.6,.7,6,1);tip.translate(0,1.35,0)
 const geo=(()=>{const a=g.toNonIndexed(),b=tip.toNonIndexed();const p=[...a.attributes.position.array,...b.attributes.position.array];const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(p,3));out.computeVertexNormals();return out})()
 sites.forEach((s,k)=>{
  const x=wallX(s.y,s.side,s.z+.3)+s.side*.08
  const mat=new T.MeshStandardMaterial({color:0xbff6f2,emissive:0x35e0d0,emissiveIntensity:.4,roughness:.18,metalness:.1,transparent:true,opacity:.92})
  crystalMat.push(mat)
  const grp=new T.Group();grp.name='Echo crystal • '+s.label;G.props.add(grp)
  const n=9
  for(let i=0;i<n;i++){
   const m=new T.Mesh(geo,mat),len=r(.35,1.15)*(i===0?1.3:1),rad=r(.05,.12)
   const dy=r(-.9,.9),dz=r(-.6,.7)
   m.position.copy(W(x-s.side*.05,s.y+dy,s.z+dz))
   // point out of the wall toward the canyon, splayed
   const dir=W(-s.side,r(-.6,.6),r(.1,.9)).normalize()
   m.quaternion.setFromUnitVectors(new V(0,1,0),dir)
   m.scale.set(rad/.6*1.6,len,rad/.6*1.6)
   m.castShadow=true;grp.add(m)
  }
  const pl=new T.PointLight(0x5ff0e0,0,6,2);pl.position.copy(W(x-s.side*.9,s.y,s.z+.2));G.light.add(pl)
  ECHO.push({x,y:s.y,z:s.z,side:s.side,light:pl,mat})
 })
 // 3 short – pause – 2 long, repeating every 7 s; each vein repeats it a beat
 // later than the last, which is why the signal seemed to come from many places
 const pulse=t=>{
  t=((t%7)+7)%7
  for(const a of [0,.42,.84])if(t>a&&t<a+.2)return 1
  for(const a of [1.9,3.0])if(t>a&&t<a+.75)return 1
  return 0
 }
 let env=ECHO.map(()=>0)
 onFrame.push((t,dt)=>ECHO.forEach((e,i)=>{
  const target=pulse(t-i*.55)
  env[i]+=(target-env[i])*min(1,dt*(target>env[i]?22:7))
  e.mat.emissiveIntensity=.35+env[i]*2.6
  e.light.intensity=env[i]*5
 }))
}

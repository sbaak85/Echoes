// The fallen Ithaca cargo container. It came down on its far end: that end is buried and crushed,
// the near end burst open towards the trail and spilled its load.
function buildWreck({strand}){
 const L=5,H=2.05,W=2.05,wreck=group('Ithaca cargo container',scene,crash.x,crash.y,crash.z)
 const paint=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
 const weather=(c,w,h,soot)=>{
  for(let i=0;i<900;i++){c.fillStyle=pick(['#5a2413','#7a3a1d','#3c2a28','#d98a55'])+pick(['30','55','18']);const x=r(0,w),y=r(0,h);c.fillRect(x,y,r(1,16),r(1,4))}
  for(let i=0;i<46;i++){const x=r(0,w),y=r(0,h*.7),l=r(.1,.5)*h,g=c.createLinearGradient(0,y,0,y+l);g.addColorStop(0,'#5b2a1688');g.addColorStop(1,'#5b2a1600');c.fillStyle=g;c.fillRect(x,y,r(2,9),l)}
  for(let i=0;i<34;i++){c.strokeStyle='#cfc4bb'+pick(['88','55','33']);c.lineWidth=r(.6,2.4);c.beginPath();const x=r(0,w),y=r(0,h);c.moveTo(x,y);c.lineTo(x+r(-150,150),y+r(-26,26));c.stroke()}
  if(soot){const g=c.createLinearGradient(w*.45,0,w,0);g.addColorStop(0,'#1a151800');g.addColorStop(.55,'#1a151899');g.addColorStop(1,'#120f12f2');c.fillStyle=g;c.fillRect(0,0,w,h)}
 }
 const hullSide=paint(1536,640,(c,w,h)=>{
  c.fillStyle='#b9562b';c.fillRect(0,0,w,h);c.fillStyle='#d8d3cb';c.fillRect(0,h*.72,w,h*.1)
  c.fillStyle='#efe9de';c.font='900 168px "Arial Black",Arial,sans-serif';c.fillText('ITHACA',84,264);c.font='700 58px Consolas,monospace';c.fillText('CARGO  E7-C04',92,350)
  c.fillStyle='#e7a53a';for(let i=0;i<9;i++){c.beginPath();c.moveTo(40+i*48,h*.9);c.lineTo(64+i*48,h*.9);c.lineTo(48+i*48,h);c.lineTo(24+i*48,h);c.fill()}
  weather(c,w,h,true)})
 const hullTop=paint(1536,640,(c,w,h)=>{c.fillStyle='#ad5029';c.fillRect(0,0,w,h);c.fillStyle='#e6ded2';c.font='900 210px "Arial Black",Arial';c.fillText('E7',150,400);weather(c,w,h,true)})
 const inside=paint(256,256,(c,w,h)=>{c.fillStyle='#4b3a38';c.fillRect(0,0,w,h);weather(c,w,h,false)})
 const skin=t=>hazy(std(0xffffff,{map:t,metalness:.34,roughness:.56}),{metal:true,painted:t!==inside})
 const mSide=skin(hullSide),mTop=skin(hullTop),mIn=skin(inside);mIn.side=T.BackSide
 const steel=hazy(std(0x7d4a35,{metalness:.55,roughness:.55}),{metal:true}),bare=hazy(std(0x6f6c6e,{metalness:.55,roughness:.55}),{metal:true}),black=hazy(std(0x2a2629,{roughness:.8}),{metal:true})
 // Damage: x runs from the burst end (-) to the buried end (+).
 function dent(x,y,z){
  const e=clamp((x-.55)/1.9),roof=y/H,n=sin(x*7.1+z*3.7)*.5+sin(y*8.3-x*5.2)*.3+sin(z*9.1+y*4.4)*.2
  const sag=.52*exp(-pow((x+.35)/.95,2))*pow(roof,3)*(1-.35*pow(abs(z)/(W/2),2))
  return vec(x-e*e*.62+n*.1*e,y-sag-e*e*.34*roof+n*.13*e,z*(1+.1*e*sin(y*2.6)-.13*exp(-pow((x+.35)/1,2))*roof*sin(roof*pi))+n*.15*e+.16*x/L*roof)
 }
 const panel=(name,mat,nx,ny,map,keep=()=>true,both=true)=>{
  const pos=[],uv=[],ind=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny,p=map(u,v,i);pos.push(p.x,p.y,p.z);uv.push(u,v);if(i&&j&&keep((i-.5)/nx,(j-.5)/ny)){const a=j*(nx+1)+i;ind.push(a-nx-2,a-nx-1,a,a-nx-2,a,a-1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals()
  const o=mesh(g,mat,wreck,name);if(both)mesh(g,mIn,wreck,name+' lining').castShadow=false;return o
 }
 // Trapezoid corrugation, 16 ribs along the length.
 const rib=u=>{const f=(u*17)%1;return (f<.12?f/.12:f<.5?1:f<.62?1-(f-.5)/.12:0)*.075-.04}
 const ragged=(u,v,cu,cv,a,b)=>hypot((u-cu)/a,(v-cv)/b)+.2*sin(u*61+v*17)+.13*sin(v*43-u*29)>1
 panel('Container side',mSide,204,18,(u,v)=>dent((u-.5)*L,v*H,W/2+rib(u)),(u,v)=>ragged(u,v,.6,.5,.085,.34))
 panel('Container far side',mSide,204,14,(u,v)=>dent((.5-u)*L,v*H,-W/2-rib(u)))
 panel('Container roof',mTop,204,14,(u,v)=>dent((u-.5)*L,H+rib(u)*.8,(.5-v)*W),(u,v)=>ragged(u,v,.36,.62,.055,.2))
 panel('Container floor',mIn,40,8,(u,v)=>dent((u-.5)*L,.06,(v-.5)*W),undefined,false).material=(()=>{const m=black.clone();hazy(m,{metal:true});m.side=T.DoubleSide;return m})()
 panel('Container head',mSide,30,14,(u,v)=>dent(L/2,v*H,(.5-u)*W+rib(u)*.2))
 const beam=(a,b,size,mat=steel,wave=0)=>{
  const g=new T.BoxGeometry(1,size,size,22,1,1),p=g.attributes.position,d=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(vec(1,0,0),d.clone().normalize())
  for(let i=0;i<p.count;i++){const t=p.getX(i)+.5,o=vec(0,p.getY(i),p.getZ(i)).applyQuaternion(q),c=a.clone().addScaledVector(d,t).add(o);c.y+=wave*sin(t*pi);const w=dent(c.x,c.y,c.z);p.setXYZ(i,w.x,w.y,w.z)}
  g.computeVertexNormals();return mesh(g,mat,wreck,'Container frame')
 }
 for(const z of [-1,1]){
  for(const y of [.06,H])beam(vec(-L/2,y,z*W/2),vec(L/2,y,z*W/2),.13)
  for(const x of [-1,1]){beam(vec(x*L/2,0,z*W/2),vec(x*L/2,H,z*W/2),.16);for(const y of [.06,H]){const c=mesh(new T.BoxGeometry(.21,.2,.21),bare,wreck,'Corner casting');c.position.copy(dent(x*L/2,y,z*W/2))}}
 }
 for(const x of [-1,1])for(const y of [.06,H])beam(vec(x*L/2,y,-W/2),vec(x*L/2,y,W/2),.13)
 // One door still hangs from its lower hinge, the other lies in front.
 const door=(name)=>{
  const g=group(name,wreck),pos=[],uv=[],ind=[],nx=24,ny=16
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny;pos.push(rib(u*.4)*.7+.16*pow(u,2)*sin(v*3.1),v*(H-.1),u*W*.49);uv.push(.02+u*.2,v);if(i&&j){const a=j*(nx+1)+i;ind.push(a-nx-2,a-nx-1,a,a-nx-2,a,a-1)}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ind);geo.computeVertexNormals()
  const m=mSide.clone();hazy(m,{metal:true,painted:true});m.side=T.DoubleSide;mesh(geo,m,g,name)
  for(const f of [.28,.68]){const rod=mesh(new T.CylinderGeometry(.026,.026,H-.2,8),bare,g,'Lock rod');rod.position.set(-.05,H/2-.05,W*.49*f)}
  return g
 }
 const hung=door('Hanging door');hung.position.copy(dent(-L/2,.08,W/2));hung.rotation.set(-.12,-.62,.1)
 wreck.rotation.set(-.075,crash.yaw,-.145);wreck.scale.setScalar(1.12);wreck.position.y=crash.y-.08
 wreck.updateMatrixWorld(true)
 const loose=door('Torn door');scene.add(loose);loose.position.set(0,0,0)
 // Everything outside the shell lies on real column tops.
 const topAt=()=>crash.y+.05,turn=crash.yaw-.62
 const place=(o,du,dw,lift,rx,ry,rz)=>{const [p,q]=world(du,dw),a=p*cos(turn)+q*sin(turn),b=q*cos(turn)-p*sin(turn),x=crash.x+a;let z=crash.z+b;for(let n=0;n<30&&!((cellOn(x,z)?.k===3)&&cellOn(x,z).rim>2);n++)z+=z>crash.z+4?-.2:.2;o.position.set(x,topAt(x,z)+lift,z);o.rotation.set(rx,ry,rz);return o}
 place(loose,-3.05,1.95,.1,0,.5,1.5)
 // Load: small supply crates, two canisters and packing straps.
 const crateMats=[0x4d6a80,0x5f646b,0xb98a3c].map(c=>hazy(std(c,{metalness:.25,roughness:.6}),{metal:true}))
 function crate(w,h,d,k,open){
  const g=group('Supply crate')
  const put=(m,a,b,c,x,y,z)=>{const o=mesh(new T.BoxGeometry(a,b,c),m,g,'Supply crate');o.position.set(x,y,z);return o}
  put(crateMats[k],w,h,.03,0,h/2,d/2);put(crateMats[k],w,h,.03,0,h/2,-d/2);put(crateMats[k],.03,h,d,w/2,h/2,0);put(crateMats[k],.03,h,d,-w/2,h/2,0);put(black,w,.03,d,0,.015,0)
  for(const x of [-1,1])for(const z of [-1,1])put(bare,.06,h+.03,.06,x*w/2,h/2,z*d/2)
  for(const z of [-1,1])put(black,w*.9,.05,.02,0,h*.7,z*(d/2+.018))
  if(open){const lid=put(crateMats[k],w,.04,d,w*.5,h*.62,0);lid.rotation.z=-1.15;put(black,w*.94,.02,d*.94,0,h*.72,0)}
  else{put(crateMats[k],w+.04,.05,d+.04,0,h+.01,0);put(bare,w*.3,.03,.05,0,h+.045,0)}
  return g
 }
 place(crate(.72,.46,.52,0,false),-3.9,.15,0,0,.4,0);place(crate(.62,.42,.46,1,true),-2.75,-.95,0,.05,1.25,0)
 place(crate(.5,.36,.42,2,false),-4.75,1.15,.02,0,2.1,.1);place(crate(.56,.4,.44,0,false),-1.35,2.75,.2,0,.9,1.571)
 place(crate(.46,.34,.4,1,false),1.9,3.05,0,.08,.2,0);place(crate(.5,.36,.4,2,true),-3.3,-2.05,0,0,2.6,0)
 const stow=crate(.8,.6,.7,1,false);wreck.add(stow);stow.position.set(-1.45,.1,.2);stow.rotation.y=.3
 const stow2=crate(.6,.5,.6,2,false);wreck.add(stow2);stow2.position.set(-.75,.1,-.45);stow2.rotation.set(0,.9,.2)
 for(const [du,dw,a] of [[-2.1,2.2,.4],[-4.2,-1,1.9]]){const c=group('Canister');const b=mesh(new T.CylinderGeometry(.13,.13,.5,18),bare,c,'Canister');b.rotation.z=pi/2;b.position.y=.13;const ring=mesh(new T.CylinderGeometry(.136,.136,.07,18),crateMats[2],c,'Canister');ring.rotation.z=pi/2;ring.position.set(.1,.13,0);place(c,du,dw,0,0,a,0)}
 // Rock thrown up around the buried end, torn plate and loose cables.
 const shards=new Batch(hazy(std(0xffffff,{map:cliffMap,vertexColors:true,flatShading:true})),ruins,'Impact shards'),cables=new Batch(hazy(std(0xffffff,{vertexColors:true})),ruins,'Severed cables')
 seed=51
 const box=(x,y,z,a,h,b,yaw,pitch,roll,color)=>{
  const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll)),c=new C(color)
  const v=[[-1,-1],[1,-1],[1,1],[-1,1]],low=v.map(([i,j])=>vec(i*a*r(.8,1.1),-h*.6,j*b*r(.8,1.1)).applyQuaternion(q)),up=v.map(([i,j])=>vec(i*a*r(.45,.85),h*r(.7,1),j*b*r(.45,.85)).applyQuaternion(q))
  const add=(p,u,k)=>shards.v([x+p.x,y+p.y,z+p.z],u,c.clone().multiplyScalar(k))
  for(let i=0;i<4;i++){const j=(i+1)%4;shards.quad(add(low[j],[0,0],.7),add(low[i],[a,0],.7),add(up[i],[a,h],1.1),add(up[j],[0,h],1.1))}
  const t=up.map(p=>add(p,[p.x,p.z],1.25));shards.quad(t[1],t[0],t[3],t[2])
 }
 for(let i=0;i<40;i++){
  // Ring round the buried end, tilted away from the impact.
  const a=r(-1.9,2.1),R=r(1.35,2.2),nose=vec(L/2-.5,0,0).applyMatrix4(wreck.matrixWorld),x=nose.x+R*cos(a-crash.yaw),z=nose.z+R*sin(a-crash.yaw)
  if(hypot(x-crash.x,z-crash.z)>crash.R-.15)continue
  const s=r(.1,.34);box(x,topAt(x,z)+s*.3,z,s,s*r(1.1,2.2),s*r(.6,1),r(0,tau),sin(a-crash.yaw)*r(.2,.6),-cos(a-crash.yaw)*r(.2,.6),pick([0x8b8494,0x6e6675,0x57505c]))
 }
 for(let i=0;i<46;i++){const [a,b]=world(r(-4.6,3),r(-2.6,3.4)),x=crash.x+a,z=crash.z+b,s=r(.03,.1);if(hypot(a,b)<crash.R-.2)box(x,topAt(x,z)+s*.4,z,s,s,s,r(0,tau),r(-.4,.4),0,pick([0x6e6675,0x4c454f,0x8a5a44]))}
 const m=wreck.matrixWorld,at=(x,y,z)=>vec(x,y,z).applyMatrix4(m)
 for(const [z,y,l] of [[-.6,1.5,.9],[.1,1.62,.7],[.62,1.3,1.1]]){
  const a=at(-2.05,y,z),b=at(-2.65,y-.45,z+.05),g=at(-2.9,0,z),h=topAt(g.x,g.z)
  strand(cables,[a,b,vec(g.x,max(h+.03,b.y-l),g.z),vec(g.x-.28,h+.02,g.z+.3)],.022,.015,0x2b2730,16,5)
 }
 shards.flush();cables.flush()
 // A failing distress beacon and a thin line of smoke.
 const p=at(-1.95,H+.02,.62),foot=mesh(new T.CylinderGeometry(.07,.09,.09,14),black,scene,'Beacon');foot.position.copy(p)
 const bulb=mesh(new T.SphereGeometry(.062,16,10),std(0xff7a2c,{emissive:0xff5a14,emissiveIntensity:2}),scene,'Beacon');bulb.position.copy(p).y+=.075
 const halo=glow(p.x,p.y+.1,p.z,1.3,0xff7326,.5),lampLight=lamp(scene,p.x,p.y+.35,p.z,0xff8a3c,6,5),cabin=lamp(scene,...at(-1.2,1.25,0).toArray(),0xffa65c,5,3.2)
 const spill=lamp(scene,...at(-2.62,.76,.51).toArray(),0xff873c,4,2.7)
 const nose=at(1.35,1.75,.1),puffs=[]
 for(let i=0;i<7;i++){const o=new T.Sprite(new T.SpriteMaterial({map:soft,color:0x4d4658,transparent:true,depthWrite:false,opacity:0}));o.renderOrder=8;air.add(o);puffs.push(o)}
 onFrame.push(t=>{
  const beat=t%2.6,on=beat<.16||beat>.3&&beat<.42?1:.12
  bulb.material.emissiveIntensity=.8+4*on;halo.material.opacity=.15+.72*on;lampLight.intensity=11*on
  cabin.intensity=8.2+1.1*sin(t*13)*sin(t*3.1);spill.intensity=5.4+.32*sin(t*6.2)+on
  puffs.forEach((o,i)=>{const f=(t*.075+i/7)%1;o.position.set(nose.x-f*1.5+.16*sin(f*9+i),nose.y+f*4.2,nose.z+f*.7);o.scale.setScalar(.45+f*1.9);o.material.opacity=.34*sin(pi*min(1,f*1.25+.02))*(1-f)})
 })
 return wreck
}

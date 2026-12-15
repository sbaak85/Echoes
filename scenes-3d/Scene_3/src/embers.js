const hearth=prop('Cinders','營火堆',1.52,-2.33)
const emberGeo=new T.DodecahedronGeometry(1,0)
let cinder,coals
{
 // Natural campfire: river-stone ring, ash bed, bark-covered logs with glowing cracks,
 // live flames, embers and a small woodpile. Uses a local RNG and leaves the global one
 // advanced exactly as the original block did.
 const savedSeed=seed
 let ls=0x51ca7
 const rr=(a=0,b=1)=>(ls=(Math.imul(ls,1664525)+1013904223)>>>0,a+(b-a)*ls/4294967296)
 const rp=a=>a[Math.floor(rr()*a.length)]

 // Irregular stone: icosahedron displaced by a smooth position-based field (keeps seams closed).
 function stoneGeo(seedA,detail=1){
  const geo=new T.IcosahedronGeometry(1,detail),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const n=1+.16*Math.sin(x*3.1+seedA)*Math.cos(y*2.7-seedA*.7)+.1*Math.sin(z*4.3+seedA*1.9)+.06*Math.sin((x+y+z)*6+seedA)
   p.setXYZ(i,x*n,y*n,z*n)
  }
  geo.computeVertexNormals();return geo
 }
 const sootTex=ct(256,256,(ctx,W,H)=>{
  ctx.fillStyle='#8b857a';ctx.fillRect(0,0,W,H)
  for(let i=0;i<260;i++){ctx.fillStyle=`rgba(${rp(['60,55,50','150,145,135','110,100,88'])},${rr(.1,.35)})`;ctx.beginPath();ctx.arc(rr(0,W),rr(0,H),rr(2,16),0,Math.PI*2);ctx.fill()}
  const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,'rgba(15,12,10,.85)');gr.addColorStop(.55,'rgba(25,20,16,.35)');gr.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
 })
 const stoneMat=std(0xffffff,{map:sootTex,bumpMap:stoneMaps[1],bumpScale:.02,roughness:.86})
 const stoneMat2=std(0xb9b1a3,{map:stoneMaps[1],bumpMap:stoneMaps[1],bumpScale:.02,roughness:.9})

 // Ash bed and charred soil.
 const ashTex=ct(256,256,(ctx,W,H)=>{
  const gr=ctx.createRadialGradient(W/2,H/2,8,W/2,H/2,W/2)
  gr.addColorStop(0,'#1c1715');gr.addColorStop(.45,'#3a3631');gr.addColorStop(.8,'#4d4943');gr.addColorStop(1,'#2e2a25')
  ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
  for(let i=0;i<500;i++){ctx.fillStyle=`rgba(${rp(['20,18,16','160,155,145','90,85,78'])},${rr(.2,.5)})`;ctx.fillRect(rr(0,W),rr(0,H),rr(1,4),rr(1,4))}
 })
 const ashBed=part(hearth,new T.CylinderGeometry(.47,.52,.05,28),std(0xffffff,{map:ashTex,roughness:.95}),0,.025,0,'Ash bed')
 ashBed.material.map.rotation=0
 const scorch=ct(256,256,(ctx,W,H)=>{const gr=ctx.createRadialGradient(W/2,H/2,20,W/2,H/2,W/2);gr.addColorStop(0,'rgba(12,10,8,.9)');gr.addColorStop(.6,'rgba(20,16,12,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)})
 const sc=part(hearth,new T.PlaneGeometry(1.7,1.7),std(0xffffff,{map:scorch,transparent:true,depthWrite:false,roughness:1}),0,.006,0,'Scorched ground')
 sc.rotation.x=-pi/2;sc.castShadow=false

 // Stone ring: 13 stones of varied size, sitting partly in the soil, leaning inward.
 const N=13
 for(let j=0;j<N;j++){
  const a=tau*j/N+rr(-.08,.08),d=.56+rr(-.03,.03),s=rr(.085,.13)
  const o=part(hearth,stoneGeo(j*1.7+rr(0,3),2),j%4===3?stoneMat2:stoneMat,cos(a)*d,s*.42,sin(a)*d,'Ring stone')
  o.scale.set(s*rr(1.1,1.5),s*rr(.75,1),s*rr(.9,1.2))
  o.rotation.set(rr(-.2,.2),-a+rr(-.3,.3),rr(-.15,.15)+.12)
 }
 // A few small stones filling gaps.
 for(let j=0;j<8;j++){
  const a=tau*(j+.5)/8+rr(-.2,.2),d=.66+rr(0,.06),s=rr(.035,.06)
  const o=part(hearth,stoneGeo(40+j,1),stoneMat2,cos(a)*d,s*.4,sin(a)*d,'Pebble')
  o.scale.set(s*1.2,s*.8,s)
 }

 // Embers and charcoal in the bed.
 coals=std(0xe4a05a,{emissive:0xff7809,emissiveIntensity:.7})
 cinder=std(0xde3c07,{emissive:0xff3205,emissiveIntensity:1})
 const coal=std(0x1d1618,{map:stoneMaps[1],roughness:.9}),charred=std(0x2f201b,{map:stoneMaps[1],roughness:.9})
 for(let j=0;j<70;j++){
  const a=tau*rr(),d=.36*Math.sqrt(rr())
  const o=part(hearth,emberGeo,rp(d<.18?[cinder,coals,cinder,coal]:[coal,charred,coal,cinder]),cos(a)*d,.055+rr(0,.03),sin(a)*d,'Ember')
  o.scale.set(rr(.025,.06),rr(.018,.04),rr(.025,.055));o.rotation.set(a,d*5,-a)
 }

 // Logs: bark texture outside, charred with glowing cracks toward the burning ends.
 const barkTex=ct(128,256,(ctx,W,H)=>{
  ctx.fillStyle='#4b3424';ctx.fillRect(0,0,W,H)
  for(let i=0;i<90;i++){ctx.strokeStyle=`rgba(${rp(['28,18,12','92,70,50','70,52,36'])},${rr(.4,.9)})`;ctx.lineWidth=rr(1,4);ctx.beginPath();const x=rr(0,W);ctx.moveTo(x,0);for(let y=0;y<=H;y+=32)ctx.lineTo(x+rr(-4,4),y);ctx.stroke()}
  for(let i=0;i<30;i++){ctx.fillStyle='rgba(20,14,10,.7)';ctx.fillRect(rr(0,W),rr(0,H),rr(4,14),rr(2,4))}
 })
 barkTex.wrapS=barkTex.wrapT=T.RepeatWrapping
 const crackTex=ct(128,256,(ctx,W,H)=>{
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H)
  ctx.strokeStyle='#ffb04a';ctx.lineCap='round'
  for(let i=0;i<22;i++){ctx.strokeStyle=rp(['#ff8a2a','#c84a10','#ffb050']);ctx.lineWidth=rr(.6,1.6);ctx.beginPath();let x=rr(0,W),y=rr(H*.35,H);ctx.moveTo(x,y);for(let k=0;k<5;k++){x+=rr(-12,12);y+=rr(-18,18);ctx.lineTo(x,y)}ctx.stroke()}
  for(let i=0;i<6;i++){ctx.strokeStyle='#b8400c';ctx.lineWidth=rr(.8,1.8);ctx.beginPath();const y=rr(H*.5,H);ctx.moveTo(0,y);ctx.lineTo(W,y+rr(-6,6));ctx.stroke()}
 })
 const charTex=ct(128,256,(ctx,W,H)=>{
  ctx.fillStyle='#4b3424';ctx.fillRect(0,0,W,H)
  const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,'rgba(18,14,12,0)');gr.addColorStop(.35,'rgba(18,14,12,.85)');gr.addColorStop(1,'rgba(10,8,7,1)')
  ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
  for(let i=0;i<40;i++){ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(rr(0,W),rr(H*.4,H),rr(6,20),rr(1,3))}
 })
 const logMat=std(0xffffff,{map:charTex,bumpMap:barkTex,bumpScale:.01,roughness:.92,emissive:0xff5a10,emissiveMap:crackTex,emissiveIntensity:.6})
 const barkMat=std(0xffffff,{map:barkTex,bumpMap:barkTex,bumpScale:.012,roughness:.95})
 const endGrain=std(0xb48a5a,{roughness:.9})
 // Logs lean inward: outer end on the bed, burning end raised near the centre.
 for(let j=0;j<6;j++){
  const a=tau*j/6+rr(-.15,.15),rad=rr(.035,.05)
  const outer=vec(cos(a)*rr(.44,.5),.06,sin(a)*rr(.44,.5)),inner=vec(cos(a+.25)*.05,rr(.26,.34),sin(a+.25)*.05)
  const dir=outer.clone().sub(inner),len=dir.length()
  const lg=new T.CylinderGeometry(rad*.8,rad,len,10,1);lg.rotateX(pi/2)
  const o=part(hearth,lg,logMat,(outer.x+inner.x)/2,(outer.y+inner.y)/2,(outer.z+inner.z)/2,'Burning log')
  o.quaternion.setFromUnitVectors(vec(0,0,1),dir.normalize())
 }
 // Two half-burnt logs lying across the bed.
 for(let j=0;j<2;j++){
  const lg=part(hearth,new T.CylinderGeometry(.045,.05,.62,10),logMat,rr(-.06,.06),.075,j?.08:-.1,'Fallen log')
  lg.rotation.set(0,j?.5:-.7,pi/2)
 }

 // Flames: layered additive sprites, animated below.
 const flameTex=ct(128,256,(ctx,W,H)=>{
  const gr=ctx.createRadialGradient(W/2,H*.78,4,W/2,H*.62,H*.6)
  gr.addColorStop(0,'rgba(255,250,215,1)');gr.addColorStop(.18,'rgba(255,205,90,.95)');gr.addColorStop(.45,'rgba(255,110,20,.6)');gr.addColorStop(1,'rgba(160,30,0,0)')
  ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(W/2,0);ctx.bezierCurveTo(W*.95,H*.45,W*.95,H*.95,W/2,H);ctx.bezierCurveTo(W*.05,H*.95,W*.05,H*.45,W/2,0);ctx.fill()
 })
 const flames=[]
 for(let j=0;j<9;j++){
  const m=new T.SpriteMaterial({map:flameTex,color:j<3?0xffe2a0:0xffa040,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const s=new T.Sprite(m),a=tau*j/9,d=j<3?.03:rr(.06,.15)
  s.position.set(cos(a)*d,.18,sin(a)*d);s.name='Flame';hearth.add(s)
  flames.push({s,base:j<3?rr(.5,.62):rr(.28,.4),ph:rr(0,tau),sp:rr(5,8),d,a})
 }
 onFrame.push(t=>{
  for(const f of flames){
   const k=.75+.18*sin(t*f.sp+f.ph)+.1*sin(t*f.sp*2.3+f.ph*1.7)
   f.s.scale.set(f.base*.55*(1.05-.1*k),f.base*k,1)
   f.s.position.y=.1+f.base*k*.45
   f.s.position.x=cos(f.a)*f.d+.012*sin(t*3+f.ph)
   f.s.material.opacity=.7+.25*sin(t*f.sp*.7+f.ph)
  }
  logMat.emissiveIntensity=.55+.25*sin(t*2.1)+.12*sin(t*5.3)
 })

 // Woodpile beside the ring, and a stick used as a poker.
 const pile=group('Woodpile',hearth,.78,0,.42);pile.rotation.y=.5
 for(let row=0;row<2;row++)for(let k=0;k<3-row;k++){
  const rad=rr(.038,.05),y=rad+row*.08,z=(k-(2-row)/2)*.1
  const lg=part(pile,new T.CylinderGeometry(rad,rad*1.05,.48,9),barkMat,0,y,z,'Firewood')
  lg.rotation.set(0,rr(-.06,.06),pi/2)
  for(let e of [-1,1]){const c=part(pile,new T.CircleGeometry(rad*.95,9),endGrain,e*.241,y,z,'End grain');c.rotation.y=e*pi/2}
 }
 const poker=group('Poker stick',hearth,-.5,.06,.5);poker.rotation.set(0,.8,.18)
 part(poker,new T.CylinderGeometry(.012,.016,.7,7),barkMat,0,0,0).rotation.z=pi/2
 const tip=part(poker,new T.CylinderGeometry(.006,.012,.08,7),logMat,-.37,0,0);tip.rotation.z=pi/2

 seed=savedSeed
 for(let i=0;i<525;i++)r()
}
const pit=lamp(hearth,0,.48,0,0xff7a16,5,4.68)
const heat=aura(hearth,.05,.178,.061,2.52,0xff710b,.53,.73)
shade(hearth,0,0,1.69,1.69,.6)
const emberPool=aura(hearth,.065,.2,.016,1.02,0xffae28,.76,.61)
const emberCore=aura(hearth,.087,.25,.066,.42,0xffb742,.64,.52)
weld(hearth)
onFrame.push(t=>{
 let n=.7+.12*sin(2.15*t)+.11*sin(4.329*t)+.081*cos(1.28*t)+.059*sin(7.1*t)
 pit.distance=4.68*hearth.scale.x
 pit.intensity=11.1*n*hearth.scale.x**2;heat.material.opacity=.88*n;cinder.emissiveIntensity=n*1.94;coals.emissiveIntensity=1.76*n;emberPool.material.opacity=.51*n;emberCore.material.opacity=.63*n
})
for(let i=0;i<7;i++){
 const o=aura(hearth,0,.2,0,.064,0xff9630,.9),a=r(0,tau),phase=r()
 onFrame.push(t=>{
  let k=(phase+t*.232)%1;o.position.set(.25*cos(a+2*k),.187+.491*k,.25*sin(a+k))
  o.material.opacity=pow(sin(pi*k),3)*max(0,sin(t*.913+a))
 })
}
const lantern=group('Approach beacon',relic,1.87,0,6.92)
for(let y of [.064,.168,.269,.698,.76])cyl(lantern,y===.168?brass:iron,0,y,0,y>.6?.155:.179,.089,'y',8)
cyl(lantern,amber,0,.481,0,.09,.382)
cyl(lantern,brass,0,.851,0,.158,.139,'y',8,.057)
for(let i=0;i<4;i++)cyl(lantern,brass,.105*cos(i*pi/2),.481,.105*sin(i*pi/2),.012,.464)
box(lantern,iron,-.445,.776,-.02,.103,1.552,.118,.014)
rod(lantern,brass,[-.49,1.475,0],[.084,1.475,0],.036)
rod(lantern,charcoal,[0,.892,0],[0,1.475,0],.013)
hoop(lantern,brass,0,1.064,0,.079,.017)
aura(lantern,0,.488,0,2.75,0xff8e1e,.9);aura(lantern,.073,.498,.098,.639,0xffc74e,.76,1.66)
lamp(lantern,.152,.59,.298,0xff941e,19.1,4.3);weld(lantern)
const geode=prop('Geode','藍色礦石',-5.78,-2.08)
let crystalMat
{
 // Natural crystal outcrop: weathered host boulders split open, with clusters of translucent
 // hexagonal crystals carrying glowing veins. Local RNG; global RNG advanced as the original.
 const savedSeed=seed
 let ls=0x6e0de
 const rr=(a=0,b=1)=>(ls=(Math.imul(ls,1664525)+1013904223)>>>0,a+(b-a)*ls/4294967296)
 const rp=a=>a[Math.floor(rr()*a.length)]

 function rockGeo(k,sx=1,sy=1,sz=1,detail=2){
  const geo=new T.IcosahedronGeometry(1,detail),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const n=1+.18*Math.sin(x*2.3+k)*Math.cos(z*2.1-k*.6)+.1*Math.sin(y*3.7+k*1.3)+.05*Math.sin((x-z)*7+k)
   x*=n*sx;y*=n*sy;z*=n*sz
   if(y<-.25*sy)y=-.25*sy+(y+.25*sy)*.15   // flattened base buried in the soil
   p.setXYZ(i,x,y,z)
  }
  geo.computeVertexNormals();return geo
 }
 // Host rock: dark basalt with faint blue fissures that glow.
 const rockTex=ct(512,512,(ctx,W,H)=>{
  ctx.fillStyle='#3a3f45';ctx.fillRect(0,0,W,H)
  for(let i=0;i<600;i++){ctx.fillStyle=`rgba(${rp(['20,22,26','80,86,92','55,60,66','96,92,84'])},${rr(.15,.45)})`;ctx.beginPath();ctx.arc(rr(0,W),rr(0,H),rr(2,14),0,Math.PI*2);ctx.fill()}
  for(let i=0;i<20;i++){ctx.fillStyle=`rgba(70,95,60,${rr(.15,.35)})`;ctx.beginPath();ctx.arc(rr(0,W),rr(0,H*.4),rr(10,40),0,Math.PI*2);ctx.fill()}
 })
 const fissTex=ct(512,512,(ctx,W,H)=>{
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);ctx.lineCap='round'
  for(let i=0;i<9;i++){
   let x=rr(0,W),y=rr(0,H);ctx.strokeStyle='#3fb4ff';ctx.lineWidth=rr(1.5,3.5);ctx.shadowColor='#2a8cff';ctx.shadowBlur=8;ctx.beginPath();ctx.moveTo(x,y)
   for(let k=0;k<9;k++){x+=rr(-30,30);y+=rr(-30,30);ctx.lineTo(x,y)}ctx.stroke()
  }
 })
 const hostRock=std(0xffffff,{map:rockTex,bumpMap:stoneMaps[1],bumpScale:.04,roughness:.82,metalness:.05,emissive:0x2a8cff,emissiveMap:fissTex,emissiveIntensity:.35})
 const grit=std(0x5d666c,{map:stoneMaps[1],bumpMap:stoneMaps[1],bumpScale:.03,roughness:.85})

 // Crystal colour: smooth gradient from deep indigo at the root to pale ice-blue at the tip.
 const veinTex=ct(64,512,(ctx,W,H)=>{
  const gr=ctx.createLinearGradient(0,H,0,0)
  gr.addColorStop(0,'#0a1f6e');gr.addColorStop(.35,'#1f5fd6');gr.addColorStop(.7,'#5fb4ff');gr.addColorStop(1,'#dff6ff')
  ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
 })
 // Inner glow: strongest in the lower-middle body, fading toward root and tip.
 const veinGlow=ct(64,512,(ctx,W,H)=>{
  const gr=ctx.createLinearGradient(0,H,0,0)
  gr.addColorStop(0,'#020814');gr.addColorStop(.3,'#1a4fb0');gr.addColorStop(.55,'#2f7fe0');gr.addColorStop(.85,'#16408f');gr.addColorStop(1,'#0a1d45')
  ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
 })
 crystalMat=new T.MeshPhysicalMaterial({color:0xffffff,map:veinTex,roughness:.04,metalness:0,transmission:.92,thickness:.6,ior:1.5,specularIntensity:1,iridescence:.25,iridescenceIOR:1.3,transparent:true,opacity:.92,
  attenuationColor:new T.Color(0x1d6cff),attenuationDistance:.25,clearcoat:1,clearcoatRoughness:.05,
  emissive:0x7fc8ff,emissiveMap:veinGlow,emissiveIntensity:1,envMapIntensity:1.6,sheen:.4,sheenColor:new T.Color(0x66ccff)})
 const coreMat=std(0x9ff2ff,{emissive:0x3fb8ff,emissiveIntensity:1.6,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending})

 // A hexagonal prism with a faceted point; built along +Y.
 function crystal(parent,base,dir,len,rad,glowCore=false){
  const tipLen=rad*rr(1.3,1.9),body=len-tipLen
  const geo=new T.CylinderGeometry(rad*rr(.85,1),rad,body,6,1)
  geo.translate(0,body/2,0)
  const tip=new T.ConeGeometry(rad*rr(.85,1),tipLen,6,1);tip.translate(0,body+tipLen/2,0)
  const q=new T.Quaternion().setFromUnitVectors(vec(0,1,0),dir.clone().normalize())
  const twist=rr(0,pi/3)
  for(const gg of [geo,tip]){gg.rotateY(twist)}
  const o1=part(parent,geo,crystalMat,base.x,base.y,base.z,'Crystal')
  const o2=part(parent,tip,crystalMat,base.x,base.y,base.z,'Crystal tip')
  o1.quaternion.copy(q);o2.quaternion.copy(q)
  if(glowCore){const c=part(parent,new T.CylinderGeometry(rad*.35,rad*.45,len*.8,6),coreMat,base.x,base.y,base.z,'Crystal core');c.geometry.translate(0,len*.4,0);c.quaternion.copy(q);c.castShadow=false}
 }
 function cluster(cx,cz,count,scale,lean,by=.02){
  const c=vec(cx,by,cz)
  for(let i=0;i<count;i++){
   const big=i===0,a=rr(0,tau),spread=big?0:rr(.03,.14)*scale+(scale>1?.2:0)
   const base=vec(cx+cos(a)*spread,by-(big?0:.02),cz+sin(a)*spread)
   const dir=vec(cos(a)*(big?lean:rr(.25,.8)),1,sin(a)*(big?lean:rr(.25,.8)))
   const len=(big?rr(.9,1.1)*(scale>1?1.45:1):rr(.25,.7))*scale,rad=len*(big&&scale>1?rr(.16,.18):rr(.13,.18))
   crystal(geode,base,dir,len,rad,big||len>.45*scale)
  }
  return c
 }

 // Boulders split around the main cluster.
 const boulders=[[-.12,-.42,.34,.24,.3,0],[.5,-.05,.3,.22,.26,1.3],[-.48,.22,.28,.2,.26,2.6],[.2,.55,.22,.15,.2,3.9],[-.72,-.32,.17,.12,.15,5.1],[.8,-.45,.15,.11,.14,6.2],[-.2,.62,.14,.1,.12,7.4]]
 for(const [x,z,sx,sy,sz,k] of boulders){
  const o=part(geode,rockGeo(k,sx,sy,sz),hostRock,x,sy*.25,z,'Host rock')
  o.rotation.y=k
 }
 // Main cluster in the cleft, plus satellite clusters on the rocks.
 cluster(.02,.08,9,1.15,.12)
 cluster(.5,-.05,5,.55,.45,.2)
 cluster(-.48,.22,4,.45,.5,.18)
 cluster(-.12,-.42,4,.42,.4,.22)
 cluster(.24,.48,3,.32,.6,.1)
 // Broken shards and grit scattered around.
 for(let j=0;j<14;j++){
  const a=rr(0,tau),k=rr(.55,1.15),len=rr(.06,.16),rad=len*.18
  const dir=vec(cos(a)*rr(1,3),rr(.1,.4),sin(a)*rr(1,3))
  crystal(geode,vec(k*cos(a),.01,k*sin(a)),dir,len,rad)
 }
 for(let j=0;j<90;j++){
  const a=rr(0,tau),k=rr(.5,1.45),s=rr(.015,.09)
  const o=part(geode,emberGeo,rp([grit,grit,hostRock]),k*cos(a),.008,k*sin(a),'Scree')
  o.scale.set(s,s*rr(.4,1),s*.8);o.rotation.set(a,k,a*2)
 }
 // Glow pooled on the ground under the crystals.
 const pool=ct(256,256,(ctx,W,H)=>{const gr=ctx.createRadialGradient(W/2,H/2,6,W/2,H/2,W/2);gr.addColorStop(0,'rgba(80,180,255,.35)');gr.addColorStop(.5,'rgba(40,120,255,.12)');gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)})
 const gp=part(geode,new T.PlaneGeometry(2.2,2.2),std(0xffffff,{map:pool,transparent:true,depthWrite:false,blending:T.AdditiveBlending,emissive:0x3a9cff,emissiveMap:pool}),0,.01,0,'Glow pool')
 gp.rotation.x=-pi/2;gp.castShadow=false
 shade(geode,0,0,2.62,2.17,.64)

 // Mote particles drifting up from the crystals.
 const motes=[]
 for(let i=0;i<10;i++){
  const o=aura(geode,0,.3,0,.05,0x8fe0ff,.9),a=rr(0,tau),ph=rr(),d=rr(.05,.35)
  motes.push({o,a,ph,d})
 }
 onFrame.push(t=>{
  for(const m of motes){
   const k=(m.ph+t*.12)%1
   m.o.position.set(cos(m.a+k*2)*m.d,.15+1.3*k,sin(m.a+k*2)*m.d)
   m.o.material.opacity=pow(sin(pi*k),2)*.8
  }
 })

 seed=savedSeed
 for(let i=0;i<226;i++)r()
}
weld(geode)
const crystalLight=lamp(geode,.05,1.0,.1,0x2a9dff,4.371,3.95)
const breath=aura(geode,.05,.9,.1,2.86,0x1f8bff,.636,1.12)
onFrame.push(t=>{
 const b=.5+.5*sin(1.319*t-.38)
 crystalLight.distance=3.95*geode.scale.x
 crystalLight.intensity=(7.4+6.91*b)*geode.scale.x**2;crystalMat.emissiveIntensity=.7+.5*b;breath.material.opacity=.43+.39*b;breath.scale.setScalar(2.95+.52*b)
})
const motes=new T.BufferGeometry(),specks=[]
for(let i=0;i<140;i++)specks.push(r(-8,8),r(-.4,3.1),r(-9,8))
motes.setAttribute('position',new T.Float32BufferAttribute(specks,3))
const dust=new T.Points(motes,new T.PointsMaterial({size:2.86,map:soft,color:0xffe39a,transparent:true,blending:T.AdditiveBlending,depthWrite:false,sizeAttenuation:false}))
air.add(dust);onFrame.push(t=>{dust.position.set(.16*sin(.48*t),.18*sin(.55*t),.21*cos(.44*t));dust.material.opacity=.73+.21*cos(t)})



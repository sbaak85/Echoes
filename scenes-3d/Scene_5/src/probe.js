// The old Stellar Alliance probe, half sunk in the rain pool at the crater's
// heart. Its beacon still repeats the distress rhythm: 3 short, pause, 2 long.
const PROBE={x:.4,y:-.3}
const hullMat=new T.MeshStandardMaterial({map:TX.hull.map,normalMap:TX.hull.normalMap,normalScale:new T.Vector2(.6,.6),color:0xd6d6d0,metalness:.18,roughness:.55})
const darkMat=new T.MeshStandardMaterial({color:0x101316,metalness:.2,roughness:.7})
const trimMat=new T.MeshStandardMaterial({color:0xa88454,metalness:.3,roughness:.5})
function panelTexture(){
 const cv=document.createElement('canvas');cv.width=256;cv.height=128;const c=cv.getContext('2d')
 c.fillStyle='#101a2e';c.fillRect(0,0,256,128)
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){const g=c.createLinearGradient(0,j*32,0,j*32+32);g.addColorStop(0,'#1d3256');g.addColorStop(1,'#0d1730');c.fillStyle=g;c.fillRect(i*32+2,j*32+2,28,28)}
 c.fillStyle='rgba(120,110,90,.35)';for(let k=0;k<40;k++)c.fillRect(r(0,256),r(0,128),r(2,10),r(1,4)) // grime
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t
}
function emblemTexture(){
 const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d')
 c.strokeStyle='rgba(40,60,96,.9)';c.fillStyle='rgba(40,60,96,.9)';c.lineWidth=14
 c.beginPath();c.arc(128,128,96,0,tau);c.stroke()
 c.beginPath();for(let i=0;i<10;i++){const a=-pi/2+i*pi/5,rr=i%2?28:70;c.lineTo(128+cos(a)*rr,128+sin(a)*rr)}c.closePath();c.fill()
 c.lineWidth=6;c.beginPath();c.arc(128,128,116,-2.4,-.74);c.stroke()
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t
}
const probe=new T.Group();probe.name='Alliance probe';G.probe.add(probe)
probe.position.copy(W(PROBE.x,PROBE.y,-.75))
probe.rotation.set(0,-.7,0);probe.scale.setScalar(1.5)
const body=new T.Group();probe.add(body)
body.rotation.z=.58 // nose up, tail buried in the pool bed
{
 const add=(g,m,p,rot)=>{const o=new T.Mesh(g,m);if(p)o.position.set(...p);if(rot)o.rotation.set(...rot);o.castShadow=o.receiveShadow=true;body.add(o);return o}
 // hull: cylinder with a domed nose, along local +x
 add(new T.CylinderGeometry(1,1,3.6,32,1,true),hullMat,[0,0,0],[0,0,pi/2])
 add(new T.SphereGeometry(1,32,16,0,tau,0,pi/2),hullMat,[1.8,0,0],[0,0,-pi/2]).scale.set(1,.55,1)
 add(new T.CylinderGeometry(1.06,1.06,.22,32),trimMat,[.9,0,0],[0,0,pi/2])
 add(new T.CylinderGeometry(1.06,1.06,.22,32),trimMat,[-1.2,0,0],[0,0,pi/2])
 // open service hatch: parts pried out long ago
 add(new T.BoxGeometry(.9,.05,.6),darkMat,[.1,.99,.15])
 const hatch=add(new T.BoxGeometry(.9,.04,.6),hullMat,[.1,1.18,.62],[.9,0,0])
 // emblem decal
 const em=new T.Mesh(new T.PlaneGeometry(.9,.9),new T.MeshStandardMaterial({map:emblemTexture(),transparent:true,metalness:.3,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2}))
 em.position.set(-.3,0,1.005);body.add(em)
 // dish antenna on a strut, cracked rim
 const dish=new T.Mesh(new T.SphereGeometry(1.1,28,10,0,tau,0,.55),hullMat);dish.material=hullMat.clone();dish.material.side=T.DoubleSide
 dish.position.set(-.6,1.55,-.2);dish.rotation.set(-.4,0,.5);dish.castShadow=true;body.add(dish)
 add(new T.CylinderGeometry(.07,.09,.7,8),trimMat,[-.6,1.12,-.1],[.2,0,.3])
 add(new T.CylinderGeometry(.03,.03,.7,6),trimMat,[-.6,1.75,-.25],[-.4,0,.5])
 // one solar wing still on its arm …
 const panelMat=new T.MeshStandardMaterial({map:panelTexture(),metalness:.4,roughness:.35})
 add(new T.CylinderGeometry(.05,.05,1.2,8),trimMat,[.3,0,-1.55],[pi/2,0,0])
 add(new T.BoxGeometry(2.4,.05,1.3),panelMat,[.3,0,-2.75],[0,0,.1])
 // beacon at the nose
 const lampMat=new T.MeshStandardMaterial({color:0xffe6c0,emissive:0xffb060,emissiveIntensity:.3,roughness:.3})
 const lamp=add(new T.SphereGeometry(.17,16,12),lampMat,[2.25,0,0]);lamp.castShadow=false
 add(new T.CylinderGeometry(.2,.24,.14,16),trimMat,[2.12,0,0],[0,0,pi/2])
 const pl=new T.PointLight(0xffc27a,0,16,1.6);pl.position.set(2.6,0,0);body.add(pl)
 PROBE.lamp=lampMat;PROBE.light=pl
}
// … the other snapped off and lies in the shallows
{
 const panelMat=new T.MeshStandardMaterial({map:panelTexture(),metalness:.4,roughness:.35})
 const p=new T.Mesh(new T.BoxGeometry(2.4,.05,1.3),panelMat);p.position.copy(W(PROBE.x-3.4,PROBE.y+2.6,-.16));p.rotation.set(.12,.9,-.08);p.scale.setScalar(1.4);p.castShadow=p.receiveShadow=true;p.name='Snapped solar wing';G.probe.add(p)
 const arm=new T.Mesh(new T.CylinderGeometry(.05,.05,.8,8),trimMat);arm.position.copy(W(PROBE.x-2.3,PROBE.y+1.8,-.1));arm.rotation.set(1.2,.5,.3);G.probe.add(arm)
}
// beacon rhythm
{
 const pulse=t=>{t=((t%7)+7)%7;for(const a of [0,.42,.84])if(t>a&&t<a+.2)return 1;for(const a of [1.9,3.0])if(t>a&&t<a+.75)return 1;return 0}
 let env=0
 onFrame.push((t,dt)=>{const g=pulse(t);env+=(g-env)*min(1,dt*(g>env?24:8));PROBE.lamp.emissiveIntensity=.25+env*7;PROBE.light.intensity=.6+env*38})
 PROBE.env=()=>env
}

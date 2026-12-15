// Sanctuary studies. A remains the original sanctuary.js, including its relief and colours.
// B and C use the same camera, waterfall aperture and dimensions as A.
let currentSeal
function showSeal(hash){
 const version=hash.match(/^#(?:gate-|scene-)([bc])$/i)?.[1].toUpperCase()||'A'
 if(currentSeal===version)return
 if(currentSeal){
  const mats=new Set()
  relic.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}})
  for(const m of mats){
   for(const t of [m.map,m.bumpMap,m.emissiveMap])if(t&&!stoneMaps.includes(t))t.dispose()
   m.dispose()
  }
  relic.clear()
 }
 currentSeal=version
 relic.userData.version=version
 if(version==='A')makeSealA()
 else carveSanctuary(version)
 renderer.shadowMap.needsUpdate=true
 document.title='水簾遺跡 · 石門 '+version+' | Scene 09'
}
function carveSanctuary(version){
 const stepped=version==='B',W=1024,H=1664,unit=1.8/W,cy=1.36
 const canvas=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c}
 const plan=canvas().getContext('2d',{willReadFrequently:true})
 plan.fillStyle='#888';plan.fillRect(0,0,W,H)
 plan.translate(W/2,H/2)
 plan.lineJoin=stepped?'miter':'round'
 plan.miterLimit=3
 const stroke=(p,w,t)=>{
  plan.lineWidth=w;plan.strokeStyle=t
  plan.stroke(typeof p==='string'?new Path2D(p):p)
 }
 const fill=(p,t)=>{plan.fillStyle=t;plan.fill(typeof p==='string'?new Path2D(p):p)}
 const circle=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,tau);return p}
 const cut=(p,w=9,glow=false)=>{
  stroke(p,w+12,'#acacac');stroke(p,w+8,'#626262')
  stroke(p,w+4,'#333');stroke(p,w,glow?'#fe0000':'#151515')
 }
 const place=(x,y,a,draw)=>{
  plan.save();plan.translate(x,y);plan.rotate(a);draw();plan.restore()
 }
 const mirror=draw=>{
  for(const s of [-1,1]){plan.save();plan.scale(s,1);draw();plan.restore()}
 }
 const stone=(map,tint)=>std(tint,{map:stoneMaps[map],bumpMap:stoneMaps[map],bumpScale:.021,roughness:.83})
 const frame=stone(0,stepped?0xffce8c:0xc2ccd3),shade=stone(1,stepped?0xe1a773:0x72799d)
 const edge=stone(0,stepped?0xffe4ac:0xf1dbbc)
 const bed=stone(1,0x15232f)
 const base=mesh(new T.BoxGeometry(.19,3.2,2.2),bed,relic,'Shadow behind the leaves')
 base.position.set(-.804,1.35,2.4)
 // Interlocking masonry drawn in face coordinates. Positive depth faces the falls.
 function block(points,front,mat=frame,bev=8,name='Dressed stone'){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x*unit,-y*unit)))
  const g=new T.ExtrudeGeometry(outline,{depth:front+.73,bevelThickness:bev*unit,bevelSize:bev*unit,bevelSegments:1})
  const o=mesh(g,mat,relic,name)
  o.rotation.y=pi/2;o.position.set(-.73,cy,2.4)
  o.castShadow=o.receiveShadow=true
 }
 const rect=(x,y,w,h,...args)=>block([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],...args)
 function band(path,width){
  stroke(path,width+18,'#bcbcbc');stroke(path,width+10,'#272727')
  stroke(path,width,'#626262')
 }
 if(stepped){
  // B — stepped vault, three inset terraces and a square script cut around the perimeter.
  const route='M-425 650 V-385 H-325 V-493 H-210 V-613 H210 V-493 H325 V-385 H425 V650 Z'
  band(route,100)
  const glyph=[
   'M-25 -30 V23 H23 V-6 H0 V-30 M-9 6 H-1',
   'M-28 -26 H23 V-5 H-4 V30 M-25 -6 V15 M13 13 H27',
   'M-25 28 V-28 H-3 V0 H24 V-29 M10 28 H26 V13',
   'M0 -31 V31 M-26 -28 V-8 H26 V-28 M-24 26 V10 H24 V26',
   'M-24 -30 H23 V25 H-24 V5 H5 V-11 H-25',
   'M-24 -28 V-3 H22 V26 H0 V12 M0 -28 H21 M-23 15 V31',
   'M-25 29 V-30 H21 V-9 H-5 V13 H24 M8 30 H25',
   'M-27 -26 H24 V-3 H3 V26 H-25 V7 M-21 -8 H-13',
   'M-25 -29 H-5 V29 H23 V6 H12 M13 -29 H25 V-13',
   'M-25 -27 H25 M-23 30 V-8 H24 V30 M0 8 V24',
   'M-25 -28 V28 H-6 V-6 H25 V-28 M10 13 V26 H26',
   'M-27 24 H24 V-20 H0 V1 H-26 V-29'
  ]
  let cursor=0
  const sign=(x,y,a)=>place(x,y,a,()=>cut(glyph[(cursor++*7)%glyph.length],9,true))
  for(const s of [-1,1]){
   for(let j=0;j<11;j++)sign(425*s,-320+j*87,s*pi/2)
   for(const [x,y] of [[345,-385],[325,-478],[217,-510],[211,-613],[129,-613],[47,-613]])sign(s*x,y,0)
   for(let i=0;i<5;i++)sign(s*(44+88*i),650,pi)
  }
  // Sloping stepped border leads toward the split diamond.
  mirror(()=>{
   cut('M348 510 V219 L285 282 V421 L193 514 H89 L35 570 H349',13)
   cut('M348 -302 H257 V-414 H140 V-534 H45 L45 -443 L348 -140 Z',14)
   cut('M193 -334 H110 V-416 M300 -215 V-254 H258',8)
   cut('M231 388 L75 544 M147 390 V446 H89',9)
   cut('M56 483 L88 451 V388 L56 420 Z',8,true)
  })
  place(0,41,pi/4,()=>{
   const tile='M-249 -249 H249 V249 H-249 Z'
   fill(tile,'#a0a0a0');cut(tile,17)
   stroke('M-211 -211 H211 V211 H-211 Z',29,'#444')
   for(let j=0;j<4;j++)place(0,0,j*pi/2,()=>{
    cut('M-195 -191 H-28 V-145 H-142 V-42 H-87 V-92 H-60',13)
    cut('M-188 -54 V-125 H-161',7,true)
    cut('M-88 -111 L-21 -111 V-76',6)
   })
   fill('M-73 -73 H73 V73 H-73 Z','#444')
   cut('M-72 -72 H72 V72 H-72 Z',10,true)
   cut('M-39 -39 H39 V39 H-39 Z',11)
   fill('M-16 -16 H16 V16 H-16 Z','#ff0000')
  })
  for(const s of [-1,1]){
   const shape=points=>points.map(([x,y])=>[s*x,y])
   block(shape([[10,-800],[579,-800],[579,-456],[493,-456],[493,-470],[397,-470],[397,-571],[280,-571],[280,-690],[10,-690]]),-.46,frame,10,'Terraced lintel')
   block(shape([[146,-863],[557,-863],[557,-627],[479,-627],[479,-686],[371,-686],[371,-751],[146,-751]]),-.412,shade,11)
   for(let i=0;i<3;i++)rect(s*542-39,-399+i*359,78,336,-.475+i*.008,frame,9)
   for(const y of [-441,-66,291,652])rect(s*541-57,y,114,28,-.436,edge,6)
   rect(s*607-13,-396,26,1076,-.49,shade,5)
  }
  block([[-143,-894],[143,-894],[104,-750],[0,-690],[-104,-750]],-.398,frame,12,'Keystone')
  block([[0,-873],[74,-808],[0,-743],[-74,-808]],-.376,shade,7)
  block([[0,-849],[43,-808],[0,-767],[-43,-808]],-.36,edge,5)
 }else{
  // C — an archivolt of individual voussoirs encloses an orbital chart.
  const crown=-204
  function arch(radius){
   const p=new Path2D();p.moveTo(-radius,670);p.lineTo(-radius,crown)
   p.arc(0,crown,radius,pi,tau);p.lineTo(radius,670);p.closePath()
   return p
  }
  band(arch(405),105)
  cut(arch(327),6)
  const signs=[
   'M-24 -23 Q-24 13 0 11 Q22 10 22 -12 Q5 -11 0 31',
   'M-24 26 Q18 30 23 -23 Q-12 -24 -10 1 L13 16',
   'M-24 -18 Q-16 26 23 17 M-7 -31 Q-7 19 25 -12',
   'M-25 -10 Q0 -40 24 -10 Q-23 0 -9 28 M18 8 V23',
   'M-26 -29 Q-23 18 23 24 M-22 22 Q24 16 22 -27',
   'M-28 -20 Q-9 3 18 -22 Q32 0 1 29 L-18 9',
   'M0 -29 Q-32 -7 0 6 Q32 -9 0 -29 M0 7 V28',
   'M-24 27 Q-25 -13 17 -24 L22 7 Q-3 1 -6 27',
   'M-23 -21 Q17 -26 21 16 Q-17 26 -22 -8 M0 -28 V7',
   'M-19 27 Q24 13 19 -27 M-25 -19 Q-14 8 22 10'
  ]
  let index=0
  function glyph(x,y,a){
   place(x,y,a,()=>{
    cut(signs[index++%signs.length],8,true)
    fill(circle(0,-39,4),'#ff0000')
   })
  }
  for(let i=0;i<14;i++){
   const a=(i+.5)*pi/14
   glyph(-405*cos(a),crown-405*sin(a),a-pi/2)
  }
  for(const s of [-1,1]){
   for(let i=0;i<10;i++)glyph(s*405,crown+45+i*81,s*pi/2)
   for(let i=0;i<5;i++)glyph(s*(41+i*82),670,pi)
  }
  // An eclipse above three orbits. Mineral pins mark the bodies on each path.
  const moon='M67 -456 A145 145 0 1 0 131 -263 A127 127 0 0 1 67 -456 Z'
  fill(moon,'#bbb');cut(moon,10,true)
  function star(x,y,size){
   place(x,y,0,()=>{
    plan.scale(size,size)
    const shape='M0 -55 L8 -9 L39 0 L8 9 L0 55 L-8 9 L-39 0 L-8 -9 Z'
    stroke(shape,14,'#222');fill(shape,'#ff0000')
   })
  }
  star(28,-315,1.05);star(107,-383,.44);star(-205,-230,.49)
  cut('M0 -148 V523',6)
  for(let i=0;i<32;i++){
   const a=i*tau/32
   if(abs(sin(a))<.08)continue
   const len=i%4?9:20
   place(0,-314,a,()=>stroke('M0 -170 v-'+len,5,i%4?'#444':'#ff0000'))
  }
  for(const [a,radius,minor,angle] of [[-.54,302,95,3.83],[.21,184,166,5.17],[-.23,111,109,1.09]]){
   place(0,127,a,()=>{
    const p=new Path2D();p.ellipse(0,0,radius,minor,0,0,tau)
    cut(p,5,true)
    for(let i=0;i<36;i++){const a=tau*i/36;fill(circle((radius+16)*cos(a),(minor+16)*sin(a),3),i%3?'#111':'#ff0000')}
    const x=radius*cos(angle),y=minor*sin(angle)
    fill(circle(x,y,25),'#999');cut(circle(x,y,25),7);fill(circle(x,y,13),'#ff0000')
   })
  }
  fill(circle(0,127,68),'#444');cut(circle(0,127,69),9,true);star(0,127,1.1)
  mirror(()=>{
   cut('M43 581 Q267 529 277 223 M68 591 Q257 564 287 394',8)
   cut('M48 437 Q194 383 236 294',5,true)
   for(const [x,y,s] of [[244,-82,.41],[97,-111,.34],[278,33,.23],[80,350,.31],[277,552,.46]])star(x,y,s)
  })
  star(0,510,.74)
  function archStone(inner,outer,a,b,z,mat,bev){
   const points=[]
   for(const [rad,start,end] of [[inner,a,b],[outer,b,a]])for(let i=0;i<=9;i++){
    const t=start+(end-start)*i/9
    points.push([rad*cos(t),crown-rad*sin(t)])
   }
   block(points,z,mat,bev,'Archivolt')
  }
  for(let i=0;i<15;i++){
   const a=i*pi/15,b=(i+1)*pi/15
   archStone(489,i===7?747:646+6*sin(i*3),a+.017,b-.017,
    i===7?-.419:-.477+.012*sin(i*5),i%3===1?edge:frame,6)
  }
  archStone(466,483,0,pi,-.48,shade,4)
  archStone(564,580,0,pi,-.446,edge,3)
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)rect(s*553-72,crown+14+j*238,144,216,-.49,frame,8)
   rect(s*475-8,crown,16,978,-.48,shade,4)
   rect(s*572-9,crown,18,978,-.446,edge,3)
   for(const y of [crown,600])rect(s*556-92,y,184,49,-.413,edge,7)
  }
 }
 // Weathering and the cut profile are baked once when a design is selected.
 let state=stepped?44873:24811
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<28;i++){
  const dir=random()<.5?1:-1
  let x=dir*512,y=random()*1480-740,dy=random()-.5
  const path=new Path2D();path.moveTo(x,y)
  for(let k=0;k<6+random()*12;k++){
   x-=dir*(random()*25-3);y+=dy*38+random()*27-14;path.lineTo(x,y)
  }
  stroke(path,1+random()*3,'#343434')
 }
 const pattern=plan.getImageData(0,0,W,H).data
 const relief=new Float32Array(W*H)
 const image=()=>new ImageData(W,H)
 const color=image(),light=image(),bump=image()
 const grain=stoneMaps[1].image.getContext('2d').getImageData(0,0,613,613).data
 const tone=stepped?[1.38,1.07,.69]:[.75,.72,.89]
 const radiance=stepped?[65,255,207]:[255,219,163]
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,k=i*4,u=x-W/2,v=y-H/2
  const fine=grain[(y%613*613+x%613)*4+1]
  const broad=grain[((y>>1)%613*613+(x>>1))*4+2]
  const wear=.4*(fine-89)+.4*(broad-86)+(random()-.5)*17
  const cutDepth=pattern[k+1]/255,lit=max(0,pattern[k]-pattern[k+1])/255
  const bevel=clamp(1-min(abs(u),512-abs(u),832-abs(v))/13)
  const stain=6*sin(u*.043+sin(v*.022))+8*sin(.083*u)+4*cos(.013*v+.017*u)
  const pigment=(110+wear+stain)*(.28+1.28*cutDepth)*(1-.6*bevel)
  const intensity=lit*(.85+.095*sin(x*.113+v*.022)+.09*sin(x*.85)+wear*.002)
  const h=.052*cutDepth-bevel*.027+wear*.000082
  relief[i]=h
  for(let c=0;c<3;c++){
   color.data[k+c]=pigment*tone[c]+intensity*radiance[c]*.24
   light.data[k+c]=intensity*radiance[c]
   bump.data[k+c]=128+1550*(h-.024)+wear
  }
  color.data[k+3]=light.data[k+3]=bump.data[k+3]=255
 }
 function texture(image,raw=false){
  const cv=canvas();cv.getContext('2d').putImageData(image,0,0)
  const t=new T.CanvasTexture(cv)
  if(!raw)t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8;return t
 }
 const face=std(0xffffff,{map:texture(color),bumpMap:texture(bump,true),bumpScale:.008,
  emissive:0xffffff,emissiveMap:texture(light),emissiveIntensity:stepped?1.19:1.37,roughness:.81})
 for(const side of [-1,1]){
  const g=new T.PlaneGeometry(.893,H*unit,128,416)
  const pos=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<pos.count;i++){
   const u=(uv.getX(i)+(side>0?1:0))*.5
   // Cap the top edge inside the arch. Preserve the Cartesian carving projection.
   const limit=stepped?0:Math.ceil(H/2-204-sqrt(max(0,505**2-((u-.5)*W)**2)))
   const y=min(H-1,max(limit,Math.round((1-uv.getY(i))*H)))
   const x=min(W-1,Math.round(u*W))
   pos.setY(i,(H/2-y)*unit);pos.setZ(i,relief[y*W+x])
   uv.setXY(i,u,1-y/H)
  }
  g.computeVertexNormals()
  const o=mesh(g,face,relic,stepped?'Terraced seal':'Lunar ephemeris')
  o.rotation.y=pi/2;o.position.set(-.644,cy,2.4-side*.454)
  o.castShadow=o.receiveShadow=true
 }
}

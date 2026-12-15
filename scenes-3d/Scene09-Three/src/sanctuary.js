// The drowned meridian. Relief, pigment and tiny mineral traces share one carving plan.
// Coordinates are mill-like units on the face, measured from the seal centre.
{
 const W=1024,H=1536
 const canvas=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c}
 const mask=canvas(),ctx=mask.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='#999';ctx.fillRect(0,0,W,H)
 ctx.translate(W/2,H/2);ctx.lineJoin='bevel'
 function line(path,width,color){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(new Path2D(path))
 }
 function cut(path,w=12,lit=false){
  line(path,w+9,'#777');line(path,w+4,'#444');line(path,w,lit?'#ff0000':'#181818')
 }
 function circle(radius,w,color){
  ctx.beginPath();ctx.arc(0,0,radius,0,tau)
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()
 }
 // Split lintel motif continued into both lower corners. Shallow rain grooves
 // terminate at different lengths, like fragments of an astronomical chart.
 for(const sx of [-1,1])for(const sy of [-1,1]){
  ctx.save();ctx.scale(sx,sy)
  cut('M480 0 V589 L398 671 H46 L0 625',12)
  cut('M446 36 V414 L334 526 V611 L298 647 H92',8)
  cut('M403 254 V382 L294 491 V596 L267 623 H213',7)
  cut('M355 627 V542 L451 446 V535 L416 570 V524',9)
  cut('M250 418 V557 L209 598 H142 L87 543 V459',10)
  cut('M206 446 V532 L183 555 L142 514 V459',7)
  cut('M65 446 V559 L128 622 H160',6)
  cut('M24 469 V573 L70 619',5)
  cut('M349 356 L379 326 V354 L349 384 Z',5,true)
  cut('M163 481 L174 493 L185 481 L174 469 Z',5,true)
  ctx.restore()
 }
 // Recessed stone annulus with two raised, water-worn lips.
 for(const [radius,width,value] of [[447,21,'#333'],[444,12,'#111'],[427,16,'#bbb'],
  [413,9,'#444'],[358,101,'#777'],[301,12,'#191919'],[287,13,'#ccc'],
  [267,10,'#222'],[243,15,'#666'],[217,9,'#333'],[205,6,'#ccc']])circle(radius,width,value)
 for(let i=0;i<80;i++){
  ctx.save();ctx.rotate(i*tau/80)
  line('M0 -416 V-438',i%4?3:9,i%4?'#666':'#222')
  if(i%2===0)line('M0 -228 V-257',i%10?4:9,'#333')
  ctx.restore()
 }
 // Eight signs run from top to bottom on each leaf. Reflect the entire
 // radial transform across the seam so asymmetric strokes mirror as well.
 const signs=scriptGlyphs.glyphs.filter(g=>g.valid).map(g=>g.d)
 const step=pi/signs.length
 for(const side of [1,-1])for(let i=0;i<signs.length;i++){
  ctx.save()
  ctx.scale(side,1)
  ctx.rotate((i+.5)*step)
  ctx.translate(0,-358)
  cut(signs[i],10,true)
  ctx.restore()
 }
 // An eclipse split down the joint. The four rays are cut into the leaves.
 for(let i=0;i<4;i++){
  ctx.save();ctx.rotate(i*pi/2)
  cut('M0 -200 L35 -78 L102 -102 L78 -35 L200 0',13)
  cut('M0 -161 L19 -63 L49 -49 L63 -19 L161 0',7,true)
  cut('M66 -155 L110 -135 L135 -110 L155 -66',7)
  cut('M99 -115 L115 -99',6,true)
  ctx.restore()
 }
 circle(55,15,'#111');circle(41,8,'#ff0000')
 cut('M0 -32 L17 0 L0 32 L-17 0 Z',9,true)

 // Erosion and mineral deposits use a private stream so the forest stays fixed.
 let state=910318
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 for(let i=0;i<33;i++){
  let x=(rand()<.5?1:-1)*494,y=rand()*1380-690,dx=-Math.sign(x),dy=rand()*1.6-.8
  ctx.beginPath();ctx.moveTo(x,y)
  for(let j=0;j<4+rand()*14;j++){
   x+=dx*(rand()*34-4);y+=dy*23+rand()*33-16;ctx.lineTo(x,y)
  }
  ctx.lineWidth=rand()*3+.7;ctx.strokeStyle='#343434';ctx.stroke()
 }
 const cuts=ctx.getImageData(0,0,W,H).data
 const color=canvas(),emission=canvas(),height=canvas()
 const layer=c=>c.getContext('2d').createImageData(W,H)
 const albedo=layer(color),light=layer(emission),depth=layer(height)
 const quarry=stoneMaps[1].image.getContext('2d').getImageData(0,0,613,613).data
 const relief=new Float32Array(W*H)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i,p=k*4,x=i-512,y=j-768
  const g=quarry[((j%613)*613+i%613)*4+1],salt=quarry[(((j>>1)%613)*613+(i>>1))*4]
  const wear=(g-85)*.38+(salt-90)*.33+(rand()-.5)*18
  const lip=min(abs(x),512-abs(x),768-abs(y))
  const bevel=clamp(1-lip/14),mark=cuts[p+1],fire=max(0,cuts[p]-mark)/255
  const d=mark/255
  const stain=5*sin(i*.13+sin(j*.018))+6*sin(.038*i+.6*sin(.013*j))+5*cos(.071*i)
  const base=(103+wear+stain)*(.23+1.25*d)*(1-.64*bevel)
  const heat=fire*(.77+clamp(wear/48)*.23+.13*sin(1.12*x+.02*y))
  const h=d*.044-bevel*.029+wear*.000095
  relief[k]=h
  albedo.data.set([base*.92+heat*86,base+heat*46,base*.96+heat*7,255],p)
  light.data.set([heat*255,heat*199,heat*96,255],p)
  const b=128+1700*(h-.022)+wear*1.16
  depth.data.set([b,b,b,255],p)
 }
 function map(cv,data,raw=false){
  cv.getContext('2d').putImageData(data,0,0)
  const m=new T.CanvasTexture(cv);if(!raw)m.colorSpace=T.SRGBColorSpace
  m.anisotropy=8;return m
 }
 const face=std(0xffffff,{map:map(color,albedo),bumpMap:map(height,depth,true),bumpScale:.009,
  emissive:0xffe5bd,emissiveMap:map(emission,light),emissiveIntensity:1.28,roughness:.73})
 const bed=std(0x13222a,{map:stoneMaps[1]})
 const backing=mesh(new T.BoxGeometry(.19,3.18,2.15),bed,relic,'Recess behind the seal')
 backing.position.set(-.808,1.31,2.4)
 for(const side of [-1,1]){
  const geo=new T.PlaneGeometry(.893,2.7,128,384)
  const p=geo.attributes.position,uv=geo.attributes.uv
  for(let k=0;k<p.count;k++){
   const u=(uv.getX(k)+(side>0?1:0))*.5,v=uv.getY(k)
   const x=min(W-1,Math.round(u*W)),y=min(H-1,Math.round((1-v)*H))
   uv.setXY(k,u,v)
   p.setZ(k,relief[y*W+x])
  }
  geo.computeVertexNormals()
  const door=mesh(geo,face,relic,side>0?'East • solar inscription':'West • solar inscription')
  door.rotation.y=pi/2;door.position.set(-.681,1.233,2.4-side*.454)
  door.userData.side=side
  door.castShadow=door.receiveShadow=true
 }
}

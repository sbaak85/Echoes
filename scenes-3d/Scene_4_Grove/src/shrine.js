// The original floor survives in the shallows. The inlay shares its stone
// grain with the walls, but has its own continuous, non-repeating key pattern.
function buildShrine(){
 const X=-10,Z=1,bed=-.21,ornament=5.4
 const court=group('Drowned court',ruins,X,0,Z)
 const floorTile=stoneMaps[0].image,jade=stoneMaps[3].image
 const plate=document.createElement('canvas'),ctx=plate.getContext('2d')
 plate.width=plate.height=1024
 ctx.fillStyle='#114a49';ctx.fillRect(0,0,1024,1024)
 ctx.globalCompositeOperation='overlay'
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)ctx.drawImage(jade,i*512,j*512,512,512)
 ctx.globalCompositeOperation='source-over'
 ctx.translate(512,512)
 const band=(h,w)=>{
  ctx.lineWidth=w;ctx.strokeRect(-h,-h,2*h,2*h)
 }
 // Set the inner frame back from the mitres so adjacent keys cannot overlap.
 function frieze(h,n,w){
  const step=2*h/(5*n+10),inset=step*5
  ctx.save()
  for(let j=0;j<4;j++){
   ctx.lineWidth=w
   ctx.beginPath();ctx.moveTo(-h,-h)
   for(let i=0;i<n;i++){
    const a=-h+inset+i*5*step
    for(const [u,v] of [[4,0],[4,3],[2,3],[2,2],[3,2],[3,1],[1,1],[1,4],[5,4],[5,0]]){
     ctx.lineTo(a+u*step,-h+v*step)
    }
   }
   ctx.lineTo(h,-h);ctx.stroke()
   ctx.strokeRect(-h,-h,step*4,step*4)
   ctx.strokeRect(-h+1.57*step,-h+1.57*step,.86*step,.86*step)
   ctx.rotate(pi/2)
  }
  ctx.restore()
 }
 ctx.strokeStyle='#d4aa5b'
 band(505,9);band(408,7);band(392,11)
 frieze(480,12,8)
 ctx.strokeStyle='#ffdc82'
 frieze(370,6,11)
 band(278,11);band(228,8);band(209,20);band(152,13)
 for(let j=0;j<4;j++){
  for(let k=-5;k<=5;k++){
   ctx.fillStyle=k%2===0?'#e0ba76':'#469381'
   ctx.fillRect(k*44-14,-263,28,23)
  }
  ctx.rotate(pi/2)
 }
 ctx.globalCompositeOperation='multiply'
 ctx.globalAlpha=.42;ctx.drawImage(floorTile,-512,-512,1024,1024)
 ctx.globalCompositeOperation='overlay'
 ctx.globalAlpha=.56;ctx.drawImage(floorTile,-512,-512,1024,1024)
 ctx.globalCompositeOperation='source-over'
 for(let i=0;i<16000;i++){
  ctx.fillStyle=i%4?'#122f35':'#fff4b8'
  ctx.globalAlpha=r(.05,.68)
  ctx.fillRect(r(-512,512),r(-512,512),r(.3,3.1),r(.3,3.1))
 }
 for(let i=0;i<2;i++){
  for(let j=-432;j<=432;j+=72){
   ctx.globalAlpha=.52;ctx.fillStyle='#122424';ctx.fillRect(-512,j,1024,2.1)
   ctx.globalAlpha=.2;ctx.fillStyle='#d2c898';ctx.fillRect(-512,j+2,1024,1)
  }
  ctx.rotate(pi/2)
 }
 const tiles=new T.CanvasTexture(plate)
 tiles.colorSpace=T.SRGBColorSpace;tiles.anisotropy=8
 const mosaic=std(0xffffff,{map:tiles,bumpMap:tiles,bumpScale:.016,roughness:.65})
 mosaic.onBeforeCompile=s=>{
  s.uniforms.shrineTime=time
  s.fragmentShader='uniform float shrineTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 q=(vMapUv-.5)*45.;
   float t=shrineTime*.54;
   vec2 edge=q+.44*sin(q.yx*.73+t)+.53*cos(q*.49-t);
   float web=pow(max(0.,1.-abs(cos(edge.x)+sin(edge.y+.26*t))),7.);
   float rays=.5+.5*sin(.49*q.x+.72*q.y+.34*t+.41*sin(q.x*.53-t));
   vec3 tile=diffuseColor.rgb;
   vec3 stone=tile*.81+min(tile*.74, outgoingLight*.45);
   outgoingLight=stone*vec3(.81,1.1,1.)+vec3(.0,.09,.096);
   outgoingLight+=vec3(.06,.18,.12)*web*(.22+.75*rays)+vec3(.01,.057,.031)*rays;
   #include <opaque_fragment>`)
 }
 const glyph=mesh(new T.PlaneGeometry(ornament,ornament).rotateX(-pi/2),mosaic,court,'Drowned mosaic')
 glyph.position.y=bed+.004
 glyph.castShadow=false
 glyph.userData.keepSeparate=true
 slab(X,Z,8.08,8.08,bed-.08,1.1,3,.01,.65)
 for(let i=0;i<10;i++)for(let j=0;j<10;j++){
  const a=i*.8-3.6,b=j*.8-3.6
  if(abs(a)<2.6&&abs(b)<2.6)continue
  slab(X+a,Z+b,.804,.804,bed-r(.004,.022),.16,3,.042,r(.7,1.25),3)
 }

 // Shallow relief trim, turquoise recesses and gilded facets in one draw.
 const metal=new Batch(std(0xffffff,{roughness:.34,metalness:.36,side:T.DoubleSide,vertexColors:true}),court,'Spirit filigree')
 function banded(x,z,y,width,height,color,lip=0){
  const h=width/2,c=new C(color)
  for(let i=0;i<4;i++){
   const u=cos(i*pi/2),v=sin(i*pi/2)
   const p=(a,b,k)=>metal.v([x+(h+k*lip)*(a*u-v),y+k*height,z+(h+k*lip)*(a*v+u)],[a,k],c.clone().multiplyScalar(b))
   metal.quad(p(-1,.46,0),p(1,.46,0),p(1,1.62,1),p(-1,1.62,1))
  }
 }
 const gilt=0xeebe68
 for(const [u,v,top] of [[-3,3,1.13],[-3,-3,.7],[3,-3,.94],[3,3,.5]]){
  const x=X+u,z=Z+v
  slab(x,z,.71,.71,-.052,.23,3,.084,1)
  stone(x,z,.546,.546,.075,.16,1.02)
  stone(x,z,.476,.476,top-.074,top-.14,1.14)
  banded(u,v,top-.139,.481,.034,gilt,.02)
  stone(x,z,.56,.56,top,.086,1.37)
  stone(x,z,.4,.4,top+.042,.052,.96)
  if(v>0)patch(x-.12,top+.04,z-.1,.119)
 }
 // The island's last step sits just proud of the water.
 slab(X,Z,1.52,1.52,-.052,.19,3,.056,1.21,3)
 stone(X,Z,1.27,1.27,.072,.132,1.31)
 slab(X,Z,1.07,1.07,.22,.16,3,.06,1.26,3)
 banded(0,0,.096,1.079,.034,gilt,.008)
 banded(0,0,.188,1.076,.045,gilt,.056)
 stone(X,Z,1.18,1.18,.309,.093,1.38)
 slab(X,Z,.96,.96,.361,.066,3,.053,1.42,3)
 banded(0,0,.338,.976,.028,gilt,-.032)
 for(let i=0;i<4;i++){
  const a=pi*.5*i
  const corner=(x,z)=>metal.v([cos(a)*x-sin(a)*z,.368,sin(a)*x+cos(a)*z],[x,z],new C(gilt))
  metal.quad(corner(-.431,.431),corner(.431,.431),corner(.396,.396),corner(-.396,.396))
 }
 metal.flush(false)

 // The luminous core and its twisting strands are sampled inside a spherical
 // volume. Work in view space for the ray and object space for the filaments.
 const fx=group('Spirit',court)
 fx.userData.keepSeparate=true
 const material=std(0x0da4e8,{emissive:0x09ceff,roughness:.16,transparent:true})
 material.onBeforeCompile=s=>{
  s.uniforms.spiritTime=time
  s.fragmentShader='uniform float spiritTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float t=spiritTime;
   vec3 n=normalize(normal);
   float z=max(0.,n.z);
   float pulse=.5+.5*sin(t*1.57);
   vec3 body=mix(vec3(.0,.009,.16),vec3(.0,.28,.82),.53-.43*n.y);
   float flame=0.;
   for(int j=0;j<9;j++){
     vec3 p=vec3(n.xy,z*(float(j)-4.)*.22)*mat3(viewMatrix);
     float a=t*.73+p.y*3.+p.z*.78;
     p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
     p.x+=.23*sin(p.y*6.+t*1.47)+.08*sin(p.z*9.-t);
     p.z+=.23*cos(p.y*4.-t*.98)+.05*sin(p.x*12.+t);
     float d=length(p.xz);
     float w=abs(d-.32-.073*sin(a*4.+p.z*7.-t));
     flame+=exp(-36.*w)*(.47+.53*cos(p.x*7.+p.z*5.+t));
   }
   float radius=length(n.xy);
   float warmth=exp(-radius*radius*(7.-pulse));
   float core=exp(-radius*radius*35.);
   float rim=pow(1.-z,2.5);
   float spec=pow(max(0.,dot(n,normalize(vec3(-.42,.56,.72)))),82.);
   vec3 azure=body+vec3(.16,.87,.9)*flame*z;
   azure+=vec3(.0,.96,1.)*warmth+vec3(.93,1.,1.)*core;
   azure+=vec3(.16,.99,1.)*(rim*2.+.37*exp(-100.*(z-.35)*(z-.35)))+vec3(1.)*spec;
   outgoingLight=azure;
   diffuseColor.a=clamp(.76+.48*(warmth+rim)+.1*flame+.056*pulse,.73,1.);
   #include <opaque_fragment>`)
 }
 const orb=mesh(new T.SphereGeometry(.43,56,36),material,fx,'Spirit orb')
 orb.castShadow=orb.receiveShadow=false
 orb.renderOrder=3
 const light=lamp(fx,0,1.17,0,0x16dfff,3.4,3.8)
 const halos=[glow(X,1.6,Z,3.8,0x057aff,.41),glow(X,1.6,Z,1.86,0x17efff,.64),glow(X,.4,Z,1.72,0x17cdff,.6,.27)]
 const motes=new T.BufferGeometry(),dust=[]
 // Several tiny, tapered wakes travel with each brighter mote.
 for(let j=0;j<46;j++){
  const head=r(0,tau),height=r(-1,1),speed=r(.38,1.14),radius=r(.64,1.44)
  const count=j<4?26:1
  for(let i=0;i<count;i++)dust.push([head-.011*i,height,speed,radius,1-i/count,count>1])
 }
 const spark=new T.PointsMaterial({color:0xffffff,vertexColors:true,size:.103,map:soft,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 const position=new T.BufferAttribute(new Float32Array(dust.length*3),3).setUsage(T.DynamicDrawUsage)
 const color=new T.BufferAttribute(new Float32Array(dust.length*3),3).setUsage(T.DynamicDrawUsage)
 motes.setAttribute('position',position);motes.setAttribute('color',color)
 const sparks=new T.Points(motes,spark)
 sparks.name='Spirit wakes'
 sparks.frustumCulled=false
 sparks.renderOrder=6
 fx.add(sparks)
 function breathe(t){
  const beat=sin(1.57*t)
  const y=1.66+beat*.112+.031*sin(.81*t)
  orb.position.set(.034*sin(t*.95),y,.028*cos(t*1.09))
  orb.scale.setScalar(1+.023*beat)
  light.position.copy(orb.position);light.position.y-=.28
  light.intensity=3.42+.43*beat
  for(let i=0;i<2;i++)halos[i].position.set(X+orb.position.x,y,Z+orb.position.z)
  halos[0].material.opacity=.5+.09*beat
  halos[1].material.opacity=.72+.12*beat
  halos[2].material.opacity=.54+.09*beat
  spark.size=.123*camera.zoom*renderer.getPixelRatio()*innerHeight/(camera.top-camera.bottom)
  for(let i=0;i<dust.length;i++){
   const [phase,h,s,d,taper,trail]=dust[i],a=phase+t*s
   const l=(trail ? .85 : .52+.46*sin(3.6*a+.71*phase))*taper
   position.setXYZ(i,d*cos(a),y+h+.22*sin(a*2.),d*sin(a))
   color.setXYZ(i,l*.39,l*1.22,l*1.76)
  }
  position.needsUpdate=color.needsUpdate=true
 }
 breathe(0)
 onFrame.push(breathe)
}

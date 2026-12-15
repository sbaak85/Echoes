// Starfruit • all pivots and their saved ids remain in the camp frame.
const tree=prop('Starfruit','外星果樹',-5.07,3.27)
{
 // Reserve the previous tree's random stream so no unrelated rock, ember
 // or foliage sample moves. All new details have their own repeatable seed.
 const priorSamples=6500*5+68*3+8*2+13*2+125*2+4150*4+19*4
 for(let j=0;j<priorSamples;j++)r()
 const resumeScene=seed;seed=603191
 const plant=group('Starfruit • living sculpture',tree)
 plant.rotation.y=pi/4
 const data=/*HEARTWOOD_DATA*/
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const P=Float32Array.from(new Int16Array(bytes(data.p).buffer),n=>n/8192)
 const grain=bytes(data.g),fibre=new Int16Array(bytes(data.bark).buffer)
 let acc=0
 const I=Uint32Array.from(new Int16Array(bytes(data.i).buffer),n=>acc+=n)
 const woodGeo=new T.BufferGeometry()
 woodGeo.setAttribute('position',new T.BufferAttribute(P,3))
 woodGeo.setIndex(new T.BufferAttribute(I,1))
 woodGeo.computeVertexNormals()
 const dyes=[],coords=[],normal=woodGeo.attributes.normal
 const smooth=t=>(t=clamp(t),t*t*(3-2*t))
 for(let i=0;i<grain.length;i++){
  const u=P[3*i],y=P[3*i+1],v=P[3*i+2],g=grain[i]/255
  const rib=smooth((g-.18)*1.32)
  const c=new C(0x101121).lerp(new C(0x795542),rib).lerp(new C(0x273553),.34+.114*sin(y*2.5+v))
  const m=smooth((.189-y)*6.35)*smooth((hypot(u,v)-.21)*2.1)*(.68+.32*sin(17*u+7*v))
  c.lerp(new C(0x928337),m)
  c.multiplyScalar((.43+.84*rib+.43*max(0,normal.getY(i)))*(.21+.79*smooth(y*9+.1)))
  dyes.push(...c.toArray())
  const a=fibre[i*2]/32768,b=fibre[i*2+1]/32768
  coords.push(.5+1.57*a-.49*b+.17*sin(9*b+3*a),.54+.36*y-.18*u+.09*v)
 }
 woodGeo.setAttribute('color',new T.Float32BufferAttribute(dyes,3))
 woodGeo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
 const barkGrain=ct(512,1024,(c,w,h)=>{
  c.fillStyle='#ceced9';c.fillRect(0,0,w,h)
  for(let i=0;i<3700;i++){
   const x=r(-52,w+46),v=r(-190,h+25),len=r(36,273),a=r(.05,.37)
   c.strokeStyle=i%3?'rgba(53,30,37,'+a+')':'rgba(255,233,182,.57)'
   c.lineWidth=r(.44,3.9);c.beginPath()
   for(let k=0;k<11;k++){
    const y=v+len*k*.1,dx=14*sin(x*.013+y*.011)+7*cos(y*.023+x*.039)+3*sin(x*.083-y*.052)
    c.lineTo(x+dx,y)
   }
   c.stroke()
  }
 })
 barkGrain.wrapS=barkGrain.wrapT=T.MirroredRepeatWrapping
 const liveBark=std(0xfff9ff,{vertexColors:true,map:barkGrain,bumpMap:barkGrain,bumpScale:.014,roughness:.36,metalness:.14,envMapIntensity:.48})
 liveBark.customProgramCacheKey=()=>'sapwood'
 liveBark.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 heartP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nheartP=position;')
  s.fragmentShader='varying vec3 heartP;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float edge=pow(1.-abs(normal.z),3.7);
    float root=smoothstep(-.01,.23,heartP.y);
    float raised=smoothstep(.018,.146,vColor.r);
    float knot=sin(heartP.y*3.7-3.*heartP.x+heartP.z);
    vec3 source=texture2D(map,vMapUv).rgb;
    float twist=pow(max(0.,dot(normal,normalize(vec3(-.71,.57,.44)))),9.);
    float sky=pow(max(0.,dot(normal,normalize(vec3(.66,.34,.67)))),18.);
    float relief=clamp(.13+raised+source.r*.55,0.,1.1);
    outgoingLight=outgoingLight*vec3(.71,.76,.89)*(.16+.91*root)+diffuseColor.rgb*vec3(.27,.32,.48)*root;
    outgoingLight+=edge*mix(vec3(.11,.074,.042),vec3(.015,.135,.224),smoothstep(-.4,.65,knot))*root;
    outgoingLight+=(vec3(.27,.19,.151)*twist+vec3(.025,.077,.141)*sky)*root*relief;
    outgoingLight+=vec3(.005,.045,.085)*smoothstep(1.24,2.26,heartP.y)*(.63+.62*normal.y)*(.33+.72*raised);
    #include <opaque_fragment>`)
 }
 mesh(woodGeo,liveBark,plant,'Cambium • roots, bole & flowering spurs')
 // A soft contact map is projected from the actual footprint of the flared base.
 // Store ambient occlusion around each toe in the island shader, so no floating
 // transparent quad can extend into the abyss when the tree is replanted.
 const footprint=ct(512,512,(ctx,w,h)=>{
  ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
  const patch=document.createElement('canvas');patch.width=w;patch.height=h
  let p=patch.getContext('2d')
  p.fillStyle='white';p.beginPath()
  for(let j=0;j<P.length;j+=3){
   if(P[j+1]>.13)continue
   const x=256+P[j]*151,z=256+P[j+2]*151
   p.rect(x-2,z-2,5,5)
  }
  p.fill('nonzero')
  for(let [radius,al] of [[22,.60],[7,.68],[2,.81]]){
   ctx.filter='blur('+radius+'px)';ctx.globalAlpha=al;ctx.drawImage(patch,0,0)
  }
 })
 footprint.colorSpace=T.NoColorSpace
 const soil=lawn.onBeforeCompile
 lawn.customProgramCacheKey=()=>'starfruit-loam'
 lawn.onBeforeCompile=s=>{
  soil(s)
  s.uniforms.rootLocation={value:tree.position}
  s.uniforms.rootScale={value:tree.scale}
  s.uniforms.rootTurn={get value(){return tree.rotation.y+plant.rotation.y}}
  s.uniforms.rootFoot={value:footprint}
  s.uniforms.lichen={value:stoneMaps[2]}
  s.fragmentShader='uniform vec3 rootLocation;uniform vec3 rootScale;uniform float rootTurn;uniform sampler2D rootFoot;uniform sampler2D lichen;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 delta=(posW.xz-rootLocation.xz)/rootScale.xz;
   vec2 q=cos(rootTurn)*delta+sin(rootTurn)*vec2(-delta.y,delta.x);
   vec3 turf=texture2D(lichen,posW.xz*.55).rgb;
   float width=length(q)+.061*sin(14.*q.x+3.*q.y)-turf.g*.7;
   float foot=texture2D(rootFoot,vec2(.5)+vec2(q.x,-q.y)*.29492).r*(1.-smoothstep(1.35,1.68,length(q)));
   float mixIn=1.-smoothstep(.77,1.49,width);
   vec3 soil=mix(vec3(.039,.018,.011)+turf*.09,turf*vec3(.51,.41,.09)+vec3(.028,.021,.01),smoothstep(.76,1.38,width));
   diffuseColor.rgb=mix(diffuseColor.rgb,soil,.94*mixIn)*(1.-.91*foot);`)
 }
 // Lichen grows between the irregular toes, leaving the flare visible.
 const cover=new Batch(commonShader(std(0xffffff,{map:leafMaps[2],side:T.DoubleSide,alphaTest:.51,vertexColors:true}),true),plant,'Fernlets')
 const litter=new Batch(std(0xffffff,{vertexColors:true,roughness:.97,side:T.DoubleSide}),plant,'Ochre and moss')
 const grit=new T.IcosahedronGeometry(1,0).attributes.position
 const resumeLeaves=seed
 for(let i=0;i<46;i++){
  let a=2.4*i,d=r(.71,1.19),x=d*cos(a),z=d*sin(a),sz=r(.12,.199)
  for(let j=0;j<9;j++){
   let v=x+r(-sz,sz),w=z+r(-sz,sz),h=r(.009,.047),k=r(.6,1.6)
   let base=pick([0x707229,0x969942,0x66702a,0x575c23,0x614a35,0xbb9939])
   for(let b=0;b<grit.count;b++){
    const m=grit.getY(b),id=litter.v([v+grit.getX(b)*h*k,h*(.19+.78*m),w+grit.getZ(b)*h],[0,0],new C(base).multiplyScalar(.74+m*.53))
    if(b%3===2)litter.tri(id-2,id-1,id)
   }
  }
  if(i%3===2||i%5===0)continue
  for(let j=0;j<8;j++){
   let phi=j*2.4+i,l=sz*r(.6,1.36),c=new C(pick([0xf9ef88,0xd2ea91,0x8bd97e,0xf6db53]))
   for(let t=0;t<6;t++)for(let b of [-1,1]){
    const q=t*.2,w=l*b*.23,h=l*(.56*sin(2.42*q)+.19*q)
    const p=cover.v([x+l*q*cos(phi)-w*sin(phi),h+.013,z+l*q*sin(phi)+w*cos(phi)],[(b+1)*.5,q],c.clone().multiplyScalar(.4+q),.019*q)
    if(t>0&&b===1)cover.quad(p-3,p-1,p,p-2)
   }
  }
 }
 // Moss follows upward-facing root surfaces, with smaller leaflets at
 // bark/soil seams. Both the moss and the litter travel with the tree.
 const moss=new Batch(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),plant,'Velvet moss')
 for(let i=0;i<grain.length;i++){
  const x=P[3*i],y=P[3*i+1],z=P[3*i+2]
  if(y<.006||y>.16||normal.getY(i)<.29||hypot(x,z)<.43)continue
  if(.5*sin(17*x+6*z)+.35*cos(23*z-9*x)+.23*sin(61*x+73*z)<r(-.14,1.12)+y*3.5)continue
  const hue=new C(pick([0x8f9535,0xc5c448,0xb3ad33,0x638532,0x52742c,0xe5c842]))
  const d=r(.006,.021)
  for(let j=0;j<grit.count;j++){
   let v=grit.getY(j)
   let id=moss.v([x+d*grit.getX(j),y+d*(.39+.69*v),z+d*grit.getZ(j)],[0,0],hue.clone().multiplyScalar(.86+.64*v))
   if(j%3===2)moss.tri(id-2,id-1,id)
  }
 }
 moss.flush(false)
 cover.flush(true,true);litter.flush(false)
 seed=resumeLeaves
 // Curved, waxy blades. The centre vein is a cubic space curve, with local
 // cupping, asymmetric rolls and elongated recurved tips along its tangent.
 const venation=ct(768,1024,(c,w,h)=>{
  let g=c.createLinearGradient(0,h,0,0)
  for(let [k,b] of [[0,'#072436'],[.18,'#064346'],[.43,'#087567'],[.66,'#119f88'],[.89,'#40c4a7'],[.972,'#8de3be'],[1,'#f8ffda']])g.addColorStop(k,b)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const rib=(f,y,side)=>[w*(.5+side*.505*f),y-h*(.42*f-.146*f*f+.034*sin(pi*f))*Math.min(1,.56+y/h)]
  for(let side of [1,-1]){
   for(let j=-9;j<82;j++){
    let y=j*17+r(-3,3),main=j%5===0
    const stroke=(off,thick,col,start=0,end=1)=>{
     c.strokeStyle=col;c.lineWidth=thick;c.beginPath()
     for(let t=0;t<=22;t++){
      let f=start+(end-start)*t/22,[x,z]=rib(f,y,side)
      c.lineTo(x,z+off+1.8*sin(t*.42+j))
     }
     c.stroke()
    }
    if(main){stroke(5,8,'#003c4129');stroke(0,2.6,'#ddffbc80');stroke(-2,.9,'#f2ffdd72')}
    else stroke(0,r(.6,1.7),'#bcffcc38',r(0,.23))
    for(let k=0;k<6;k++){
     const [x,z]=rib(r(.15,.87),y,side)
     c.strokeStyle='#99ffb929';c.lineWidth=.88;c.beginPath();c.moveTo(x,z)
     c.quadraticCurveTo(x+19*side,z-7,x+49*side,z-53);c.stroke()
    }
   }
  }
  for(let i=0;i<15700;i++){
   c.fillStyle=pick(['#dcffe825','#eeffcd29','#081e3629','#06302c36'])
   let x=r(0,w),y=r(0,h),s=r(.38,2.1)
   c.beginPath();c.ellipse(x,y,s*.56,s*1.96,x<w/2?-.84:.84,0,tau);c.fill()
  }
  let spine=c.createLinearGradient(0,0,w,0)
  for(let [k,b] of [[0,'#fffee9'],[.008,'#d1ffd8db'],[.041,'#68dfae40'],[.17,'#c3ffb811'],[.41,'#002c3b22'],[.49,'#0c35477d'],[.495,'#7ddd9077'],[.499,'#f2ffd9d8'],[.504,'#a7eeadb9'],[.514,'#023b4778'],[.62,'#0d2d3947'],[.87,'#3bebba09'],[.976,'#92ffe863'],[.993,'#f7ffeecb'],[1,'#fffdea']])spine.addColorStop(k,b)
  c.fillStyle=spine;c.fillRect(0,0,w,h)
 })
 const jade=std(0xf8fffe,{side:T.DoubleSide,map:venation,vertexColors:true,roughness:.31,metalness:.05,envMapIntensity:.32,transparent:true,opacity:.955,emissive:0x1a7972,emissiveMap:venation,bumpMap:venation,bumpScale:.0023})
 jade.forceSinglePass=true
 jade.customProgramCacheKey=()=>'starfruit-lamina'
 jade.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 st=vMapUv; float t=st.y;
   float mid=abs(st.x-.5)*2.;
   vec3 N=normal;
   vec3 back=normalize(mat3(viewMatrix)*vec3(-.33,.81,.46));
   float lightThrough=pow(max(0.,-dot(N,back)),1.3);
   float thin=smoothstep(.05,.98,t)*(.43+.57*mid);
   float fres=pow(1.-clamp(abs(N.z),0.,1.),2.6);
   float rimlight=smoothstep(.922,1.,mid)*(.18+.82*t);
   float polish=pow(max(dot(N,normalize(vec3(-.39,.29,.89))),0.),56.);
   vec3 sap=texture2D(map,st).rgb;
   vec3 sunlit=sap*(vec3(.38,.73,.63)+vec3(.65,1.17,.72)*lightThrough);
   outgoingLight=mix(outgoingLight,sunlit,.23+.48*thin);
   outgoingLight+=sap*vec3(.19,.45,.4)*thin+vec3(.19,.35,.31)*fres*thin;
   outgoingLight+=vec3(.69,.97,.84)*rimlight+vec3(.96,.98,.83)*polish*(.21+.74*thin);
   outgoingLight+=vec3(.25,.59,.39)*smoothstep(.955,1.,t);
   diffuseColor.a=clamp(.995-.12*thin-.044*lightThrough+.13*rimlight,.822,1.);
   #include <opaque_fragment>`)
 }
 const iceVein=std(0xe0ffde,{emissive:0x79e5d1,emissiveIntensity:1.1,roughness:.23})
 const midrib=std(0x93d69c,{emissive:0x326950,roughness:.29})
 const leafDew=std(0xcdfaf7,{metalness:.33,roughness:.11,emissive:0x355f67})
 const dewshine=flat(0xfffbe4)
 const lengthWind=[]
 function leaf(base,a,b,end,w,roll,fold,skew,shade,notch=0){
  const pivot=group('Leaf '+(lengthWind.length+1),plant,...base)
  pivot.userData.pivot=true
  const R=vec(...base),rel=p=>vec(...p).sub(R)
  const line=new T.CubicBezierCurve3(vec(0,0,0),rel(a),rel(b),rel(end))
  const radial=rel(end);radial.y=0;radial.normalize()
  const axis=vec(-radial.z,0,radial.x),wide=w>.25
  const rows=wide?42:28,cols=wide?16:10
  const pos=[],uv=[],idx=[],colors=[],ridges=[[],[],[]],out=[]
  const phi=r(-1,1),color=new C(shade)
  const k1=floor(rows*(.714+.093*phi)),k2=floor(rows*(.497-.071*phi))
  for(let i=0;i<=rows;i++){
   const t=i/rows,p=line.getPoint(t),tangent=line.getTangent(t)
   let cross=axis.clone().addScaledVector(tangent,-axis.dot(tangent)).normalize()
   let n=cross.clone().cross(tangent).normalize()
   const angle=roll*sin(t*2.36)+(.29*phi-.15)*t*t+.072*sin(t*t*7.5)
   cross.applyAxisAngle(tangent,angle);n.applyAxisAngle(tangent,angle)
   const spread=w*pow(max(.00012,sin(pi*t)),.625)*(.426+.995*t)
   for(let j=0;j<=cols;j++){
    const f=2*j/cols-1,F=abs(f),edge=F*F
    let cut=0
    if(notch&&(f*notch>0&&i===k1||f*notch<0&&i===k2&&abs(notch)===2))cut=.42*edge*edge
    const side=spread*f*(1+skew*f*sin(3.4*t)+.031*sin(t*11+phi*f)-cut)
    const cup=spread*((fold*edge-.162*F)*(1.03-.39*t)+.061*sin(12*t+f+phi)*edge+.014*cos(f*t*43)*F)
    const v=p.clone().addScaledVector(cross,side).addScaledVector(n,cup).addScaledVector(tangent,spread*edge*(.235-.29*t+cut*.23))
    const id=pos.length/3
    pos.push(...v.toArray());uv.push(j/cols,t)
    colors.push(...color.clone().multiplyScalar((.43+.63*smooth(t*1.7))*(.97+.12*f+.11*cos(f*5))).toArray())
    if(i&&j)idx.push(id-cols-2,id-cols-1,id,id-cols-2,id,id-1)
    if(j===0||j===cols||j===cols/2)ridges[2*j/cols].push(v)
    if(wide&&i>17&&i<33&&j>2&&j<cols-2&&r()<.015)out.push([v,n,r(.006,.019)])
   }
  }
  const sheet=skin(pivot,jade,pos,uv,idx,'Translucent lamina')
  sheet.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  // Shape the margins to the actual cuts rather than interpolating across them.
  for(let j=0;j<3;j++){
   const path=new T.CurvePath(),points=ridges[j]
   for(let i=1;i<points.length;i++)path.add(new T.LineCurve3(points[i-1],points[i]))
   const o=mesh(new T.TubeGeometry(path,rows*2,w*(j===1?.018:.012),5,false),j===1?midrib:iceVein,pivot,'Silk margin')
   o.castShadow=false
  }
  for(let [v,n,d] of out.slice(0,3)){
   let c=v.clone().addScaledVector(n,d*.26)
   const bead=ball(pivot,leafDew,...c.toArray(),d,d*.87,d)
   bead.castShadow=false
   ball(pivot,dewshine,...c.addScaledVector(n,d*.79).toArray(),d*.38).castShadow=false
  }
  weld(pivot)
  lengthWind.push([pivot,phi,w,radial])
 }
 // A central rosette of arching scimitars and two lower fruiting fans.
 const hub=[-.071,2.619,-.115]
 // Rear blades: compact upright fans, curled at the tip
 leaf(hub,[-.1,3.13,-.2],[-.19,3.79,-.43],[-.73,3.46,-.59],.389,.19,.39,-.23,0x98f7cf,1)
 leaf(hub,[.08,3.32,-.31],[.39,3.62,-.64],[.5,3.29,-.79],.267,-.38,.44,.15,0xbdf9d4)
 leaf(hub,[-.61,3.11,-.37],[-1.16,3.21,-.88],[-1.23,2.734,-.863],.404,.516,.289,.11,0xaed5cb,-2)
 leaf(hub,[.22,3.096,-.36],[1.19,3.293,-.746],[1.229,2.589,-.843],.453,-.196,.26,-.08,0xa9f7df,2)
 leaf(hub,[.07,2.848,-.645],[.13,2.857,-1.33],[-.24,2.271,-1.465],.341,.28,.329,-.16,0x80d0cf)
 // The two longest blades curl down on either side of the high berries.
 leaf([-.47,2.085,.073],[-.985,3.039,.021],[-1.817,2.99,.212],[-1.695,2.096,.372],.434,.245,.292,.113,0xb4fde4,1)
 leaf([.33,2.101,.09],[.832,3.037,-.098],[1.767,2.976,.032],[1.61,2.284,.353],.385,-.381,.354,-.05,0x96d9f2)
 leaf(hub,[-.579,3.23,-.037],[-1.199,3.37,.174],[-1.412,2.867,.042],.386,-.33,.238,-.13,0xc4ffdf,2)
 leaf(hub,[.32,3.403,-.051],[1.042,3.434,.227],[1.296,2.938,.136],.427,.34,.302,.15,0xe7ffe0,-2)
 leaf(hub,[-.263,3.195,.035],[-.616,3.799,-.036],[-.867,3.469,.126],.289,.51,.35,-.1,0xcaffcb,1)
 leaf(hub,[.013,3.021,.025],[.2,3.443,.202],[.55,3.485,.186],.191,-.17,.357,0,0xabf9d7)
 // Foreground shelf arches over the fruit, never through the harvest targets.
 leaf(hub,[-.322,2.993,.053],[-.967,3.194,.576],[-1.234,2.753,.656],.288,-.208,.431,.18,0xc8fce1)
 leaf(hub,[.29,3.08,.17],[.954,3.336,.51],[1.29,2.748,.673],.299,.281,.277,-.11,0xc9fff1,-1)
 leaf(hub,[-.209,2.915,.283],[-.32,3.03,.812],[-.41,2.868,1.049],.247,.38,.43,.086,0x87eacb)
 leaf(hub,[.26,2.967,.191],[.701,3.01,.743],[.488,2.831,.966],.182,-.147,.404,-.19,0x81e4da)
 const tips=data.tips
 for(let [id,sign] of [[0,-1],[4,1]]){
  let [x,y,z]=tips[id],Q=tips[id],s=sign
  leaf(Q,[x+.23*s,y+.43,z+.058],[x+.596*s,y+.388,z+.073],[x+.668*s,y-.276,z+.214],.241,s*.365,.38,.17,0xa7ffe6)
  leaf(Q,[x-.009*s,y+.365,z-.036],[x+.243*s,y+.47,z-.315],[x+.465*s,y+.241,z-.504],.194,-s*.167,.319,-.192,0x9ddbeb)
  leaf(Q,[x-.031*s,y+.194,z-.073],[x-.16*s,y+.232,z-.26],[x-.291*s,y-.027,z-.356],.128,s*.41,.3,.15,0x82d9d3)
 }
 onFrame.push(t=>{
  for(let [blade,ph,w,rad] of lengthWind){
   const flutter=(.013+.025*w)*(sin(1.24*t+ph*2.3+rad.x)+.52*cos(2.17*t+ph))
   blade.rotation.set(-rad.z*flutter,.013*sin(t*1.01+ph),rad.x*flutter)
  }
 })
// The five pendants sway about their own stalks. Keep the gradient in the
 // material for standard GLB viewers, then add optical depth in the live scene.
 const juice=ct(1024,512,(ctx,w,h)=>{
  const wash=ctx.createLinearGradient(0,0,0,h)
  for(const [f,c] of [[0,'#092436'],[.16,'#061e41'],[.33,'#002f6c'],[.5,'#0163c6'],[.66,'#05adf2'],[.77,'#44f8fe'],[.87,'#adffff'],[1,'#defbff']])wash.addColorStop(f,c)
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h)
  for(let i=0;i<1500;i++){
   const x=r(0,w),y=r(60,h-50),l=r(5,66)
   ctx.strokeStyle=pick(['#0430800e','#cbfffc12','#7fffee0c'])
   ctx.lineWidth=r(.5,3.5);ctx.beginPath();ctx.moveTo(x,y)
   ctx.quadraticCurveTo(x+r(-5,5),y+l*.6,x+r(-4,4),y+l);ctx.stroke()
  }
  for(let i=0;i<4300;i++){
   const x=r(0,w),y=r(.23,.8)*h,k=r(.27,1.36)
   ctx.fillStyle=pick(['#ffffeb51','#e2fff74e','#002b593d'])
   ctx.beginPath();ctx.ellipse(x,y,k,k*1.2,0,0,tau);ctx.fill()
  }
  for(let i=0;i<135;i++){
   const x=r(0,w),y=r(.39,.732)*h,k=r(.64,2.88),a=r(-.5,.5)
   ctx.save();ctx.translate(x,y);ctx.rotate(a)
   ctx.shadowColor='#56f0fa';ctx.shadowBlur=k*3
   ctx.fillStyle='#0b518997';ctx.beginPath();ctx.ellipse(0,1.34,k*1.17,k*1.67,0,0,tau);ctx.fill()
   ctx.fillStyle=pick(['#ffe9a0','#dffffd','#bff9ff','#fffde2'])
   ctx.beginPath();ctx.ellipse(-.3,0,k*.86,k*1.41,0,0,tau);ctx.fill();ctx.restore()
  }
 })
 juice.wrapS=T.RepeatWrapping
 const nectar=std(0xc6faff,{map:juice,emissiveMap:juice,emissive:0xabcfff,emissiveIntensity:.86,roughness:.19,envMapIntensity:.62})
 nectar.customProgramCacheKey=()=>'starfruit-pulp'
 nectar.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 N=normalize(normal);
   float facing=clamp(N.z,0.,1.);
   float contour=1.-facing;
   float low=smoothstep(-.18,.96,-N.y);
   float rime=pow(contour,2.2);
   vec3 flesh=texture2D(map,vMapUv).rgb;
   vec3 juice=mix(flesh*vec3(.72,.61,.93),vec3(.011,.21,.95),low*.42);
   juice+=vec3(.006,.15,.26)*low+vec3(.012,.11,.46)*contour;
   juice=mix(juice,vec3(.236,1.01,1.51),smoothstep(.81,1.32,low+.64*contour)*low);
   juice+=rime*vec3(.47,.91,1.23)+pow(contour,5.)*vec3(.79,.79,.78);
   vec2 g=N.xy-vec2(-.51,.364);
   vec2 uvh=mat2(.79,-.61,.61,.79)*g;
   float lens=dot(uvh*vec2(4.2,8.),uvh*vec2(4.2,8.));
   float glint=.32*exp(-lens*.86)+1.94*exp(-lens*3.62);
   glint+=1.36*exp(-438.*dot(g-vec2(.203,-.076),g-vec2(.203,-.076)));
   glint+=.7*pow(max(0.,dot(N,normalize(vec3(.78,.15,.61)))),240.);
   float reflection=smoothstep(.72,.96,N.y)*.2;
   outgoingLight=.79*juice+.24*outgoingLight+vec3(1.05,1.,.95)*glint+vec3(.29,.74,1.)*reflection;
   outgoingLight+=vec3(.023,.105,.067)*pow(max(0.,dot(N,normalize(vec3(.15,-.41,.91)))),12.);
   #include <opaque_fragment>`)
 }
 const stalk=std(0x276449,{roughness:.49,metalness:.1})
 const calyx=std(0x43b58c,{side:T.DoubleSide,roughness:.36,emissive:0x072f35})
 for(const [id,[x,y,z]] of tips.entries()){
  const pivot=group('Fruit_0'+(id+1),plant,x,y,z)
  pivot.userData={pivot:true,fruit:id}
  const l=[.377,.445,.398,.448,.416][id],d=[.212,.199,.239,.221,.215][id]
  const h=d*[1.114,1.143,1.108,1.16,1.21][id],off=[-.037,-.04,.027,.052,.014][id],front=[.086,.157,.085,.162,.101][id]
  const geom=new T.SphereGeometry(1,60,44),p=geom.attributes.position
  for(let j=0;j<p.count;j++){
   const u=p.getX(j),v=p.getY(j),w=p.getZ(j),a=Math.atan2(w,u)
   const m=d*(1-.148*v-.05*v*v+.011*sin(5*a+id)*(1-v*v))
   p.setXYZ(j,u*m,h*(v-.046*pow(max(0,v),15)),w*m)
  }
  geom.computeVertexNormals()
  const berry=part(pivot,geom,nectar,off,-l,front,'Fruit flesh')
  berry.rotation.y=1.37*id
  const top=h-l
  tube(pivot,stalk,[[0,.012,0],[off*.37,.45*top,front*.37],[off,top+.028,front],[off,top-.034,front]],.016)
  for(let j=0;j<6;j++){
   const a=tau*j/6+id
   let ps=[],uv=[],ix=[]
   for(let k=0;k<=8;k++)for(let side of [-1,0,1]){
    const t=k/8,u=a+.39*side*pow(sin(t*pi),.7)+.13*t
    const dist=d*(.046+.53*t),v=ps.length/3
    ps.push(off+dist*cos(u),top+.023-.072*t*t-.012*t-.007*abs(side)*sin(t*pi),front+dist*sin(u))
    uv.push((side+1)*.5,t)
    if(k&&side!==-1)ix.push(v-4,v-3,v,v-4,v,v-1)
   }
   skin(pivot,calyx,ps,uv,ix,'Calyx')
  }
  for(let j=0;j<7;j++){
   const a=j*2.4+.23*id,v=r(-.47,.54),m=d*(1-.15*v-.052*v*v)*sqrt(1-v*v),q=r(.005,.012)
   let pos=vec(off+m*cos(a),-l+v*h,front+m*sin(a))
   ball(pivot,leafDew,...pos.toArray(),q,q*1.27,q).castShadow=false
   ball(pivot,dewshine,...pos.add(vec(q*.6*cos(a),q*.86,q*.6*sin(a))).toArray(),q*.48).castShadow=false
  }
  aura(pivot,off,-l-h*.36,front,.89,0x16caff,.185)
  weld(pivot)
  fruits.push(pivot)
  onFrame.push(t=>{
   pivot.rotation.set(.056*sin(t*1.7+id*.8),.024*sin(.83*t+id),.066*sin(1.32*t+id*1.84)+.025*cos(2.09*t+id))
  })
 }
 seed=resumeScene
}

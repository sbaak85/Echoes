// Sculpted woody hosts. Each transform also places leaf rosettes on the
// actual crotches and a ring of forest duff around the spreading root plate.
const woodData=/*WOOD*/
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const wood=new T.BufferGeometry(),pts=Float32Array.from(new Int16Array(bytes(woodData.p).buffer),n=>n/8192)
let last=0
wood.setAttribute('position',new T.BufferAttribute(pts,3))
wood.setIndex(new T.BufferAttribute(Uint32Array.from(new Int16Array(bytes(woodData.i).buffer),n=>last+=n),1))
wood.computeVertexNormals()
const grain=bytes(woodData.g),crossSection=new Int16Array(bytes(woodData.bark).buffer),tints=[],grainUV=[]
for(let i=0;i<grain.length;i++){
 const x=pts[3*i],y=pts[3*i+1],z=pts[3*i+2],u=crossSection[2*i]/32768,v=crossSection[2*i+1]/32768
 // Starfruit-matched palette: cool mauve-brown ribs over indigo furrows,
 // with olive moss only around the root flare.
 const sm=t=>(t=clamp(t),t*t*(3-2*t)),rib=sm((grain[i]/255-.18)*1.32)
 const co=new C(0x0e0f1e).lerp(new C(0x84593f),rib).lerp(new C(0x273553),.34+.114*sin(y*2.5+z))
 co.lerp(new C(0x6f6a2c),sm((.093-y)*9)*(.63+.3*cos(20*x-7*z)))
 co.multiplyScalar((.43+.84*rib+.43*max(0,wood.attributes.normal.getY(i)))*(.21+.79*sm(y*9+.1)))
 tints.push(...co.toArray());grainUV.push(.5+6.5*u-2*v+.5*sin(24*v+8*u),.54+1.1*y-.4*x+.2*z)
}
wood.setAttribute('uv',new T.Float32BufferAttribute(grainUV,2))
wood.setAttribute('color',new T.Float32BufferAttribute(tints,3))
// Fibrous bark grain drawn with its own generator, so the planting
// random stream below is untouched.
const barkMap=(()=>{
 let q=60917
 const rr=(a=0,b=1)=>(q=(Math.imul(q,1664525)+1013904223)>>>0,a+(b-a)*q/4294967296)
 const cv=document.createElement('canvas');cv.width=512;cv.height=1024
 const c=cv.getContext('2d'),w=512,h=1024
 c.fillStyle='#c4c2cf';c.fillRect(0,0,w,h)
 for(let i=0;i<3700;i++){
  const x=rr(-52,w+46),v=rr(-190,h+25),len=rr(36,273),a=rr(.12,.62)
  c.strokeStyle=i%3?'rgba(53,30,37,'+a+')':'rgba(255,226,170,.75)'
  c.lineWidth=rr(.44,3.9);c.beginPath()
  for(let k=0;k<11;k++){
   const yy=v+len*k*.1,dx=14*sin(x*.013+yy*.011)+7*cos(yy*.023+x*.039)+3*sin(x*.083-yy*.052)
   c.lineTo(x+dx,yy)
  }
  c.stroke()
 }
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=6;return t
})()
const timber=std(0xfff9ff,{map:barkMap,vertexColors:true,bumpMap:barkMap,bumpScale:.03,roughness:.36,metalness:.14,envMapIntensity:.48})
timber.customProgramCacheKey=()=>'meadow-sapwood'
timber.onBeforeCompile=s=>{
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
  #include <opaque_fragment>`)
}
seed=81511
const hosts=[[-7.85,.01,-.93,.96,1.43,1],[-8.33,.01,-4.06,.92,-.44,1],[-2.42,.006,-2.19,.72,.51,0],[4.18,.007,3.54,.88,2.6,0],[1.93,-.414,10.28,.73,.12,0],[-.98,.008,-10.16,.84,-1.24,0],[5.94,.01,8.15,.7,-.27,0],[9.08,.02,6.46,.56,2.9,2],[11.86,.02,3.68,.83,.96,0],[-13.61,.02,-4.78,.51,-2,1]]
for(let [x,y,z,s,a,k] of hosts){
 const o=mesh(wood,timber,relic,'Strangler fig • fused buttress')
 o.position.set(x,y,z);o.rotation.y=a;o.scale.setScalar(s);o.updateMatrix()
 for(let [u,h,v,l,t] of [[-.032,1.438,-.075,1.35,k],[-.451,.99,.23,.741,2],[.42,1.24,.071,.83,0],[0,1.38,-.062,.78,k]]){
  let p=vec(u,h,v).applyMatrix4(o.matrix)
  plants(...p.toArray(),s*l,t)
 }
 for(let j=0;j<14;j++){
  let b=j*2.4,L=r(.43,.883)*s,X=x+L*cos(b),Z=z+L*sin(b)
  if(y>=0&&!inside(X,Z))continue
  patch(X,y+.011,Z,s*r(.09,.194))
  if(j%2)plants(X,y+.01,Z,s*r(.14,.47),2)
 }
}
// Aerial root ribbons following a stone cap, over its lip and back into a seam.
const braid=new Batch(std(0xfff9ff,{vertexColors:true,side:T.DoubleSide,map:barkMap,bumpMap:barkMap,bumpScale:.025,roughness:.4,metalness:.12,envMapIntensity:.48}),relic,'Clasping roots')
function clasp(points,radius,level=0){
 const spine=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
 const n=level?16:44,F=spine.computeFrenetFrames(n,false)
 for(let i=0;i<=n;i++){
  let t=i/n,p=spine.getPointAt(t)
  for(let j=0;j<=12;j++){
   const a=tau*j/12,w=radius*(.036+pow(1-t,.82))*(1+.17*cos(a*4+10*t)+.07*sin(a*6-6*t))
   let v=p.clone().addScaledVector(F.normals[i],w*cos(a)).addScaledVector(F.binormals[i],w*sin(a))
   let c=new C(0x5a4152).lerp(new C(0x8c6a58),.5+.5*cos(a*4+t*10)).multiplyScalar(1.1+.35*cos(a*4+t*10)+.1*cos(a*5))
   let b=braid.v(v.toArray(),[j/12*.9,t*4.2],c)
   if(i&&j)braid.quad(b-14,b-1,b,b-13)
  }
 }
 if(!level)for(let t of [.23,.49,.65]){
  let p=spine.getPointAt(t),q=spine.getPointAt(t+.19),k=t===.49?-1:1
  clasp([p.toArray(),p.clone().lerp(q,.46).add(vec(.05,.071,k*.21)).toArray(),q.clone().add(vec(.02,.03,k*.29)).toArray(),q.clone().add(vec(-.11,-.24,k*.32)).toArray()],radius*.43,1)
 }
}
clasp([[-.98,.15,-10.16],[-.67,.14,-9.93],[-.073,.44,-9.98],[.14,.81,-9.61],[.19,.78,-9.13],[.24,.78,-8.61],[.61,.54,-8.36],[.86,.1,-8.1],[.79,-.71,-8.16],[.61,-1.44,-8.11],[.09,-1.79,-8.23]],.143)
clasp([[-4.78,.003,6.72],[-4.5,.18,7.04],[-4.38,.68,7.18],[-4.1,.761,7.05],[-3.87,.58,6.83],[-3.83,.046,6.79],[-3.85,-.61,6.95],[-3.94,-1.12,6.92],[-4.26,-1.82,6.95]],.132)
clasp([[1.89,-.19,10.29],[1.58,-.24,10.72],[1.58,-.5,11.12],[1.86,-1.1,11.18],[1.79,-1.83,11.15],[1.61,-2.3,10.73]],.129)
clasp([[4.18,.21,3.54],[4.16,.61,3.78],[4.19,.73,4.34],[4.37,.37,4.61],[4.71,.05,4.91],[5.09,.03,5.06],[5.41,-.04,5.31]],.086)
clasp([[-7.86,.19,-.93],[-7.99,.37,-.62],[-8.13,.65,-.39],[-8.39,.7,-.32],[-8.56,.45,-.41],[-8.58,-.41,-.22],[-8.31,-1.35,-.16]],.085)
clasp([[-4.93,-.03,7.27],[-4.63,.11,7.05],[-4.45,.44,6.85],[-4.17,.71,6.99],[-3.99,.67,7.22],[-3.93,.11,7.41],[-4.15,-.69,7.39]],.084)
braid.flush()
for(let [x,y,z] of [[-4.1,.68,7.34],[-4.11,.66,6.8],[.33,.69,-8.91],[.36,.68,-8.24],[-3.36,2.72,-2.55],[-2.97,2.31,-2.59],[-1.09,1.71,-2.57],[-2.34,1.36,3.95],[-8.26,1.02,1.25],[4.23,1.03,4.84]]){
 plants(x,y,z,r(.31,.59),2)
 for(let j=-1;j<=1;j++)vine(x+j*.12,y,z+r(-.09,.05),r(1.24,2.79),x===-4.1||x===-4.11||x>0?0:1)
}
for(let [x,z,s,k] of [[5.91,9.48,1.02,1],[6.46,10.37,.94,0],[7.34,9.74,1.26,0],[9.15,8.39,1.01,1],[9.77,7.38,1.39,0],[10.66,7.07,1.1,0],[11.83,5.13,1.29,1],[12.76,4.76,1.42,0],[10.41,4.32,1.46,0],[-4.74,6.95,.73,0],[-3.04,-2.17,1.12,0],[-2.15,-1.56,1.22,0],[-7.61,-.49,.99,0]])plants(x,.016,z,s,k)
for(let p of [[-7.51,0,-1.67,1.19,0],[-7.09,0,-3.76,.84,1],[-7.84,.01,-5.02,1.12,0],[-8.2,0,-6.24,.83,1],[-2.43,.02,-1.97,1.32,0],[-2.64,1.686,-2.74,.71,2],[-.86,.028,-2.55,.59,2],[.013,0,-6.12,.86,0],[-.86,.02,-10.52,1.18,0],[-.39,.02,-9.64,1.21,0],[2.74,.034,2.47,.85,0],[4.52,.01,5.72,1.23,0],[4.81,.02,4.19,1.18,1],[5.43,.01,8.44,1.04,0],[6.08,0,7.97,1.05,0],[7.02,0,8.26,1.16,0],[8.86,.02,6.56,1.12,0],[9.53,.02,6.54,1.37,0],[10.66,.01,5.08,1.24,0],[11.76,.02,4.67,1.07,0],[11.83,.02,2.69,1.12,0],[11.24,.01,1.25,.88,0],[5.91,.02,6.58,1.46,3],[7.59,.02,5.96,1.05,3],[10.81,.02,2.47,1.18,3],[11.98,.02,1.54,1.4,3],[10.04,.02,.99,.71,3],[4.93,.03,3.67,.63,3]])plants(...p)
for(let i=0;i<135;i++){
 let [x,y,z,s,k]=pick(foliage.filter(e=>e[1]<.04&&e[1]>=0&&e[3]>.7)),a=r(0,tau),b=r(.32,1.36)
 x+=cos(a)*b;z+=sin(a)*b
 if(inside(x,z)){patch(x,.014,z,.16);plants(x,.015,z,r(.21,.67),pick([0,2,2,1]))}
}
// Smaller shade plants spread out of cracks in short groups, leaving the walkable lanes clear.
for(const [x,z] of [[-7.91,2.41],[-8.01,4.38],[-6,-7.26],[-4.49,3.41],[-3.61,-1.85],[-1.44,-2.13],[.96,-5.26],[2.63,-5.22],[3.39,-6.16],[7.9,.78],[4.21,2.23],[5.98,5.83],[11.46,2.13],[-1.02,4.41]]){
 for(let j=0;j<9;j++){
  const u=x+r(-.53,.55),v=z+r(-.72,.72)
  if(!inside(u,v))continue
  patch(u,.015,v,r(.08,.19));plants(u,.023,v,r(.21,.54),pick([2,2,2,0,1]))
 }
}
const originalPlants=foliage.length,originalTrails=trails.length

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
// Root crowns are embedded at the same heights as their terrace.
const crownSeeds=new Map()
function resumePlanting(woodySeed,leafSeed){
 seed=woodySeed
 crownSeeds.set(foliage.length,leafSeed)
}
for(let [x,z,s,woodySeed,leafSeed] of [[-8.62,1.66,.94],[-6.41,1.93,.68],[-5.75,3.99,.47],[-4.81,1.93,.46],[-3.51,-4.96,.82],[-2.65,-5.86,.52],[-2.73,.58,.66],[4.71,-1.52,.51],[6.37,-1.13,.43],[8.42,-.87,.59],[10.58,1.45,.63],[8.17,2.46,.39,22956170,3923459665],[.79,7.03,.42,349918054,3356714863],[-.94,10.73,.54]]){
 // Bookmark the independent planting runs either side of the two clearings.
 if(woodySeed!==undefined)resumePlanting(woodySeed,leafSeed)
 const y=floorAt(x,z)
 if(y==null)continue
 const fig=mesh(wood,timber,relic,'Twined trunk and roots')
 fig.position.set(x,y-.018,z);fig.scale.set(s,s*1.08,s);fig.rotation.y=r(0,tau);fig.updateMatrix()
 for(let [u,h,v,L] of [[-.032,1.438,-.075,1.2],[-.451,.99,.23,.82],[.42,1.24,.071,.78],[-.17,1.17,.11,.87]]){
  const p=vec(u,h,v).applyMatrix4(fig.matrix)
  plants(...p.toArray(),s*L,2)
  for(let i=0;i<6;i++)plants(p.x+r(-.3,.3)*s,p.y+r(-.18,.12)*s,p.z+r(-.31,.31)*s,s*r(.36,.71),2)
 }
 for(let i=0;i<8;i++){
  let a=i*2.4,X=x+cos(a)*s*.61,Z=z+sin(a)*s*.61
  if(floorAt(X,Z)!==y)continue
  patch(X,y+.017,Z,r(.07,.22));plants(X,y+.017,Z,r(.24,.46),pick([2,1,2]))
 }
}
// Rejoin the broken parapet and the vertical face beneath, leaving bare
// earth where the lower spur used to be.
seed=134726
for(let j=0;j<3;j++){
 const x=1.42+j*.362
 slab(x,2.62,.39,.43,.02,11.7,0,.09,.72)
 for(let k=0;k<2;k++)slab(x,2.56,.377,.3,.256*(k+1),.38,0,.081,.78)
 patch(x,.517,2.56,.13)
 vine(x, .52,2.68,r(.79,1.79),1)
}
for(let j=0;j<6;j++){
 const x=1.36+j*.27,z=2.76+r(-.05,.11),y=-r(.48,1.82)
 slab(x,z,.32,.32,y,2.82,1,.163,.77)
 if(j%2===0)plants(x,y,z,.32,2)
}
resumePlanting(427546556,4061527378)
for(let [x,z,s] of [[3.65,2.99,.39],[3.66,3.37,.29],[5.8,5.81,.34],[7.78,5.72,.46],[8.16,4.94,.37]]){
 if(x===5.8)resumePlanting(3491396829,497491261)
 patch(x,-2.206,z,s*.41)
 plants(x,-2.19,z,s,1)
}
// Damp cobbles of different sizes outline the basin. The cliff edge is
// notched only at the spillway. All layers share the same outlet profile.
for(let j=0;j<98;j++){
 const x=bank[0][0]+(lipX-bank[0][0])*(j%49)/48
 const [z0,z1]=banks(x),z=(j<49?z0:z1)+(j<49?-1:1)*r(.025,.102)
 if(floorAt(x,z)!==-2.21||x>8.41)continue
 const size=r(.135,.31)
 slab(x,z,size,size*r(.74,1.26),pondY+r(.016,.134),.3,0,.245,r(.32,.63))
 if(r()<.22)plants(x,pondY+.066,z,r(.12,.3),pick([2,2,0]))
}
for(let j=0;j<6;j++)slab(4.29+r(-.072,.076),2.67+j*.157,.21,.24,pondY+r(.017,.136),.36,0,.25,.54)
for(let [x,z,w,d,high] of [
 [8.03,2.12,.63,.52,.064],[8.52,2.16,.52,.6,.19],[8.68,2.52,.48,.41,.117],[8.78,2.86,.32,.38,.15],
 [8.81,4.64,.34,.41,.123],[8.61,4.88,.41,.41,.195],[8.28,5.14,.47,.55,.079],[7.98,5.38,.43,.47,.12]
]){
 const y=pondY+high
 slab(x,z,w,d,y,12,0,.153,.58)
 if(z<2.7||z>4.7){patch(x,y,z,.104);plants(x,y,z,.231,2);vine(x+w*.4,y,z,1.38)}
}
for(let j=0;j<8;j++){
 let z=outFar+(j+.5)*(outNear-outFar)/8
 slab(lipX-.163,z,.36,.214,pondY-.067,12,1,.082,.62)
}
// Stagger low stones into the shallows. A pair of exposed noses breaks
// the crest, leaving a broad open tongue and two smaller side channels.
seed=4129
{
 const [far,mainFlow,near]=rills
 function lipRock(x,z,w,d,h,tint,rough=.19){
  slab(x,z,w,d,pondY+h,h+.39,0,rough,tint)
 }
 lipRock(8.735,outFar+.048,.36,.172,.134,.63)
 lipRock(8.534,3.197,.302,.314,.078,.56,.23)
 lipRock(8.815,(far.end+mainFlow.start)/2,.225,mainFlow.start-far.end+.018,.096,.66,.16)
 lipRock(8.664,3.413,.217,.193,.137,.56,.24)
 lipRock(8.513,3.458,.137,.147,.047,.49)
 // A low ledge just beneath the surface of the central stream.
 lipRock(8.818,3.772,.287,.412,-.014,.55)
 lipRock(8.87,(mainFlow.end+near.start)/2,.325,near.start-mainFlow.end+.017,.164,.6)
 lipRock(8.664,4.124,.231,.228,.079,.53,.23)
 lipRock(8.743,4.444,.382,.196,.154,.66,.21)
 lipRock(8.484,4.432,.328,.269,.093,.69,.22)
 lipRock(8.416,4.257,.182,.173,.041,.59)
}
for(const surface of surfaces)surface.flush()
scramble.rock.flush()

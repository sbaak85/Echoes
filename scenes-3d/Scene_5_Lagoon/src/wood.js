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

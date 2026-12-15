// ------------------------------------------------------------------ layout
// A north–south canyon. North end: an upper floor at +6 m that drops over a
// small cliff (rope ladder). The west wall carries a walkable ledge that
// descends from the upper floor to the canyon floor. South end: a narrow slot.
const cx=y=>2.8*sin(y*.11+.5)+1.2*sin(y*.27+2)
const hw=y=>lerp(6+1.3*sin(y*.16+1.3),1.7,sstep(14,19,y))
const UP=5,TOP=11.5,CLIFF_Y=-15.5
const floorZ=(y,x=0)=>UP*(1-sstep(CLIFF_Y-.4,CLIFF_Y+.35,y+(fbm(x*.4,3.3,2)-.5)*.8))
const ledgeZ=y=>y<CLIFF_Y?UP:y<8?lerp(UP,2.8,(y-CLIFF_Y)/(8-CLIFF_Y)):lerp(2.8,0,sstep(8,13.5,y))
const ledgeW=y=>2.6*(1-sstep(12,16,y))
const POOLS=[[cx(-4.5)-2,-4.5,2.2],[cx(11)+2,11,1.6]]
const ARCH_Y=2.2

function climb(e,start,steps){
 let cur=start,pos=0
 for(const [h0,b] of steps){
  const h=max(h0,cur),rise=h-cur,rw=max(.18,rise*.055)
  if(e<pos+rw)return cur+rise*sstep(0,1,(e-pos)/rw)
  pos+=rw;cur=h
  if(e<pos+b)return cur+(e-pos)*.05
  pos+=b;cur+=b*.05
 }
 return cur
}
function H(x,y){
 const c=cx(y),w=hw(y),f=floorZ(y,x)
 const d=abs(x-c)+(fbm(x*.22,y*.22)-.5)*1.7,e=d-w
 let z
 if(e<=0){
  z=f+(fbm(x*.5+3,y*.5)-.5)*.28
  const k=x-c-.5*sin(y*.45);z-=.24*exp(-k*k/.8)*(f<1?1:0)
 }else{
  const ny=fbm(y*.18,x*.05+7),top=TOP+(fbm(x*.08,y*.08+40)-.5)*2.4
  z=x<c?climb(e,f,[[ledgeZ(y),ledgeW(y)],[7.6+ny*1.2,.9],[top,99]])
       :climb(e,f,[[3.8+ny*1.4,.9],[7.4+ny*1.1,1.1],[top,99]])
  z+=(fbm(x*.9,y*.9)-.5)*.22
 }
 for(const [px,py,pr] of POOLS){const dd=hypot(x-px,y-py);if(dd<pr*1.3)z-=.75*sstep(pr*1.3,pr*.35,dd)}
 return z
}
// x where the terrain first reaches height z, walking outward from the centerline
function wallX(y,side,z){const c=cx(y);for(let e=0;e<18;e+=.04){const x=c+side*e;if(H(x,y)>=z)return x}return c+side*18}

// ------------------------------------------------------------------ material
// Triplanar terrain shading: strata on steep faces (layers locked to world
// height so they stay horizontal), sand on flat ground, lichen glow in shade.
const terrainU={tStrata:{value:TX.strata.map},tStrataN:{value:TX.strata.normalMap},tGround:{value:TX.ground.map},tGroundN:{value:TX.ground.normalMap},tLichen:{value:TX.lichen.map}}
function terrainMaterial(){
 const m=new T.MeshStandardMaterial({roughness:.94,metalness:0,vertexColors:true})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,terrainU,{tScene:time})
  s.vertexShader='varying vec3 posW;varying vec3 nW;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nposW=(modelMatrix*vec4(transformed,1.)).xyz;nW=normalize(mat3(modelMatrix)*objectNormal);')
  s.fragmentShader='varying vec3 posW;varying vec3 nW;uniform float tScene;uniform sampler2D tStrata,tStrataN,tGround,tGroundN,tLichen;\n'+noiseGLSL+'\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
   vec3 nn=normalize(nW);
   float wx=abs(nn.x)/(abs(nn.x)+abs(nn.z)+1e-4);
   float warp=(vn(posW.xz*.13)-.5)*.5+(vn(posW.xz*.6)-.5)*.08;
   vec2 uvA=vec2(posW.z/10.,posW.y/7.5+warp),uvB=vec2(posW.x/10.,posW.y/7.5+warp);
   vec3 cs=mix(texture2D(tStrata,uvA).rgb,texture2D(tStrata,uvB).rgb,wx);
   vec2 uvG=posW.xz/5.;
   vec3 cg=texture2D(tGround,uvG).rgb*mix(.9,1.08,vn(posW.xz*.21));
   float gmix=smoothstep(.5,.8,nn.y+(vn(posW.xz*.9)-.5)*.3);
   vec3 col=mix(cs,cg,gmix);
   col=mix(vec3(dot(col,vec3(.3,.55,.15))),col,.72)*vec3(1.04,.98,.94);
   col*=.86+.24*vn(posW.xz*.27+posW.y*.15);
   // darker, cooler stone deep in the canyon; sun-bleached rims
   col*=mix(.9,1.04,smoothstep(-1.,10.,posW.y));
   diffuseColor.rgb*=col;`)
   .replace('#include <normal_fragment_maps>',`
   {
    vec3 ns=mix(texture2D(tStrataN,uvA).xyz,texture2D(tStrataN,uvB).xyz,wx)*2.-1.;
    vec3 ng=texture2D(tGroundN,uvG).xyz*2.-1.;
    vec3 nt=normalize(mix(ns,ng,gmix));
    // tangent frame from the geometric normal (view space)
    vec3 up=abs(normal.y)<.95?vec3(0,1,0):vec3(1,0,0);
    vec3 t=normalize(cross(up,normal)),b=cross(normal,t);
    normal=normalize(t*nt.x*.75+b*nt.y*.75+normal*nt.z);
   }`)
   .replace('#include <emissivemap_fragment>',`
   {
    vec3 lc=texture2D(tLichen,mix(uvA,uvB,wx)*1.7).rgb;
    float shade=1.-smoothstep(.5,6.5,posW.y);
    float patchN=smoothstep(.58,.78,vn(posW.xz*.32+vec2(posW.y*.25)));
    float glow=dot(lc,vec3(.2,.6,.2));
    totalEmissiveRadiance+=vec3(.25,1.,.85)*smoothstep(.35,.8,glow)*shade*patchN*(1.-gmix*.7)*(.55+.15*sin(tScene*.6+posW.x*.7));
   }`)
 }
 m.customProgramCacheKey=()=>'terrain'
 return m
}
const terrainMat=terrainMaterial()

// ------------------------------------------------------------------ mesh
{
 const N=300,S=2*R/N,Z=new Float32Array((N+1)*(N+1))
 const CV=[]
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const c=toCanyon(-R+i*S,-R+j*S);CV.push(c);Z[j*(N+1)+i]=H(c[0],c[1])}
 const z=(i,j)=>Z[clamp(j,0,N)*(N+1)+clamp(i,0,N)]
 const pos=[],col=[],idx=[]
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
  let [x,y]=CV[j*(N+1)+i]
  const h=z(i,j),gx=(z(i+1,j)-z(i-1,j))/(2*S),gy=(z(i,j+1)-z(i,j-1))/(2*S),g=hypot(gx,gy)
  // roughen cliff faces sideways so the strata steps don't read as ruled lines
  const st=sstep(1.2,5,g),edge=(i>0&&i<N&&j>0&&j<N)?1:0
  x+=(fbm(x*.7+h*.6,y*.7-h*.5,3)-.5)*.9*st*edge
  y+=(fbm(y*.7-h*.4+11,x*.7+h*.5,3)-.5)*.9*st*edge
  pos.push(x,h,y)
  // baked occlusion: crevices at the foot of walls and the canyon floor
  const lap=(z(i+2,j)+z(i-2,j)+z(i,j+2)+z(i,j-2))/4-h
  const ao=clamp(1-max(0,lap)*.2,.62,1)
  col.push(ao,ao,ao)
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d)}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals()
 const m=new T.Mesh(g,terrainMat);m.name='Canyon terrain';m.castShadow=m.receiveShadow=true;G.terrain.add(m)
 // cut-away skirt on all four sides
 const sp=[],si=[],sc=[]
 const edges=[[i=>[i,0],[0,-1]],[i=>[N,i],[1,0]],[i=>[N-i,N],[0,1]],[i=>[0,N-i],[-1,0]]]
 for(const [f] of edges){
  const base=sp.length/3
  for(let k=0;k<=N;k++){const [i,j]=f(k),[x,y]=CV[j*(N+1)+i];sp.push(x,z(i,j),y,x,BASE,y);sc.push(.8,.8,.8,.55,.55,.55)}
  for(let k=0;k<N;k++){const a=base+k*2;si.push(a,a+2,a+1,a+2,a+3,a+1)}
 }
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));sg.setAttribute('color',new T.Float32BufferAttribute(sc,3));sg.setIndex(si);sg.computeVertexNormals()
 const sk=new T.Mesh(sg,terrainMat);sk.name='Cut faces';sk.receiveShadow=true;G.terrain.add(sk)
 const bottom=new T.Mesh(new T.PlaneGeometry(2*R,2*R).rotateX(pi/2),new T.MeshBasicMaterial({color:0x140c08}));bottom.position.y=BASE;scene.add(bottom)
}

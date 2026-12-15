// ------------------------------------------------------------------ layout
// An old impact crater. Outer plain at +8 m, a broken basalt rim, a steep
// inner wall and a bowl floor at 0 with a rain pool in the middle. A 2.2 m
// ledge spirals down the inner wall clockwise from a notch in the south rim
// (the side facing the preview camera, so the far wall stays in view).
const PLAIN=8,RIM=10,FLOOR_R=7.2,RIM_R=15.2,POOL_R=5.2
const ang=(x,y)=>atan2(y,x) // 0 east, +90° south, ±180° west, -90° north
const angDiff=(a,b)=>{let d=a-b;while(d>pi)d-=tau;while(d<-pi)d+=tau;return d}
function bowl(r){
 if(r<FLOOR_R)return 0
 if(r<RIM_R){const t=(r-FLOOR_R)/(RIM_R-FLOOR_R);return RIM*pow(t,1.25)*(1+.04*sin(t*20))}
 return lerp(RIM,PLAIN,sstep(RIM_R,RIM_R+3.2,r))
}
// inverse of the inner wall, by table
const BOWL_INV=(()=>{const t=[];for(let r=FLOOR_R;r<=RIM_R;r+=.02)t.push([bowl(r),r]);return z=>{for(const [h,r] of t)if(h>=z)return r;return RIM_R}})()
// spiral ledge
const PATH={a0:pi/2+.05,span:tau*.9,z0:RIM-1.4,z1:.25,w:2.2,gapS:.47,gapLen:1.5}
function pathAt(s){const z=lerp(PATH.z0,PATH.z1,pow(s,.92));return {a:PATH.a0+s*PATH.span,z,r:BOWL_INV(z)+.15}}
const NEST={a:-2.75,r0:FLOOR_R-.5,r1:11.2,half:.2} // alcove at floor level in the east wall
function H(x,y){
 const rr=hypot(x,y),a=ang(x,y)
 const jag=(fbm(cos(a)*3+7,sin(a)*3,3)-.5)
 let z=bowl(rr+jag*1.4)+(fbm(x*.35,y*.35)-.5)*.5
 // rim: jagged, higher crest blocks; notch at the north entry
 const crest=exp(-pow((rr-RIM_R-.4)/1.3,2))
 z+=crest*(1.2*fbm(x*.5,y*.5,3)-.2)
 const north=exp(-pow(angDiff(a,PATH.a0-.02)/.16,2))*sstep(RIM_R-3.5,RIM_R-1,rr)*(1-sstep(RIM_R+2.6,RIM_R+4,rr))
 z=lerp(z,PATH.z0+.1+(rr-RIM_R+1.5)*.12,north*.97)
 // floor: gentle undulation, the pool basin
 if(rr<FLOOR_R+.6)z+=(fbm(x*.6+3,y*.6)-.5)*.25
 z-=1.1*sstep(POOL_R+1.2,POOL_R-.8,rr)
 // spiral ledge cut into the inner wall
 let s=angDiff(a,PATH.a0);if(s<0)s+=tau;s/=PATH.span
 if(s>=0&&s<=1){
  const p=pathAt(s),d=rr-p.r,gap=abs((s-PATH.gapS)*PATH.span*p.r)<PATH.gapLen/2
  if(!gap&&abs(d)<PATH.w/2)z=p.z-d*.04+(fbm(x*1.3,y*1.3)-.5)*.08
  else if(!gap&&d>=PATH.w/2&&d<PATH.w/2+.5)z=max(z,lerp(p.z,z,sstep(PATH.w/2,PATH.w/2+.5,d)))
  else if(gap&&abs(d)<PATH.w/2)z=min(z,p.z-1.4-abs(d)*.6) // the collapsed bite
 }
 // the creature's alcove: a recess at floor level in the east wall
 const na=abs(angDiff(a,NEST.a))
 if(na<NEST.half+.06&&rr<NEST.r1){const k=sstep(NEST.half+.06,NEST.half-.03,na);z=lerp(z,.25+(fbm(x,y)-.5)*.15,k*sstep(NEST.r1,NEST.r1-.4,rr))}
 return z
}
function wallX(y,side,z){for(let e=0;e<18;e+=.04){const x=side*e;if(H(x,y)>=z)return x}return side*18}
// a point on the ledge, s in [0,1], u across (-1 inner edge … 1 wall side)
function ledgePoint(s,u=0){const p=pathAt(s),rr=p.r+u*PATH.w*.4;return [cos(p.a)*rr,sin(p.a)*rr,p.z]}

// ------------------------------------------------------------------ material
// Basalt walls (triplanar), dark regolith on flats, lichen glowing in seams.
const terrainU={tWall:{value:TX.basalt.map},tWallN:{value:TX.basalt.normalMap},tGround:{value:TX.ground.map},tGroundN:{value:TX.ground.normalMap},tLichen:{value:TX.lichen.map}}
function terrainMaterial(){
 const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,vertexColors:true})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,terrainU,{tScene:time})
  s.vertexShader='varying vec3 posW;varying vec3 nW;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nposW=(modelMatrix*vec4(transformed,1.)).xyz;nW=normalize(mat3(modelMatrix)*objectNormal);')
  s.fragmentShader='varying vec3 posW;varying vec3 nW;uniform float tScene;uniform sampler2D tWall,tWallN,tGround,tGroundN,tLichen;\n'+noiseGLSL+'\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
   vec3 nn=normalize(nW);
   float wx=abs(nn.x)/(abs(nn.x)+abs(nn.z)+1e-4);
   vec2 uvA=vec2(posW.z,posW.y*1.1)/6.,uvB=vec2(posW.x,posW.y*1.1)/6.;
   vec3 cw=mix(texture2D(tWall,uvA).rgb,texture2D(tWall,uvB).rgb,wx);
   vec2 uvG=posW.xz/4.5;
   vec3 cg=texture2D(tGround,uvG).rgb*1.35;
   float gmix=smoothstep(.55,.82,nn.y+(vn(posW.xz*.9)-.5)*.3);
   vec3 col=mix(cw*1.15,cg,gmix);
   col*=.85+.3*vn(posW.xz*.25+posW.y*.2);
   // trodden pale dust on the ledge and the bowl floor
   float rr2=length(posW.xz);
   col=mix(col,vec3(.5,.49,.5),smoothstep(.86,.96,nn.y)*smoothstep(.4,1.2,posW.y)*(1.-smoothstep(9.5,10.5,posW.y))*step(rr2,15.)*.55);
   // pale ash dusting on the outer plain and rim tops
   col=mix(col,vec3(.42,.42,.44),smoothstep(7.,9.,posW.y)*gmix*.35);
   diffuseColor.rgb*=col;`)
   .replace('#include <normal_fragment_maps>',`
   {
    vec3 ns=mix(texture2D(tWallN,uvA).xyz,texture2D(tWallN,uvB).xyz,wx)*2.-1.;
    vec3 ng=texture2D(tGroundN,uvG).xyz*2.-1.;
    vec3 nt=normalize(mix(ns,ng,gmix));
    vec3 up=abs(normal.y)<.95?vec3(0,1,0):vec3(1,0,0);
    vec3 t=normalize(cross(up,normal)),b=cross(normal,t);
    normal=normalize(t*nt.x*.8+b*nt.y*.8+normal*nt.z);
   }`)
   .replace('#include <emissivemap_fragment>',`
   {
    vec3 lc=texture2D(tLichen,mix(uvA,uvB,wx)*1.4).rgb;
    float patchN=smoothstep(.5,.72,vn(posW.xz*.28+vec2(posW.y*.3)));
    float glow=smoothstep(.3,.75,dot(lc,vec3(.2,.6,.2)));
    float band=1.-smoothstep(7.5,10.,posW.y);
    totalEmissiveRadiance+=lc*lc*2.4*glow*patchN*band*(1.-gmix*.6)*(.75+.25*sin(tScene*.5+posW.x*.6+posW.z*.4));
   }`)
 }
 m.customProgramCacheKey=()=>'crater'
 return m
}
const terrainMat=terrainMaterial()

// ------------------------------------------------------------------ mesh
{
 const N=300,S=2*R/N,Z=new Float32Array((N+1)*(N+1))
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)Z[j*(N+1)+i]=H(-R+i*S,-R+j*S)
 const z=(i,j)=>Z[clamp(j,0,N)*(N+1)+clamp(i,0,N)]
 const pos=[],col=[],idx=[]
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
  let x=-R+i*S,y=-R+j*S
  const h=z(i,j),gx=(z(i+1,j)-z(i-1,j))/(2*S),gy=(z(i,j+1)-z(i,j-1))/(2*S),g=hypot(gx,gy)
  const st=sstep(1.4,5,g),edge=(i>0&&i<N&&j>0&&j<N)?1:0
  x+=(fbm(x*.7+h*.6,y*.7-h*.5,3)-.5)*.35*st*edge
  y+=(fbm(y*.7-h*.4+11,x*.7+h*.5,3)-.5)*.35*st*edge
  pos.push(x,h,y)
  const lap=(z(i+2,j)+z(i-2,j)+z(i,j+2)+z(i,j-2))/4-h
  const ao=clamp(1-max(0,lap)*.2,.6,1)
  col.push(ao,ao,ao)
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;idx.push(a,c,b,b,c,d)}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals()
 const m=new T.Mesh(g,terrainMat);m.name='Crater terrain';m.castShadow=m.receiveShadow=true;G.terrain.add(m)
 const sp=[],si=[],sc=[]
 const edges=[i=>[i,0],i=>[N,i],i=>[N-i,N],i=>[0,N-i]]
 for(const f of edges){
  const base=sp.length/3
  for(let k=0;k<=N;k++){const [i,j]=f(k),x=-R+i*S,y=-R+j*S;sp.push(x,z(i,j),y,x,BASE,y);sc.push(.8,.8,.8,.5,.5,.5)}
  for(let k=0;k<N;k++){const a=base+k*2;si.push(a,a+2,a+1,a+2,a+3,a+1)}
 }
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));sg.setAttribute('color',new T.Float32BufferAttribute(sc,3));sg.setIndex(si);sg.computeVertexNormals()
 const sk=new T.Mesh(sg,terrainMat);sk.name='Cut faces';sk.receiveShadow=true;G.terrain.add(sk)
 const bottom=new T.Mesh(new T.PlaneGeometry(2*R,2*R).rotateX(pi/2),new T.MeshBasicMaterial({color:0x07080c}));bottom.position.y=BASE;scene.add(bottom)
}

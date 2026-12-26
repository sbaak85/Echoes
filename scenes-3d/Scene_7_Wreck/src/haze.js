// Shared atmosphere: columns dissolve into violet mist, the shore stays clear and warm.
const mistMap=(()=>{
 const cv=document.createElement('canvas');cv.width=cv.height=1024
 const c=cv.getContext('2d')
 for(let n=4;n<=512;n*=2){
  const t=document.createElement('canvas');t.width=t.height=n
  const q=t.getContext('2d')
  for(let i=0;i<n*n;i++){const k=r(0,256)|0;q.fillStyle='rgb('+k+','+k+','+k+')';q.fillRect(i%n,floor(i/n),1,1)}
  c.globalAlpha=pow(4/n,.56);c.drawImage(t,0,0,1024,1024)
 }
 const m=new T.CanvasTexture(cv);m.wrapS=m.wrapT=T.MirroredRepeatWrapping;return m
})()
const hazeCode=`
 varying vec3 pWorld;uniform sampler2D haze;uniform float elapsed;
 float billow(vec2 p){
  vec2 wind=vec2(.0031,-.0016)*elapsed;
  float low=texture2D(haze,p+wind).r;
  float high=texture2D(haze,p.yx*2.53-wind*.72+.31*low).r;
  return smoothstep(.235,.78,low*.76+high*.24);
 }
 vec3 mistColor(float cloud){
  float coast=1.-smoothstep(-27.,-9.,pWorld.z);
  vec3 low=mix(vec3(.055,.038,.115),vec3(.062,.103,.18),coast);
  vec3 high=mix(vec3(.574,.444,.695),vec3(.38,.48,.55),coast);
  return mix(low,high,cloud);
 }`
const airCode=`
 uniform sampler2D field;
 uniform vec2 crashCenter;
 uniform mat4 shaftMatrix;
 vec4 area(vec2 p){return texture2D(field,vec2(.5)+(p+vec2(0.,2.))/56.);}
 float journey(vec3 p,vec4 route){
  float t=smoothstep(-18.,11.,p.z);
  float h=route.a*22.-10.;
  return mix(t,route.r,(1.-smoothstep(1.75,5.5,abs(p.y-h)))*(1.-smoothstep(24.,28.,max(abs(p.x),abs(p.z)))));
 }
 // Integrate along the orthographic ray, not across the UVs of each pillar.
 // Use the same light-space transform and shadow texture as the sun, so a gap
 // between two pillars also lights the haze. Interleaved samples soften banding.
 vec3 shaftsThroughMist(vec3 p,vec3 ray,float dry){
  float lengthRay=clamp((6.-p.y)/max(.3,ray.y),0.,20.);
  vec3 stepRay=ray*(lengthRay/12.);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  vec3 samplePos=p+stepRay*jitter;
  vec3 sunUV=(shaftMatrix*vec4(samplePos,1.)).xyz;
  vec3 stepUV=(shaftMatrix*vec4(stepRay,0.)).xyz;
  float mist=0.,lit=0.,ribbon=0.;
  for(int i=0;i<12;i++){
   vec2 a=samplePos.xz*.033+samplePos.y*vec2(.024,-.031);
   float cloud=texture2D(haze,a+elapsed*vec2(.0035,-.0018),2.).r;
   float vapour=smoothstep(.21,.79,cloud);
   float depth=1.-smoothstep(-6.,1.5,samplePos.y+dry*3.4);
   float density=.0008+.002*vapour+.056*depth*vapour*vapour;
   float light=1.;
   #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if(all(lessThan(abs(sunUV.xy-.5),vec2(.5))))
     light=texture2DCompare(directionalShadowMap[0],sunUV.xy,sunUV.z-.0005);
   #endif
   mist+=density;lit+=light*density;ribbon+=light*vapour*vapour;
   samplePos+=stepRay;sunUV+=stepUV;
  }
  return vec3(1.-exp(-mist*lengthRay/12.),lit/max(.001,mist),ribbon*lengthRay/12.);
 }
 vec3 scatter(vec3 light,vec3 p,vec4 route,float dry){
  vec2 q=p.xz-vec2(.5926,-.8889)*p.y;
  float cumulus=texture2D(haze,q*.032+.31+vec2(.00085,.00036)*elapsed).r;
  float occlusion=texture2D(haze,q*.081-.1).r;
  float beam=smoothstep(.392,.612,.73*cumulus+.27*occlusion);
  float base=route.a*22.-10.;
  float contact=1.-smoothstep(.06,.56,abs(base-p.y));
  float ao=mix(1.,.19+.81*route.b,contact);
  float sunlit=1.-smoothstep(-20.,-7.,p.z);
  float wind=texture2D(haze,vec2(q.x+.667*q.y,q.y*.27)*.139+.002*elapsed).r;
  float shafts=smoothstep(.46,.77,wind)*beam;
  vec3 tint=mix(vec3(1.02,1.,.97),vec3(.88,.95,1.06),dry);
  light*=mix(vec3(.4,.48,.68),vec3(1.36,1.21,1.02),beam*.91+.09*sunlit)*tint;
  light*=mix(vec3(.73,.76,.89),vec3(1.),ao)*ao;
  light+=vec3(.98,.68,.34)*shafts*(.018+.078*sunlit);
  vec3 ray=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  vec2 slice=p.xz-ray.xz*(p.y+6.)/max(.2,abs(ray.y));
  float cloud=billow(slice*.042);
  float curl=billow(slice.yx*vec2(.047,.076)+vec2(elapsed*.0036,0.));
  vec3 volume=shaftsThroughMist(p,ray,dry);
  float floorY=-.2-1.37*smoothstep(-12.,-7.,p.z)-1.55*smoothstep(-5.,-1.,p.z)-1.9*smoothstep(1.,6.,p.z);
  float fall=floorY-p.y;
  float deep=smoothstep(.19,7.9,fall+(cloud-.5)*2.4);
  float distanceFog=1.-exp(-.077*max(0.,-dot(p,ray)-11.9+(cloud-.5)*3.5));
  float veil=1.-(1.-deep)*(1.-distanceFog)*(1.-volume.x);
  vec3 mist=mistColor(.65*cloud+.35*curl)*(.63+.44*volume.y);
  mist+=vec3(.24,.15,.105)*smoothstep(10.,33.,-dot(p,ray))*(.3+beam);
  vec3 gold=mix(vec3(1.,.82,.46),vec3(.85,.71,1.),dry);
  return mix(light,mist,veil)+gold*(volume.z*.005+.018*shafts)*(.34+.66*beam);
 }`
function hazy(mat,{metal=false,painted=false,stone=false,ground=false,foliage=false,wood=false}={}){
 mat.customProgramCacheKey=()=>'haze8/'+[stone,ground,foliage,wood,metal,painted].join('/')
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{haze:{value:mistMap},elapsed:time,field:fieldMap,
   shaftMatrix:{value:sun.shadow.matrix},crashCenter:{value:new T.Vector2(crash.x,crash.z)}},tiles)
  s.vertexShader='varying vec3 pWorld;'+(ground?'attribute float bend;varying float vWet;':'')+'\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npWorld=(modelMatrix*vec4(transformed,1.)).xyz;'+(ground?'vWet=bend;':''))
  s.fragmentShader=hazeCode+lakeCode+mineralCode+(ground?'varying float vWet;':'')+'\n'+
   s.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+airCode)
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
   vec4 route=area(pWorld.xz);
   float progress=journey(pWorld,route);
   ${ground||stone?'':'#include <map_fragment>'}`)
  if(ground||stone){
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',ground?groundFragment:stoneFragment(stone))
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
    .replace('#include <normal_fragment_maps>','normal=reliefNormal(-vViewPosition,normal,micro);')
  }
  if(foliage)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float senescent=smoothstep(.24,.58,progress+.13*(texture2D(haze,pWorld.xz*.21).r-.5));
   float leafTone=dot(diffuseColor.rgb,vec3(.25,.62,.13));
   float green=step(diffuseColor.b,diffuseColor.g);
   vec3 living=diffuseColor.rgb*vec3(.53,.8,.84);
   vec3 dryTip=vec3(1.13,.65,.34)*leafTone;
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(living,dryTip,senescent*.93),green);
   diffuseColor.rgb+=leafTone*vec3(.045,.044,.008)*green*(1.-senescent);`)
  if(wood)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float bark=texture2D(basalt,vec2(pWorld.x+pWorld.z,-pWorld.y)*vec2(2.8,.8)).r;
   diffuseColor.rgb*=vec3(1.12,1.02,.96)*(.39+1.76*bark);`)
  if(metal)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 plateUV=vec2(pWorld.x+pWorld.z*.47,pWorld.z-.37*pWorld.x-pWorld.y*1.3);
   vec4 patina=texture2D(basalt,plateUV*.69);
   float rust=smoothstep(.48,.69,texture2D(haze,plateUV*.33).r+.61*(patina.a-.44));
   float abrasion=smoothstep(.51,.74,patina.a)*rust;
   diffuseColor.rgb*=.52+1.09*patina.g;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.091,.026,.013),rust*.59);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.26,.23),abrasion*.75);
   ${painted?`
   // Read the original panel UV so rust drips down each corrugation. Keep
   // white markings, hazard chevrons and the scorched end in the base layer.
   vec4 coat=texture2D(enamel,vec2(vMapUv.x*1.67,1.-vMapUv.y));
   float chip=(1.-smoothstep(.16,.45,coat.r-coat.b));
   diffuseColor.rgb*=mix(vec3(.34),vec3(1.38),smoothstep(.26,.94,coat.r));
   diffuseColor.rgb=mix(diffuseColor.rgb,linearRock(coat.rgb)*.71,chip*.77);
   diffuseColor.rgb*=1.-.47*exp(-min(1.-vMapUv.y,vMapUv.y)*21.);
   patina.a=mix(patina.a,coat.a,.79);
   abrasion=max(abrasion,chip);`:''}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.13+rust*.31,.29,.87);')
    .replace('#include <normal_fragment_maps>','normal=reliefNormal(-vViewPosition,normal,.006*patina.a);')
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   ${foliage?`
   // Let small backlit leaf tips glow against the basalt.
   float greenRim=pow(1.-abs(normal.z),2.)*(1.-senescent);
   outgoingLight+=diffuseColor.rgb*vec3(.74,.73,.45)*greenRim;
   outgoingLight+=diffuseColor.rgb*vec3(.15,.6,1.05)*(1.-green)*.48;`:''}
   ${metal?`
   outgoingLight+=vec3(.48,.36,.25)*pow(1.-abs(normal.z),4.)*(.22+.57*abrasion);
   outgoingLight+=diffuseColor.rgb*vec3(.15,.18,.3);`:''}
   vec2 entry=lakeEntry(pWorld);
   float level=lakeCap(pWorld);
   vec3 airLight=scatter(outgoingLight,pWorld,route,smoothstep(.19,.83,progress));
   if(pWorld.y<.13&&inLake(entry))outgoingLight=mix(submerged(outgoingLight,pWorld,entry,level),airLight,smoothstep(.0,.13,pWorld.y));
   else outgoingLight=mix(outgoingLight,airLight,${metal?'.78':'1.'});
   // Roll off only the highlights. Preserve depth in the cracks and colour on sunlit stone.
   vec3 over=max(outgoingLight-.64,vec3(0.));
   outgoingLight=min(outgoingLight,vec3(.64))+.36*over/(over+.36);
   #include <opaque_fragment>`)
 }
 return mat
}
function buildMist(){
 for(let i=0;i<5;i++){
  const m=new T.ShaderMaterial({uniforms:{elapsed:time,haze:{value:mistMap},layer:{value:i}},transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:'varying vec3 pWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);pWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:hazeCode+`uniform float layer;
    void main(){
     vec2 p=pWorld.xz*(.032+.006*layer)+layer*.37;
     float n=billow(p);
     vec3 fog=mistColor(n)*(.71+.094*layer);
     float density=layer<.5?1.:(.08+.37*n)*(1.-layer*.16);
     gl_FragColor=vec4(fog,density);
     #include <colorspace_fragment>
    }`})
  const sheet=mesh(new T.PlaneGeometry(180,180),m,air,'Mist');sheet.rotation.x=-pi/2;sheet.position.y=-21+i*3
  sheet.renderOrder=i;sheet.castShadow=sheet.receiveShadow=false
 }
}

function grey(im,lift=48,gain=1.34){
 // Neutral stone, so one texture serves the warm shore and the violet waste.
 const t=tex(im.image),c=t.image.getContext('2d'),d=c.getImageData(0,0,t.image.width,t.image.height)
 for(let i=0;i<d.data.length;i+=4){
  const l=d.data[i]*.32+d.data[i+1]*.55+d.data[i+2]*.13,k=lift+l*gain
  d.data[i]=min(255,k*.93+d.data[i]*.13);d.data[i+1]=min(255,k*.92+d.data[i+1]*.1);d.data[i+2]=min(255,k*.96+d.data[i+2]*.09)
 }
 c.putImageData(d,0,0);t.needsUpdate=true;return t
}
const cliffMap=grey({image:basaltImage},37,1.35),soilMap=grey({image:ash},104,1.35)
// Shared slab geometry stays untouched. World-space mapping crosses the tiny
// individually UV'd side strips, keeping the mineral grain continuous.
const stoneMaps=[tiles.rift.value,tiles.basalt.value,tiles.heath.value]
function blockStone(m){
 const i=stoneMaps.indexOf(m.map)
 m.map=null;m.bumpMap=null
 return hazy(m,{stone:['top','wall','moss'][i]})
}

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
const drawSize={value:new T.Vector2(1,1)}
onFrame.push(()=>renderer.getDrawingBufferSize(drawSize.value))
const hazeCode=`
 varying vec3 pWorld;uniform vec2 screen;uniform sampler2D haze;uniform float elapsed;
 vec3 mistColor(float cloud){
  vec2 s=gl_FragCoord.xy/screen;
  vec3 tint=mix(vec3(.47,.45,.68),vec3(.83,.79,.95),cloud);
  return mix(tint,vec3(.5,.76,.9),smoothstep(1.15,1.95,s.x+s.y)*.65);
 }`
function hazy(mat,{moss=false,strength=1,stone=false,ground=false}={}){
 mat.customProgramCacheKey=()=>'haze'+moss+strength+stone+ground
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{screen:drawSize,haze:{value:mistMap},elapsed:time,mossMap:{value:stoneMaps[2]}})
  s.vertexShader='varying vec3 pWorld;'+(moss?'attribute float bend;varying float vWet;':'')+'\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npWorld=(modelMatrix*vec4(transformed,1.)).xyz;'+(moss?'vWet=bend;':''))
  s.fragmentShader=hazeCode+lakeCode+(moss?'varying float vWet;uniform sampler2D mossMap;':'')+'\n'+s.fragmentShader
  if(moss)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float patchy=texture2D(haze,pWorld.xz*.19).r*.62+texture2D(haze,pWorld.zx*.83).r*.38;
   float grown=smoothstep(.42,.72,vWet*.98+(patchy-.5)*1.05)*step(.02,vWet);
   vec3 mossy=texture2D(mossMap,pWorld.xz*.43).rgb;
   mossy=mix(mossy*vec3(1.75,1.35,.72),mossy*vec3(1.35,1.7,.9),smoothstep(.35,.9,vWet));
   diffuseColor.rgb=mix(diffuseColor.rgb,mossy,grown*.92);`)
  if(ground){
   Object.assign(s.uniforms,groundUniforms)
   s.fragmentShader=s.fragmentShader.replace('varying float vWet;',groundCode+'varying float vWet;')
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float dry=dryness(pWorld),damp=wetness(pWorld);
    vec4 relief=groundAt(pWorld.xz,dry);
    // Broad drifts of paler dust and darker packed earth.
    float drift=texture2D(haze,pWorld.xz*.071+.6).r*.65+texture2D(haze,pWorld.zx*.23).r*.35;
    diffuseColor.rgb*=mix(vec3(1.),relief.rgb*2.,.96)*mix(.88,mix(1.1,1.16,dry),smoothstep(.36,.64,drift));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.56,.5),damp*(1.-dry)*.9);
    // The waste is ash and lilac grey, darker where it is packed hard.
    float ash=dot(diffuseColor.rgb,vec3(.35,.5,.15));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.93,.85,1.09),vec3(1.05,.93,1.05),smoothstep(.38,.62,drift))*ash*mix(.84,1.04,smoothstep(.38,.62,drift)),dry*.8);`)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.7,damp*(1.-dry));`)
   .replace('#include <normal_fragment_maps>',`
    vec2 gx=dFdx(pWorld.xz),gy=dFdy(pWorld.xz);
    vec2 slope=vec2(groundAt(pWorld.xz+gx,dry).a,groundAt(pWorld.xz+gy,dry).a)-relief.a;
    slope*=mix(.24*(1.-.75*damp),.25,dry)*(1.-.7*grown);
    normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd()*.5+slope,faceDirection);`)
  }
  // Shared slab() stone, warm by the shore and lilac in the waste.
  if(stone)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float dry=smoothstep(-15.,-2.,pWorld.z-.3*pWorld.x);
   diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.35,.5,.15))),diffuseColor.rgb,.22)*${stone==='top'?'mix(vec3(.86,.75,.6),vec3(.7,.635,.645),dry)':'mix(vec3(.92,.84,.74),vec3(.88,.83,.92),dry)'};`)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 entry=lakeEntry(pWorld);
   float level=lakeCap(pWorld);
   if(pWorld.y<.06&&inLake(entry))outgoingLight=submerged(outgoingLight,pWorld,entry,level);
   else{
   float cloud=texture2D(haze,(pWorld.xz-pWorld.y*normalize(cameraPosition).xz)*.04+elapsed*.0028).r;
   float down=smoothstep(-1.1,6.4,-pWorld.y-1.05*smoothstep(-10.4,-9.,pWorld.z)-1.5*smoothstep(-4.4,-3.2,pWorld.z)-1.9*smoothstep(-.4,1.2,pWorld.z)+cloud*4.4-2.2);
   float away=smoothstep(12.,46.,-(pWorld.x+pWorld.z)*.7071-pWorld.y*.25+(cloud-.5)*7.);
   float veil=1.-(1.-down)*(1.-away*.9);
   float beam=gl_FragCoord.x/screen.x*.9-.55*gl_FragCoord.y/screen.y;
   outgoingLight*=.98+.3*smoothstep(.45,.75,texture2D(haze,vec2(beam*1.5,.4+elapsed*.001)).r);
   outgoingLight=mix(outgoingLight,mistColor(cloud),veil*${strength.toFixed(2)});}
   #include <opaque_fragment>`)
 }
 return mat
}
function buildMist(){
 for(let i=0;i<5;i++){
  const m=new T.ShaderMaterial({uniforms:{elapsed:time,haze:{value:mistMap},layer:{value:i},screen:drawSize},transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:'varying vec2 st;varying vec3 pWorld;void main(){st=uv;vec4 w=modelMatrix*vec4(position,1.);pWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:hazeCode.replace('varying vec3 pWorld;','')+`varying vec3 pWorld;varying vec2 st;uniform float layer;
    void main(){
     vec2 p=st*8.+layer*.31;
     float n=texture2D(haze,p+elapsed*.0045).r*.72+texture2D(haze,p*2.32-elapsed*.003).r*.28;
     gl_FragColor=vec4(mistColor(smoothstep(.2,.8,n))*1.02,(.02+.42*smoothstep(.3,.74,n))*(1.-layer*.19));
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
const cliffMap=grey(stoneMaps[1],62,1.45),soilMap=grey({image:ash},104,1.35),slabMap=grey(stoneMaps[0],34,1.05)
// The shared block builder (Scene_6 basalt.js) with this scene's lighter stone.
function blockStone(m){
 const i=stoneMaps.indexOf(m.map)
 if(i<2){m.map=m.bumpMap=[slabMap,cliffMap][i];m.bumpScale=.05}
 return hazy(m,{stone:['top','wall'][i]||false})
}

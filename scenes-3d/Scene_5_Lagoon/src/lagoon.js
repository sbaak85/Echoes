// One shared waterline. The rock shader receives light below the surface;
// a thin transparent layer above it handles the reflected half of the scene.
function buildLagoon(){
 const waterClock={value:0},sky={value:scene.background}
 const frameSize={value:new T.Vector2()}
 const waterCode=`
 uniform float lakeTime;
 uniform sampler2D lakeSky;
 uniform vec2 lakeSize;
 varying vec3 lakeWorld;
 float shore(vec2 p){
   return max(smoothstep(18.,26.,max(-p.x,abs(p.y))),smoothstep(15.,18.,p.y)*smoothstep(4.5,6.95,p.x));
 }
 vec3 depths(vec2 p){
   float depth=p.y+.41*sin(p.x*1.53)+1.1*sin(p.y*.97);
   float lit=1.-smoothstep(2.8,9.2,depth);
   float shafts=.5+.5*sin(p.x*2.7+p.y*2.+sin(p.x*.9+p.y*1.5));
   float sun=exp(-.024*dot(p-vec2(-10.,-4.),p-vec2(-10.,-4.)));
   return mix(vec3(.00038,.0012,.014),vec3(.001,.104,.22),lit)
          +vec3(.002,.22,.214)*(.59+.41*shafts)*sun;
 }
 float lace(vec2 p){
   // The difference between the closest wave fronts forms a web of focused light.
   float t=lakeTime*.62;
   p+=.17*sin(p.yx*2.4+vec2(t,-t))+.08*cos(p.yx*4.3+t);
   vec2 id=floor(p),f=fract(p),nearPair=vec2(6.);
   for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
     vec2 o=vec2(float(i),float(j)),k=id+o;
     vec2 phase=fract(sin(vec2(dot(k,vec2(48.1,15.7)),dot(k,vec2(27.3,41.2))))*4375.67);
     vec2 v=o+.5+.29*sin(t+phase*6.283)-f;
     float d=dot(v,v);
     nearPair=vec2(min(d,nearPair.x),min(max(d,nearPair.x),nearPair.y));
   }
   float e=nearPair.y-nearPair.x;
   return exp(-e*25.)+.14*exp(-e*4.);
 }`
 const below=`
 if(lakeWorld.y>0.){
   vec2 w=lakeWorld.xz+lakeWorld.y*vec2(.63,-.63);
   float cloud=.5+.22*sin(w.x*1.44+sin(w.y*2.15))+.21*sin(w.y*1.19+w.x*.74)+.13*cos(w.x*3.1-w.y*2.);
   outgoingLight*=mix(vec3(.55,.76,.98),vec3(1.61,1.34,1.08),smoothstep(.12,.74,cloud));
   float distant=smoothstep(13.,21.,-lakeWorld.x-lakeWorld.z);
   outgoingLight=mix(outgoingLight,vec3(.002,.055,.151),.81*distant);
   // Patina on splashed stone and streaks where the masonry meets water.
   float patina=sin(w.x*8.9+w.y*3.9)*cos(w.x*5.2-w.y*12.45)+.63*cos(3.1*w.x-7.7*w.y);
   float nearWater=(1.-smoothstep(.0,.61,lakeWorld.y+.126*patina))*(1.-smoothstep(5.4,7.,lakeWorld.x));
   outgoingLight=mix(outgoingLight,outgoingLight*vec3(.48,.78,.42)+vec3(.018,.048,.014),nearWater*.8);
   vec3 shine=normalize(vec3(-.2,.87,.41));
   float wet=max(0.,dot(normal,shine));
   outgoingLight+=vec3(.13,.26,.47)*nearWater*pow(wet,9.0)*(.64+.38*patina);
   if(lakeWorld.x<6.23)outgoingLight+=vec3(.008,.092,.053)*exp(-5.9*lakeWorld.y);
 }
 if(lakeWorld.y<.025 && lakeWorld.x<6.23 && abs(lakeWorld.z)<26. && lakeWorld.x> -26.){
   vec3 p=lakeWorld;
   float depth=max(0.,-p.y);
   float cap=abs(normalize(cross(dFdx(p),dFdy(p))).y);
   vec2 xy=p.xz+p.y*vec2(.31,-.47);
   float focused=lace(xy*2.1);
   float veil=.5+.5*sin(xy.x*4.8+sin(xy.y*3.+lakeTime*.45)+.5*sin(xy.x*9.));
   vec3 light=outgoingLight;
   float relief=clamp(dot(light,vec3(.25,.6,.15)),.0,1.);
   vec3 lit=light*vec3(.51,1.23,.49)+vec3(.045,.21,.095)*(.12+cap)*(.75+.50*veil);
   // Angle the caustic filaments across the caps, scattering sunbeams down
   // the joints in the basalt. The paved pools stay shallow and moss-green.
   float plaza=smoothstep(-3.,-2.7,p.x)*smoothstep(-1.,.5,4.1-p.z)*smoothstep(-4.3,-3.6,p.z);
   float shafts=.5+.5*sin(15.*(p.z-p.x+.07*p.y)+sin(12.*p.x+4.*p.z));
   lit+=vec3(.12,.27,.13)*(.27+.63*shafts)*(.24+veil)*(1.-cap)*exp(-depth*.41);
   lit+=vec3(1.14,1.9,.73)*focused*(.093+1.54*cap)*(.76+relief)*exp(-depth*.36);
   lit+=vec3(.095,.31,.11)*cap*(.45+veil);
   lit*=mix(vec3(1.),vec3(.51,.51,.55),plaza);
   lit*=exp(-depth*vec3(1.12,.47,.29));
   vec3 ray=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
   vec2 top=p.xz-ray.xz*p.y/ray.y;
   if(top.x>7. || top.x< -26. || abs(top.y)>26.)discard;
   vec3 deep=depths(top);
   lit+=vec3(0.,.134,.201)*(.85+.3*veil)*exp(-depth*.44);
   float ponds=plaza*smoothstep(.21,.34,depth)*(1.-smoothstep(.36,.49,depth));
   float reedBed=smoothstep(-1.,-.65,-p.x)*smoothstep(.5,1.45,-p.z)+smoothstep(1.82,2.02,p.z);
   vec3 pool=lit*vec3(.36,.52,.28)+vec3(.001,.044,.045);
   lit=mix(lit,pool,ponds*min(1.,.55+.53*reedBed));
   outgoingLight=mix(outgoingLight,deep*(1.-ponds*.82)+lit*(1.-smoothstep(2.1,7.1,depth)),smoothstep(-.025,.16,depth+.015));
   outgoingLight+=vec3(.08,.27,.23)*exp(-abs(p.y)*65.);
   float mist=shore(top);
   outgoingLight=mix(outgoingLight,texture2D(lakeSky,gl_FragCoord.xy/lakeSize).rgb,mist);
 }else if(lakeWorld.y< -1.){
   outgoingLight=mix(outgoingLight,texture2D(lakeSky,gl_FragCoord.xy/lakeSize).rgb,smoothstep(1.,12.,-lakeWorld.y));
 }
 #include <opaque_fragment>`
 const patched=new Set()
 function submerge(o){
   if(o.userData.keepSeparate||o===jungle||o.geometry?.attributes.bend)return
   if(o.isMesh){
     for(const m of [].concat(o.material)){
       if(!m || patched.has(m)||!(m.isMeshStandardMaterial||m.isMeshBasicMaterial))continue
       const previous=m.onBeforeCompile,prevKey=m.customProgramCacheKey()
       patched.add(m)
       m.onBeforeCompile=function(s,r){
         previous.call(this,s,r)
         s.uniforms.lakeTime=waterClock
         s.uniforms.lakeSky=sky
         s.uniforms.lakeSize=frameSize
         s.vertexShader='varying vec3 lakeWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`
           #include <project_vertex>
           lakeWorld=(inverse(viewMatrix)*mvPosition).xyz;`)
         s.fragmentShader=waterCode+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',below)
       }
       m.customProgramCacheKey=()=>prevKey+':immersed'
       m.needsUpdate=true
     }
   }
   for(const child of o.children)submerge(child)
 }
 submerge(scene)

 // Use an oblique near clip on the reflected orthographic camera. Only
 // above-water geometry reaches the target. No extra shadow pass is needed.
 const mirror=new T.OrthographicCamera()
 const reflected=new T.WebGLRenderTarget(960,640,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const mirrorPV={value:new T.Matrix4()},oldPV=new T.Matrix4()
 const dir=new T.Vector3(),reflectUp=new T.Vector3(),clear=new T.Color()
 const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4()
 let nextReflection=-1
 function updateReflection(t){
   camera.updateMatrixWorld()
   const vp=mirrorPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   if(oldPV.equals(vp)&&t<nextReflection){
     vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
     return
   }
   oldPV.copy(vp)
   nextReflection=t+.18
   mirror.copy(camera,false)
   mirror.position.y*=-1
   camera.getWorldDirection(dir);dir.y*=-1
   reflectUp.setFromMatrixColumn(camera.matrixWorld,1);reflectUp.y*=-1
   mirror.up.copy(reflectUp)
   mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld()
   plane.setComponents(0,1,0,-.008).applyMatrix4(mirror.matrixWorldInverse)
   clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
   corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirror.projectionMatrixInverse)
   clip.multiplyScalar(2/clip.dot(corner))
   const p=mirror.projectionMatrix.elements
   p[2]=clip.x;p[6]=clip.y;p[10]=clip.z;p[14]=clip.w-1
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   const bg=scene.background,target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
   renderer.getClearColor(clear)
   water.visible=false;scene.background=null
   try{
     renderer.setRenderTarget(reflected)
     renderer.setClearColor(0,0)
     renderer.render(scene,mirror)
   }finally{
     renderer.setRenderTarget(target)
     renderer.setClearColor(clear,alpha)
     scene.background=bg;water.visible=true
   }
 }

 // The floor is clipped by the viewing ray's intersection with the water.
 // This keeps the edge of the lagoon anchored to its banks even at low angles.
 const basin=`
   float mist(vec2 p){
     float edge=smoothstep(18.,26.,max(-p.x,abs(p.y)));
     return max(edge,smoothstep(15.,18.,p.y)*smoothstep(4.5,6.95,p.x));
   }`
 const surface=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{lakeTime:waterClock,reflection:{value:reflected.texture},mirrorPV,sky,frameSize},
   vertexShader:`
   varying vec3 pos;
   void main(){
     vec4 w=modelMatrix*vec4(position,1.);
     pos=w.xyz;
     gl_Position=projectionMatrix*viewMatrix*w;
   }`,
   fragmentShader:`
   varying vec3 pos;
   ${basin}
   uniform sampler2D sky,reflection;
   uniform mat4 mirrorPV;
   uniform vec2 frameSize;
   uniform float lakeTime;
   float hash(vec2 p){
     vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
     v+=dot(v,v.yzx+33.33);
     return fract((v.x+v.y)*v.z);
   }
   float silk(vec2 p){
     vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
     float t=lakeTime;
     vec2 u=pos.xz;
     vec2 q=vec2(u.x-u.y,u.x+u.y)*.707107;
     vec2 swell=vec2(silk(q*vec2(1.,2.3)-t*.19),silk(q*vec2(1.3,3.1)+t*.28))-.5;
     vec2 fine=q+vec2(.19,.12)*swell;
     vec2 chop=vec2(silk(fine*vec2(5.,15.)+t*vec2(.73,-.86)),silk(fine*vec2(8.,22.)-t*vec2(.52,-1.02)))-.5;
     vec2 slope=chop*.61+swell*.39;
     float stripe=sin(fine.y*30.+slope.x*3.+t*1.9+sin(fine.x*8.-t));
     vec4 r=mirrorPV*vec4(pos,1.);
     vec2 uv=.5+.5*r.xy/r.w+vec2(.022,.028)*slope+vec2(.0028,.0016)*stripe;
     vec4 mirrorCol=texture2D(reflection,clamp(uv,.001,.999),-.65);
     // Only the ripples and a soft sky reflection remain at a distance.
     mirrorCol.a*=1.-.78*smoothstep(6.3,10.8,u.y);
     float rim=pow(1.-abs(viewMatrix[1][2]),4.);
     float shimmer=smoothstep(.17,.37,slope.x+.12*stripe);
     float glitter=smoothstep(.38,.49,slope.x+.135*stripe+.12*chop.y);
     float cluster=.18+.82*smoothstep(.25,.72,silk(q*.47+vec2(t*.053,0.)));
     float flash=cluster*(shimmer*.214+glitter*.78);
     vec3 veil=vec3(.004,.066,.13)+vec3(.016,.079,.1)*(stripe*.24+swell.x+.5);
     vec3 col=mix(veil,mirrorCol.rgb*vec3(1.04,1.08,.99)+.035*veil,mirrorCol.a);
     col+=flash*vec3(1.4,1.7,1.75);
     float opacity=.101+.48*mirrorCol.a+.23*rim+flash*.8;
     float farEdge=mist(pos.xz);
     col=mix(col,texture2D(sky,gl_FragCoord.xy/frameSize).xyz,farEdge);
     gl_FragColor=vec4(col,mix(min(.99,opacity),1.,farEdge));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 })
 const geo=new T.PlaneGeometry(33,52).rotateX(-Math.PI/2)
 const water=new T.Mesh(geo,surface)
 water.name='Lagoon • sunlit ripples and planar reflection'
 water.position.x=-9.5
 water.renderOrder=2
 const floor=new T.Mesh(new T.PlaneGeometry(214,214).rotateX(-Math.PI/2),new T.ShaderMaterial({
   uniforms:{sky,frameSize},
   vertexShader:surface.vertexShader,
   fragmentShader:`
     varying vec3 pos;
     uniform sampler2D sky;
     uniform vec2 frameSize;
     ${basin}
     ${waterCode}
     void main(){
       vec3 ray=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
       vec2 top=pos.xz-ray.xz*pos.y/ray.y;
       if(top.x>7. || top.x< -26. || abs(top.y)>26.) discard;
       vec3 bg=texture2D(sky,gl_FragCoord.xy/frameSize).rgb;
       gl_FragColor=vec4(mix(depths(top),bg,mist(top)),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
 }))
 floor.name='Abyss';floor.position.set(-9.5,-11.8,0)
 scene.add(floor,water)
 onFrame.push(t=>{
   waterClock.value=t
   renderer.getDrawingBufferSize(frameSize.value)
   updateReflection(t)
 })
}

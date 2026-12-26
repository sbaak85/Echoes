// The water of Scene_4_Grove (沉水石庭), fitted to this beach: light below the surface is added to
// every material that is seen through the lake, and a thin sheet above it carries ripples, glints
// and the mirrored scene. The rim still dissolves into this scene's pale mist.
const lakeSpan={x:17,far:-46,over:.6}
const lakeCode=`
 float lakeEdge(vec2 p){return clamp(1.-smoothstep(-44.,-33.,p.y)+smoothstep(13.,16.8,abs(p.x)),0.,1.);}
 float offshore(vec2 p){return -21.6+.5*sin(p.x*.55+1.)+.3*sin(p.x*1.32)-p.y;}
 // A hair inside the sheet of water, so its rim always covers what lies below.
 bool inLake(vec2 p){return abs(p.x)<${(lakeSpan.x-.06).toFixed(2)}&&p.y>${(lakeSpan.far+.06).toFixed(2)}&&offshore(p)>-${lakeSpan.over};}
 // Where the line of sight enters the water. The camera is orthographic.
 vec2 lakeEntry(vec3 p){vec3 ray=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);return p.xz-ray.xz*p.y/ray.y;}
 vec3 lakeDepths(vec2 p){
  float far=offshore(p)+.51*sin(p.x*1.53)+1.1*sin(p.x*.41+p.y*.97);
  float lit=1.-smoothstep(3.,11.5,far);
  float shafts=.5+.5*sin(p.x*2.7+p.y*2.+sin(p.x*.9+p.y*1.5));
  vec2 s=vec2((p.x-1.)*.55,far-2.);
  float sun=exp(-.02*dot(s,s));
  return mix(vec3(.0004,.005,.047),vec3(.001,.079,.122),lit)+vec3(.002,.22,.214)*(.59+.41*shafts)*sun;
 }
 float lakeLace(vec2 p){
  // The difference between the closest wave fronts forms a web of focused light.
  float t=elapsed*.62;
  p+=.17*sin(p.yx*2.4+vec2(t,-t))+.08*cos(p.yx*4.3+t);
  vec2 id=floor(p),f=fract(p),n=vec2(6.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 o=vec2(float(i),float(j)),k=id+o;
   vec2 phase=fract(sin(vec2(dot(k,vec2(48.1,15.7)),dot(k,vec2(27.3,41.2))))*4375.67);
   vec2 v=o+.5+.29*sin(t+phase*6.283)-f;float d=dot(v,v);
   n=vec2(min(d,n.x),min(max(d,n.x),n.y));
  }
  float e=n.y-n.x;return exp(-e*25.)+.14*exp(-e*4.);
 }
 // cap: 1 on level faces, 0 on walls. Derivatives must be taken outside any branch.
 float lakeCap(vec3 p){vec3 n=cross(dFdx(p),dFdy(p));return abs(n.y)/max(length(n),1e-9);}
 vec3 submerged(vec3 light,vec3 p,vec2 top,float cap){
  float depth=max(0.,-p.y);
  vec2 xy=p.xz+p.y*vec2(.31,-.47);
  float focused=lakeLace(xy*2.1)*(.72+.28*sin(xy.x*2.4-xy.y*3.3+elapsed));
  float veil=.5+.5*sin(xy.x*4.8+sin(xy.y*3.+elapsed*.45)+.5*sin(xy.x*9.));
  float relief=clamp(dot(light,vec3(.25,.6,.15)),0.,1.);
  vec3 lit=light*vec3(.36,1.08,.31)*.62+vec3(.045,.21,.095)*(.12+cap)*(.75+.5*veil);
  float shafts=.5+.5*sin(15.*(p.z-p.x+.07*p.y)+sin(12.*p.x+4.*p.z));
  lit+=vec3(.12,.27,.13)*(.27+.63*shafts)*(.24+veil)*(1.-cap)*exp(-depth*.41);
  lit+=vec3(1.14,1.9,.73)*focused*(.093+1.54*cap)*(.76+relief)*exp(-depth*.36)*.8;
  lit+=vec3(.034,.197,.047)*cap*(.45+veil);
  lit*=exp(-depth*vec3(1.21,.65,.33));
  lit+=vec3(0.,.069,.116)*(.85+.3*veil)*exp(-depth*.44);
  vec3 under=lakeDepths(top)+lit*(1.-smoothstep(2.1,7.1,depth));
  // Sand shows through the first hand's breadth of water, then the lagoon takes over.
  return mix(light,under,smoothstep(-.018,.36,depth))+vec3(.023,.045,.039)*exp(-abs(p.y)*59.);
 }`

function buildLake(){
 const mirror=new T.OrthographicCamera(),reflected=new T.WebGLRenderTarget(960,640,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const mirrorPV={value:new T.Matrix4()},oldPV=new T.Matrix4(),dir=new T.Vector3(),up=new T.Vector3(),clear=new T.Color()
 const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4()
 const surface=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{elapsed:time,haze:{value:mistMap},reflection:{value:reflected.texture},mirrorPV},
  vertexShader:'varying vec3 pWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);pWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:hazeCode+lakeCode+`
   uniform sampler2D reflection;uniform mat4 mirrorPV;
   float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
   float silk(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    float t=elapsed;vec2 u=pWorld.xz,q=vec2(u.x-u.y,u.x+u.y)*.707107;
    vec2 swell=vec2(silk(q*vec2(1.,2.3)-t*.19),silk(q*vec2(1.3,3.1)+t*.28))-.5;
    vec2 fine=q+vec2(.19,.12)*swell;
    vec2 chop=vec2(silk(fine*vec2(5.,15.)+t*vec2(.73,-.86)),silk(fine*vec2(8.,22.)-t*vec2(.52,-1.02)))-.5;
    vec2 slope=chop*.61+swell*.39;
    float stripe=sin(fine.y*30.+slope.x*3.+t*1.9+sin(fine.x*8.-t));
    vec4 m=mirrorPV*vec4(pWorld,1.);
    vec2 at=.5+.5*m.xy/m.w+vec2(.022,.028)*slope+vec2(.0028,.0016)*stripe;
    vec4 mirrorCol=texture2D(reflection,clamp(at,.001,.999),-.65);mirrorCol.a*=.76*(1.-smoothstep(0.,.19,viewMatrix[2][2]));
    float rim=pow(1.-abs(viewMatrix[1][2]),4.);
    float shimmer=smoothstep(.17,.37,slope.x+.12*stripe),glitter=smoothstep(.38,.49,slope.x+.135*stripe+.12*chop.y);
    float cluster=.18+.82*smoothstep(.25,.72,silk(q*.47+vec2(t*.053,0.)));
    float flash=cluster*(shimmer*.185+glitter*.79)*smoothstep(.2,1.1,offshore(u));
    vec3 veil=vec3(.004,.066,.13)+vec3(.016,.079,.1)*(stripe*.24+swell.x+.5);
    vec3 col=mix(veil,mirrorCol.rgb*vec3(1.04,1.08,.99)+.035*veil,mirrorCol.a)+flash*vec3(1.4,1.7,1.75);
    float opacity=.082+.46*mirrorCol.a+.23*rim+flash*.8,edge=lakeEdge(u);
    // A thin, broken lace of foam retreats over the wet sand. Let the wave
    // edge dissolve before the opaque shore takes over.
    float dist=offshore(u)+.084*sin(t*1.48+u.x*1.24)+.135*swell.y+.045*chop.x;
    float wash=exp(-abs(dist-.59)*12.)+.42*exp(-abs(dist-1.02-swell.x*.31)*19.);
    float foam=wash*smoothstep(.19,.72,silk(fine*vec2(23.,32.)+slope+t*.32))*(.42+cluster);
    col=mix(col,vec3(.87,1.04,.96),min(1.,foam*2.5));
    opacity=(opacity+.84*foam)*smoothstep(.21,.41,dist);
    float cloud=texture2D(haze,u*.04+elapsed*.0028).r;
    gl_FragColor=vec4(mix(col,mistColor(cloud),edge),mix(min(.99,opacity),1.,edge));
    #include <colorspace_fragment>
   }`})
 const pos=[],idx=[],nx=136,nz=64
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=lakeSpan.x*(2*i/nx-1),end=shoreline(x)+lakeSpan.over
  pos.push(x,0,lakeSpan.far+(end-lakeSpan.far)*j/nz)
  if(i&&j){const a=j*(nx+1)+i;idx.push(a-nx-2,a-1,a,a-nx-2,a,a-nx-1)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx)
 const lake=mesh(g,surface,scene,'Lagoon water');lake.castShadow=lake.receiveShadow=false;lake.renderOrder=6
 // Deep water behind everything seen through the lake; it lies above the topmost sheet of mist.
 const abyss=mesh(new T.PlaneGeometry(150,150).rotateX(-pi/2),new T.ShaderMaterial({uniforms:{elapsed:time},vertexShader:surface.vertexShader,
  fragmentShader:'varying vec3 pWorld;uniform float elapsed;'+lakeCode+`
   void main(){vec2 top=lakeEntry(pWorld);if(!inLake(top))discard;gl_FragColor=vec4(lakeDepths(top),1.);
    #include <colorspace_fragment>
   }`}),scene,'Lagoon water abyss')
 abyss.position.y=-8.6;abyss.castShadow=abyss.receiveShadow=false
 // Only what stands beyond the water can be mirrored. From the home side that is empty mist, so the
 // second pass runs only when the camera looks back at the land, and only when the view changes.
 let blank=false
 onFrame.push(()=>{
  camera.updateMatrixWorld();camera.getWorldDirection(dir)
  const idle=dir.z<-.2,vp=mirrorPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(idle&&blank)return
  if(!idle&&!blank&&oldPV.equals(vp)){vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);return}
  oldPV.copy(vp);blank=idle
  if(!idle){
   mirror.copy(camera,false);mirror.position.y*=-1;dir.y*=-1
   up.setFromMatrixColumn(camera.matrixWorld,1);up.y*=-1;mirror.up.copy(up)
   mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld()
   plane.setComponents(0,1,0,-.008).applyMatrix4(mirror.matrixWorldInverse)
   clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
   corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirror.projectionMatrixInverse)
   clip.multiplyScalar(2/clip.dot(corner))
   const p=mirror.projectionMatrix.elements
   p[2]=clip.x;p[6]=clip.y;p[10]=clip.z;p[14]=clip.w-1
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
  }
  const bg=scene.background,target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();renderer.getClearColor(clear)
  lake.visible=abyss.visible=false;scene.background=null
  try{renderer.setRenderTarget(reflected);renderer.setClearColor(0,0);if(idle)renderer.clear();else renderer.render(scene,mirror)}
  finally{renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);scene.background=bg;lake.visible=abyss.visible=true}
 })
}

// The shelf off the beach: clusters of the shared square blocks stepping down into the deep.
// They stay well over one step (.34 m) below the sand, so nobody can wade out on them.
// The sand runs out from the beach and falls away into deep water, never steeper than the view.
const sandFall=d=>{const e=max(0,d-1.5);return seabed(min(d,1.5))-.26*e-(e<3?.11*e*e:.99+.66*(e-3))}
function buildShelf(){
 const kept=[surfaces[0],surfaces[1]],was=seed;seed=60413
 surfaces[0]=new Batch(kept[0].m,ruins,'Lagoon water shelf tops');surfaces[1]=new Batch(kept[1].m,ruins,'Lagoon water shelf')
 for(let i=-19;i<19;i++)for(let j=-46;j<-22;j++){
  const x=(i+.5)*P,z=(j+.5)*P,d=shoreline(x)-z
  if(d<1.7||d>13||abs(x)>17)continue
  const n=.5+.5*wave(x*.62+3,z*.74-2),keep=n-.028*max(0,d-3)
  if(keep<.44-.16*clamp((4.2-d)/1.6)||hash(i,j,71)<.12)continue
  const y=-.72-.13*max(0,d-2)-1.5*clamp((.7-keep)*2.4)*hash(i,j,72),half=hash(i,j,73)<.3
  for(let a=0;a<(half?2:1);a++)for(let b=0;b<(half?2:1);b++){
   if(half&&r()<.25)continue
   const w=half?G:P
   slab(x+(half?(a-.5)*G:0),z+(half?(b-.5)*G:0),w-.02,w-.02,y-r(0,half?.5:.12),7.5,0,.07,1)
  }
 }
 surfaces[0].flush();surfaces[1].flush();[surfaces[0],surfaces[1]]=kept;seed=was
}

// Two shaded seep pools on the canyon floor: clear shallow water over sand,
// sky reflection by fresnel, a sun glint and slow drifting ripples.
const viewDir={value:new V(0,-1,0)}
const SUN_DIR=new V(-.62,.5,.32).normalize() // toward the sun (world space)
const SUN_C=SUN_DIR.clone().applyAxisAngle(new V(0,1,0),-THETA) // same, in canyon frame
const poolMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 uniforms:{tScene:time,viewDir,sunDir:{value:SUN_DIR}},
 vertexShader:`varying vec3 posW;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);posW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 posW;varying vec2 vUv;uniform float tScene;uniform vec3 viewDir,sunDir;
 ${noiseGLSL}
 void main(){
  vec2 p=posW.xz;
  float e=.12,t=tScene*.12;
  float h0=fbm2(p*.9+t),hx=fbm2(p*.9+vec2(e,0)+t),hy=fbm2(p*.9+vec2(0,e)+t);
  vec3 n=normalize(vec3(-(hx-h0)/e*.12,1.,-(hy-h0)/e*.12));
  vec3 v=-normalize(viewDir);
  float fres=.04+.96*pow(1.-max(dot(n,v),0.),5.);
  float edge=smoothstep(.0,.35,1.-length(vUv-.5)*2.);
  vec3 body=mix(vec3(.16,.2,.17),vec3(.05,.12,.13),edge);
  vec3 r=reflect(-v,n);
  vec3 sky=mix(vec3(.55,.62,.68),vec3(.35,.55,.78),smoothstep(0.,.8,r.y));
  vec3 col=mix(body,sky,fres*.8+.12);
  col+=vec3(1.,.86,.62)*pow(max(dot(r,sunDir),0.),220.)*2.5;
  gl_FragColor=vec4(col,(.55+fres*.35)*smoothstep(0.,.08,edge));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
})
for(const [x,y,rad] of POOLS){
 const m=new T.Mesh(new T.CircleGeometry(rad*1.25,48).rotateX(-pi/2),poolMat)
 m.position.copy(W(x,y,-.3));m.name='Seep pool';m.renderOrder=2;G.water.add(m)
}
onFrame.push(()=>camera.getWorldDirection(viewDir.value))

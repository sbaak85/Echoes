seed=2120102405
// Backlit ice, crater rims and reflected earthlight on the night side.
scene.add(camera)
const moonMat=new T.ShaderMaterial({
 depthWrite:false,transparent:true,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 st;
 float hash(vec2 p){vec3 q=fract(p.xyx*.1079);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
  vec2 p=(st-.5)*6.;float d=length(p);
  vec3 normal=vec3(p,sqrt(max(0.,1.-d*d)));
  vec2 u=p*(1.+d*d*.25);
  float f=n(u*3.4)*.57+n(u*8.)*.24+n(u*16.)*.12+n(u*39.)*.07;
  float phase=.34+.67*max(0.,dot(normal,normalize(vec3(.77,.24,.54))));
  vec3 c=mix(vec3(.085,.36,.79),vec3(.99,1.,1.),smoothstep(.35,.55,f))*phase;
  c+=vec3(.22,.52,.68)*pow(min(1.,d),4.)+.41*smoothstep(.93,1.,d);
  float disc=1.-smoothstep(.98,1.013,d);
  gl_FragColor=vec4(mix(vec3(.16,.62,.99),c,disc),mix(exp(-3.16*abs(d-1.))*.68,1.,disc));
  #include <colorspace_fragment>
 }`})
const moon=new T.Mesh(new T.PlaneGeometry(),moonMat)
moon.name='Moon • pale satellite';camera.add(moon);moon.renderOrder=-3
onFrame.push(()=>{
 const w=camera.right/camera.zoom,h=camera.top/camera.zoom,d=min(w,h)
 moon.position.set(w*.37,h-d*.17,-camera.position.distanceTo(controls.target)-5.3)
 moon.scale.setScalar(d*.39)
})
// Motes drift near the meadow, never on the screen plane.
const spores=new T.BufferGeometry(),dust=[]
for(let j=0;j<181;j++)dust.push(r(4.4,9.7),r(1.95,3.38),r(-8.97,-5.12))
spores.setAttribute('position',new T.Float32BufferAttribute(dust,3))
const motes=new T.Points(spores,new T.ShaderMaterial({
 uniforms:{clock:time,sz:{value:1},disc:{value:soft}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float clock,sz;varying float alpha;
 void main(){float k=position.x*51.+position.z*29.;float t=clock*.43+k;alpha=pow(max(0.,sin(t*1.46)),3.)*.78;
 vec3 p=position+.137*vec3(cos(t),sin(.87*t),sin(.43*t));
 gl_PointSize=max(1.3,(.031+alpha*.058)*sz);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D disc;varying float alpha;void main(){gl_FragColor=vec4(.42,.98,1.,texture2D(disc,gl_PointCoord).a*alpha);}`
}))
air.add(motes)
onFrame.push(()=>{motes.material.uniforms.sz.value=view.height*camera.zoom/(camera.top-camera.bottom)})
for(let i=0;i<73;i++){
 let x=r(-15,6),z=r(-16,-5)
 if(x+z>-8.4)continue
 let y=r(-6,-2.1)
 glow(x,y,z,r(3,8),0x257eee,r(.13,.39),.66)
}

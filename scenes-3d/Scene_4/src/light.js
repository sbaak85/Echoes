// Late-afternoon sun low in the west: the east wall glows, the west wall and
// the canyon floor sit in cool blue shade. Dust drifts in the light.
{
 const cv=document.createElement('canvas');cv.width=4;cv.height=512;const c=cv.getContext('2d')
 const g=c.createLinearGradient(0,0,0,512)
 g.addColorStop(0,'#3f6c94');g.addColorStop(.55,'#9fb4bf');g.addColorStop(.8,'#e8c39a');g.addColorStop(1,'#c88a62')
 c.fillStyle=g;c.fillRect(0,0,4,512)
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;scene.background=t
}
const hemi=new T.HemisphereLight(0xa8c8ec,0xb07850,2.7);G.light.add(hemi)
const sun=new T.DirectionalLight(0xffd2a0,3.2)
sun.position.copy(SUN_DIR).multiplyScalar(60);sun.target.position.set(0,0,0)
sun.castShadow=true;sun.shadow.mapSize.set(4096,4096)
Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:140})
sun.shadow.bias=-.0004;sun.shadow.normalBias=.04
scene.add(sun,sun.target)
// warm bounce from the sunlit east wall into the canyon
const bounce=new T.DirectionalLight(0xffb27a,1.1);bounce.position.copy(SUN_DIR).multiplyScalar(-30).setY(6);scene.add(bounce)

// ---------------------------------------------------------------- dust motes
{
 const n=520,p=new Float32Array(n*3),ph=new Float32Array(n)
 for(let i=0;i<n;i++){const y=r(-24,22),x=cx(y)+r(-6,6);p.set([x,r(.5,12),y],i*3);ph[i]=r(0,tau)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('ph',new T.BufferAttribute(ph,1))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tScene:time,px:{value:renderer.getPixelRatio()}},
  vertexShader:`attribute float ph;uniform float tScene,px;varying float a;void main(){vec3 p=position;p.x+=sin(tScene*.15+ph)*1.2;p.y+=sin(tScene*.2+ph*2.)*.6;p.z+=cos(tScene*.13+ph)*.8;
   a=.35+.35*sin(tScene*.8+ph*3.);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(1.6+fract(ph)*2.)*px;}`,
  fragmentShader:`varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.86,.66)*a*smoothstep(.5,0.,d),1.);}`})
 const pts=new T.Points(g,m);pts.name='Dust motes';G.light.add(pts)
}

// ---------------------------------------------------------------- glow sticks waiting on their ledges (unlit cue)
for(const p of BEACONS){
 const m=new T.Mesh(new T.CylinderGeometry(.03,.03,.32,8),new T.MeshStandardMaterial({color:0xc8ffe8,emissive:0x5cffc0,emissiveIntensity:1.6}))
 m.position.copy(p).add(new V(0,-.2,0));m.rotation.z=1.2;m.name='Glow stick';G.props.add(m)
 const l=new T.PointLight(0x7dffd0,1.2,3.5,2);l.position.copy(p).add(new V(0,.1,0));G.light.add(l)
}

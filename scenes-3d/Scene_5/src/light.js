// Night: deep blue-violet sky with two moons and stars, cool moonlight from
// the north-east, the beacon as the warm heart of the crater.
{
 const W2=1024,H2=1024,cv=document.createElement('canvas');cv.width=W2;cv.height=H2;const c=cv.getContext('2d')
 const g=c.createLinearGradient(0,0,0,H2)
 g.addColorStop(0,'#05060f');g.addColorStop(.45,'#111a3a');g.addColorStop(.8,'#2a2a52');g.addColorStop(1,'#3a2c48')
 c.fillStyle=g;c.fillRect(0,0,W2,H2)
 for(let i=0;i<900;i++){const y=r(0,H2*.8)**1.08,s=r(.4,1.6);c.fillStyle=`rgba(${r(200,255)},${r(210,255)},255,${r(.25,.9)*(1-y/H2)})`;c.beginPath();c.arc(r(0,W2),y,s,0,tau);c.fill()}
 // faint band of the galaxy
 c.save();c.translate(W2*.5,H2*.3);c.rotate(-.5);const gb=c.createLinearGradient(0,-90,0,90);gb.addColorStop(0,'rgba(140,150,220,0)');gb.addColorStop(.5,'rgba(140,150,220,.12)');gb.addColorStop(1,'rgba(140,150,220,0)');c.fillStyle=gb;c.fillRect(-900,-90,1800,180);c.restore()
 const moon=(x,y,rad,col,glow)=>{const h=c.createRadialGradient(x,y,rad*.8,x,y,rad*glow);h.addColorStop(0,col.replace('A','.35'));h.addColorStop(1,col.replace('A','0'));c.fillStyle=h;c.beginPath();c.arc(x,y,rad*glow,0,tau);c.fill()
  c.fillStyle=col.replace('A','1');c.beginPath();c.arc(x,y,rad,0,tau);c.fill()
  c.fillStyle='rgba(0,0,0,.12)';for(let k=0;k<9;k++){c.beginPath();c.arc(x+r(-.6,.6)*rad,y+r(-.6,.6)*rad,r(.08,.22)*rad,0,tau);c.fill()}}
 moon(W2*.78,H2*.16,34,'rgba(226,232,255,A)',3.2)
 moon(W2*.62,H2*.24,13,'rgba(255,214,190,A)',3)
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;scene.background=t
}
const hemi=new T.HemisphereLight(0x7088d0,0x3a2c40,3.4);G.light.add(hemi)
const moonLight=new T.DirectionalLight(0xb4c4ff,2.8)
moonLight.position.copy(MOON_DIR).multiplyScalar(60)
moonLight.castShadow=true;moonLight.shadow.mapSize.set(4096,4096)
Object.assign(moonLight.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:140})
moonLight.shadow.bias=-.0004;moonLight.shadow.normalBias=.04
scene.add(moonLight,moonLight.target)
// the beacon as a mirrored glow
scene.updateMatrixWorld(true)
{
 const lp=new V();PROBE.light.getWorldPosition(lp)
 GLOWS.unshift({pos:lp,color:new C(1,.7,.4),size:.9,k:()=>.25+PROBE.env()*2.2})
}

// ---------------------------------------------------------------- spores: few, slow, comfortable
{
 const n=140,p=new Float32Array(n*3),ph=new Float32Array(n)
 for(let i=0;i<n;i++){const a=r(0,tau),rr=r(0,14);p.set([cos(a)*rr,r(.6,9),sin(a)*rr],i*3);ph[i]=r(0,tau)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('ph',new T.BufferAttribute(ph,1))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tScene:time,px:{value:renderer.getPixelRatio()}},
  vertexShader:`attribute float ph;uniform float tScene,px;varying float a;varying float hue;void main(){vec3 p=position;p.x+=sin(tScene*.12+ph)*1.1;p.y+=sin(tScene*.17+ph*2.)*.7;p.z+=cos(tScene*.1+ph)*1.;
   a=.25+.5*pow(.5+.5*sin(tScene*.6+ph*3.),3.);hue=fract(ph*.7);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(2.+fract(ph)*2.5)*px;}`,
  fragmentShader:`varying float a;varying float hue;void main(){float d=length(gl_PointCoord-.5);vec3 c=mix(vec3(.45,1.,.9),vec3(.8,.6,1.),step(.6,hue));gl_FragColor=vec4(c*a*smoothstep(.5,0.,d),1.);}`})
 const pts=new T.Points(g,m);pts.name='Spores';G.light.add(pts)
}

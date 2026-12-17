// Tapered, feather-edged volumes in world space. Rays fan out through
// canopy gaps and the individual strands pulse at different frequencies.
function buildShafts(){
 const light=lamp(air,-10,3.45,1,0xffce65,18,8.7)
 air.userData.keepSeparate=true
 function shaft(x,z,h,w,alpha,tilt){
  const geometry=new T.CylinderGeometry(w*.24,w,h,32,10,true)
  const mat=new T.ShaderMaterial({
   uniforms:{t:time,strength:{value:alpha},offset:{value:r(1,99)}},
   transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,
   vertexShader:`
    varying vec2 st;
    varying vec3 norm;
    void main(){
     st=uv;norm=normalMatrix*normal;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    uniform float t,strength,offset;
    varying vec2 st;
    varying vec3 norm;
    void main(){
     float band=sin(st.x*37.699+offset+t*.26);
     float mask=pow(abs(normalize(norm).z),1.24)*smoothstep(.0,.25,st.y)*(1.-smoothstep(.68,1.,st.y));
     mask*=.78+.066*sin(offset+t*.66)+.106*band+.077*cos(st.x*113.097+t*.31);
     gl_FragColor=vec4(1.,.79,.33,strength*mask);
    }`
  })
  const o=mesh(geometry,mat,air,'Shaft • canopy')
  o.position.set(x-tilt*.5,h*.5-.25,z+tilt*.13)
  o.geometry.applyMatrix4(new T.Matrix4().makeShear(0,0,-tilt/h,tilt*.26/h,0,0))
  o.renderOrder=4;o.castShadow=o.receiveShadow=false
 }
 shaft(-10,1,8.8,2.34,.17,3.2)
 for(let i=0;i<10;i++)shaft(-10.53+r(-1.91,1.86),1.12+r(-1.16,1.39),r(6.5,9.3),r(.084,.48),r(.108,.221),3.46)
 for(let i=0;i<5;i++)shaft(-3.17+r(-.76,.54),2.22+r(-.3,1.2),r(5.5,7.4),r(.13,.62),r(.085,.157),2.37)
 const count=196,g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(new Float32Array(count*3),3)
 const particles=Array.from({length:count},(_,i)=>[i<143?-10:-3.2,i<143?1:2.61,r(0,tau),r(.32,2.8),r(0,4.7),r(.15,.52)])
 g.setAttribute('position',pos)
 const motes=new T.Points(g,new T.PointsMaterial({color:0xffe780,map:soft,transparent:true,opacity:.89,depthWrite:false,blending:T.AdditiveBlending}))
 motes.name='Dust • scattered light';motes.frustumCulled=false;motes.renderOrder=5;air.add(motes)
 onFrame.push(t=>{
  motes.material.size=.071*camera.zoom*renderer.getPixelRatio()*innerHeight/(camera.top-camera.bottom)
  for(let i=0;i<count;i++){
   const [x,z,p,d,h,s]=particles[i],a=p+t*.071
   pos.setXYZ(i,x+d*cos(a)+.16*sin(t*s*2+p),.43+h+.31*sin(p+t*s),z+d*sin(a)+.14*sin(t*s))
  }
  pos.needsUpdate=true
  light.intensity=18+.7*sin(t*.85)
 })
}

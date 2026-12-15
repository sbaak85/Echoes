const waterNoise=`
uniform float t;
varying vec2 flow;
varying vec3 pos;
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float n(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbn(vec2 p){return n(p)*.54+n(2.12*p)*.26+n(4.23*p)*.14+n(8.67*p)*.06;}
`
const colors=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`
function water(g,vert,frag,alpha,name){
 let mat=new T.ShaderMaterial({
  uniforms:{t:time},side:T.DoubleSide,transparent:alpha,depthWrite:!alpha,
  vertexShader:waterNoise+'void main(){flow=uv;pos=position;'+vert+' gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}',
  fragmentShader:waterNoise+'void main(){'+frag+colors+'}'})
 let obj=mesh(g,mat,river,name);obj.castShadow=false;obj.renderOrder=alpha?2:0;return obj
}
function grid(n,m,f){
 let p=[],u=[],idx=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  let a=i/n,b=j/m,[x,y,z,v,w]=f(a,b)
  p.push(x,y,z);u.push(v,w);let k=j*(n+1)+i
  if(i&&j)idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
 }
 let g=new T.BufferGeometry();g.userData.dims=[n,m];g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(idx);g.computeVertexNormals();return g
}
function cascade(x,y,z,width,height,reach,turn=false){
 const g=grid(112,94,(u,v)=>{
  let len=reach*(1-Math.exp(-v*4)),d=width*(u-.5)*(1+.055*v)+.03*sin(u*48+v*4)*v
  return [x+(turn?d:len),y-height*v*v,z+(turn?len:d),u,v]
 })
 water(g,`
 float shift=(n(vec2(22.*flow.x,flow.y*5.-t*1.55))-.5)*.092;
 pos.${turn?'z':'x'}+=shift*(.19+flow.y)+.022*sin(flow.x*29.+t*1.7+flow.y*4.);
 pos.y+=.012*sin(t*4.+flow.x*48.);`,`
 float u=flow.x,v=flow.y;
 float speed=${height>1?'.53':'1.68'};
 float off=.018*(n(vec2(u*18.,v*11.-t*2.))-.5)+.009*sin(v*11.+t*1.9+u*42.);
 float s=u+off*(1.+v);
 float a=fbn(vec2(s*20.,v*3.2-t*speed*1.8));
 float b=fbn(vec2(s*60.,v*12.-t*speed*10.1));
 float finer=n(vec2(s*149.,v*24.-t*speed*22.));
 float g=n(vec2(s*19.,t*.42));
 float gate=0.;
 float foam=pow(1.-v,6.)*.85+smoothstep(.91,1.,v);
 float density=a*.61+b*.28+g*.23+finer*.13;
 vec3 blue=mix(vec3(.008,.079,.275),vec3(.055,.42,.86),smoothstep(.29,.9,density));
 float white=smoothstep(.58,.94,density+.28*foam+0.11*abs(sin(u*14.))-.08*gate);
 vec3 lum=mix(blue,vec3(.68,1.,1.2),white*white);
 float glitter=smoothstep(.83,.94,finer*b+.19*a);
 lum+=vec3(.38,.76,1.)*(glitter+pow(max(.0,b-.27),4.)*3.);
 float alpha=clamp(.26+density*.73+.36*foam+glitter-.39*gate,.125,1.)*smoothstep(0.,.017,min(u,1.-u));
 float lace=abs(sin(79.*s+2.6*a+1.92*b+v*4.8));
 lum+=vec3(.36,.67,1.)*(1.-smoothstep(.00,.119,lace))*(.36+.66*b);
 lum=mix(lum,vec3(.001,.023,.076),smoothstep(4.5,10.,-pos.y));
 gl_FragColor=vec4(lum,alpha);
 `,true,'Veil')
}
const sprays=[]
function spray(x,y,z,w,n,fall,turn=false){
 for(let i=0;i<n;i++){
  const side=r(-.5,.5)*w
  sprays.push([x+(turn?side:r(-.09,.09)),y,z+(turn?r(-.09,.09):side),r(.27,.91)*fall,r(-.56,.56)*fall,r(.13,.96)*fall,r(),r(1.06,2.32),r(.013,.055)])
 }
}
function particles(pts,motes=false){
 let geo=new T.BufferGeometry()
 for(const [k,idx,sz] of [['position',0,3],['vel',3,3],['phase',6,3]])geo.setAttribute(k,new T.Float32BufferAttribute(pts.flatMap(e=>e.slice(idx,idx+sz)),sz))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:time,tex:{value:soft},sc:{value:1}},vertexShader:`
 uniform float t,sc;attribute vec3 vel;attribute vec3 phase;varying float life;
 void main(){float k=fract(t*phase.y+phase.x);life=sin(k*3.1415926);
 vec3 p=position+${motes?'vec3(.12*sin(t+phase.x*32.),k*.54,.13*cos(t*.77+phase.y*54.))':'vec3(vel.x*k,vel.z*2.12*k*(1.-k),vel.y*k)'};
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.,phase.z*sc*(.65+life));}`,
 fragmentShader:`uniform sampler2D tex;varying float life;void main(){gl_FragColor=vec4(${motes?'vec3(.5,1.,.81)':'vec3(.42,.81,1.)'},texture2D(tex,gl_PointCoord).a*life*.97);}`})
 let o=new T.Points(geo,m);air.add(o);o.renderOrder=6;o.frustumCulled=false
 return m.uniforms.sc
}

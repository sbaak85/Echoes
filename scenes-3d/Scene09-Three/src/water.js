const sprayStudy={value:1}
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
 let obj=mesh(g,mat,river,name);obj.renderOrder=alpha?2:0;return obj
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
const floatLiteral=x=>Number(x).toFixed(3)
const stoneField=boulders.map(([x,z,h,w])=>'d=min(d,length(pos.xz-vec2('+floatLiteral(x)+','+floatLiteral(z)+'))-'+floatLiteral(w*.52)+');').join('')
function stream(g,isUpper){
 water(g,`pos.y+=.021*(n(vec2(flow.x*5.,flow.y*4.-t*1.92))-.5)+.015*sin(13.*flow.y-5.*t+pos.x*2.);`,`
 vec2 p=vec2(flow.x,flow.y-t*.72);
 vec2 q=p*vec2(2.05,4.3);
 float h=fbn(q+vec2(.24,t*.41));
 float l=fbn(q*1.63+vec2(h*2.,-t*.31));
 float d=18.;
 ${stoneField}
 float shore=${isUpper?'min(abs(pos.z-1.),abs(pos.z-4.)),fall=abs(pos.x+.99)':'min(abs(pos.x+1.),abs(3.15-pos.x)),fall=abs(pos.x+.28)+max(0.,pos.z-4.01)+max(0.,.94-pos.z)'};
 float band=exp(-4.5*max(0.,d));
 float crest=exp(-6.*fall);
 float rapid=${isUpper?'crest':'max(exp(-7.*abs(pos.z-5.31)),exp(-6.*abs(pos.z-7.38)))'};
 float foam=band*.46+.15*exp(-11.*shore)+.77*crest+.58*rapid;
 float f1=abs(h-.45+.08*(l-.5));
 float f2=abs(l-.52+.12*(h-.5));
 float thread=1.-smoothstep(.001,.022+.045*foam,min(f1,f2));
 float cur=sin(29.*d-t*4.+7.*h);
 float ripples=1.-smoothstep(.017,.14,abs(cur));
 float silk=1.-smoothstep(.0,.16,abs(sin(12.*(p.y+1.88*h+.18*l)+t*5.)));
 vec3 col=mix(vec3(.001,.024,.085),vec3(.002,.139,.298),smoothstep(.21,.79,h*.77+l*.23));
 col+=vec3(.002,.052,.16)*pow(l,2.)+vec3(.0,.14,.24)*thread*.48;
 col+=vec3(.09,.54,.86)*(foam*(.13+.22*l+.55*thread)+max(0.,cur)*band*.44);
 col+=vec3(.44,.81,1.)*(smoothstep(.55,.86,l+.33*foam)*(.19+.7*thread)+pow(foam,2.)*.26);
 col+=vec3(.11,.6,1.)*smoothstep(.688,.751,h)*.33;
 col+=vec3(.46,.83,1.)*band*(ripples*.74+.16*(1.+cur))+.35*vec3(.23,.58,.9)*silk*(.22+.62*l);
 col*=.8+.21*sin(pos.x*2.65+sin(pos.z*3.32));
 col=mix(col,vec3(.005,.05,.137),smoothstep(9.5,13.,length(pos.xz)));
 gl_FragColor=vec4(col,1.);
 `,false,isUpper?'Headwaters':'Runoff')
}
stream(grid(90,160,(u,v)=>[-7.02+6.12*v,5.065+.29*(1-v)**2,.81+3.4*u,3.4*u,6.12*v]),true)
stream(grid(120,270,(u,v)=>{
 let z=.78+9.64*v,drop=i=>clamp((z-i+.11)/.22)
 return [-1.33+4.59*u,-.18-.14*max(z-4.09,0)-.32*drop(5.31)-.28*drop(7.38),z,u*4.59,z]
}),false)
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
 float a=fbn(vec2(s*34.,v*3.2-t*speed*1.8));
 float b=fbn(vec2(s*117.,v*12.-t*speed*10.1));
 float finer=n(vec2(s*273.,v*24.-t*speed*22.));
 float g=n(vec2(s*19.,t*.42));
 float foam=pow(1.-v,6.)*.85+smoothstep(.91,1.,v);
 float density=a*.61+b*.28+g*.23+finer*.13;
 // The upper sheet thins as it accelerates. Its strands depend only on the
 // water, across the entire width. Keep the lower cascades' original profile.
 float thinning=${turn?'smoothstep(.11,.26,u)*(1.-smoothstep(.71,.92,u))*smoothstep(.26,.57,v)':
 'smoothstep(.12,.59,v)*(1.-.62*smoothstep(.61,.89,density))'};
 vec3 blue=mix(vec3(.008,.079,.275),vec3(.055,.42,.86),smoothstep(.29,.9,density));
 float white=smoothstep(.58,.94,density+.28*foam+0.11*abs(sin(u*14.))-.08*thinning);
 vec3 lum=mix(blue,vec3(.68,1.,1.2),white*white);
 float glitter=smoothstep(.83,.94,finer*b+.19*a);
 lum+=vec3(.38,.76,1.)*(glitter+pow(max(.0,b-.27),4.)*3.);
 float alpha=clamp(.26+density*.73+.36*foam+glitter-.39*thinning,.125,1.)*smoothstep(0.,.017,min(u,1.-u));
 float lace=abs(sin(79.*s+2.6*a+1.92*b+v*4.8));
 lum+=vec3(.36,.67,1.)*(1.-smoothstep(.00,.119,lace))*(.36+.66*b);
 lum=mix(lum,vec3(.001,.023,.076),smoothstep(1.98,5.7,-pos.y));
 gl_FragColor=vec4(lum,alpha);
 `,true,'Veil')
}
cascade(-1.026,5.077,2.47,3.14,5.36,.698)
cascade(.814,-.292,5.16,4.37,.473,.32,true)
cascade(.94,-.916,7.23,4.61,.435,.32,true)
cascade(.96,-1.63,10.25,4.53,8,.71,true)
const sprays=[]
function spray(x,y,z,w,n,fall,turn=false){
 for(let i=0;i<n;i++){
  const side=r(-.5,.5)*w
  sprays.push([x+(turn?side:r(-.09,.09)),y,z+(turn?r(-.09,.09):side),r(.27,.91)*fall,r(-.56,.56)*fall,r(.13,.96)*fall,r(),r(1.06,2.32),r(.013,.055)])
 }
}
spray(-.258,-.181,2.5,3.03,1800,1.14)
spray(.89,-.695,5.47,4.15,340,.36,true)
spray(.89,-1.31,7.58,4.15,280,.36,true)
for(let [x,z,h,w] of boulders)spray(x,waterY(x,z),z,w*1.54,26,.215,true)
function particles(pts,motes=false){
 let geo=new T.BufferGeometry()
 for(const [k,idx,sz] of [['position',0,3],['vel',3,3],['phase',6,3]])geo.setAttribute(k,new T.Float32BufferAttribute(pts.flatMap(e=>e.slice(idx,idx+sz)),sz))
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:time,sprayAmount:motes?{value:1}:sprayStudy,tex:{value:soft},sc:{value:1}},vertexShader:`
 uniform float t,sc;attribute vec3 vel;attribute vec3 phase;varying float life;
 void main(){float k=fract(t*phase.y+phase.x);life=sin(k*3.1415926);
 vec3 p=position+${motes?'vec3(.12*sin(t+phase.x*32.),k*.54,.13*cos(t*.77+phase.y*54.))':'vec3(vel.x*k,vel.z*2.12*k*(1.-k),vel.y*k)'};
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.,phase.z*sc*(.65+life));}`,
 fragmentShader:`uniform sampler2D tex;uniform float sprayAmount;varying float life;void main(){gl_FragColor=vec4(${motes?'vec3(.5,1.,.81)':'vec3(.42,.81,1.)'},texture2D(tex,gl_PointCoord).a*life*.97*sprayAmount);}`})
 let o=new T.Points(geo,m);air.add(o);o.renderOrder=6;o.frustumCulled=false
 return m.uniforms.sc
}
const pointScale=[particles(sprays),particles(Array.from({length:210},()=>[r(-3,5),r(-.6,3.6),r(-5,7),0,0,0,r(),r(.08,.37),r(.011,.058)]),true)]
for(let i=0;i<14;i++){
 const z=1+i*.23
 glow(-.297,.112,z,1.27,0x329eef,.139,1.17)
 glow(-.793,5.032,z,.56,0x70e4ff,.22,.53)
}
const drift=[]
for(let i=0;i<37;i++){
 const x=r(-.21,.32),z=r(1.01,4.36),y=r(-.03,.44)
 drift.push([glow(x,y,z,r(.55,1.66),0x489edc,.184,.82),x,y,z,r(0,10)])
}
for(let i=0;i<76;i++){
 const x=r(-9,10),z=r(-8,11),y=r(-6.6,-2.5)
 drift.push([glow(x,y,z,r(2.6,6.5),0x1662a8,.22,.63),x,y,z,r(0,10)])
}
for(let i=0;i<4;i++)glow(-.47,1.09+i*1.12,2.55,3.22,0x096bd2,.085,1.12)

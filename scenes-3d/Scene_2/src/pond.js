// Shallows, gravel and reflected light are anchored to the same irregular shore.
// Oscillating capillary waves have no phase transport or scrolling UVs.
seed=23055
const poolMap=(()=>{
 const cv=document.createElement('canvas');cv.width=cv.height=1024
 const ctx=cv.getContext('2d'),im=ctx.createImageData(1024,1024)
 for(let j=0,n=0;j<1024;j++)for(let i=0;i<1024;i++){
  const x=i/403-1.27,z=j/403-1.27
  const q=shallow(x,z)
  const b=sin(7*x+3*z)*sin(6*z-5*x)+.38*cos(11*x-14*z)
  const edge=clamp((q-.55+.049*b)*2.74)**1.4
  const ray=.5+.5*cos(14*x-z*7+sin(3*x+z))
  const caustic=pow(.5+.5*sin(27*x+sin(23*z)+1.3*cos(29*z+x))*cos(34*z+sin(15*x-8*z)),7)
  const h=clamp(.24+z*.46-.16*x+.07*ray+.073*b+.21*caustic+r(-.024,.024))
  const c=clamp(1.1-.68*edge)
  im.data[n++]=5+h*28+edge*26
  im.data[n++]=(59+137*h)*c+edge*46
  im.data[n++]=(99+129*h)*c+edge*21
  im.data[n++]=255
 }
 ctx.putImageData(im,0,0)
 for(let j=0;j<5200;j++){
  let x=r(67,957),y=r(60,960),d=403*shallow((x-512)/403,(y-512)/403),R=r(1,7),a=r(0,tau)
  if(d>409)continue
  ctx.globalAlpha=.1+.39*clamp((d-275)/132)
  ctx.fillStyle='#031626';ctx.beginPath();ctx.ellipse(x,y,R*1.27,R,a,0,tau);ctx.fill()
  ctx.fillStyle=pick(['#74aca4','#297480','#8ea689','#165071']);ctx.beginPath();ctx.ellipse(x-1,y-2,R*1.14,R*.74,a,0,tau);ctx.fill()
 }
 return tex(cv)
})()
// A common flow field joins the three channels to the pool.
// Keep animated samples away from the transparent foot
// of the static texture (which fades into the fog for the exported model).
const surfaceFlow=`
 uniform sampler2D streaks;
 float ribbon(float t){return .53+.445*cos(t*6.283185);}
 vec4 current(float u,float v,float age){
   float phase=v-age*.565;
   float d=u+.004*sin(phase*19.+u*26.)+.005*cos(v*31.+u*16.-age*4.);
   vec4 w=texture2D(streaks,vec2(d,1.-max(0.,v)));
   vec3 w2=texture2D(streaks,vec2(.124+d*1.7,ribbon(phase*1.32+.03*sin(23.*d)))).rgb;
   vec3 w3=texture2D(streaks,vec2(.252+d*1.09,ribbon(phase*.79+.23+.04*cos(9.*d)))).rgb;
   float foam=exp(-abs(v)*16.);
   float lane=sin(33.*d+.56*sin(62.*d)+.48*cos(phase*14.));
   float beads=smoothstep(.77,.99,w2.b*.61+w3.g*.56+lane*.07);
   float split=1.-smoothstep(.11,.44,v)*smoothstep(.28,.95,lane)*.58;
   vec3 c=.43*w.rgb+.27*w2.rgb+.37*w3.rgb;
   c+=vec3(.49,.67,.76)*(beads*.56+foam*.33)+vec3(.014,.066,.095)*lane;
   c=mix(c,vec3(.002,.097,.35),smoothstep(.42,.89,v));
   float widthFade=smoothstep(.0,.064,min(u,1.-u));
   float drops=.71+.29*smoothstep(-.68,.64,sin(phase*47.+u*3.)+.45*sin(phase*133.));
   float density=mix(1.,drops,smoothstep(.18,.64,v));
   return vec4(c,clamp(w.a*widthFade*split*(1.05+.49*beads+foam)*density,0.,1.));
 }
`
const streakUniform={value:null}
const poolMat=flat(0xffffff,{map:poolMap,side:T.DoubleSide})
poolMat.onBeforeCompile=s=>{
 s.uniforms.t=time
 s.uniforms.streaks=streakUniform
 s.uniforms.poolBounds={value:new T.Vector4(pondX,pondZ,1024*pondW/403,-1024*pondD/403)}
 s.uniforms.lip={value:lipX}
 s.uniforms.channels={value:rills.map(({start,end})=>new T.Vector2(start,end-start))}
 s.fragmentShader=surfaceFlow+`uniform float t; uniform vec4 poolBounds; uniform float lip; uniform vec2 channels[${rills.length}];\n`+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 uv=vMapUv-.5;
 vec2 p=mat2(.801,-.597,.597,.801)*uv;
 float tiny=cos(p.y*528.+1.7*sin(p.x*52.)+.68*sin(t*1.6))*sin(p.x*94.+sin(p.y*352.));
 float dist=length(vec2(p.x*.83,p.y)-vec2(-.07,.09));
 float still=cos(dist*332.+sin(t*1.9))*.4*cos(t*.8)+.25*tiny;
 float k=sin(57.*p.x+sin(43.*p.y))*cos(106.*p.y-1.2*cos(p.x*25.));
 float f=sin(67.*p.x-37.*p.y)*sin(48.*p.x+133.*p.y);
 float r=k*(.61+.36*sin(.96*t))+.34*f*cos(1.28*t);
 vec2 q=p+vec2(.006,.027)*r+vec2(.003,.047)*still;
 // reflection of moon and scalloped outline of the shaded bank
 float a=length(q-vec2(-.035,.07));
 float b=exp(-10.*a)*.67+.71*(1.-smoothstep(.03,.052,a));
 float shade=smoothstep(.04,.32,q.y+.04*sin(q.x*25.)+.02*cos(q.x*59.));
 outgoingLight=mix(outgoingLight,vec3(.002,.015,.036),.61*shade);
 outgoingLight+=vec3( .19,.52,.82)*b*(.82+.18*cos(106.*p.y+f));
 float sparks=pow(max(.0,k*.64+.43*f),6.)*(.72+.27*cos(t*2.+p.x*53.));
 outgoingLight+=vec3(.66,.94,1.)*sparks*(.34+2.*b);
 outgoingLight+=vec3(.007,.067,.098)*smoothstep(.83,.98,f+still*.4)*(.63+.28*cos(t*.7));
 float pin=smoothstep(.82,.98,tiny+.35*still);
 outgoingLight+=vec3(.26,.69,.85)*(.04+1.25*b)*pin;
 outgoingLight*=vec3(.86,1.06,.964)*(.85+.15*still);
 outgoingLight=mix(outgoingLight,vec3(.006,.078,.104),smoothstep(.15,.43,length(uv+vec2(.09,-.13)))*.68);
 // Calm water reaches the rocks. Only the open gaps draw surface flow.
 vec2 water=poolBounds.xy+uv*poolBounds.zw;
 float v=(water.x-lip)*.68;
 if(v>-.58){
   float toe=smoothstep(-.55,-.14,v);
   outgoingLight*=1.-.22*toe;
   for(int i=0;i<${rills.length};i++){
     vec2 channel=channels[i];
     float u=.5+(water.y-channel.x-.5*channel.y)/(channel.y-.42*v);
     if(u>0.&&u<1.){
       u=clamp(u+.067*v*sin(45.*u+13.*v+1.2*t),0.,1.);
       vec4 jet=current(u,v,t);
       float a=smoothstep(-.50,0.,v);
       float seam=smoothstep(.0,.21,min(u,1.-u));
       outgoingLight=mix(outgoingLight,vec3(.009,.18,.24),seam*a*(.78+.22*a));
       outgoingLight=mix(outgoingLight,jet.rgb,jet.a*a*(.35+.65*a));
     }
   }
 }
 #include <opaque_fragment>`)
}
const mirror=new Batch(poolMat,river,'Night pool')
for(let j=0;j<=144;j++){
 const x=T.MathUtils.lerp(bank[0][0],lipX,j/144),[far,near]=banks(x)
 for(let i=0;i<=shoreSegments;i++){
  const z=T.MathUtils.lerp(far,near,i/shoreSegments)
  const k=mirror.v([x,pondY,z],[.5+(x-pondX)*403/(1024*pondW),.5-(z-pondZ)*403/(1024*pondD)],new C(0xffffff))
  if(i&&j)mirror.quad(k-shoreSegments-2,k-shoreSegments-1,k,k-1)
 }
}
mirror.flush(false)
{
 const b=new Batch(std(0xffffff,{side:T.DoubleSide,roughness:.38,vertexColors:true}),river,'Water lilies • ivory & citrine')
 for(const [x,z,flower] of [[5.15,3.16,true],[5.59,4.64,false],[6.93,4.83,true],[7.46,2.81,false]]){
  for(let l=0;l<7;l++){
   let a=r(0,tau),d=sqrt(r())*.31,X=x+cos(a)*d,Z=z+sin(a)*d,H=pondY+.009+l*.0014,R=r(.061,.145)
   if(!inPool(X,Z,-R))continue
   const p=b.v([X,H,Z],[0,0],new C(0x376123))
   const c=new C(pick([0x398663,0x58994f,0xa0ba43,0x447342]))
   for(let j=0;j<=36;j++){
    let u=a+j*.163,w=R*(1+.044*sin(8*u))
    let v=b.v([X+w*cos(u),H+.007+.006*cos(3*u),Z+w*sin(u)],[0,0],c.clone().multiplyScalar(j%3?1:1.36))
    if(j)b.tri(p,v,v-1)
   }
  }
  if(!flower)continue
  for(let j=0;j<18;j++){
   let a=j*2.39996,L=1-j/24,y=pondY+.022
   for(let k=0;k<=6;k++)for(let m=-1;m<=1;m++){
    let u=k/6,w=m*.035*sin(u*pi),d=.136*L*u
    let v=b.v([x+d*cos(a)-w*sin(a),y+u*(.049+.08*(1-L))+.02*u*u+w*w*10,z+d*sin(a)+w*cos(a)],[0,0],new C(0xffb32d).lerp(new C(0xf1f9ff),clamp(u*1.42)))
    if(k&&m>-1)b.quad(v-4,v-1,v,v-3)
   }
  }
 }
 b.flush(false)
}

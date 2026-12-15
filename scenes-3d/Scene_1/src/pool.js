// A spring fed by two clefts in the west bank. All sheets use the same
// UV lattice as Scene 6 so their animated light can be baked into the GLB.
{
 const carry=seed
 seed=321452
 const H=-1.86
 slab(-.5,8,3.15,4.15,H-.42,9,1,.012,.51)
 for(let i=0;i<4;i++){
  const vertical=i<2,n=vertical?16:12
  for(let j=0;j<n;j++){
   const x=vertical?(i?1:-2):-2+.125+.25*j,z=vertical?6+.125+.25*j:(i===2?6:10)
   const s=r(.18,.37),y=H+r(.015,.135)
   slab(x,z,vertical?s:.29,vertical?.29:s,y,.75,0,.1,r(.38,.72))
   if(r()<.36)patch(x,y,z,.072)
  }
 }
 for(let i=0;i<88;i++) {
  const x=r(-2,1),z=r(6,10),e=min(x+2,1-x,z-6,10-z)
  if(e>.41) continue
  slab(x,z,r(.12,.32),r(.13,.34),H+.09-e*.3,.6,1,.18,r(.54,1.25))
 }
 // Stone shoulders slope away from a narrow central sill.
 for(const [x,z,w,d,y] of [
  [-2.43,8,.82,1.19,-.25],[-2.07,8,.74,.94,-.355],
  [-2.35,7.41,.82,.54,-.51],[-2.13,8.57,.65,.48,-.55],
  [-1.85,7.53,.52,.5,-.72],[-1.83,8.51,.44,.45,-.94],
  [-1.7,8,.38,.82,-.88],[-1.6,7.61,.52,.38,-1.21],
  [-1.72,8.76,.61,.48,-1.28],[-1.42,8.49,.39,.36,-1.57]
 ]){
  slab(x,z,w,d,y,y-H+.6,1,.12,1.05)
  patch(x,y,z,.18)
  if(abs(z-8)>.33)plants(x,y,z,r(.18,.46),2)
 }
 plants(-2.49,-.26,8,.8,1)
 plants(-2.19,-.53,8.56,.59,0)
 plants(-2.46,H+.06,7.02,.72,1)
 // Surface position in world coordinates, independent of camera rotation.
 const shared=`
 uniform float t; varying vec2 flow; varying vec3 p;
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
 }
 float n(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }`
 function sheet(name,n,m,F,frag,alpha=false){
  let a=[],b=[],idx=[]
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const u=i/n,v=j/m,k=a.length/3
   a.push(...F(u,v)); b.push(u,v)
   if(i&&j)idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
  let g=new T.BufferGeometry()
  g.userData.dims=[n,m]
  g.setAttribute('position',new T.Float32BufferAttribute(a,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(b,2));g.setIndex(idx);g.computeVertexNormals()
  let mat=new T.ShaderMaterial({uniforms:{t:time},side:T.DoubleSide,transparent:alpha,depthWrite:!alpha,
   vertexShader:shared+`
    void main(){
     vec3 pos=position;flow=uv;p=pos;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,
   fragmentShader:shared+'\nvoid main(){'+frag+`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
  const o=mesh(g,mat,river,name)
  o.castShadow=false;o.renderOrder=alpha?2:0
 }
 sheet('Moonwell • rippling jade',88,112,(u,v)=>[-2+3*u,H,6+4*v],`
  vec2 q=p.xz-vec2(-1.23,8.);
  float d=length(q),phase=d*29.-t*5.;
  float ripple=sin(phase)*exp(-d*1.42);
  vec2 wave=vec2(n(q*7.+t*.38),n(q*12.-t*.48))-.5;
  vec2 bed=q+.043*wave+.067*ripple*q/max(.02,d);
  float edge=min(min(3.*flow.x,3.-3.*flow.x),min(4.*flow.y,4.-4.*flow.y));
  float shallow=1.-smoothstep(.09,1.03,edge+.31*(n(q*3.)-.5));
  float lit=smoothstep(-.4,1.95,q.x+.39*q.y+.32*n(bed*4.));
  vec3 c=mix(vec3(.001,.038,.098),vec3(.003,.24,.35),lit);
  c=mix(c,vec3(.024,.33,.265),shallow*.59);
  // Underwater pebbles, soft silt and refracted light.
  float silt=n(bed*23.)*.47+n(bed*56.)*.27+n(bed*7.)*.39;
  c*=.64+.56*silt;
  vec2 B=bed*10.;
  for(int k=0;k<2;k++){
   float h=hash(floor(B));
   vec2 delta=fract(B)-.5+.2*vec2(h-.5,sin(7.*h));
   float radius=.095+.24*h;
   float pebble=1.-smoothstep(radius-.04,radius+.055,length(delta));
   c=mix(c,vec3(.056,.19,.19)*(.66+h-.8*delta.x),pebble*(.16+.72*shallow));
   B=B*1.56+3.7;
  }
  vec2 L=bed*14.+wave*1.6;
  float caustic=sin(L.x+sin(L.y+t*.51))+cos(L.y+cos(L.x-t*.67));
  c+=vec3(.039,.21,.23)*pow(max(0.,1.-abs(caustic)),9.)*(.26+lit*.55);
  c*=smoothstep(.02,.47,edge)*.61+.39;
  vec2 a=vec2(q.x-q.y,q.x+q.y);
  float flash=sin(a.y*63.+wave.x*4.+t)*sin(a.x*14.-t*.45+wave.y*6.);
  float gleam=exp(-length((a-vec2(1.3,1.45)+wave*.48)*vec2(3.7,1.9)));
  c+=vec3(.38,.78,1.)*(gleam*(.65+flash)+smoothstep(.91,1.,flash)*.57);
  c+=vec3(.38,.73,.93)*pow(.5+.5*cos(phase+wave.y*2.45),8.)*exp(-d*2.68);
  c+=vec3(.35,.8,1.)*exp(-length(q*vec2(7.,4.)))*(.75+1.29*n(q*30.+t*2.));
  gl_FragColor=vec4(c,1.);
 `)
 for(const [x,y,z,w,h,run] of [[-3.0,1.0,8.0,.86,1.3,.42],[-3.0,1.0,7.25,.34,1.28,.36],[-1.94,-.32,7.97,.51,.57,.38],[-1.72,-.84,7.96,.33,1.06,.49],[-1.71,-.85,8.235,.12,1.05,.38]]){
  sheet('Spring • silver threads',36,39,(u,v)=>[x+run*(1-exp(-4*v)),y-h*v*v,z+(u-.5)*w*(1+.08*v)],`
   float u=flow.x,v=flow.y;
   float lane=u+.018*sin(v*12.+u*5.-t*3.);
   float thread=n(vec2(lane*18.,v*1.7-t*1.4));
   float bead=n(vec2(u*36.,v*13.-t*10.));
   float lace=pow(.5+.5*cos(lane*58.+thread*2.),6.);
   float f=.52*thread+.38*bead+.3*lace+.31*pow(v,7.);
   vec3 c=mix(vec3(.005,.12,.34),vec3(.93,1.48,1.8),smoothstep(.28,.95,f));
   gl_FragColor=vec4(c,smoothstep(.14,.67,f)*smoothstep(.0,.07,min(u,1.-u)));
  `,true)
 }
 glow(-1.22,H+.095,8,.97,0x38ceff,.43,.64)
 lamp(river,-1.15,H+.36,8,0x61ddff,.74,2.4)
 // Droplets follow short parabolic arcs back to the pond around both jets.
 const drops=new T.BufferGeometry(),origins=[],speeds=[]
 for(let i=0;i<85;i++){
  const a=r(0,tau),spread=r(.035,.29)
  origins.push(i<60?-1.23:-1.34,H+.008,i<60?r(7.82,8.12):r(8.18,8.29))
  speeds.push(spread*cos(a),r(.17,.58),spread*sin(a),r())
 }
 drops.setAttribute('position',new T.Float32BufferAttribute(origins,3))
 drops.setAttribute('launch',new T.Float32BufferAttribute(speeds,4))
 const mist=new T.Points(drops,new T.ShaderMaterial({
  uniforms:{t:time,scale:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float t,scale;attribute vec4 launch;varying float brightness;
   void main(){
    float f=fract(t*1.37/sqrt(launch.y)+launch.w);
    vec3 p=position+launch.xyz*vec3(f,f*(1.-f),f);
    brightness=sin(f*3.141593);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize=max(1.,scale*(.012+.02*launch.w));
   }`,
  fragmentShader:`
   varying float brightness;
   void main(){
    float a=1.-smoothstep(.07,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(.79,.97,1.,brightness*a);
   }`
 }))
 air.add(mist);mist.renderOrder=5
 onFrame.push(()=>mist.material.uniforms.scale.value=view.height*camera.zoom/(camera.top-camera.bottom))
 // A single batch for both the scalloped leaves and cupped ivory blossoms.
 const pads=new Batch(std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.38,emissive:0x091419}),river,'Water lilies • ivory & citrine')
 for(const [x,z,flower] of [[-.24,8.78,true],[.32,8.38,true],[-.62,9.28,false],[-.43,6.59,false]]){
  for(let l=0;l<7;l++){
   const a=r(0,tau),d=sqrt(r())*.38,X=x+cos(a)*d,Z=z+sin(a)*d,Y=H+.009+l*.0025,R=r(.088,.201)
   const k=pads.v([X,Y,Z],[0,0],new C(0x376123)),c=new C(pick([0x398663,0x58994f,0xa0ba43,0x447342]))
   for(let j=0;j<=36;j++){
    let u=a+j*.163,w=R*(1+.044*sin(8*u))
    let v=pads.v([X+w*cos(u),Y+.007+.006*cos(3*u),Z+w*sin(u)],[0,0],c.clone().multiplyScalar(j%3?1:1.36))
    if(j)pads.tri(k,v,v-1)
   }
  }
  if(!flower)continue
  for(let j=0;j<19;j++){
   let a=j*2.39996,L=1-j/24
   for(let k=0;k<=7;k++)for(let m=-1;m<=1;m++){
    let u=k/7,w=m*.052*sin(u*pi),d=.195*L*u
    let v=pads.v([x+d*cos(a)-w*sin(a),H+.033+u*(.045+.12*(1-L))+.042*u*u+w*w*8,z+d*sin(a)+w*cos(a)],[0,0],new C(0xffb32d).lerp(new C(0xf1f9ff),clamp(u*1.42)))
    if(k&&m>-1)pads.quad(v-4,v-1,v,v-3)
   }
  }
 }
 pads.flush(false)
 seed=carry
}

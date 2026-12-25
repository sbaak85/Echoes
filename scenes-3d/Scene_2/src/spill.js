// Three connected-to-bank fans separate around the exposed rocks.
// The parabolic free fall is sampled in time and tapers with acceleration.
{
 const drop=5.78
 const cv=document.createElement('canvas')
 cv.width=384;cv.height=1024
 const ctx=cv.getContext('2d'),data=ctx.createImageData(cv.width,cv.height)
 seed=63247
 const lines=Array.from({length:170},()=>[r(),r(.001,.019),r(.08,.36),r(0,tau),r(2.4,10.8)])
 // What depends only on the line and the row is worked out once; per pixel that took seconds.
 const rows=lines.map(([w,s,a,b,f])=>{
  const near=new Float64Array(cv.height),wave=new Float64Array(cv.height),light=new Float64Array(cv.height)
  for(let j=0;j<cv.height;j++){const v=j/cv.height;near[j]=.006*cos(v*6.28+b);wave[j]=.004*sin(v*18.85+b);light[j]=.55+.44*cos(f*v+b)}
  return {w,s,a,near,wave,light}
 })
 for(let i=0;i<cv.width;i++){
 const u=i/cv.width,close=rows.filter(l=>!(abs(u-l.w)>.065))
 for(let j=0;j<cv.height;j++){
  const v=j/cv.height,p=(i+j*cv.width)*4
  let n=.07
  for(let k=0;k<close.length;k++){
   const l=close[k],d=(u-l.w+l.near[j]+l.wave[j])/l.s,q=d*d
   if(q<60)n+=l.a*exp(-q)*l.light[j] // beyond that it is lost in rounding
  }
  n=clamp(n+.15*exp(-v*25)+r(-.032,.032))
  data.data[p]=12+221*n**1.42;data.data[p+1]=94+162*n;data.data[p+2]=124+140*n
  data.data[p+3]=255*clamp((.48+.7*n)*min(u*35,(1-u)*35,1)*(1-clamp((v-.48)*1.94)))
 }
 }
 ctx.putImageData(data,0,0)
 const map=tex(cv)
 streakUniform.value=map
 const water=flat(0xffffff,{map,transparent:true,side:T.DoubleSide,depthWrite:false})
 water.forceSinglePass=true
 water.onBeforeCompile=s=>{
  s.uniforms.age=time
  s.vertexShader='uniform float age;varying vec2 stream;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   stream=vec2(uv.x,1.-uv.y);
   float u=stream.x,v=stream.y;
   float phase=v-age*.51+position.z;
   transformed.x+=v*(.019*sin(phase*27.)+.007*cos(u*8.+phase*58.));
   transformed.z+=.013*v*sin(phase*22.+u*1.9);`)
  s.uniforms.streaks=streakUniform
  s.fragmentShader=surfaceFlow+'uniform float age; varying vec2 stream;\n'+s.fragmentShader.replace('#include <map_fragment>',
   'diffuseColor=current(stream.x,stream.y,age);')
 }
 const b=new Batch(water,river,'Moonlit overflow')
 for(const {start,end,first,last,reach} of rills){
  const width=end-start,mid=(start+end)*.5,cols=(last-first)*6
  for(let j=0;j<=90;j++){
   const v=j/90
   const dx=reach*v+.091*(1-exp(-13*v))
   const taper=.74+.26/(1+6.7*v)+v*.044*sin(19*v+mid*17)
   for(let i=0;i<=cols;i++){
    const u=i/cols
    const x=lipX+dx+v*(.024*sin(9*u)+.011*sin(4*u))
    const z=mid+width*(u-.5)*taper+.019*v*sin(17*v+mid*13)+(3.81-mid)*.075*(1-exp(-4*v))
    const k=b.v([x,pondY-drop*v*v,z],[u,1-v],new C(0xffffff))
    if(i&&j)b.quad(k-cols-2,k-1,k,k-cols-1)
   }
  }
 }
 const sheet=b.flush(false)
 sheet.receiveShadow=false;sheet.renderOrder=2
 // Sparse stray droplets originate inside the same slots as the filaments.
 const p=[],start=[],velocity=[]
 for(const channel of rills){
  const mid=(channel.start+channel.end)*.5
  glow(lipX+.084,pondY-.067,mid,(channel.end-channel.start)*2.44,0x61cfff,.122,.82)
  for(let i=0;i<Math.round((channel.end-channel.start)*158);i++){
   p.push(lipX,pondY,r(channel.start+.009,channel.end-.009))
   start.push(r(),r(.014,.043),r(.35,.89))
   velocity.push(channel.reach+r(.07,.38),r(.02,.32),r(-.11,.11))
  }
 }
 const drops=new T.BufferGeometry()
 for(const [name,array] of [['position',p],['launch',start],['velocity',velocity]])drops.setAttribute(name,new T.Float32BufferAttribute(array,3))
 const mist=new T.Points(drops,new T.ShaderMaterial({
  uniforms:{age:time,pixelScale:motes.material.uniforms.sz,sprite:{value:soft}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
  uniform float age,pixelScale;attribute vec3 launch,velocity;varying float alpha;
  void main(){
   float t=fract(age*.86+launch.x);
   vec3 p=position+t*velocity;
   p.y-=5.78*t*t;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   gl_PointSize=max(1.,pixelScale*launch.y);
   alpha=smoothstep(.0,.055,t)*(1.-smoothstep(.19,.76,t))*launch.z;
  }`,
  fragmentShader:`
   uniform sampler2D sprite;varying float alpha;
   void main(){gl_FragColor=vec4(.51,.92,1.,texture2D(sprite,gl_PointCoord).a*alpha);}`
 }))
 mist.frustumCulled=false;mist.renderOrder=4;air.add(mist)
}

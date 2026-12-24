// The bank round the lagoon (y=0) and its spill. The water itself is in lake.js.
function buildShore(){
 seed=4021
 buildBank();buildShelf();buildLake()
 // The spill: a thin curtain over the notch, breaking up on the way down.
 const fall=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{elapsed:time,haze:{value:mistMap}},
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 st;uniform sampler2D haze;uniform float elapsed;
   void main(){
    float a=texture2D(haze,vec2(st.x*.9,st.y*.55+elapsed*.21)).r,b=texture2D(haze,vec2(st.x*2.7+.3,st.y*1.1+elapsed*.33)).r;
    float body=smoothstep(.36,.74,a*.55+b*.45+.14*st.y);
    float side=smoothstep(0.,.12,st.x)*smoothstep(1.,.88,st.x);
    gl_FragColor=vec4(mix(vec3(.12,.56,.6),vec3(.9,1.,.98),body),side*(.24+.7*body)*smoothstep(0.,.62,st.y));
    #include <colorspace_fragment>
   }`})
 const p=[],uv=[],ind=[],rows=26,cols=12
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const t=j/rows,x=12.75+1.6*i/cols,drop=t*9.5,out=t<.09?t/.09*.34:.34+.3*pow(t,.6)
  p.push(x+(i/cols-.5)*t*.5,.02-max(0,drop-.55),shoreline(x)+.72+out);uv.push(i/cols,1-t);if(i&&j){const a=j*(cols+1)+i;ind.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1)}
 }
 const f=new T.BufferGeometry();f.setAttribute('position',new T.Float32BufferAttribute(p,3));f.setAttribute('uv',new T.Float32BufferAttribute(uv,2));f.setIndex(ind)
 const spill=mesh(f,fall,scene,'Spill cascade');spill.castShadow=spill.receiveShadow=false;spill.renderOrder=7
}

// A quay of square blocks holds the lagoon on both sides of the beach; one gap lets it spill.
function buildBank(){
 for(let x=-16.8;x<17;x+=.62){
  const z=shoreline(x),beach=x>-14&&x<9.3
  if(beach)continue
  const spill=x>12.6&&x<14.2
  slab(x,z+.42,.64,.74,spill?-.12:r(.16,.5),24,spill?1:0,.1,.84)
  if(!spill){
   if(r()<.75)plants(x,.3,z+.42,r(.45,1),pick([0,1,2]))
   patch(x,.32,z+.42,.2);if(r()<.6)vine(x,.2,z+.8,r(.8,3.4),1)
   if(r()<.55)slab(x+r(-.2,.2),z+.95,r(.5,.7),r(.4,.6),r(-1.6,-.3),24,1,.15)
  }
 }
 // A few blocks at the waterline and the sandy bed.
 for(const [x,d,w,h] of [[-6.8,.5,.95,.42],[-5.9,-.3,.6,.2],[7.6,.3,.9,.38],[8.6,-.5,.62,.22]])slab(x,shoreline(x)+d,w,w*.9,h,1.4,0,.12,.9)
 const bed=new Batch(soilSkin,ruins,'Lagoon water bed'),n=80
 for(let j=0;j<=22;j++)for(let i=0;i<=n;i++){
  const x=-17+34*i/n,d=j*.6-.3,k=bed.v([x,sandFall(d)-.015,shoreline(x)-d],[x*.3,(shoreline(x)-d)*.3],sand.clone().multiplyScalar(.95));if(i&&j)bed.quad(k-n-2,k-n-1,k,k-1)
 }
 bed.flush(false,true)
}

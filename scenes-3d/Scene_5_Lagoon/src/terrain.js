// The silt stairs descend to the flooded agora. Each landing and the
// causeway use the same world-space tile pitch as the twin falls.
const pitch=.94, high=2.4,mid=1.28,low=.16
const stone=(x,z,w,d,y,h,t=1.28)=>slab(x,z,w,d,y,h,0,.029,t*1.18,0)
function post(x,z,y,h,w=.56){
 stone(x,z,w*1.22,w*1.22,y+.12,.14)
 stone(x,z,w,w,y+h-.19,h-.31,1.08)
 stone(x,z,w*1.08,w*1.08,y+h-.14,.05,.84)
 stone(x,z,w*1.21,w*1.21,y+h,.14,1.52)
 stone(x,z,w*.76,w*.76,y+h+.033,.034,1)
 if(r()<.42)patch(x-.09,y+h+.038,z,.10)
}
function pavement(x0,x1,z0,z1,y,buried=false){
 const n=Math.round((x1-x0)/pitch),m=Math.round((z1-z0)/pitch),w=(x1-x0)/n,d=(z1-z0)/m
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
  const x=x0+(i+.5)*w,z=z0+(j+.5)*d
  const H=y+(buried?r(-.026,.004):r(-.007,.006))
  stone(x,z,w+.009,d+.009,H,.21,r(1.05,1.51))
 }
}
// A continuous soil film; the native path atlas covers three regions using
// a shared projection. Weathering is masked in world space along the lanes.
const earth=tex(grass),heightTex=tex(relief,0,0,relief.width,relief.height,true)
const trailMat=std(0xfff0ce,{map:earth,bumpMap:heightTex,bumpScale:.033,transparent:true,depthWrite:false})
trailMat.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 land;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=(modelMatrix*vec4(position,1.)).xyz;')
 s.fragmentShader='varying vec3 land;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
  vec2 a=land.xz;
  float lane=abs(a.x-(land.y>1.8?4.25:8.13)+.27*sin(a.y*1.1));
  float n=sin(a.y*2.54+a.x*.6)+.65*sin(a.x*5.+a.y*3.8)+.42*cos(a.y*9.4+a.x*4.);
  float g=smoothstep(.62,2.35,lane+n*.29);
  float grit=texture2D(map,vMapUv*3.4).g;
  float dust=texture2D(map,vMapUv*1.93+vec2(.21,.12)).r;
  float soil=texture2D(map,vMapUv*6.43+vec2(.27,.65)).r;
  vec3 direct=outgoingLight/max(vec3(.042),diffuseColor.rgb);
  float worn=smoothstep(.11,.54,soil+grit*.74);
  vec3 pigment=mix(vec3(.45,.239,.091),vec3(.075,.124,.02),smoothstep(.22,1.,g+.26*(dust-grit)));
  outgoingLight=pigment*(.36+.55*worn+.76*dust)*mix(vec3(.073),direct,.74)+outgoingLight*.25;
  diffuseColor.a=clamp(1.+g*.14+n*.205+(grit-.24)*1.67+(soil-.33)*1.3,.08,1.);
  #include <opaque_fragment>`)
}
function soil(x0,x1,z0,z1,y){
 let geo=new T.PlaneGeometry(x1-x0,z1-z0).rotateX(-pi/2)
 geo.translate((x0+x1)/2,y+.013,(z0+z1)/2)
 let {position:p,uv}=geo.attributes
 for(let j=0;j<p.count;j++)uv.setXY(j,(p.getX(j)+10)/32,.5-p.getZ(j)/32)
 let o=mesh(geo,trailMat,ruins,'Windblown soil');o.castShadow=false;o.renderOrder=1
}
function bank(x0,x1,z0,z1,y,dirt=true){
 slab((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,y-.13,15,1,.004,.7)
 pavement(x0,x1,z0,z1,y,dirt)
 if(dirt)soil(x0,x1,z0,z1,y)
}
function flight(x,width,z,y,delta,count,run){
 for(let i=0;i<count;i++){
  let h=y-delta*(i+1)/count
  const t=z+(i+.5)*run/count
  for(let j=0;j<3;j++)stone(x+(j-1)*width/3,t,width/3+.01,run/count+.014,h,h+1.2,1.56)
  for(const side of [-1,1]){
   let u=x+side*(width/2+.19)
   stone(u,t,.39,run/count+.02,h+.245,h+1.6,1.1)
   if(i===0||i===count-1)post(u,t,h+.244,.62,.374)
   if(r()<.41)patch(u,h+.25,t,.124)
  }
 }
}
// Rock teeth on the cloud-facing side and fractured rampart tops.
function escarpment(x,z0,z1,y,side=1){
 for(let z=z0+.24;z<z1;z+=.48){
  let w=r(.48,.72),u=x+side*r(-.06,.11),h=y+r(.012,.138)
  slab(u,z,w,.51,h,15,0,.076,.88)
  if(r()<.65)patch(u,h,z,.144)
  if(r()<.48)vine(u+.5*w,h,z,r(.75,4))
  if(r()<.46){
   let v=u+side*r(.35,.59),b=y-r(.6,4.5)
   slab(v,z,r(.48,.73),.55,b,14,1,.056,.85)
   if(r()<.65)plants(v,b,z,r(.26,.85),pick([0,1,2]))
  }
 }
}
function retainingX(x0,x1,z,y){
 const n=Math.ceil((x1-x0)/.72),w=(x1-x0)/n
 for(let i=0;i<n;i++){
  let x=x0+w*(i+.5)
  for(let j=0;j<7;j++)stone(x,z,w+.008,.53,y-j*.404,.41,j>4?.86:1.18)
  stone(x,z,w+.01,.69,y+.15,.155,1.45)
  if(r()<.31)vine(x,y+.15,z+.33,r(.53,1.96),1)
  if(i===0||i===n-1)post(x,z,y+.15,.92,.59)
 }
}
function terraces(){
 bank(1,9,-17,-5.5,high)
 bank(2.5,6.5,-4,-2,mid,false)
 bank(6.5,10,-5.5,9.5,low)
 flight(4.5,3.12,-5.5,high,high-mid,5,1.5)
 flight(4.5,3.12,-2,mid,mid-low,5,1.5)
 flight(4.5,3.12,-18.8,high+1.32,1.32,6,1.8)
 retainingX(1,2.79,-5.46,high)
 retainingX(6.23,9,-5.46,high)
 escarpment(9,-17,-5.5,high)
 escarpment(1,-17,-9,high,-1)
 escarpment(10,-5.5,9.5,low)
 for(let x=6.7;x<10;x+=.43){
  slab(x,9.51,.465,.48,low+.08,15)
  vine(x,low+.1,9.72,r(1,3),1)
 }
 for(let z=-5.14;z<-.5;z+=.47)slab(6.48,z,.47,.49,z<-4?high-.4:z<-2?mid+.1:low+.32,13)
 for(let z=4.18;z<9.55;z+=.45){
  slab(6.53,z,.47,.47,low+.16,14)
  if(z<5||z>8.8)post(6.53,z,low+.16,.77,.42)
 }
 // The paving pitches down to the water. Two shallow sunken courts
 // collect lilies, leaving a continuous central path.
 for(let i=-3;i<7;i++)for(let j=-5;j<4;j++){
  const x=i+.5,z=j+.5
  if(i===6)continue
  if(i<0&&(j>1||j===-5)||i===-3&&(j>=0||j<=-4))continue
  if(i>=2&&j<-.5)continue
  const pool=(x<1.1&&z<-.5&&z>-3.7)||(z>1.9&&x<2.8)||(x>3.9&&z>1.9&&x<5.1)
  let y=pool?-.35:min(low,.04*x-.018*abs(z)+r(-.012,.014))
  slab(x,z,1.007,1.007,y,13,0,.035,r(1.04,1.49))
  if(!pool&&r()<.24&&y>.04)patch(x+.41,y+.01,z+.39,.095)
 }
 bank(2,6.5,-.5,0,low,false)
 bank(6,6.5,0,4,low,false)
 for(const [x,z,y,h] of [[-2.41,-2.5,-.18,1.29],[-2.32,-1.52,-.16,.61],[-1.6,.4,-.14,1.24],[-1.6,1.5,-.16,.56],[5.51,3.46,.1,.83],[5.45,7.2,-1.33,1.93]]){
  post(x,z,y,h)
  if(y<-1)slab(x,z,.88,.87,y,13)
 }
}


// Build a genuine elevated aqueduct, leaving clear water between the
// stepped corbels. The central gallery of the shrine is also the walkway.
function span(axis,start,end,cross,count){
 const place=(u,v)=>axis==='x'?[u,cross+v]:[cross+v,u]
 function block(u,v,w,d,y,h,tint){
  stone(...place(u,v),axis==='x'?w:d,axis==='x'?d:w,y,h,tint*1.12)
 }
 const L=(end-start)/count
 for(let k=0;k<count;k++){
  const a=start+k*L,b=a+L,m=(a+b)/2
  block(m,0,L+.012,2.1,high-.145,.29,1.13)
  for(let j=0;j<3;j++)for(let i=-1;i<2;i++){
   const u=a+(j+.5)*L/3
   block(u,i*.74,L/3+.006,.744,high,.155,r(1.18,1.53))
   if(i&&r()<.23){
    const [x,z]=place(u,i*.94)
    patch(x,high+.01,z,.125)
   }
  }
  for(const s of [-1,1]){
   block(m,s*1.048,L,.084,high-.311,.074,1.82)
   for(let j=0;j<8;j++){
    let u=a+L*(j+.5)/8
    block(u,s*1.045,.136,.067,high-.19,.119,.75)
   }
   if(r()<.77){
    block(a+.38,s*.975,.74,.28,high+.19,.193,1.26)
    const [x,z]=place(a+.38,s*.95)
    patch(x,high+.19,z,.139)
    plants(x,high+.19,z,r(.13,.34),2)
   }
  }
  if(k===0)continue
  for(let s of [-1,1]){
   const [x,z]=place(a,s*.971)
   if(r()<.54)post(x,z,high,.39,.34)
   else patch(x,high+.004,z,.216)
  }
  for(const v of [-.689,.689]){
   block(a,v,.54,.56,.27,11.9,.91)
   for(let j=0;j<3;j++)block(a,v,.57,.59,.72+.45*j,.454,1.59)
   block(a,v,.71,.64,.22,.12,1.24)
   block(a,v,.61,.56,.33,.11,1.45)
   for(let j=0;j<4;j++)block(a,v,.65+.172*j,.595+.018*j,1.29+j*.118,.124,1.25)
   block(a,v,1.37,.67,1.735,.125,1.35)
   block(a,v,1.62,.69,1.85,.12,1.22)
   block(a,v,1.81,.72,1.97,.13,1.31)
  }
  const [x,z]=place(a,1.08)
  if(r()<.95)for(let j=0;j<5;j++)vine(x+(axis==='x'?j*.082:0),high,z+(axis==='x'?0:j*.082),r(.78,2.34),axis==='x')
 }
}
function causeway(){
 span('x',-17.7,-7.7,5,4)
 span('z',-6.2,3.3,-6,4)
 span('x',-4.89,1,-7.31,3)
 bank(-7.11,-4.89,-8.42,-6.2,high,false)
 for(const [x,z] of [[-6.96,-8.2],[-5.04,-8.2],[-6.92,-6.34],[-5,-6.33],[-5.07,-2.47],[-7.01,.96],[-10.2,5.95],[.77,-6.36]])post(x,z,high,.54,.39)
}
// A broken retaining wall closes the front edge of the lagoon. It sinks
// towards the cloud layer, in line with the nearer bank rather than a flat cut.
function lip(){
 for(let j=0;j<18;j++){
  const z=9.96+j*.48
  const h=.16-max(0,j-5)*.21
  for(let i=0;i<6;i++){
   const x=6.48+i*.49
   const y=h+(i===0?.23:i===1?.08:-.24)+r(-.045,.06)-(i>2?r(.24,2.43):0)
   slab(x,z,.508,.506,y,14,0,.053,r(.92,1.32))
   if(r()<.5)patch(x,y,z,r(.12,.22))
   if(i===0&&j%5===0)post(x,z,y,r(.42,.91),.41)
   if(i>1&&r()<.55)plants(x,y,z,r(.33,1.17),pick([0,1,2]))
   if(i===5||r()<.25)vine(x+.25,y,z,r(.7,4.6))
  }
 }
}
// Shafts of the submerged cliffs. Step the caps down on both faces
// of a channel without bridging it. Work at half the paving module.
function columns(){
 const grid=new Map()
 function cluster(x,z,w,d,H){
  for(let i=0;i<w;i++)for(let j=0;j<d;j++){
   if(w>2&&d>1&&r()<.09)continue
   const X=x+.5*i,Z=z+.5*j,h=H+(r()<.77?r(-.052,.012):r(-1.59,-.23))
   grid.set(X+','+Z,[X,Z,h])
  }
 }
 for(let a of [
  [-2.25,2.25,4,3,-.49],[-1.25,3.75,3,2,-.83],[.25,4.25,4,3,-.65],
  [.25,5.75,2,1,-1.8],[2.25,4.25,3,2,-.28],[3.75,4.25,5,3,-.6],
  [4.25,5.75,2,2,-2.33],[5.75,5.75,2,5,-1.02],[5.25,7.75,3,4,-2.64],
  [5.75,9.75,2,4,-3.6],[-9.25,7.75,4,3,-.85],[-7.25,8.75,4,3,-1.35],
  [-5.25,9.25,3,4,-.54],[-3.75,9.75,2,5,-1.42],[-2.75,10.25,3,4,-.84],
  [-1.25,10.75,2,4,-1.98],[-.25,10.75,4,3,-.42],[.75,10.25,2,1,-1.6],
  [1.75,11.25,3,4,-1.53],[3.25,11.25,2,6,-3.74],[-4.25,11.75,6,2,-2.13],
  [-10.25,4.75,3,4,-1.7],[-11.75,2.25,4,4,-1.4],[-10.75,-2.25,5,4,-2.07],
  [-3.75,-5.75,3,5,-2.8],[-1.75,-5.75,2,2,-1.2],
  [-8.75,3.25,2,4,-1.42],[-11.25,7.25,5,3,-1.3],[-10.25,8.75,4,5,-.59],
  [-8.25,9.25,3,3,-1.58],[-6.75,10.25,3,4,-.81],[-5.25,11.25,2,3,-1.68],
  [-2.75,12.25,5,4,-1.34],[-2.25,13.75,5,3,-.61],[.25,12.75,4,5,-.4],
  [1.75,13.25,4,5,-1.46],[-8.75,-4.75,3,8,-2.52],[-13.25,4.75,3,3,-.61],
  [-11.25,-1.75,3,2,-.52],[-12.75,.25,5,2,-.38],
  [-8.75,.25,3,2,-.69],[-13.25,1.25,3,3,-1.33],
  [-2.75,-5.25,4,2,-.38],[-3.25,2.25,2,3,-.74],[.25,5.75,1,1,-2.24],
  [1.75,5.25,2,2,-.57],[3.75,5.75,1,2,-1.79],[4.75,6.75,1,3,-2.67],
  [2.25,13.75,3,4,-.52],[3.75,14.25,4,3,-1.19],[.25,14.75,3,4,-1.28],
  [-.75,1.75,1,1,-1.42],[-3.25,.25,1,3,-1.74],[3.25,5.25,2,2,-2.35],
  [-8.25,6.25,1,2,-2.05],[2.75,6.25,1,1,-3.65]
 ])cluster(...a)
 for(let [x,z,h] of grid.values()){
  slab(x,z,.504,.504,h,13,0,.036,r(.96,1.48),1)
 }
 // Behind the bridge, ridges climb out of blue atmospheric haze.
 for(let i=0;i<51;i++){
  let x=r(-22,1),z=r(-22,-12),h=r(-1.45,4.8)
  for(let j=0;j<6;j++){
   let X=x+r(-.96,.96),Z=z+r(-.96,.96),H=h+r(-2.1,.4)
   slab(X,Z,r(.72,1.34),r(.71,1.32),H,16,1,.068,.55)
   if(H>.5&&r()<.61){plants(X,H,Z,r(.65,1.3),pick([0,1]));vine(X,H,Z+.5,2,1)}
  }
 }
}


// A submerged ridge beyond the far bridge. Upper rocks catch the mist,
// with small outcrops visible in the water from the default angle.
function outcrops(){
 for(const [x,z,h] of [[-16,-3,2.7],[-14,-4,1.43],[-12,-5,1.26],[-10,-7,1.5],[-9,-9,1.98],[-5,-11,3.7],[-2,-13,2.7]]){
  for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
   const X=x+i*.78-1.82,Z=z+j*.79-2.13,H=h-r(.4,.95)*(abs(i)+abs(j))+r(-.24,.29)
   slab(X,Z,.82,.82,H,12,1,.068,.68)
   if(H>.1&&r()<.65){
    plants(X,H,Z,r(.48,1.32),pick([0,1]))
    if(j>0)vine(X,H,Z+.38,min(1.9,H),1)
   }
  }
 }
 // Footing and broken stone rail along the right bank.
 for(let j=0;j<14;j++){
  let z=-15.84+j*.76
  let h=high+r(.13,.53)
  stone(8.86,z,.6,.756,h,.71,1.04)
  if(j%4===0)post(8.86,z,h,.87,.58)
  else patch(8.86,h+.014,z,.17)
 }
 for(let j=0;j<6;j++){
  let x=1.28+j*.44
  let z=-5.08
  if(x>2.65)break
  let H=high-.16
  for(let k=0;k<5;k++)stone(x,z,.446,.31,H-k*.425,.43,1.16)
  stone(x,z,.454,.38,H+.143,.144,1.48)
  vine(x,H+.145,z+.19,r(.42,1.66),1)
  if(j===1)plants(x,H+.145,z,.71,0)
 }
 for(let [x,z,y] of [[-5.48,-7.96,high],[-6.89,-2.76,high],[-5.04,.45,high],[-11.5,5.91,high],[8.18,-5.62,high+.15],[2.5,-5.64,high+.16]]){
  for(let i=0;i<8;i++)plants(x+r(-.18,.18),y+.03,z+r(-.18,.18),r(.17,.38),pick([1,2,2]))
 }
}

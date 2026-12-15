const surfaces=stoneMaps.map((map,i)=>new Batch(commonShader(std(0xffffff,{map,vertexColors:true,bumpMap:map,bumpScale:[.027,.055,.024,.018][i],side:T.DoubleSide})),ruins,['Weathered paving','Basalt pillars','Moss cushions','Verdigris'][i]))

// Irregular chamfered prismatic bedrock. All y coordinates are the top elevation.
function slab(x,z,w,d,y,h,kind=0,rough=.09,tint=1,wall=1){
 const a=w*.5,b=d*.5,cut=min(w,d)*rough
 const top=surfaces[kind],side=surfaces[wall],sx=r(0,2),sz=r(0,2),wide=min(w,d), bevel=min(.035,h*.14,wide*.102)
 const seam=[[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut],[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut]]
 const path=[]
 for(let j=0;j<8;j++){
  const q=seam[j],f=seam[(j+1)%8]
  let steps=(j%2||kind===2||kind===1&&w*d>1.8)?1:min(6,1+floor(Math.hypot(q[0]-f[0],q[1]-f[1])/.26))
  for(let k=0;k<steps;k++){
   const t=k/steps,jit=min(cut*.39,.064)
   path.push([q[0]*(1-t)+f[0]*t+r(-jit,jit),q[1]*(1-t)+f[1]*t+r(-jit,jit),r(-1,.1)*min(.041,cut*.61),r(.55,1.35)])
  }
 }
 const hue=pick([0xfff3e1,0xfbfbff,0xe2ebff,0xfce5da,0xeaf3ff])
 const base=new C(hue).multiplyScalar(tint*r(.85,1.13)),shadow=new C(0xabb4cd).multiplyScalar(tint*r(.81,1.29))
 const center=top.v([x,y,z],[sx,sz],base)
 const rim=[],lip=[],baseRing=[],cnt=path.length
 for(let [u,v,k,sz1] of path){
  let sc=bevel*sz1
  const rr=kind===2||w*d<.045||kind===1&&h>14?[x+u,y+k-sc,z+v]:[x+u*(1-sc/a),y+k,z+v*(1-sc/b)]
  rim.push(rr);lip.push([x+u,y+k-sc,z+v])
  baseRing.push([x+u*(1+r(-.065,.09)),y-h,z+v*(1+r(-.07,.1))])
  top.v(rr,[sx+(rr[0]-x)*.62,sz+(rr[2]-z)*.62],base.clone().multiplyScalar(r(.68,1)))
 }
 for(let j=0;j<cnt;j++){
  let k=(j+1)%cnt
  top.tri(center,center+1+k,center+1+j)
  let q=r(.03,1.04),len=Math.hypot(lip[k][0]-lip[j][0],lip[k][2]-lip[j][2])
  if(kind===2||w*d<.045||kind===1&&h>14){
    side.quad(side.v(lip[j],[q,sz],shadow),side.v(lip[k],[q+len*.71,sz],shadow),side.v(baseRing[k],[q+len*.71,sz-h*.4],shadow),side.v(baseRing[j],[q,sz-h*.4],shadow))
    continue
  }
  const tone=base.clone().multiplyScalar(kind===0?r(1.52,2.04):1)
  const a1=top.v(rim[j],[q,.36],tone),a2=top.v(rim[k],[q+len*.7,.36],tone)
  top.quad(a1,a2,top.v(lip[k],[q+len*.7,.31],tone),top.v(lip[j],[q,.31],tone))
  let c=shadow.clone().multiplyScalar(r(.82,1.07)),bottom=c.clone().multiplyScalar(h>.9?.38:.65)
  const u=q+len*.78,v=sz-h*.42
  side.quad(side.v(lip[j],[q,sz],c),side.v(lip[k],[u,sz],c),side.v(baseRing[k],[u,v],bottom),side.v(baseRing[j],[q,v],bottom))
  side.tri(side.v([x,y-h,z],[.5,.5],bottom),side.v(baseRing[j],[q,.2],bottom),side.v(baseRing[k],[u,.2],bottom))
 }
}
const foliage=[],trails=[]
function plants(x,y,z,s,k=0){foliage.push([x,y,z,s,k])}
function vine(x,y,z,len,side=0){trails.push([x,y,z,len,side])}
function patch(x,y,z,size){
 for(let k=0;k<6;k++){
  const m=size*r(.28,1.05)
  slab(x+r(-.7,.7)*size,z+r(-.61,.61)*size,m,m*r(.5,1.2),y+r(.003,.022),.04,2,.26,r(.68,1.5),2)
 }
 if(r()<.67)plants(x,y+.01,z,r(.08,.23),2)
}
function road(x1,x2,z1,z2,y,detail=true){
 const w=x2-x1,d=z2-z1,nx=max(1,Math.round(w/.94)),nz=max(1,Math.round(d/.94))
 slab((x1+x2)/2,(z1+z2)/2,w-.025,d-.025,y-.043,y+11,2,.02,.78,1)
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const x=x1+w*(i+.5)/nx,z=z1+d*(j+.5)/nz
  slab(x,z,w/nx+.019,d/nz+.019,y+r(-.013,.013),r(.24,.39),0,.074,.93)
 }
 const cliff=(x,z,l,fx,fz)=>{
  const n=Math.ceil(l/.46)
  for(let j=0;j<n;j++){
   let cx=x+(j+.5)*l/n*abs(fz),cz=z+(j+.5)*l/n*abs(fx)
   let top=y-r(.18,.36),b=r(.22,.4),wid=l/n+r(-.02,.06)
   slab(cx,cz,fx?b:wid,fx?wid:b,top,top+8,1,r(.08,.24),.98)
   if(r()<.6)slab(cx+fx*.1,cz+fz*.1,fx?b*.62:wid*.75,fx?wid*.75:b*.62,top-r(.72,3),top+8,1,.18)
   if(!detail)continue
   if(r()<.6)patch(cx-fx*.05,y,cz-fz*.05,r(.1,.31))
   if(r()<.38)vine(cx+fx*.11,y-.08,cz+fz*.11,r(.58,2.36),fz?1:0)
  }
 }
 cliff(x2-.09,z1,d,1,0);cliff(x1+.09,z1,d,-1,0)
 cliff(x1,z2-.09,w,0,1);cliff(x1,z1+.09,w,0,-1)
}
function stair(x,z,y){
 // landing, 4 descents, intermediate ledge, 4 descents. Upper and lower runs share a 0.92m strip.
 const cross=2.05,shift=.54,rise=.114
 const line=(a,b,u,v,level,flag=0)=>{
   const mid=x+(a+b)*.5,t=z+(u+v)*.5,top=y-level*rise
   slab(mid,t,b-a+.003,v-u+.006,top,.245,flag,.139,flag===0?1.22:.9,flag?1:0)
   slab(mid,t,b-a-.012,v-u-.012,top-.18,top+11.8,1,.09)
 }
 line(0,.39,0,cross,0)
 for(let j=1;j<4;j++){
  let a=.39+(j-1)*.167
  line(a,a+.167,shift,cross,j)
  line(a,a+.167,0,shift,j*.74,1)
  let b=1.31+(j-1)*.17
  line(b,b+.17,0,cross-shift,j+4)
  line(b,b+.17,cross-shift,cross,4+j*1.23,1)
 }
 line(.891,1.31,0,cross,4)
 for(let i=0;i<4;i++){
  patch(x+.49+i*.122,y-.078*(1+i*.65),z+.15,.15)
  patch(x+1.36+i*.13,y-.55-.105*i,z+1.88,.14)
 }
 plants(x+.61,y-.11,z+.22,.48,0)
 vine(x+.29,y-.04,z+cross+.03,1.54,1)
 vine(x+1.21,y-.46,z+cross+.03,1.86,1)
}
road(3.1,5.27,-1.76,7.33,0)
road(-.33,3.1,1.27,2.99,0,false)
road(2.82,3.1,-1.76,.29,0,false)
stair(1,-1.76,.912)
road(1,2.93,-3.98,-1.76,.912)
road(.79,1,-3.98,-1.93,.912,false)
stair(-1.03,-3.98,1.824)
road(-2.97,-1.03,-8.77,-1.93,1.824)
for(let i=0;i<20;i++){
 const x=r(-.3,2.97),z=pick([1.32,2.93]);patch(x,0,z,r(.056,.17))
 if(r()<.25)vine(x,-.04,z+.08,1.55,1)
}
// A cleft cut between the upper stream and the path. The lintel is inset into this face.
slab(-3.97,2.49,5.99,3.32,5.014,12.7,1,.045)
for(let j=0;j<9;j++){
 let z=.96+.363*j
 slab(-1.145,z,.34,.393,5.041,12.7,1,.09,.78)
}
function rock(x,y,z,w,d,h,leaf=false,k=1){
 slab(x,z,w,d,y,h,k,.215,r(.82,1.16))
 if(leaf){patch(x,y,z,min(w,d)*.55);plants(x,y,z,min(w*1.36,1.1),pick([0,1]))}
}
for(const side of [-1,1])for(let i=0;i<8;i++){
 const x=-1.17-i*.74,z=side===1?4.36:.51
 let y=5.23+r(-.11,.47)
 rock(x,y,z,.89,.91,15,true)
 for(let j=0;j<2;j++)vine(x+r(-.16,.36),y,z+.47,r(1.34,4),1)
 if(i===0)for(let j=0;j<5;j++)vine(x+.47,y,z+r(-.41,.4),r(1,4.2),0)
}
for(let j=0;j<4;j++){
 rock(-.65+j*.16,4.85-j*1.28,4.58+j*.13,.72,.82,15,true)
 vine(-.22+j*.16,4.85-j*1.28,4.76+j*.13,1.92)
}
for(let i=0;i<15;i++){
 let z=r(4.87,7.55),x=r(-6.6,-1.77),y=r(-.56,3.32)
 rock(x,y,z,r(.65,1.42),r(.81,1.58),12,true)
}
const boulders=[[-2.45,2.94,.31,.45],[-1.8,1.9,.28,.62],[-3.86,2.04,.25,.66],[-.24,4.55,.34,.61],[.44,4.39,.22,.47],[-.71,5.81,.53,.79],[.72,6.34,.28,.51],[1.67,6.19,.22,.32],[1.15,7.6,.46,.83],[2.34,5.84,.34,.6],[1.93,7.45,.16,.54],[-.63,6.73,.35,.4],[-.1,8.7,.4,.62]]
function waterY(x,z){return z>4.09?-.18-.14*(z-4.09)-.32*(z>5.31)-.28*(z>7.38):x<-.9?5.065:-.18}
for(const [x,z,h,w] of boulders){
 const y=waterY(x,z)+h
 rock(x,y,z,w,w*.84,9,false,1)
 rock(x+.15*w,y-.14,z+.37*w,w*.74,w*.67,9)
 patch(x,y,z,w*.34)
}
// Carved double doors and relief meanders
const dark=std(0x172737,{map:stoneMaps[3]}),brass=std(0xffbd55,{emissive:0x814008,metalness:.47,roughness:.32}),trim=std(0x998568,{map:stoneMaps[0]}),blue=std(0x70a8b5,{map:stoneMaps[3],bumpMap:stoneMaps[3],bumpScale:.016})
const boxGeom=new T.BoxGeometry()
function box(x,y,z,w,h,d,m){
 let o=mesh(boxGeom,m,relic,'Carved gate');o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o
}
box(-.918,1.49,2.4,.13,3.58,2.18,dark)
for(let side of [-1,1]){
 let z=2.4+side*.438
 box(-.814,1.23,z,.17,2.98,.845,blue)
 for(let i=0;i<6;i++)slab(-.79,2.4+side*.996,.54,.255,.545*(i+1)-.18,.54,3,.096,1,3)
 for(let h of [.61,2.025]){
  box(-.718,h,z,.04,.748,.688,dark)
  box(-.687,h,z,.043,.635,.597,blue)
  for(let n=0;n<2;n++){
   let t=.244-n*.121
   for(let m of [-1,1]){
    box(-.653,h+t*m,z,.04,.031,t*2+.034,trim)
    box(-.653,h,z+t*m,.04,t*2,.03,trim)
   }
  }
  box(-.65,h,z,.062,.103,.103,brass)
 }
 let hand=2.4+side*.192
 box(-.66,1.44,hand,.106,.091,.076,brass)
 let ring=mesh(new T.TorusGeometry(.106,.018,10,36),brass,relic,'Ring');ring.position.set(-.584,1.344,hand);ring.rotation.y=pi/2
}
for(let j=0;j<3;j++)slab(-.84,2.4,.576,[2.44,2.24,2.52][j],[2.722,3.11,3.266][j],[.17,.38,.15][j],3,.08,1.15,3)
for(let j=-3;j<=3;j++){
 box(-.541,2.92,2.4+j*.3,.064,.24,.242,dark)
 box(-.505,2.92,2.4+j*.3,.024,.157,.16,trim)
 box(-.48,2.92,2.4+j*.3,.03,.085,.09,blue)
}

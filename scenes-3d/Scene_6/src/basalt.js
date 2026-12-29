const surfaces=stoneMaps.map((map,i)=>new Batch(commonShader(std(0xffffff,{map,vertexColors:true,bumpMap:map,bumpScale:[.027,.055,.024,.018][i],side:T.DoubleSide})),ruins,['Weathered paving','Basalt pillars','Moss cushions','Verdigris'][i]))

// Irregular chamfered prismatic bedrock. All y coordinates are the top elevation.
let renewing=false
// Other scenes borrow this file; only Scene_6's own layout has renewed ends.
const ends=typeof layout==='undefined'?null:layout.renewed
const changed=ends?[...ends.east,...ends.west]:[]
const dropped=(x,z)=>!renewing&&changed.some(([a,b,c,d])=>x>a&&x<c&&z>b&&z<d)
function slab(x,z,...rest){muted=dropped(x,z);cutSlab(x,z,...rest);muted=false}
function cutSlab(x,z,w,d,y,h,kind=0,rough=.09,tint=1,wall=1){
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
function plants(x,y,z,s,k=0){foliage.push([x,y,z,s,k,dropped(x,z)])}
function vine(x,y,z,len,side=0){trails.push([x,y,z,len,side,dropped(x,z)])}
function patch(x,y,z,size){
 for(let k=0;k<6;k++){
  const m=size*r(.39,1.49)
  slab(x+r(-.87,.87)*size,z+r(-.59,.59)*size,m,m*r(.52,1.19),y+r(.013,.028),.041,2,.32,r(1.21,2.43),2)
 }
 if(r()<.67)plants(x,y+.01,z,r(.08,.23),2)
}

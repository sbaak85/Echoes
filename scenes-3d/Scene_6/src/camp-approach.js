// Above the original six steps, share a landing with the camp. Both
// previews draw the same stretch of trail; no second flight is needed.
{
 const {offset:[ox,oy,oz],lip,rim}=layout.campApproach
 const top=6*.137, saved=seed
 seed=306614
 const outline=new T.Shape(rim.map(([x,z])=>new T.Vector2(x-ox,oz-z)))
 const deck=new T.ShapeGeometry(outline).rotateX(-pi/2)
 const pos=deck.attributes.position
 // Only upload the camp texture window x=[9,16], z=[2,8] to the GPU.
 function windowMap(im,raw){
  const s=im.width/32
  return tex(im,25*s,18*s,7*s,6*s,raw)
 }
 for(let i=0;i<pos.count;i++){
  deck.attributes.uv.setXY(i,(pos.getX(i)+ox-9)/7,(8-pos.getZ(i)-oz)/6)
 }
 const soil=commonShader(std(0xf3e8df,{map:windowMap(campGrass,false),
  bumpMap:windowMap(campRelief,true),bumpScale:.009,side:T.DoubleSide}))
 const landing=mesh(deck,soil,ruins,'Scene_3 • camp approach')
 landing.position.y=top
 landing.userData={targetScene:'Scene_3',offset:[ox,oy,oz],steps:6,width:3.123}
 const core=new T.ExtrudeGeometry(outline,{depth:13.6,bevelEnabled:false}).rotateX(-pi/2)
 mesh(core,commonShader(std(0x283346,{map:stoneMaps[1]})),ruins,'Upper landing basalt').position.y=top-13.622
 for(let i=0;i<rim.length-1;i++){
  const [a,b]=rim[i],[c,d]=rim[i+1]
  if(b===lip&&d===lip)continue
  const length=hypot(c-a,d-b),nx=(d-b)/length,nz=(a-c)/length,count=Math.ceil(length/.41)
  for(let j=0;j<count;j++){
   const t=(j+.5)/count,x=a+t*(c-a)-ox,z=b+t*(d-b)-oz
   const h=top+r(-.018,.076),w=length/count+.027,k=r(.32,.49)
   slab(x,z,nx?k:w,nx?w:k,h,12.65,0,.11,.8)
   if(r()<.56)patch(x,h,z,r(.092,.195))
   if(r()<.47)vine(x+nx*.18,h,z+nz*.18,r(.8,3.42),nz?1:0)
   if(r()<.52){
    const y=top-r(.72,3.4)
    slab(x+nx*.23,z+nz*.23,.51,.54,y,11,1,.14)
    if(r()<.51)plants(x+nx*.3,y,z+nz*.3,r(.35,.64),2)
   }
  }
 }
 for(const a of [11.92,15.36]){
  const x=a-ox
  for(let i=0;i<6;i++){
   const z=lip-oz+.153+i*.306,y=top-i*.137
   slab(x,z,.329,.322,y+.062,2.21,1,.084)
   if(i%2===0)patch(x,y+.07,z,.122)
  }
  slab(x,lip-oz-.16,.413,.413,top+.13,1.25,1,.093)
  slab(x,lip-oz-.16,.424,.421,top+.184,.09,0,.09,.92)
 }
 for(const [x,z,size,k] of [[12.58,2.96,.71,1],[14.59,3.04,.83,0],[15.12,5.81,.54,2],
   [12.13,6.25,.47,0],[15.15,6.56,.43,1],[10.78,5.65,.45,2],[10.32,2.91,.48,0]]){
  patch(x-ox,top+.017,z-oz,size*.37)
  plants(x-ox,top+.032,z-oz,size,k)
 }
 seed=saved
}

for(const surface of surfaces)surface.flush()

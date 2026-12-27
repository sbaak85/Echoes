// Short grass follows the actual material coverage, in clumps of varied scale.
{
 const tufts=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Wind in grass')
 const cv=meadow.image,n=cv.width,pixel=cv.getContext('2d').getImageData(0,0,n,n).data
 function sow(count,x1,z1,x2,z2,area){for(let j=0;j<count;j++){
  let x=r(x1,x2),z=r(z1,z2)
  if(!inside(x,z,area)||dropped(x,z))continue
  let u=floor((x+16)*n/32),v=floor((z+16)*n/32)
  let p=(v*n+u)*4,a=pixel[p],b=pixel[p+1],c=pixel[p+2]
  const cluster=sin(x*3+z+sin(z*3.31))+cos(z*2.82+x*.75)+.51*sin(z*8.17+x*5.1)
  if(c>84||a>b*1.014||cluster<-.27)continue
  const h=r(.029,.103)*(.87+cluster*.33),ph=r(0,tau)
  const color=new C(pick([0x96b743,0xbabe5d,0x94af36,0xcaba65,0x7e9b38,0x8fbb55])).multiplyScalar(r(.48,1.04))
  for(let k=0;k<9;k++){
   let X=x+r(-.081,.081),Z=z+r(-.082,.082),s=h*r(.44,1.21),t=ph+k*2.4,w=r(.009,.021)
   let co=color.clone().multiplyScalar(r(.69,1.27)),bot=new C(0x343e15)
   let dx=cos(t)*w,dz=sin(t)*w,bx=s*(.34+sin(t)*.63),bz=s*cos(t)*.61
   let i=tufts.v([X-dx,.001,Z+dz],[0,0],bot)
   tufts.v([X+dx,.001,Z-dz],[0,0],bot)
   tufts.v([X-dx*.57+bx*.35,s*.64,Z+dz*.57+bz*.35],[0,0],co,.054*s)
   tufts.v([X+dx*.57+bx*.35,s*.64,Z-dz*.57+bz*.35],[0,0],co,.054*s)
   tufts.v([X+bx,s,Z+bz],[0,0],co.clone().multiplyScalar(1.43),.192*s)
   tufts.quad(i,i+1,i+3,i+2);tufts.tri(i+2,i+3,i+4)
  }
 }}
 sow(16400,-9.2,-14.81,13.25,10.96)
 renewing=true
 for(const [a,b,c,d] of [layout.renewed.east[0],layout.renewed.west[0]])sow(floor((c-a)*(d-b)*28),a,b,c,d,island)
 renewing=false
 const meshTufts=tufts.flush(false,true)
}

// Short grass follows the actual material coverage, in clumps of varied scale.
{
 seed=2608218167
 const tufts=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Wind in grass')
 const cv=meadow.image,n=cv.width,pixel=cv.getContext('2d').getImageData(0,0,n,n).data
 for(let j=0;j<22400;j++){
  let x=r(-12,13.25),z=r(-7.7,13)
  const y=floorAt(x,z);if(y==null)continue
  if(y===-2.21&&(inPool(x,z,.13)||x<4.47&&z>3.44&&z<5.18))continue
  let u=floor((x+16)*n/32),v=floor((z+16)*n/32)
  let p=(v*n+u)*4,a=pixel[p],b=pixel[p+1],c=pixel[p+2]
  const cluster=sin(x*3+z+sin(z*3.31))+cos(z*2.82+x*.75)+.51*sin(z*8.17+x*5.1)
  if(c>84||a>b*1.014||cluster<-.27)continue
  const h=r(.029,.103)*(.87+cluster*.33),ph=r(0,tau)
  const color=new C(pick([0x96b743,0xbabe5d,0x94af36,0xcaba65,0x7e9b38,0x8fbb55])).multiplyScalar(r(.48,1.04))
  for(let k=0;k<9;k++){
   let X=x+r(-.081,.081),Z=z+r(-.082,.082),s=h*r(.44,1.21),t=ph+k*2.4,w=r(.009,.021)
   let co=color.clone().multiplyScalar(r(.69,1.27)),bot=new C(0x343e15)
   if(scramble.pressure(X,Z)>.23)continue
   let dx=cos(t)*w,dz=sin(t)*w,bx=s*(.34+sin(t)*.63),bz=s*cos(t)*.61
   let i=tufts.v([X-dx,y+.001,Z+dz],[0,0],bot)
   tufts.v([X+dx,y+.001,Z-dz],[0,0],bot)
   tufts.v([X-dx*.57+bx*.35,y+s*.64,Z+dz*.57+bz*.35],[0,0],co,.054*s)
   tufts.v([X+dx*.57+bx*.35,y+s*.64,Z-dz*.57+bz*.35],[0,0],co,.054*s)
   tufts.v([X+bx,s+y,Z+bz],[0,0],co.clone().multiplyScalar(1.43),.192*s)
   tufts.quad(i,i+1,i+3,i+2);tufts.tri(i+2,i+3,i+4)
  }
 }
 tufts.flush(false,true)
 // Little cream starflowers break up the margins of the trail.
 seed=3271521858
 const flowers=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide,roughness:.62}),true),jungle,'Wildflowers')
 for(let i=0;i<4700;i++){
  const x=r(-9.3,10.7),z=r(-7,12),Y=floorAt(x,z)
  if(Y==null||Y< -1||z < -2.21&&r()<.69)continue
  let p=(floor((z+16)*n/32)*n+floor((x+16)*n/32))*4
  if(pixel[p]>=pixel[p+1]||pixel[p+2]>68||sin(z*2.33+x*.76)*sin(x*3.44+z*.65)<.34)continue
  for(let j=0;j<5;j++){
   let u=x+r(-.153,.153),v=z+r(-.153,.153),h=Y+r(.054,.12),L=r(.015,.039),co=new C(pick([0xffe6ab,0xffe677,0xfff8ce,0xd5cd72])).multiplyScalar(1.52)
   if(scramble.pressure(u,v)>.19)continue
   let bot=new C(0x457130)
   const p=flowers.v([u,h,v],[0,0],new C(0xffa239),.009)
   flowers.v([u-.005,Y,v-.005],[0,0],bot);flowers.v([u+.005,Y,v+.005],[0,0],bot)
   flowers.tri(p,p+1,p+2)
   for(let k=0;k<=10;k++){
    let a=tau*k/10,d=k%2===0?L:.45*L
    let b=flowers.v([u+d*cos(a),h+d*.58,v+d*sin(a)],[0,0],co,.009)
    if(k)flowers.tri(p,b,b-1)
   }
  }
 }
 flowers.flush(false,true)
 // Read the original vegetation map before scuffing it so the scatter
 // elsewhere keeps exactly the same random placements.
 scramble.earth(meadow,bump)
}

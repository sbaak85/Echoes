// A shaded understorey, warm palm crowns and sparse blue shoreline flowers.
function garden(){
 const shafts=new Batch(std(0xffffff,{map:barkMap,bumpMap:barkMap,bumpScale:.04,vertexColors:true,side:T.DoubleSide}),jungle,'Palm • ringed trunks')
 function palm(x,z,h,bx,bz,s){
  const y=ridgeY(x,z)
  let count=Math.ceil(h/.157),n=9
  const c=new C(0x80583d),phase=r(0,6)
  for(let i=0;i<=count*2;i++){
   const t=(floor(i*.5)+(i%2)*.81)/count
   const radius=s*(i%2?.137:.122)*(1.04+.44*exp(-t*18)-.39*t+.16*t**6)
   for(let j=0;j<=n;j++){
    const a=tau*j/n
    const k=shafts.v([x+bx*t**1.42+radius*cos(a),y-.08+t*h,z+bz*t**1.52+radius*sin(a)],[j/n,t*2],c.clone().multiplyScalar((i%2?2.04:1.08)*(.81+.32*sin(a*3+phase)+t*.6)))
    if(i&&j)shafts.quad(k-n-2,k-1,k,k-n-1)
   }
  }
  for(let j=0;j<18;j++){
   const u=j/18,a=j*2.4+phase,l=s*(1.94-.86*u)*r(.83,1.13)
   blade(1,x+bx,y+h-.12,z+bz,l,l*r(.31,.47),a,.7+1.14*u,2.72-u*.67,r(-.39,.39),1.43+u*.82,.89)
  }
  plants(x,y,z,.77,0)
 }
 for(const p of [
  [4,-3.5,3.7,.57,.14,1.03],[3.9,-4.4,4.36,-.45,.12,1.09],[4.5,-4.96,3.11,.86,-.06,.88],
  [2.5,-7.18,4.67,.42,-.4,1.3],[1.59,-8,3.6,-.35,.17,.95],[1.28,-8.74,4.32,.06,-.62,1.02],
  [-8.7,-4.6,3.47,.17,-.33,1.08],[-14.8,4,3.3,-.5,.63,1.18],[-13,5.74,3.64,-.41,.03,1.22],
  [-6.8,8.51,2.44,-.33,.09,1.04],[-2.28,9.6,2.09,.73,.32,.87],[-5,-5,3.71,.51,.15,1.17],
  [-3.37,-7.23,3.05,.35,.24,1.12],[-7.98,6.21,1.94,-.21,-.03,.81],[-12.25,-5.42,3.34,-.13,.24,1.27]
 ])palm(...p)
 shafts.flush()
 for(const [k,[x,z]] of isle){
  const dist=trailDist(x,z),y=ridgeY(x,z)
  const tree=hypot(x,z+3.5)<1.67||hypot(x+13,z+2.8)<1.42
  const deep=x+z< -14
  if(deep&&x+z< -17&&r()<.65)continue
  if(tree||dist<1.04||x< -4.1&&x> -6.5&&abs(z-1)<1.5)continue
  let size=clamp((dist-.97)*.55)
  let rocky=ridge.has(k)&&z> -7&&x> -5
  if(rocky)size*=.5
  if(r()<.196*size+.062){
   const s=r(.57,1.19)*(.46+size)*(deep?1.25:1)
   plants(x,y,z,s,pick([0,0,1,1,2]))
  }
  if(r()<(deep?.12:rocky?.33:.46)){
   plants(x,y,z,r(.12,.52),pick([1,2,2]))
   if(r()<.19)patch(x,y,z,r(.07,.17))
  }
 }
 for(const [x,z,s] of [[-6,10.6,1.28],[.6,10.4,1.39],[2.55,-2.65,1.23],[-4.8,-.96,1.05],[-14.4,1,.78],[3.14,-6.3,.84],[-9,7.6,.74]]){
  const y=ridgeY(x,z)
  plants(x,y,z,s,3)
  for(let i=0;i<6;i++)plants(x+r(-.36,.36),y,z+r(-.36,.36),r(.24,.47),2)
 }
 for(const [x,y,z] of spires){
  if(r()<.44)patch(x,y,z,.165)
  if(r()<.48)vine(x,y,z+.25,r(.37,1.03),1)
 }
 // Scatter gravel in narrow drifts in the lee of plants. Small triangles
 // are gathered into a single non-colliding mesh.
 const chips=new Batch(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),jungle,'Grass • gravel and fallen leaves')
 for(let j=0;j<1700;j++){
  let x=r(-5.65,8.38),z=r(-1.97,6.9),d=trailDist(x,z)
  if(!isle.has(cellKey(x,z))||d>2.4||x< -4.26&&abs(z-1)<1.5||r()<.72&&d<.9)continue
  const y=groundY(x,z),a=r(0,pi),w=r(.028,.112),f=d>1.22&&r()>.47
  const col=new C(pick(f?[0x88ae20,0xb5bf41,0x6f9018]:[0xaf8e67,0x69533e,0x735e4d,0xc4975e,0x968363]))
  const center=chips.v([x,y+w*r(.22,.71),z],[0,0],col)
  for(let i=0;i<=6;i++){
   const b=i*pi/3,u=w*cos(b),v=w*.71*sin(b)
   const p=chips.v([x+u*cos(a)-v*sin(a),y-.015,z+u*sin(a)+v*cos(a)],[0,0],col.clone().multiplyScalar(.68))
   if(i)chips.tri(center,p,p-1)
  }
 }
 chips.flush(false)
 // Ferns and moss grow along the wet joints, leaving the roots exposed.
 for(let [k,[x,z]] of isle){
  const y=ridge.get(k)
  if(!y||x< -3||x>3||z< -5||z>1.88||y>3)continue
  if(r()<.55)patch(x,y,z,r(.119,.21))
  if(r()<.34)plants(x,y,z,r(.38,.83),pick([1,2]))
  if(y>1.2&&r()<.45)vine(x,y,z+.212,r(.33,.88),1)
 }
 for(const [x,y,z] of spires){
  if(r()<.65)plants(x,y,z,r(.24,.63),pick([0,1,2]))
  if(r()<.73)patch(x,y,z,.19)
 }
 for(const [x,z] of [[-5.23,-.61],[-5.72,2.92],[-4.64,2.74],[-3,6.15],[.75,6.18],[5.44,2.68],[7.28,-.72]]){
  plants(x,ridgeY(x,z),z,r(.56,1.13),1)
  for(let k=0;k<9;k++){
   const u=x+r(-.42,.43),v=z+r(-.37,.37)
   if(!courtAt(u,v))plants(u,ridgeY(u,v),v,r(.18,.57),2)
  }
 }
 // Grow small leaves over the left rim so its winding edge stays legible.
 for(let i=0;i<122;i++){
  const x=r(-14,-5.1),z=r(5,7.3)
  if(!isle.has(cellKey(x,z)))continue
  plants(x,ridgeY(x,z),z,r(.19,.74),pick([0,1,2,2]))
 }
}

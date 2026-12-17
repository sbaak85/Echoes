function garden(){
 const hosts=[[1.75,high,-10.2,1.31,.36,1],[1.84,high,-6.08,1.13,-.4,1],[7.92,high,-8.87,1.34,1.61,0],[7.16,high,-13.9,1.1,.11,1],[9.29,low,-4.26,1.06,2.08,1],[9.56,low,6.53,.85,2.67,0]]
 for(const [x,y,z,s,a,k] of hosts){
  const o=mesh(wood,timber,relic,'Strangler fig • buttress roots')
  o.position.set(x,y-.015,z);o.rotation.y=a;o.scale.setScalar(s);o.updateMatrix()
  for(let [u,h,v,l,t] of [[-.032,1.438,-.075,1.48,k],[-.451,.99,.23,.741,2],[.42,1.24,.071,.83,0],[0,1.38,-.062,.84,k]]){
   const p=vec(u,h,v).applyMatrix4(o.matrix)
   plants(...p.toArray(),s*l,t)
  }
 }
 for(let [x,y,z,s] of [[9.74,low,-2,1.46],[9.6,low,3.8,.94],[9.73,low,8.59,1.31],[6.82,low,6.5,.79],[1.78,high,-13.2,.82],[-6.82,high,-4.2,.54]]){
  plants(x,y,z,s,3)
 }
 for(const [x,y,z0,z1] of [[1.58,high,-16,-9.03],[7.81,high,-16,-5.6],[9.54,low,-5.23,9.46],[6.86,low,4.63,9.12]]){
  for(let z=z0;z<z1;z+=r(.18,.72)){
   let u=x+r(-.34,.36),s=r(.25,1.23)
   patch(u,y+.018,z,.17)
   plants(u,y+.024,z,s,pick([0,0,1,1,2]))
   for(let j=0;j<5;j++)plants(u+r(-.5,.5),y+.016,z+r(-.42,.42),r(.1,.44),2)
  }
 }
 for(let [x,y,z,s] of [[2.07,high,-5.89,.86],[6.84,high,-5.98,.77],[2.6,mid,-2.46,.73],[6.07,mid,-3.95,.67],[5.88,low,.28,.59],[3.02,low,.27,.63],[4.89,.11,3.75,.42],[2.39,high,-6.03,.7]]){
  plants(x,y,z,s,1)
  for(let j=0;j<8;j++)plants(x+r(-.27,.27),y,z+r(-.27,.27),r(.19,.43),pick([0,2,2]))
 }
 // Moss traces cracks at the plaza transition.
 for(let j=0;j<44;j++){
  const x=pick([3,4,5,6])+r(-.22,.22),z=r(.1,3.83)
  if(x<5.9&&z>1.9)continue
  const y=x>5.9?low:min(low,.04*x-.018*z)
  patch(x,y,z,r(.04,.134))
 }
}


// Small epiphytes and wetland ground cover. Place groups near the
// parapets and accumulate fallen fragments at the bases of the steps.
function margins(){
 for(const [x,y,z0,z1] of [[1.16,high,-16.4,-8.72],[8.83,high,-16.8,-5.77],[9.88,low,-5.2,9.45],[6.89,low,-4.69,-.46]]){
  const side=x>8.5?1:-1
  for(let z=z0;z<z1;z+=r(.44,1.01)){
   const u=x+r(-.126,.12)
   if(r()<.63){
    let h=r(.24,.76)
    slab(u,z,.45,.61,h+y,10,0,.09,1.18)
    if(h>.5)slab(u,z,.49,.638,h+y+.086,.09,0,.075,1.3)
    patch(u,y+h+(h>.5?.089:.004),z,r(.08,.2))
   }
   const X=u-side*r(.27,.73)
   const type=pick([0,1,2])
   plants(X,y+.02,z,r(.45,1.05),type)
   for(let i=0;i<6;i++){
    const a=i*2.4,d=r(.22,.5),cx=X+cos(a)*d,cz=z+sin(a)*d
    plants(cx,y+.02,cz,r(.12,.39),pick([1,2,2]))
   }
   if(side===1&&x>9)for(let j=0;j<3;j++)vine(10.27,y+.102,z+j*.093,r(1.5,5.5))
  }
 }
 // Paired abutments either side of the aqueduct, all outside the walking lane.
 for(const [x,z,dir] of [[-7.01,-3.77,0],[-5,-3.77,0],[-4.998,-1.4,0],[-5,.93,0],[-10.23,6,1],[-12.74,6,1],[-2.94,-6.31,1],[-.96,-6.31,1],[-5.16,-6.55,1]]){
  let y=high+.038
  for(let j=0;j<7;j++){
   const t=r(-.49,.45)
   const a=x+(dir?t:r(-.12,.12)),b=z+(dir?r(-.12,.12):t)
   patch(a,y,b,r(.06,.156))
   if(j===0)plants(a,y,b,.47,1)
   if(j%2===1)vine(a+(dir?0:.09),y,b+(dir?.09:0),r(.8,2.27),dir)
  }
 }
 for(const [x,y,z] of [[9.7,low,6.27],[7.12,low,9.25],[7.06,low,-4.84],[6.9,low,-4.11],[1.65,high,-6.2],[1.6,high,-8.8],[8.3,high,-6.2],[6.77,low,-1.65],[2.32,.1,-4.14],[2.4,.10,-3.2],[5.35,.12,3.57],[3.65,.1,3.78],[6.6,low,4.38]]){
  if(x<2.5&&y<.15){slab(x,z,1.05,1.07,y,12,0,.035,1.48)}
  plants(x,y,z,.86,0)
  for(let j=0;j<12;j++){
   let a=x+r(-.37,.37),b=z+r(-.37,.37)
   plants(a,y+.02,b,r(.12,.53),pick([0,1,2,2]))
  }
 }
 // Varied patches of shingle on the edge of the trail.
 for(let j=0;j<106;j++){
  const highBank=r()>.42,z=highBank?r(-16.4,-5.88):r(-5.32,9.49)
  let x=(highBank?4.37:8.22)+pick([-1,1])*r(.12,highBank?2.9:1.5),y=highBank?high:low
  let n=1+floor(r()*6)
  for(let i=0;i<n;i++){
   const w=r(.028,.108),b=z+r(-.145,.145),a=x+r(-.21,.21)
   slab(a,b,w,w*r(.56,1.42),y+.008+w*.29,w*.44,0,.27,r(.53,1.24))
  }
 }
}

// Dead wood, small bones, gravel and cracks. Roots start inside the rock and taper outwards.
function buildRelics(){
 const make=(name,props={})=>new Batch(hazy(std(0xffffff,{vertexColors:true,...props})),ruins,name)
 const wood=new Batch(hazy(std(0xffffff,{map:soilMap,vertexColors:true}),{wood:true}),ruins,'Dead wood')
 const bones=make('Bones | dusk runners'),gravel=make('Scree',{flatShading:true}),cracks=make('Cracks')
 const ico=new T.IcosahedronGeometry(1,0).attributes.position
 function blob(b,x,y,z,a,h,c,color){
  const tint=new C(color)
  for(let j=0;j<ico.count;j++){const k=b.v([x+a*ico.getX(j),y+h*ico.getY(j),z+c*ico.getZ(j)],[0,0],tint);if(j%3===2)b.tri(k-2,k-1,k)}
 }
 function strand(b,points,width,tip,col,n=8,res=6){
  const curve=new T.CatmullRomCurve3(points),c=new C(col);let axis=vec(.41,.12,.82).normalize()
  for(let j=0;j<=n;j++){
   const t=j/n,p=curve.getPoint(t),v=curve.getTangent(t),side=v.clone().cross(axis).normalize();axis=side.clone().cross(v).normalize()
   const d=width*pow(1-t,1.28)+tip*t
   for(let i=0;i<=res;i++){
    const a=tau*i/res,rad=d*(i%2?.88:1.09),q=p.clone().addScaledVector(axis,cos(a)*rad).addScaledVector(side,sin(a)*rad)
    const k=b.v(q.toArray(),[i/res,t*2],c.clone().multiplyScalar(i%2?.68:1));if(j&&i)b.quad(k-res-2,k-res-1,k,k-1)
   }
  }
 }
 function tree(x,y,z,s,lean=0,bark=0xc9b2a4){
  const at=(a,h,b)=>vec(x+a*s,y+h*s,z+b*s),k=cos(lean),l=sin(lean)
  const spine=[at(0,-.16,0),at(-.07+.1*k,.4,.04+.1*l),at(.12+.22*k,.82,.08+.22*l),at(.02+.42*k,1.2,-.06+.42*l),at(-.12+.7*k,1.62,.03+.7*l)]
  for(let j=0;j<6;j++){
   const a=tau*j/6+lean,rad=r(.5,.82),up=.3+.12*r()
   strand(wood,[at(.05*cos(a),up,.05*sin(a)),at(.2*cos(a),.12,.2*sin(a)),at(rad*.62*cos(a+.22),.02,rad*.62*sin(a+.22)),at(rad*cos(a+.34),-.1,rad*sin(a+.34))],s*.115,s*.02,bark,10,7)
  }
  strand(wood,spine,.2*s,.045*s,bark,20,9)
  function twig(p,a,h,len,d,depth){
   const q=p.clone().add(vec(len*cos(a),h,len*sin(a))),m=p.clone().lerp(q,.45).add(vec(r(-.1,.1)*s,r(-.04,.12)*s,r(-.1,.1)*s))
   strand(wood,[p,m,q],d,d*.34,bark,6,6)
   if(depth){twig(q,a+r(-1.2,1.2),s*r(.02,.34),len*.72,d*.62,depth-1);twig(m,a+r(1.1,2.6)*(r()<.5?-1:1),s*r(.08,.32),len*.56,d*.5,depth-1)}
  }
  for(let j=0;j<6;j++)twig(spine[2+j%3],lean+j*2.41,r(.1,.55)*s,r(.42,.84)*s,.072*s,3)
 }
 function remains(x,y,z,a,s){
  const at=(l,h,b)=>vec(x+s*(cos(a)*l-sin(a)*b),y+h*s,z+s*(sin(a)*l+cos(a)*b)),bone=0xf3dcca
  const part=(u,h,b,dx,dy,dz,c=bone)=>{const p=at(u,h,b);blob(bones,p.x,p.y,p.z,dx*s,dy*s,dz*s,c)}
  for(let i=0;i<18;i++){
   const l=i*.074-.43,h=.046+.25*exp(-6*l*l);part(l,h,max(0,l-.23)**2*.55,.05,.044,.05)
   if(i>=3&&i<=10){const w=.21-.85*(l-.06)**2;for(const k of [-1,1])strand(bones,[at(l,h,0),at(l+.023,h-.034,k*w*.7),at(l+.035,.115,k*w),at(l,.015,k*w*.7)],s*.025,s*.009,bone)}
  }
  part(-.54,.128,0,.14,.143,.14);part(-.665,.073,0,.1,.072,.083)
  for(const k of [-1,1])part(-.594,.153,k*.106,.046,.056,.047,0x392b42)
 }
 const ground=(x,z)=>{const c=nearest(x,z,c=>!c.stair&&!c.bed&&!c.block);return [x,c.h+.02,z]}
 seed=6021
 // Dead trees mark the turning places: the tallest stands on the wide platform.
 for(const [x,z,s,lean] of [[-16.4,.9,1.95,.7],[-15.8,-7.3,1.1,2.8],[-6.9,-8.5,.8,-.4],[7.6,-.9,1.15,-.3],[-7.4,.35,.62,2.4],[-.9,1.3,.5,-1.7],
  [6,7.8,.9,.2],[-.3,7.1,.72,2.8],[-7.6,16.1,1.1,1.6],[5.9,13.4,1.3,-.2],[-12.9,14.6,.85,2.2],[-13.3,6.3,1,2.9]]){const c=nearest(x,z,c=>c.rim>=(s>.9?3:2)&&!c.stair&&!c.bed&&!c.block);tree(c.x,c.h,c.z,s,lean)}
 for(const c of crowns)if(c.wet<.2&&r()<.05)tree(c.x,c.h,c.z,r(.4,.75),r(0,tau),0xa99ba6)
 for(const [x,z,a,s] of [[-13,-7.2,.5,.7],[-5.2,-.4,-.7,.8],[6.4,1,2.2,.6],[2.7,12.6,-.4,.85]])remains(...ground(x,z),a,s)
 for(const c of cells){
  if(c.stair||c.bed||c.block||!c.k&&c.z<shoreline(c.x))continue
  const L=c.k?life(c.t):1,n=c.mid<.3?(r()<.3?4:0):r()<.12?2:0
  for(let j=0;j<n;j++){const a=r(.012,.05);blob(gravel,c.x+r(-.23,.23),c.h+.02+a*.3,c.z+r(-.23,.23),a*1.25,a*.8,a,L>.6?pick([0xb79f78,0x8d7a5c,0xc9b48c]):pick([0x6d6274,0x8a8092,0x7c7288,0x9a8f9e]))}
 }
 // The tide line: broken shells and a few bleached branches.
 for(let i=0;i<120;i++){const x=r(-13,8.6),d=r()<.7?r(.5,1.7):r(1.7,4.5),z=shoreline(x)+d,c=cellOn(x,z);if(!c||c.k||c.rim<2)continue;const a=r(.022,.06);blob(bones,x,c.h+.05+a*.2,z,a*1.3,a*.5,a,pick([0xfff0dc,0xe9cdb8,0xd9b9a4,0xf7e2c8]))}
 for(const [x,d,a,l] of [[-3.4,1.5,.35,1.5],[2.1,1.25,-.2,1.1],[5.9,1.7,.5,1.7],[-6.4,2.1,.9,.9]]){
  const z=shoreline(x)+d,y=.24,at=(t,h=0,b=0)=>vec(x+cos(a)*l*t-sin(a)*b,y+h,z+sin(a)*l*t+cos(a)*b)
  strand(wood,[at(-.5,-.02),at(-.15,.05,.05),at(.2,.06,-.03),at(.5,.02,.06)],.075,.03,0xe6d5c3,12,7);strand(wood,[at(.1,.05),at(.24,.1,.16),at(.36,.05,.32)],.04,.012,0xe6d5c3,6,5)
 }
 for(const b of [wood,bones,gravel,cracks])b.flush()
 return {blob,strand}
}

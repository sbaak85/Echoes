function buildLife(){
 const make=(name,props={})=>new Batch(std(0xffffff,{vertexColors:true,...props}),ruins,name)
 const bones=make('Bones | dusk runners'),trees=make('Thorn wood',{map:tex(ash)}),pebbles=make('Scree',{flatShading:true}),mark=make('Cracks'),buds=make('Veins',{emissive:0xa447f7,emissiveIntensity:.85})
 const ico=new T.IcosahedronGeometry(1,0).attributes.position
 function blob(b,p,x,y,z,color){
  let c=new C(color)
  for(let j=0;j<ico.count;j++){
   const k=b.v([p.x+x*ico.getX(j),p.y+y*ico.getY(j),p.z+z*ico.getZ(j)],[0,0],c)
   if(j%3===2)b.tri(k-2,k-1,k)
  }
 }
 function strand(b,points,width,tip,col,n=8,res=6){
  let curve=new T.CatmullRomCurve3(points),axis=vec(.41,.12,.82).normalize(),c=new C(col)
  for(let j=0;j<=n;j++){
   let t=j/n,p=curve.getPoint(t),v=curve.getTangent(t),side=v.clone().cross(axis).normalize()
   axis=side.clone().cross(v).normalize()
   const d=width*pow(1-t,1.28)+tip*t
   for(let i=0;i<=res;i++){
    const a=tau*i/res,rad=d*(i%2?.88:1.09)
    let u=p.clone().addScaledVector(axis,cos(a)*rad).addScaledVector(side,sin(a)*rad)
    let k=b.v(u.toArray(),[i/res,t*2],c.clone().multiplyScalar(i%2?.68:1))
    if(j&&i)b.quad(k-res-2,k-res-1,k,k-1)
   }
  }
 }
 function snag(x,y,z,s){
  let at=(a,h,b)=>vec(x+a*s,y+h*s,z+b*s),bark=0xffdfd9
  const spine=[at(0,-.12,0),at(-.08,.36,.04),at(.16,.74,.1),at(.07,1,-.08),at(-.11,1.25,.03)]
  for(let j=0;j<5;j++){
   let a=tau*j/5
   const pts=spine.map((p,i)=>p.clone().add(vec(.14*cos(a+i),0,.14*sin(a+i)).multiplyScalar(s*(1-i/4))))
   const rad=r(.45,.68)
   pts.unshift(at(.31*cos(a),.1,.31*sin(a)))
   pts.unshift(at(rad*cos(a+.32),-.04,rad*sin(a+.32)))
   strand(trees,pts.slice(1),s*.124,s*.022,bark,18,8)
   strand(trees,[pts[2],pts[1],pts[0]],s*.13,.006,bark,9,8)
  }
  strand(trees,spine,.23*s,.05*s,bark,18,10)
  function twig(p,a,h,len,d,depth){
   let q=p.clone().add(vec(len*cos(a),h,len*sin(a))),m=p.clone().lerp(q,.45)
   m.add(vec(r(-.1,.1)*s,r(-.1,.08)*s,r(-.1,.1)*s))
   strand(trees,[p,m,q],d,d*.37,0xdeafbb,5)
   if(depth){
    twig(q,a+r(-1.6,1.6),s*r(.04,.31),len*.73,d*.64,depth-1)
    twig(m,a+r(1.1,3.1),s*r(.1,.32),len*.56,d*.5,depth-1)
   }else if(r()<.18)blob(buds,q,.016,.026,.016,0xda85fc)
  }
  for(let j=0;j<6;j++)twig(spine[2+j%3],j*2.41,r(.08,.53)*s,r(.39,.79)*s,.077*s,3)
 }
 function remains(x,y,z,a,s){
  const at=(l,h,b)=>vec(x+s*(cos(a)*l-sin(a)*b),y+h*s,z+s*(sin(a)*l+cos(a)*b)),bone=0xf3dcca
  const part=(u,h,b,dx,dy,dz,c=bone)=>blob(bones,at(u,h,b),dx*s,dy*s,dz*s,c)
  for(let i=0;i<18;i++){
   let l=i*.074-.43,h=.046+.25*exp(-6*l*l)
   part(l,h,max(0,l-.23)**2*.55,.05,.044,.05)
   if(i>=3&&i<=10){
    let w=.21-.85*(l-.06)**2
    for(let k of [-1,1])strand(bones,[at(l,h,0),at(l+.023,h-.034,k*w*.7),at(l+.035,.115,k*w),at(l,.015,k*w*.7)],s*.025,s*.009,bone)
   }
  }
  part(-.54,.128,0,.14,.143,.14);part(-.665,.073,0,.1,.072,.083)
  for(let k of [-1,1]){
   part(-.594,.153,k*.106,.046,.056,.047,0x392b42)
   strand(bones,[at(-.515,.19,k*.067),at(-.46,.25,k*.098),at(-.34,.28,k*.137)],s*.036,.002,bone)
   strand(bones,[at(.33,.092,k*.092),at(.53,.042,k*.23),at(.34,.018,k*.42)],s*.034,.013,bone)
   part(.33,.079,k*.09,.099,.065,.055)
  }
 }
 for(let [x,y,z,edge] of paths){
  for(let j=0;j<(edge?5:1);j++){
   let a=r(.012,.065)
   blob(pebbles,vec(x+r(-.31,.31),y+a*.33,z+r(-.31,.31)),a*1.28,a*.8,a,pick([0x514356,0x928596,0x695569,0xc8bac3]))
  }
  if(r()<.48){
   const p=vec(x-.3,y+.002,z+r(-.24,.22))
   let line=[p]
   for(let i=1;i<=5;i++)line.push(vec(p.x+i*.113,p.y,p.z+r(-.09,.09)))
   strand(mark,line,.014,.001,0x47374f,9,4)
  }
  if(edge&&r()<.175*(1-moisture(x,z))){
   for(let i=0;i<3;i++){
    const side=edge,len=r(1.6,5.8),b=z+r(-.3,.3),v=[vec(x+side*.19,y-.025,b),vec(x+side*.32,y+.023,b)]
    for(let j=0;j<=23;j++){
     let t=j/23
     const p=vec(x+side*(.41+t*.19+.096*sin(j*.67+i)),y-.04-t*len,b+.11*cos(j*.77+i))
     v.push(p)
     if(r()<.18){blob(buds,p,.024,.049,.024,0xbb71ee);}
    }
    strand(trees,v,.028,.004,0xaf6b92,34)
   }
  }
 }
 function adorn(name,dx,dz,scale,angle){
  const [i,j,h]=pads[name],x=(i+dx)*pitch,z=(j+dz)*pitch
  if(angle===undefined)snag(x,h,z,scale)
  else remains(x,h,z,angle,scale)
 }
 adorn('ash',-1.55,-1.45,1.12);adorn('ash',.9,1.05,.95,-1.32)
 adorn('end',-1.5,1.2,1.07);adorn('spur',-.45,.4,.75,.06)
 adorn('arch',.2,-.65,.63,-1.44);adorn('high',-.68,-.64,.84)
 adorn('snag',1.65,1.5,.8,-.82);adorn('wing',.57,-.48,.78)
 adorn('heart',-1.64,1.58,.82,-.5)
 for(const [x,y,z] of perches)if(moisture(x,z)<.4&&r()<.09)snag(x,y,z,.38)
 for(const b of [trees,mark,bones,pebbles,buds])b.flush()
 onFrame.push(t=>buds.m.emissiveIntensity=.68+.31*sin(t*1.73))
}


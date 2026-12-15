seed=59219
// Little colonies at changes of elevation and around the pool. No secondary trees.
for(const [x,z,s] of [[-9.4,6.55,.92],[-6.1,.1,.66],[-5.4,-7.26,.64],[2.33,-.47,1.13],[2.55,3.56,.99],[-2.06,4.48,.61],[-2.33,10.37,1.02],[3.5,9.3,.76],[4.67,-8.13,.85],[9.23,-5.77,.9],[13.62,3.41,.91],[14.1,-3.4,1.02],[16.4,1.85,.67]]){
 const y=atCell(x,z)?.y;if(y===undefined)continue
 plants(x,y,z,s,3)
 for(let k=0;k<4;k++){const u=x+.27*sin(k*1.57),v=z+.27*cos(k*1.57),sz=s*r(.25,.57);if(atCell(u,v)?.y===y)plants(u,y,v,sz,k%3)}
}
lamp(jungle,2.29,.76,-.42,0x25bfff,.91,2.3)
lamp(jungle,-2.24,-1.05,10.27,0x13bdff,.84,2.1)
{
 const petals=new Batch(commonShader(std(0xfff5d6,{side:T.DoubleSide,vertexColors:true,emissive:0x503614}),true),jungle,'Pearl saxifrage')
 const tufts=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Wild sedges')
 const cv=meadow.image,n=cv.width,pixel=cv.getContext('2d').getImageData(0,0,n,n).data
 for(let {x:X,z:Z,y:Y} of field.values()){
  for(let j=0;j<30;j++){
   let x=X+r(),z=Z+r(),y=Y+.007
   let p=(floor((x+20)*n/40)+n*floor((z+20)*n/40))*4
   if(pixel[p]>pixel[p+1]*1.04||pixel[p+2]>86)continue
   let cluster=sin(x*3+z+sin(z*3.31))+cos(z*2.82+x*.75)+.51*sin(z*8.17+x*5.1)
   if(cluster<-.37)continue
   const h=r(.038,.125)*(.88+cluster*.34),ph=r(0,tau)
   const color=new C(pick([0x96b743,0xbabe5d,0x94af36,0xcaba65,0x7e9b38,0x8fbb55])).multiplyScalar(r(.61,1.21))
   for(let k=0;k<5;k++){
    let u=x+r(-.073,.073),v=z+r(-.072,.072),s=h*r(.46,1.21),t=ph+k*2.4,w=r(.009,.021)
    let co=color.clone().multiplyScalar(r(.69,1.27)),bot=new C(0x343e15)
    let dx=cos(t)*w,dz=sin(t)*w,bx=s*(.34+sin(t)*.63),bz=s*cos(t)*.61
    let i=tufts.v([u-dx,y,v+dz],[0,0],bot)
    tufts.v([u+dx,y,v-dz],[0,0],bot)
    tufts.v([u-dx*.57+bx*.35,y+s*.64,v+dz*.57+bz*.35],[0,0],co,.054*s)
    tufts.v([u+dx*.57+bx*.35,y+s*.64,v-dz*.57+bz*.35],[0,0],co,.054*s)
    tufts.v([u+bx,y+s,v+bz],[0,0],co.clone().multiplyScalar(1.43),.192*s)
    tufts.quad(i,i+1,i+3,i+2);tufts.tri(i+2,i+3,i+4)
   }
   if(j===0&&cluster>.53)plants(x,y,z,r(.18,.58),pick([0,1,2]))
   if(cluster<.83||r()>.15)continue
   for(let k=0;k<4;k++){
    let u=x+r(-.17,.17),v=z+r(-.17,.17),H=y+h*r(.83,1.7),w=r(.028,.068)
    if(atCell(u,v)?.y!==Y)continue
    const q=petals.v([u,H,v],[0,0],new C(0xffbf22),.013)
    for(let m=0;m<10;m++){
     let a=ph+m*pi/5,d=m%2?w:w*.38
     petals.v([u+d*cos(a),H+d*.4,v+d*sin(a)],[0,0],new C(0xfffbea),.013)
     petals.tri(q,q+1+m,q+1+(m+1)%10)
    }
    cord([[u,y,v],[u,H,v]],.009,new C(0x769728))
   }
  }
 }
 petals.flush(false,true);tufts.flush(false,true)
}
// Small weathered boulders gathered in the lee of the stairs and promontories.
seed=123653
const ledge=new Batch(commonShader(std(0xfef3db,{map:stoneMaps[0],vertexColors:true,bumpMap:stoneMaps[1],bumpScale:.03,side:T.DoubleSide})),ruins,'Mossy outcrops')
function boulder(x,y,z,d){
 const h=d*r(.69,1.52),w=d*r(.61,1.16),phase=r(0,tau),dx=d*r(-.24,.24)
 const ring=[]
 for(let j=0;j<7;j++)ring.push([j*tau/7+phase+r(-.19,.19),r(.82,1.14),r(.77,1.18)])
 const v=(i,j)=>{
  const [a,b,c]=ring[j%7],scale=b*[.76,1,.55,.21][i],u=x+dx*i*.38+d*scale*cos(a),q=z+w*scale*sin(a),H=y+h*[-.4,.26,.81,.97][i]*c
  const tint=new C([0x36373c,0x939995,0xd6e0c7,0xcedf9e][i])
  return ledge.v([u,H,q],[(u+q*.5)*.8,(H+.25*q)*.98],tint)
 }
 for(let j=0;j<7;j++){
  for(let i=0;i<3;i++)ledge.quad(v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1))
  ledge.tri(v(3,j),ledge.v([x+dx,y+h,z],[x*.8,(y+h)*.8],new C(0x869353)),v(3,j+1))
 }
}
for(const [x,z,s] of [[-9.4,3.1,1],[-8.7,5.41,1.16],[-6.2,5.66,.75],[-4,5.12,.79],[-5.44,-.39,.51],[-9.33,.3,.71],[-2.25,-2.29,1.07],[-5.26,-5.47,.54],[-.73,-3.14,.84],[1.64,-2.61,1.34],[2.42,-1.71,.64],[-2.57,3.66,.79],[-.21,4.51,.55],[-2.51,6.01,1.13],[-2.6,9.35,.64],[.23,11.04,.76],[2.52,10.49,.61],[3.46,8.44,.94],[3.51,5.74,.85],[4.7,-5.61,.65],[6,-8.92,1.12],[8.92,-8.19,.73],[9.98,-7,.68],[8.57,-4.48,.61],[13.6,-2.55,1.23],[16.54,3.55,.76],[16.43,-4.36,.83],[14.7,3.69,.59],[17.23,-1.41,.63]]){
 const y=atCell(x,z)?.y;if(y===undefined)continue
 boulder(x,y,z,.4*s)
 for(let j=0;j<7;j++){
  let a=j*2.4+.74,u=x+.46*s*cos(a),v=z+.43*s*sin(a)
  if(atCell(u,v)?.y!==y)continue
  if(j%3===1)boulder(u,y,v,r(.11,.27)*s)
  else plants(u,y+.01,v,r(.46,1.02)*s,j%2)
  patch(u,y,v,r(.08,.17))
 }
 plants(x,y+.19*s,z-.08,s*.83,1)
}
ledge.flush()
// Pairs of lighter trails trace the sunlit bastions. Cluster their tips near the lip.
for(const {x,y,z} of field.values())for(const [dx,dz] of [[0,1],[1,0]]){
 const u=x+.5+.5*dx,v=z+.5+.5*dz,X=u+dx*.4,Z=v+dz*.4
 if((atCell(X,Z)?.y??-20)>y-1.04||stairCell(X,Z)||basinCell(X,Z)||portal(u,v)||r()<.36)continue
 const k=r(-.29,.23),l=r(1.21,3.55)
 for(let j=0;j<3;j++){
  let shift=k+j*.112
  vine(u+dz*shift+dx*.218,y+.062,v+dx*shift+dz*.218,l*r(.45,1.03),dz?1:0)
 }
 plants(u+dz*k,y+.077,v+dx*k,r(.27,.68),1)
}
// Small stone lanterns: one at the bridge landing, one on the floating island
function lantern(x,z){
 const y=atCell(x,z).y
 slab(x,z,.56,.56,y+.14,.2,0,.16,.95,0)
 slab(x,z,.42,.42,y+.24,.1,0,.14,1,0)
 slab(x,z,.2,.2,y+.74,.5,0,.1,1.05,0)
 slab(x,z,.46,.46,y+.84,.1,0,.14,1,0)
 for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])slab(x+u*.16,z+v*.16,.08,.08,y+1.12,.28,0,.05,.9,0)
 slab(x,z,.64,.64,y+1.22,.1,0,.18,.95,0)
 slab(x,z,.42,.42,y+1.32,.1,0,.16,1,0)
 slab(x,z,.13,.13,y+1.45,.13,0,.1,1.05,0)
 const core=new T.Mesh(new T.BoxGeometry(.22,.24,.22),new T.MeshBasicMaterial({color:0xffd38a}))
 core.position.set(x,y+.98,z);core.name='Lantern flame';jungle.add(core)
 const l=lamp(jungle,x,y+.98,z,0xffb35a,1.6,4.2),g=glow(x,y+.98,z,1.3,0xffb24a,.5)
 const ph=x*1.7+z
 onFrame.push(t=>{const f=sin(t*2.3+ph)*.5+sin(t*5.1+ph*2)*.25;l.intensity=1.6+.22*f;g.material.opacity=.5+.06*f})
 patch(x+.3,y,z+.25,.12);plants(x-.32,y+.01,z+.2,.3,2)
}
lantern(13.55,3.35)
lantern(5.45,-6.4)
for(const s of surfaces)s.flush()

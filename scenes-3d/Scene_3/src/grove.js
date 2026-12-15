const bark=std(0x785839,{map:stoneMaps[0],emissive:0x14151f,bumpMap:stoneMaps[1],bumpScale:.022})
// Open crowns above shorter understory, using the waterfall's actual split leaf and fern.
{
 const trees=group('Montane crowns',jungle),saved=seed
 seed=4815
 const fronds=[0,1,2].map(k=>new Batch(commonShader(std(0xffffff,{map:leafMaps[k],side:T.DoubleSide,alphaTest:.45,vertexColors:true,emissiveMap:leafMaps[k],emissive:0x183520,roughness:.52}),true),trees,['Monstera','Frond','Bay'][k]))
 function spray(x,y,z,s,shade,kind,baseWind){
  let a=r(0,tau),count=kind===1?10:12
  for(let i=0;i<count;i++){
   let ang=i*2.39996+a,ca=cos(ang),sa=sin(ang),t=i/count
   let k=i%5===2?2:kind,l=s*r(.78,1.21)*(1-.36*t),w=l*r(.173,.291)
   let e=.72+1.013*t,bow=r(.86,1.19),roll=r(-.76,.76),g=fronds[k]
   let rows=s>.76?7:4,cols=s>.76?4:2
   let color=new C([0xb2f3db,0xe4e4bb,0xcbe3ac][k]).multiplyScalar(shade*r(.86,1.3))
   for(let m=0;m<=rows;m++){
    let u=m/rows,len=l*u,off=len*cos(e-u*bow),h=len*sin(e-u*bow)+.083*l*sin(pi*u)
    for(let j=0;j<=cols;j++){
     let q=2*j/cols-1,f=q*w*cos(roll*u)
     let H=h+q*w*sin(roll*u)+abs(q)*w*.38*sin(u*pi)
     let c=color.clone().multiplyScalar(.23+.22*t+.65*u+.35*sin(pi*u))
     let p=g.v([x+ca*off-sa*f,y+H,z+sa*off+ca*f],[j/cols,u],c,baseWind+.055*u*u*l)
     if(j&&m)g.quad(p-cols-2,p-1,p,p-cols-1)
    }
   }
  }
 }
 function palm(x,z,h,s,k,y=0){
  let dx=r(-.38,.38),dz=r(-.18,.18)
  tube(trees,bark,[[x,y-.096,z],[x-dx*.3,y+h*.44,z+dz*.47],[x+dx,y+h,z+dz]],s*.082,9,8)
  for(let j=0;j<4;j++){
   let a=j*2.39996+x,h0=h*(.47+.115*j),l=s*r(.47,.81)
   let X=x+cos(a)*l+dx*.5,Z=z+sin(a)*l+dz
   rod(trees,bark,[x-dx*.3,y+h*.44,z+dz*.47],[X,y+h0,Z],s*.062,.023)
   spray(X,y+h0,Z,r(.59,.88)*s,.78+j*.121,j===2&&k===1?0:2,.019)
  }
  spray(x+dx,y+h,z+dz,s*1.2,k===1?1.09:1.34,k,.017)
 }
 for(let j=0;j<17;j++){
  const x=r(-6.29,.3),z=r(-13.74,-11.93),h=r(1.61,3.71),s=r(.93,1.52)
  // Tuck the front fern behind the hull to leave the generator bay open.
  if(x>-1&&z>-12.5)palm(-3.81,-13.58,1.14,.62,1)
  else if(x>-1.5&&z>-12.5)palm(-2.96,-13.49,.73,.51,0)
  else palm(x,z,h,s,j%6===3?1:0)
 }
 for(let j=0;j<8;j++)palm(r(-6.65,-5.08),r(-11.88,-6.69),r(1.52,3.21),r(.83,1.25),j%4===2?1:0)
 for(let row of [[-5.61,-5.94,1.71,1.09,1],[-6.14,-4.37,1.1,.86,2],[-4.64,-7.94,2.39,1.1,0],[2.48,-11.24,.83,.48,0],[3.07,-10.85,.9,.61,1],[3.13,-10.31,.54,.44,0],[6.55,-4.82,.66,.74,0],[-6.78,8.1,.46,.53,2]])palm(...row)
 for(let j=0;j<42;j++){
  let x=r(-6.23,2.93),z=r(-12.64,-9.83)
  if((x>-3.98&&x<.61)||!inside(x,z))continue
  const y=r(.15,.35),s=r(.65,1.05)
  // Retain small shoots along the rim without reseeding the distant canopy.
  if(x>0)spray(3.02-.28*(x-1),.035,-10.34+(z+11)*.76,s*.24,1.13,j%3?0:1,.003)
  else spray(x,y,z,s,1.13,j%3?0:1,.01)
 }
 for(const row of ridgePalms)palm(...row)
 weld(trees);for(const g of fronds)g.flush(true,true)
 seed=saved
}
// Short grass follows the actual material coverage, in clumps of varied scale.
{
 const tufts=new Batch(commonShader(std(0xffffff,{vertexColors:true,side:T.DoubleSide}),true),jungle,'Wind in grass')
 const cv=meadow.image,n=cv.width,pixel=cv.getContext('2d').getImageData(0,0,n,n).data
 for(let j=0;j<9780;j++){
  const west=j>=6900
  let x=west?r(-11.2,-2.52):r(-7.5,7.44),z=west?r(-4.82,8.63):r(-10.24,7.25)
  if(west&&x>=-7.5&&z<=7.25)continue
  if(!inside(x,z))continue
  let u=floor((x+16)*n/32),v=floor((z+16)*n/32)
  let p=(v*n+u)*4,a=pixel[p],b=pixel[p+1],c=pixel[p+2]
  const cluster=sin(x*3+z+sin(z*3.31))+cos(z*2.82+x*.75)+.51*sin(z*8.17+x*5.1)
  if(c>92||a>b*1.093||cluster<-.27)continue
  const h=r(.046,.13)*(.87+cluster*.33),ph=r(0,tau)
  const color=new C(pick([0x96b743,0xcbc854,0x94af36,0xe3bf65,0x7e9b38,0x8fbb55])).multiplyScalar(r(.62,1.25))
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
 }
 // Keep the sky and the camp accessories independent of grass coverage.
 seed=2344881572
 const meshTufts=tufts.flush(false,true)
 // Hide only the blades rooted beneath current object footprints. Rebuild the
 // index on layout changes, so the identical grass returns after the prop moves.
 const geo=meshTufts.geometry,full=geo.index.array,p=geo.attributes.position
 const live=new geo.index.constructor(new full.constructor(full.length),1)
 live.setUsage(T.DynamicDrawUsage)
 const footprint=[[1.42,4.68],[.75,.575],[1.03,.61],[.38,.33],[.43,.36],[.57,.86],[.54,.54],[.93,.65],[.24,.23],[.77,.77],[.63,.63],[.86,.76]]
 let previous=''
 function pressGrass(){
  const key=objects.map(o=>[o.position.x,o.position.z,o.scale.x,o.rotation.y].join('/')).join(',')
  if(previous===key)return
  previous=key
  const zones=objects.map((o,i)=>[o.position.x,o.position.z,cos(o.rotation.y),sin(o.rotation.y),footprint[i][0]*o.scale.x,footprint[i][1]*o.scale.x])
  const S=ship.scale.x,c=cos(ship.rotation.y),s=sin(ship.rotation.y)
  zones.push([ship.position.x+(2.1*c+1.38*s)*S,ship.position.z+(1.38*c-2.1*s)*S,c,s,.8*S,.57*S])
  let used=0
  for(let j=0;j<p.count;j+=5){
   let x=p.getX(j),z=p.getZ(j),covered=false
   for(let a=0;a<zones.length;a++){
    const q=zones[a],u=x-q[0],v=z-q[1]
    if(abs(q[2]*u-q[3]*v)<q[4]&&abs(q[3]*u+q[2]*v)<q[5]){covered=true;break}
   }
   if(!covered){
    const t=j/5*9
    for(let a=t;a<t+9;a++)live.array[used++]=full[a]
   }
  }
  live.needsUpdate=true;geo.setIndex(live);geo.setDrawRange(0,used)
 }
 onFrame.push(pressGrass)
}

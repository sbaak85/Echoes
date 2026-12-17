// Share the wetland's leaf atlas and curved fronds. Wind fades to zero at each stem.
const jungle=group('Thicket')
const leafMaps=[0,1,2,3].map(i=>tex(botany,[0,315,630,942][i],43,[309,309,305,312][i],1168))
function commonShader(mat){
 mat.onBeforeCompile=s=>{
  s.uniforms.windTime=time
  s.vertexShader='uniform float windTime;attribute float bend;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed.xz+=bend*vec2(sin(windTime*1.22+position.z),.73*cos(windTime*1.76+position.x));
  `)
 }
 return mat
}
function plantTrail(){
 seed=782396
 const plants=[],vines=[]
 for(let {x,z,h,edge,name} of tiles.values()){
  if(!edge.length)continue
  const wet=moisture(x,z),[dx,dz]=pick(edge),a=x+dx*.245,b=z+dz*.245
  const lush=name&&edge.length>1
  if(r()<.28+.7*wet||lush){
   const size=(lush?1.04:name?.60:.31)*r(.68,1.46)*(.55+.69*wet)
   plants.push([a,h,b,size,wet<.19?2:pick([0,1,0,2])])
   for(let i=0;i<wet*4;i++)plants.push([a+r(-.115,.115),h,b+r(-.115,.115),r(.15,.45),2])
  }
  if(name&&r()<.52+.35*wet){
   for(let k=0;k<3;k++)plants.push([x+r(-.24,.24),h,z+r(-.24,.24),r(.14,.34),2])
  }
  if((dx>0||dz>0)&&r()<.17+.52*wet)vines.push([x+dx*.279,h+.015,z+dz*.279,r(.62,3.34)*(.55+wet),dz>0])
 }
 for(const [name,u,v,s] of [['gate',1.77,1.85,.88],['grove',-1.37,.95,.77],['spring',1.64,-1.65,.94],['east',1.8,1.82,.89],['shelf',.94,1.28,.73],['heart',1.72,-1.62,.83],['snag',-1.84,1.8,.66],['west',-.85,1.18,.69],['approach',.81,-1.28,.91]]){
  const [i,j,y]=pads[name]
  plants.push([(i+u)*pitch,y,(j+v)*pitch,s,3])
 }
 for(let [x,y,z] of perches){
  const wet=moisture(x,z)
  if(wet>.45&&r()<wet*.27&&abs(x+z)<16)plants.push([x,y,z,r(.3,.78),pick([1,2,0])])
 }
 populateBank(plants,vines)
 for(const b of [...leaves,stems])b.flush(true,true)
}

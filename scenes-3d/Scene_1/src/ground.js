// Occupancy grid. A surface is either a level cell, part of a straight flight,
// the basin cutout, or void. No rounded paths or triangulated slopes.
const field=new Map(), atCell=(x,z)=>field.get(floor(x)+','+floor(z))
const basinCell=(x,z)=>x>=-2&&x<1&&z>=6&&z<10
const stairCell=(x,z)=>layout.stairs.find(([X,Z,dx,dz,len,width])=>{
 const along=dx*(x-X)+dz*(z-Z),side=dz*(x-X)-dx*(z-Z)
 return along>=0&&along<len&&abs(side)<width/2
})
for(const [x,z,y,kind] of layout.cells){
 if(!basinCell(x,z)&&!stairCell(x+.5,z+.5))field.set(x+','+z,{x,y,z,kind})
}
const meadow=tex(grass),bump=tex(relief,0,0,relief.width,relief.height,true)
const turf=new Batch(commonShader(std(0xf7ffeb,{map:meadow,bumpMap:bump,bumpScale:.025,side:T.DoubleSide})),ruins,'Continuous loam • worn flagstones')
const edges=[[1,0],[0,1],[-1,0],[0,-1]]
const portal=(x,z)=>((abs(x-3)<.21||abs(x-13)<.21)&&abs(z-1.5)<1.36)||x>18.9&&abs(z+3)<1.8
function shoot(x,y,z,tall){
 slab(x,z,.49,.49,y,tall,1,.058,1.12)
}
seed=43140
for(const {x,y,z,kind} of field.values()){
 const corners=[[0,0],[0,1],[1,1],[1,0]].map(([a,b])=>turf.v([x+a,y,z+b],[.5+(x+a)/40,.5-(z+b)/40],new C(0xffffff)))
 turf.quad(...corners)
 // A concealed solid cap prevents pinholes between weathered columns.
 const bottom=(kind==='drift'?7.4:13.5)+((x*7349^z*3211)&7)*.42
 slab(x+.5,z+.5,1.024,1.024,y-.052,bottom,1,.018,.55)
 for(const [i,[dx,dz]] of edges.entries()){
  const u=x+.5+dx,v=z+.5+dz,n=atCell(u,v)
  if(n?.y>=y||basinCell(u,v))continue
  let stairs=stairCell(u,v)
  if(stairs){
   if(stairs[2]*dx||stairs[3]*dz)continue
   let [X,Z,m,l,L,w,h,H]=stairs
   if(h+H*((u-X)*m+(v-Z)*l)/L>y-.1)continue
  }
  for(let j of [-.25,.25]){
   const X=x+.5+.5*dx+dz*j,Z=z+.5+.5*dz+dx*j,entry=portal(X,Z)
   const a=entry?-.028:r(.026,.105)
   slab(X,Z,.512,.512,y+a,bottom+r(-.38,.45),0,.089,r(.58,.91))
   if(entry)continue
   if(r()<.5)patch(X,y+a,Z,r(.085,.193))
   if(r()<.37)vine(X+dx*.234,y+a,Z+dz*.234,r(.6,3.4),dz?1:0)
   if(!n&&!stairs&&r()<.29){
    let Y=y-r(.52,3.76),p=X+dx*.41,q=Z+dz*.41
    shoot(p,Y,q,kind==='drift'?max(.36,bottom+Y-y):bottom+Y-y)
    if(r()<.6)plants(p,Y,q,r(.24,.71),pick([0,1,2]))
   }
   if(!stairs&&r()<.28)plants(X-dx*.13,y+a,Z-dz*.13,r(.14,.42),pick([1,2,2]))
  }
 }
}
turf.flush()
for(const [x,z,dx,dz,L,w,h,rise,n] of layout.stairs){
 for(let j=0;j<n;j++){
  const y=h+(j+1)*rise/n,t=(j+.5)*L/n,X=x+t*dx,Z=z+t*dz
  const d=L/n
  slab(X,Z,dx?d+.005:w,dz?d+.005:w,y-.15,13+y,1,.016,.8)
  const joint=r(-.48,.48)
  for(let s of [-1,1]){
   const len=w/2-joint*s,q=(s*w/2+joint)*.5
   slab(X+dz*q,Z+dx*q,dx?d:len-.003,dz?d:len-.003,y,.196,0,.044,1.06,0)
   {
    const a=X+s*dz*(w/2+.117),b=Z+s*dx*(w/2+.117)
    const top=y+r(.01,.085)
    slab(a,b,dx?d*.997:.29,dz?d*.997:.29,top,12,0,.07,.71)
    if(r()<.53)patch(a,top,b,.123)
    if(r()<.34)vine(a,top,b,r(.3,2),dx?1:0)
   }
  }
 }
}
// A single leaning, faceted marker on the back of the lookout.
{
 const standing=new Batch(std(0xe0f5ff,{map:stoneMaps[0],vertexColors:true,bumpMap:stoneMaps[0],bumpScale:.048,side:T.DoubleSide}),ruins,'Watch stone')
 const rings=[[0,0,.48,0],[.08,.53,.36,-.01],[.14,1.1,.26,-.09],[.26,1.61,.045,-.08]]
 for(let i=0;i<3;i++)for(let j=0;j<7;j++){
  const v=(k,t)=>{
   let [x,y,d,z]=rings[k],a=t*tau/7
   return standing.v([-4.75+x+d*cos(a),3.39+y+.09*sin(a)*k/3,-7.24+z+d*.68*sin(a)],[t*.21,k*.44],new C([0x807d76,0xdadddc,0xedeffe,0xffffff][k]))
  }
  standing.quad(v(i,j),v(i+1,j),v(i+1,j+1),v(i,j+1))
 }
 standing.flush()
 patch(-4.8,3.45,-7.27,.38)
 lamp(ruins,-4.2,4.43,-6.91,0xffde87,2.1,2.1)
}
// Distant column clusters are outside the walkable world. Fade bases into mist.
seed=70083
{
 const far=surfaces[1]
 const b=new Batch(commonShader(std(0x7898bd,{map:stoneMaps[1],side:T.DoubleSide,vertexColors:true}),false,true),air,'Cloud sea stacks')
 surfaces[1]=b
 for(let i=0;i<75;i++){
  const X=r(-27,22),Z=r(-28,13)
  if(X+Z> -10||abs(X-Z)>32)continue
  let top=r(-6.48,-.72)
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
   if(abs(j)+abs(k)>r(1.3,3.7))continue
   slab(X+j*.77,Z+k*.77,.78,.78,top-(abs(j)+abs(k))*r(.77,2.29),19,1,.06,1.21)
  }
 }
 b.flush(false);surfaces[1]=far
}

// A hand-bound crossing. All longitudinal strands follow the same deck profile.
{
 const crossing=group('05 • Plaited liana crossing')
 const savedSeed=seed
 seed=174015
 // Continuous longitudinal raffia fibres. U wraps the strand, V is arc length.
 // Paint a new atlas independently of the stone, trunk and foliage materials.
 const cane=document.createElement('canvas')
 cane.width=384;cane.height=1024
 const pen=cane.getContext('2d')
 pen.fillStyle='#dfd0b8';pen.fillRect(0,0,384,1024)
 for(let i=0;i<3300;i++){
  const u=r(-18,402),v=r(-270,1060),length=r(36,425)
  const bright=r()<.52
  pen.lineWidth=i<120?r(3,12):r(.38,1.82)
  pen.strokeStyle=bright?'#fffaec':'#46290c'
  pen.globalAlpha=r(.09,.47)
  pen.beginPath()
  for(let j=0;j<=25;j++){
   const y=v+length*j/25,x=u+6*sin(y*.013)+1.7*sin(.052*y+.08*u)+4*sin(u*.086+y*.009)
   pen.lineTo(x,y)
  }
  pen.stroke()
 }
 for(let j=0;j<100;j++){
  const x=r(0,384),y=r(0,1024),s=r(1,6)
  pen.lineWidth=.96
  pen.globalAlpha=.45
  for(let k=0;k<4;k++){
   pen.strokeStyle=k%2?'#543723':'#fff8df'
   pen.beginPath();pen.ellipse(x,y,s+k*1.4,3*s+k*3,.03,0,tau);pen.stroke()
  }
 }
 const flax=tex(cane)
 const rope=new Batch(std(0xffffff,{map:flax,bumpMap:flax,bumpScale:.009,vertexColors:true,roughness:.68,side:T.DoubleSide}),crossing,'Liana fibres • twisted strands and knots')
 const wood=new Batch(std(0xffffff,{map:flax,bumpMap:flax,bumpScale:.016,vertexColors:true,roughness:.79,side:T.DoubleSide}),crossing,'Living anchors • buttress roots')
 const bark=0x99603a,twine=0xf0bc6a,rush=0xc3964f,heart=0x885a31
 // Parallel transport keeps the grain running around bends and tight lashings.
 function strand(curve,n,rad,color,sides=6,b=rope){
  const centers=Array.from({length:n+1},(_,i)=>curve(i/n))
  const base=new C(color),phase=r(0,tau),v0=r(0,4)
  let normal,arc=0
  for(let i=0;i<=n;i++){
   const pos=centers[i],t=i/n
   if(i)arc+=pos.distanceTo(centers[i-1])
   const tangent=centers[min(i+1,n)].clone().sub(centers[max(i-1,0)]).normalize()
   if(!normal)normal=abs(tangent.y)<.9?vec(0,1,0):vec(1,0,0)
   normal.addScaledVector(tangent,-normal.dot(tangent)).normalize()
   const binormal=tangent.clone().cross(normal)
   const radius=typeof rad==='function'?rad(t):rad
   const start=b.p.length/3
   for(let k=0;k<=sides;k++){
    const u=k/sides,a=tau*u,knot=sin(5*a+phase+arc*4)
    const width=radius*(1+(b===wood?.085:.034)*knot)
    const p=pos.clone().addScaledVector(normal,width*cos(a)).addScaledVector(binormal,width*sin(a))
    const tint=base.clone().multiplyScalar((.87+.12*knot+.1*sin(3*a+arc*7+phase))*(b===wood?clamp(.67+p.y*1.32):1))
    const q=b.v(p.toArray(),[u,v0+arc*(b===wood?.69:1.52)],tint)
    if(i&&k)b.quad(q-sides-2,q-sides-1,q,q-1)
   }
   if(i===0||i===n){
    const center=b.v(pos.toArray(),[.5,.5],base)
    for(let j=0;j<sides;j++)i?b.tri(center,start+j,start+j+1):b.tri(center,start+j+1,start+j)
   }
  }
 }
 const deck=x=>.024-4.6*clamp((x-3)/10)*clamp((13-x)/10)
 const rail=x=>deck(x)+.88+.17*((x-8)/5)**2
 const edge=(side,x)=>1.5+side*(.954+.016*sin(x*2.3))
 // Closely packed, individually bowed transverse canes and four woven bindings.
 const count=82,pitch=10/count
 for(let i=0;i<count;i++){
  const x=3+(i+.5)*pitch,drop=r(-.009,.009),skew=r(-.015,.015),w=r(.94,.992)
  const color=pick([0xe1ad69,0xc18a4c,0xf3c07b,0xde9e57,0xe6c58d,0xc69562])
  strand(t=>vec(x+skew*(t-.5),deck(x)+drop-.025*sin(pi*t),1.5+(2*t-1)*w),7,r(.055,.065),color,8)
 }
 for(const s of [-1,1]){
  for(const offset of [.41,.777]){
   strand(t=>{
    const x=3+t*10
    return vec(x,deck(x)-.016+.073*sin(pi*count*t),1.5+s*offset+.007*sin(t*23))
   },count*4,.018,offset>.7?twine:heart,5)
  }
  // Twisted handrail and load cables, three separate interlocking helices each.
  for(const upper of [false,true]){
   const palette=upper?[0xe7ae5c,0xf9cd85,0xbc763a]:[rush,heart,0xad783c]
   for(let k=0;k<3;k++)strand(t=>{
    const x=2.76+10.48*t,theta=s*tau*(k/3+t*16),y=upper?rail(x):deck(x)-.064
    return vec(x,y+.046*cos(theta),edge(s,x)+.046*sin(theta))
   },208,.047,palette[k],7)
  }
  strand(t=>vec(3+t*10,deck(3+t*10)-.113,1.5+s*.52),60,.054,heart,8)
  // Tied diamond-pattern net. Opposing diagonals pass on opposite sides.
  const spans=12
  for(let i=0;i<spans;i++){
   const x0=2.76+10.48*i/spans,dx=10.48/spans
   for(const d of [-1,1]){
    strand(t=>{
     const x=x0+dx*t,q=d===1?t:1-t
     return vec(x,deck(x)*(1-q)+rail(x)*q-.05*sin(t*pi),edge(s,x)+d*.025*sin(pi*t))
    },8,.024,d===1?twine:rush)
   }
   const xc=x0+dx*.5,yc=(deck(xc)+rail(xc))*.5-.05
   strand(t=>vec(xc+.048*cos(2*tau*t),yc+.056*(t-.5),edge(s,xc)+.055*sin(2*tau*t)),18,.017,twine,5)
   // Hanging bights of spare rope under the edge.
   strand(t=>{
    const x=x0+t*dx
    return vec(x,deck(x)-.095-(.12+.047*sin(i*5+s))*sin(t*pi),edge(s,x)+.047*s*sin(t*pi))
   },12,.019,heart,5)
   if(i){
    if(i%2===0)strand(t=>vec(x0,deck(x0)+(rail(x0)-deck(x0))*t,edge(s,x0)),3,.029,rush)
    for(const upper of [false,true]){
     const y=upper?rail(x0):deck(x0)-.02
     strand(t=>{
      const angle=tau*3*t
      return vec(x0+(t-.5)*.155,y+.109*cos(angle),edge(s,x0)+.107*sin(angle))
     },31,.027,upper?0xffd17c:0xd99749,6)
    }
   }
   if((i+(s>0?1:0))%3===0){
    const x=x0+.17,z=edge(s,x)+.059*s,y=deck(x)-.072
    const drop=r(.57,1.17),tip=t=>vec(x+.07*sin(6*t),y-drop*t,z+s*(.12*t+.04*sin(t*8)))
    strand(tip,18,t=>.018*(1-.7*t),0x72843c,5)
    for(let j=0;j<9;j++){
     const t=(j+.2)/9,p=tip(t),l=r(.17,.29)*(1-.46*t)
     blade(2,p.x,p.y,p.z,l,l*.57,s*1.57+(-1)**j*1.03,r(-.28,.36),1.5,r(-.55,.58),2.35,2)
    }
   }
  }
  // Four anchored stumps. Each root runs down a flute and flares into the soil.
  for(const x of [2.76,13.24]){
   const z=edge(s,x),h=r(1.4,1.52),lean=x<8?-.04:.04
   strand(t=>vec(x+lean*t,t*(h+.12)-.12,z+.022*sin(6*t)),15,t=>.152+.135*(1-t)**4+.015*sin(8*t),bark,24,wood)
   for(let j=0;j<7;j++){
    const a=tau*j/7+.21,dx=cos(a),dz=sin(a)
    const l=dx*lean<0?.29:r(.46,.71)
    strand(t=>{
     const w=.118+(l-.118)*t*t,q=.07*sin(t*pi)
     return vec(x+dx*w+dz*q,.69*(1-t)**2-.072*t,z+dz*w-dx*q)
    },11,t=>.086+.031*sin(pi*t)-.056*t*t,bark,8,wood)
   }
   // Cut end grain, concentric woody rings, heavy lashings and retaining hitch.
   for(let j=1;j<=5;j++){
    const radius=.031*j
    strand(t=>vec(x+lean+radius*cos(tau*t),h,z+.022*sin(6)+radius*sin(tau*t)),24,.016,j%2?0xe2b77a:0xc69257,5,wood)
   }
   for(let j=0;j<2;j++){
    strand(t=>{
     const a=tau*(j?2:3)*t
     return vec(x+lean*.73+.21*cos(a),(j?.76:1.04)+.22*t+.029*cos(a+1.22),z+.21*sin(a))
    },j?24:36,.049,j?rush:twine,7)
   }
   strand(t=>vec(x+.24*cos(tau*t),.98+.18*cos(tau*t+.53),z+.24*sin(tau*t)),21,.043,heart,6)
   for(let j=0;j<3;j++){
    const a=r(0,tau)
    blade(2,x+.17*cos(a),.07,z+.17*sin(a),.36,.165,a,.94,1.45,.52,2)
   }
  }
 }
 rope.flush()
 wood.flush()
 seed=savedSeed
}

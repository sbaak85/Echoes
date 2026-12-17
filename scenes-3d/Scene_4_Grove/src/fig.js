// The root skirts share the bottom ring of the trunk. Below the crotch
// each skirt fans out over the actual basalt profile, with its edges
// underneath the stones and a raised, fluted centre.
function buildFigs(){
 const bark=new Batch(std(0xffffff,{map:barkMap,bumpMap:barkMap,bumpScale:.037,
   vertexColors:true,side:T.DoubleSide,roughness:.61}),relic,'Hero trunk and Roots')
 const crown=new Batch(commonShader(std(0xffffff,{vertexColors:true,
   side:T.DoubleSide,roughness:.6,emissive:0x0c1505}),true),relic,'Boughs • goldleaf figs')
 let state=41956
 const rnd=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const lerp=T.MathUtils.lerp,rad=Math.SQRT1_2
 const timberColor=(light,tone)=>new C(0x352539).lerp(new C(0xffbb73),pow(light,1.28)).multiplyScalar(tone*1.19)
 function tube(points,sides,steps,tint=1){
   const line=new T.CatmullRomCurve3(points.map(p=>p[0]))
   // Transport the radial basis along the curve so the bark grain follows the bend.
   const frame=line.computeFrenetFrames(steps,false),phase=rnd(0,tau)
   for(let i=0;i<=steps;i++){
     const t=i/steps,p=line.getPointAt(t),s=line.getUtoTmapping(t)*(points.length-1)
     const k=min(points.length-2,floor(s)),R=lerp(points[k][1],points[k+1][1],s-k)
     for(let j=0;j<=sides;j++){
       const f=j/sides,th=f*tau,tine=.52+.31*cos(th*4+phase+1.84*t)+.17*cos(th*7-3*t)
       const d=R*(.94+.15*tine)
       const v=p.clone().addScaledVector(frame.normals[i],cos(th)*d).addScaledVector(frame.binormals[i],sin(th)*d)
       const n=bark.v(v.toArray(),[f+.11*t,t*.9],timberColor(tine,tint))
       if(i&&j)bark.quad(n-sides-2,n-sides-1,n,n-1)
     }
   }
 }

 function fig(X,Y,Z,S,hero){
   // Local u is screen right, v is towards the viewer.
   const P=(u,h,v)=>vec(X+S*rad*(u+v),Y+S*h,Z+S*rad*(v-u))
   const terrain=(x,z)=>courtAt(x,z)?-.16:ridgeY(x,z)
   const directions=[.05,.59,1.03,1.48,1.96,2.57,3.31,4.06,4.89,5.63]
   const lengths=[2.69,3.78,4.23,4.99,4.04,2.87,2.48,2.59,2.66,2.39]
   const widths=[.32,.33,.27,.39,.32,.28,.23,.29,.24,.27]
   const count=directions.length,n=10,ring=count*n,flare=[]
   const base=(h)=>P(.26*h+.085*sin(h*3.5),h,.04*sin(h*4.3))
   // The helical ridges flow from the fork down into the centres of the roots.
   for(let i=0;i<=30;i++){
     const t=i/30,H=.64+2.2*t,org=base(H)
     const w=(.50-.084*H+.178*exp(-4*t)-.08*t*t)*S
     for(let j=0;j<=ring;j++){
       const k=floor(j/n)%count,a=directions[k],nxt=directions[(k+1)%count]+(k===count-1?tau:0)
       const prior=directions[(k+count-1)%count]-(k===0?tau:0)
       const u=(j%n)/n-.5,th=a+u*(u<0?a-prior:nxt-a)+.95*t+.12*sin(t*3*pi)
       const rib=.5+.5*cos(u*tau),grain=cos(u*tau*2+.72*sin(8*t)+k*.5)
       const d=w*(.82+.31*rib+.054*grain)
       const p=org.clone().add(vec(d*cos(th),0,d*sin(th)))
       const col=timberColor(clamp(.16+.64*rib+.19*grain),.96+.13*sin(k*2.4))
       const ix=bark.v(p.toArray(),[j/ring*4+.09*t,t*1.1],col)
       if(!i)flare.push([ix,p])
       if(i&&j)bark.quad(ix-ring-2,ix-1,ix,ix-ring-1)
     }
   }
   const core=bark.v(base(-.06).toArray(),[0,0],timberColor(.2,.38))
   for(let k=0;k<count;k++){
     const a=directions[k],dx=cos(a),dz=sin(a),d=hero?lengths[k]:rnd(1.2,1.64)
     const turns=rnd(0,pi),width=widths[k]*S
     function rootPath(t,offset=0){
       const distance=lerp(.45*S,d,t)
       const swirl=(.175*sin(9*t+turns)+.069*cos(15*t+.6*k))*sin(pi*t)*d*.36+offset
       const x=X+dx*distance-dz*swirl,z=Z+dz*distance+dx*swirl
       return vec(x,terrain(x,z),z)
     }
     // Upper envelope of neighbouring supports, followed by a short easing
     // at each step. This wraps the small changes in column height as well.
     const steps=hero?46:18
     function bearing(t,offset){
       const p=rootPath(t,offset)
       let H=p.y
       for(let j=-7;j<=7;j++){
         const q=rootPath(clamp(t+j/steps),offset)
         const side=.09*(1-t)
         H=max(H,max(q.y,terrain(q.x-dz*side,q.z+dx*side),terrain(q.x+dz*side,q.z-dx*side))-.028*j*j)
       }
       p.y=lerp(H,Y,clamp(1-t*4))
       return p
     }
     let lastRow=flare.slice(k*n,k*n+n+1).map(p=>p[0])
     // Continue around the lower surface as well where a root spans a cleft.
     // At its origin the return arc collapses inside the trunk.
     lastRow.push(core,lastRow[0])
     for(let i=1;i<=steps;i++){
       const t=i/steps,row=[],w=width*pow(1-t,.69)*(1+.18*sin(12*t+k))
       const join=clamp(t*5)
       const centre=bearing(t,0)
       for(let j=0;j<=n;j++){
         const s=j/n,u=2*s-1,rib=.49+.24*cos(2.5*u+.38*sin(t*7))+.26*cos(13*u+3.5*sin(7*t+k))
         const arc=sin(s*pi),push=cos(s*pi)*w*(.92+.18*rib)
         const p=centre.clone().add(vec(dz*push,w*(arc*1.22+.54*rib-.39)-.12*t**8,-dx*push))
         p.lerp(flare[k*n+j][1],1-join)
         const color=timberColor(clamp(rib),.54+.66*arc)
         const ix=bark.v(p.toArray(),[(k+s)*.4-t*.11,-t*d*.42],color)
         row.push(ix)
         if(j)bark.quad(lastRow[j-1],lastRow[j],ix,row[j-1])
       }
       const bottom=centre.clone().add(vec(0,-w*.91-.12*t**8,0))
       bottom.lerp(base(-.06),1-join)
       row.push(bark.v(bottom.toArray(),[(k+.5)*.4-t*.11,-t*d*.42],timberColor(.25,.39)),row[0])
       for(let j=n;j<n+2;j++)bark.quad(lastRow[j],lastRow[j+1],row[j+1],row[j])
       lastRow=row
     }
     // Slender secondary roots fork off the flanks and bury their tips.
     for(let branch=0;branch<(hero?2:1);branch++){
       const start=rnd(.13,.37),side=(branch===0?1:-1)*rnd(.29,.65)*S
       const path=[]
       for(let j=0;j<=10;j++){
         const f=j/10,t=lerp(start,.99,f),p=bearing(t,side*(f+.24*sin(9*f)))
         p.y+=width*(1-f)*(.7+.29*sin(f*11))-f**8*.092
         path.push([p,.38*width*(1-.977*f)])
       }
       tube(path,7,hero?18:12,.95)
     }
   }
   // One folded, gently cupped leaf with a brighter central rib.
   function leaf(p,angle,L,lift,c,wind){
     const dx=cos(angle),dz=sin(angle),w=L*rnd(.23,.39),twist=rnd(-.47,.47)
     const pt=(t,b,l,shade)=>crown.v([
       p.x+L*dx*t-dz*b*w,p.y+t*lift+w*(l+b*twist),p.z+L*dz*t+dx*b*w
     ],[t,b*.5+.5],c.clone().multiplyScalar(shade),S*(wind+.024*t))
     const a=pt(0,0,0,.49),mid=pt(.5,0,.79,1.27),tip=pt(1,0,0,1.46)
     const l=pt(.38,-.85,.48,.84),r=pt(.38,.85,.48,1)
     const l2=pt(.72,-.79,.41,1.13),r2=pt(.72,.79,.41,1.06)
     crown.quad(a,mid,l2,l);crown.tri(mid,tip,l2)
     crown.quad(a,r,r2,mid);crown.tri(mid,r2,tip)
   }
   function cluster(center,R,index){
     const shade=rnd(.76,1.23),phase=rnd(0,pi)
     for(let j=0;j<(hero?138:81);j++){
       const a=phase+2.4*j,r=sqrt(rnd()),offset=(1-r*r)*.27+rnd(-.15,.136)
       const p=center.clone().add(vec(cos(a)*R*r,S*offset,sin(a)*R*r))
       const sun=clamp(offset*1.95+rnd(-.23,.22)+.23-.22*cos(a+.76)*r+.056*sin(index))
       const c=new C(0x09432d).lerp(new C(0xcee018),pow(sun,2.1)).multiplyScalar(shade)
       leaf(p,a+rnd(-.76,.76),rnd(.157,.33)*S,rnd(-.135,.114)*S,c,.021)
     }
   }
   // Branch joints feed asymmetrical sprays. Leave negative space under
   // the lower tiers so the limb silhouettes can be read from the bridge.
   const limbs=[
     [[1.16,0,0,.37],[1.68,-.54,.31,.19],[2.03,-1.34,.49,.12],[2.67,-1.84,.82,.043]],
     [[1.4,0,0,.30],[1.81,1.05,.35,.2],[2.13,1.92,.36,.14],[2.58,2.63,.58,.043]],
     [[1.73,0,0,.27],[2.27,.95,-.54,.19],[2.68,1.66,-1.21,.135],[3.36,2.15,-1.44,.053]],
     [[1.89,0,0,.27],[2.39,-.17,-.52,.2],[2.68,-1.41,-.77,.12],[3.12,-2.12,-.94,.046]],
     [[2.22,0,0,.22],[2.95,.3,-.53,.16],[3.72,-.07,-.96,.109],[4.45,.63,-.91,.046]],
     [[2.28,0,0,.19],[2.88,1.27,.43,.16],[3.72,1.54,.65,.091],[4.06,2.06,.33,.052]],
     [[2.69,0,0,.23],[3.28,.45,.27,.21],[3.69,-.33,.38,.145],[4.05,-.95,.29,.053]]
   ]
   for(const [index,limb] of limbs.entries()){
     const path=limb.map(([y,u,v,w],i)=>[i===0?base(y):P(u,y,v),w*S])
     tube(path,14,19)
     for(let j=0;j<6;j++){
       const a=j*2.4+index,r=rnd(.51,.99)*S
       const start=path[j%2+2][0],end=start.clone().add(vec(r*cos(a),S*rnd(.36,.73),r*sin(a)))
       const mid=start.clone().lerp(end,.48).add(vec(.08,-.09,-.09))
       tube([[start,path[j%2+2][1]*.68],[mid,.029*S],[end,.005*S]],6,8)
       cluster(end,rnd(.52,.78)*S,index)
       if(j===1||j===3&&index%2===0){
         const L=rnd(.73,1.83)*S
         const tendril=[]
         for(let i=0;i<=14;i++){
           const t=i/14,p=end.clone().add(vec(.041*sin(t*7),-L*t,.036*sin(t*8)))
           tendril.push([p,(.011-.009*t)*S])
           leaf(p,2.4*i,rnd(.074,.168)*S,-.09*S,new C(0x80a322),.026*t)
         }
         tube(tendril,4,14,.71)
       }
     }
   }
 }
 fig(0,3.1,-3.5,1,true)
 fig(-13.45,.72,-3.55,.75,false)
 bark.flush()
 crown.flush(true,true)
}

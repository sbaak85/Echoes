// A two-storey, open-sided shrine. The bridge crosses the first-floor landing.
// All batches use world coordinates, including the wind and reflected geometry.
function buildTower() {
 const X=-6, Z=5, roof=5.1, landing=2.4
 const V=T.Vector3, C=T.Color, {cos,sin,PI}=Math
 const pivot=new T.Group();pivot.name='潮側樹塔';scene.add(pivot)
 let state=3981
 const rand=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const surface=(map,sc)=>new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:sc,vertexColors:true,side:T.DoubleSide,roughness:.78})
 let masonry=new Batch(surface(stoneMaps[0],.026),pivot,'Sandstone • weathered cornices & recessed friezes')
 const wood=new Batch(surface(barkMap,.03),pivot,'Strangler fig • trunk and buttresses')
 const crown=new Batch(commonShader(new T.MeshStandardMaterial({
   vertexColors:true,side:T.DoubleSide,roughness:.58,emissive:0x121401
 }),true),pivot,'Boughs • sunlit leaflets')
 // Facets keep their own normals. Each course has a pale worn upper arris
 // above a narrow occlusion line where the course rests on the one below.
 function block(x,z,y,w,d,h,tint=0xffedcb,light=1) {
   const s=rand(), t=rand(), col=new C(tint).multiplyScalar(light*rand(1.73,2.03))
   const bevel=Math.min(.024,w*.11,d*.11,h*.16)
   function ring(Y,offset){
     const a=w*.5-offset,b=d*.5-offset, c=bevel
     return [[-a+c,b],[a-c,b],[a,b-c],[a,-b+c],[a-c,-b],[-a+c,-b],[-a,-b+c],[-a,b-c]].map(([u,v])=>[X+x+u,Y,Z+z+v])
   }
   let lo=ring(y,bevel),hi=ring(y+h,bevel)
   const g=masonry
   for(const [a,b,f,k] of [[lo,ring(y+bevel,0),.47,.88],[ring(y+bevel,0),ring(y+h-bevel,0),.85,1],[ring(y+h-bevel,0),hi,1.28,1.51]]){
     for(let i=0;i<8;i++){
       const j=(i+1)%8,axis=(i===2||i===6)?2:0
       const face=(q,ratio)=>g.v(q,[s+q[axis]*.44,t+q[1]*.48],col.clone().multiplyScalar(ratio))
       g.quad(face(a[i],f),face(a[j],f),face(b[j],k),face(b[i],k))
     }
   }
   for(const side of [lo,hi]){
     const c=col.clone().multiplyScalar(side===hi?1:.52)
     const inds=side.map(q=>g.v(q,[s+q[0]*.44,t+q[2]*.44],c))
     if(side===lo)inds.reverse()
     for(let i=1;i<7;i++)g.tri(inds[0],inds[i],inds[i+1])
   }
 }
 function face(k,u,out,y,w,d,h,tint,light){
   const a=k>1?-1:1
   if(k%2)block(a*out,-a*u,y,d,w,h,tint,light)
   else block(a*u,a*out,y,w,d,h,tint,light)
 }
 const ochre=0xffd79a, warm=0xffedcb, moss=0x92ac66
 for(let x of [-1.22,1.22])for(let z of [-1.22,1.22]){
   block(x,z,-10,.73,.73,9.77,0x498386)
   block(x,z,-.23,.69,.69,.48,0x729b65)
   block(x,z,.25,.66,.66,.31,moss)
   block(x,z,.56,.66,.66,.61)
   block(x,z,1.17,.66,.66,.54)
   block(x,z,1.71,.72,.72,.12,ochre)
   block(x,z,1.83,.79,.79,.14)
   // Upper level, with inset faces and flanking lap joints
   block(x,z,landing,.66,.66,.13)
   block(x,z,2.53,.56,.56,.13,ochre)
   block(x,z,2.66,.48,.48,1.50)
   block(x,z,2.75,.528,.528,.065,ochre)
   block(x,z,4.02,.542,.542,.089,ochre)
   block(x,z,4.16,.52,.52,.08,ochre)
   block(x,z,4.24,.64,.64,.13)
   for(const dir of [-1,1]){
     block(x+dir*.24,z,2.68,.022,.21,1.45,0x8d8263)
     block(x,z+dir*.24,2.68,.21,.022,1.45,0x8d8263)
   }
 }
 block(0,0,1.97,3.22,3.22,.27)
 block(0,0,2.24,3.40,3.40,.16,ochre)
 for(let k=0;k<4;k++){
   // Exterior ribs beside lower archways
   for(let sign of [-1,1]){
     face(k,sign*.91,1.31,.01,.16,.57,1.78,warm,.97)
     face(k,sign*.73,1.30,.01,.18,.43,1.69,warm,.66)
     face(k,sign*.59,1.30,1.50,.19,.51,.34)
     face(k,sign*.48,1.30,1.63,.10,.49,.21)
     face(k,sign*1.475,1.475,2.51,.16,.16,1.81)
   }
   for(let off of k<2?[-.49,.49]:[]){
     face(k,off,1.29,2.4,.32,.37,.14)
     face(k,off,1.29,2.54,.26,.33,.09,ochre)
     face(k,off,1.29,2.63,.205,.26,1.56)
     face(k,off,1.29,4.19,.285,.32,.10,ochre)
     face(k,off,1.29,4.29,.37,.43,.08)
   }
   face(k,0,1.27,1.77,1.39,.61,.23)
   face(k,0,1.59,2.04,3.22,.09,.096,0x9a855f)
   face(k,0,1.60,2.04,3.23,.12,.045,ochre)
 }
 block(0,0,4.37,3.11,3.11,.10)
 masonry.flush()
 // A single structural ceiling is enough for the path grid. Decorative
 // overlapping cornices above it must not conceal the floor below.
 masonry=new Batch(surface(stoneMaps[0],.026),pivot,'High cornice and roof tiles')
 block(0,0,4.47,3.22,3.22,.31,0x947342,.88)
 block(0,0,4.78,3.32,3.32,.068,ochre)
 block(0,0,4.848,3.48,3.48,.11)
 // Alternating relief keys, all four walls; cast their own fine shadows
 for(let k=0;k<4;k++)for(let i=-4;i<=4;i++){
   const u=i*.354
   for(const [x,y,w,h] of [[0,.218,.30,.046],[-.128,.02,.044,.207],[.012,.02,.24,.046],[.11,.043,.044,.117],[.038,.116,.1,.044]]){
     face(k,u+x,1.623,4.48+y,w,.037,h,ochre,1.3)
   }
 }
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)block(.667*i,.667*j,4.958,.661,.661,.142)
 masonry.flush()
 // The tree's u axis points along the wind (screen right). v runs toward
 // the camera. The root and trunk radii blend by splaying through the flare.
 const P=(u,y,v)=>{
   // Pull the upper branches toward the lagoon in a broad, wind-shaped crown.
   const h=Math.max(0,y-.74)
   u+=(.205*u+.24)*Math.min(1,h)
   return new V(X+(u+v)*Math.SQRT1_2,roof+y+h*.16,Z+(v-u)*Math.SQRT1_2)
 }
 function bough(path,n=10,res=18) {
   const spline=new T.CatmullRomCurve3(path.map(p=>P(...p)))
   const frames=spline.computeFrenetFrames(res,false)
   const phase=rand(0,5),tone=rand(.86,1.23)
   for(let i=0;i<=res;i++){
     let t=i/res,j=t*(path.length-1),a=Math.min(path.length-2,Math.floor(j))
     let radius=T.MathUtils.lerp(path[a][3],path[a+1][3],j-a)
     let origin=spline.getPoint(t), tang=spline.getTangent(t)
     let side=frames.normals[i].clone().addScaledVector(tang,-frames.normals[i].dot(tang)).normalize()
     const up=tang.clone().cross(side)
     for(let l=0;l<=n;l++){
       let angle=2*PI*l/n+.63*t
       let rib=.48+.28*cos(7*angle+phase)+.22*sin(5*angle-t*2.3)
       let r=radius*(.90+.24*rib),q=origin.clone().addScaledVector(side,r*cos(angle)).addScaledVector(up,r*sin(angle))
       let c=new C(0x503b42).lerp(new C(0xf1b26c),rib).multiplyScalar(tone)
       let v=wood.v(q.toArray(),[l/n*2+.3*t,phase+.53*t],c)
       if(i&&l)wood.quad(v-n-2,v-n-1,v,v-1)
     }
   }
 }
 bough([[-.45,-.11,.02,.68],[-.45,.28,0,.52],[-.31,.67,.02,.36],[-.37,1.17,0,.33],[-.08,1.69,-.07,.25],[.55,2,-.07,.14],[1.22,2.45,-.12,.065],[2.25,2.57,-.13,.008]],28,38)
 for(let i=0;i<11;i++){
   const a=i*2*PI/11+rand(-.13,.13), dx=cos(a),dz=sin(a)
   const dist=Math.min((1.68+Math.sign(dx)*.31)/Math.abs(dx),(1.68+Math.sign(dz)*.31)/Math.abs(dz))
   const pt=(d,y,off,w)=>[-.45+(dx+dz)*d*.707+off,y,(dx-dz)*d*.707,w]
   const bend=rand(-.29,.27)
   let roots=[[-.41,.89,0,.17],pt(.27,.45,.06,.205),pt(.6,.17,bend,.144),pt(.84,.098,bend*.82,.114),pt(.68*dist,.084,-bend*.8,.092),pt(.79*dist,.05,-bend*.46,.078),pt(.92*dist,.051,bend*.31,.056),pt(dist,.036,0,.041)]
   const fork=roots.slice(2,4).map(p=>[...p.slice(0,3),p[3]*.54])
   fork.push(pt(dist*.78,.043,bend+.14,.045),pt(dist*.9,.012,.12,.022),pt(dist*.97,-.02,bend*.32,.003))
   bough(fork,7,14)
   if(i%3!==0)roots.push(pt(dist+.063,-.15,0,.058),pt(dist+.086,rand(-1.14,-.42),-.035,.009))
   else roots.push(pt(dist*.93,-.05,0,.012))
   bough(roots,14,24)
 }
 // Curved leaflets distributed on flattened sprays at the tips of the limbs.
 function spray(u,y,v,radius){
   let phase=rand(0,PI),size=rand(.83,1.12)
   for(let j=0;j<267;j++){
     let a=phase+j*2.4,l=Math.sqrt(rand()),h=(1-l*l)*.28+rand(-.13,.12)
     let center=P(u+cos(a)*l*radius,y+h,v+sin(a)*l*radius*.76)
     let ang=a+rand(-1.3,1.3),dx=cos(ang),dz=sin(ang),L=rand(.063,.202)*size,w=L*rand(.23,.42)
     let co=new C(0x074033).lerp(new C(0xc1cf39),Math.max(.01,Math.min(1,(h+.084)*1.88+rand(-.18,.22))))
     let lift=rand(-.15,.13)
     const pt=(d,b,o,shade)=>crown.v([center.x+dx*d*L-dz*b*w,center.y+d*lift+o,center.z+dz*d*L+dx*b*w],[0,0],co.clone().multiplyScalar(shade*(.74+.94*clamp((center.y-7.1)*.63+.22*sin(center.x*3.1)))),.022+.032*d)
     const root=pt(0,0,0,.56),left=pt(.52,-1,.013,1),tip=pt(1,0,0,1.44),right=pt(.52,1,.013,.95),mid=pt(.51,0,.055,1.11)
     crown.quad(root,mid,tip,left);crown.quad(root,right,tip,mid)
   }
 }
 const limbs=[
  [[-.36,.69,0,.29],[-.45,1.34,.12,.19],[-.26,2,.48,.14],[.3,2.64,.72,.075],[.9,2.92,.84,.014]],
  [[-.44,1.05,0,.23],[-.91,1.73,.01,.16],[-1.48,1.97,-.01,.095],[-1.84,2.54,-.24,.054],[-2.25,2.54,-.2,.012]],
  [[-.27,1.37,0,.235],[.08,1.95,-.48,.164],[-.18,2.43,-1.05,.115],[.14,2.95,-1.39,.064],[.96,3.16,-1.4,.01]],
  [[-.36,1.08,0,.21],[.38,1.39,.16,.14],[1.1,1.63,.1,.119],[1.53,2,.1,.08],[2.18,2.1,.32,.052],[2.94,2.46,.4,.008]],
  [[-.42,.73,-.05,.19],[-.9,1.14,-.49,.156],[-1.3,1.47,-.94,.11],[-1.26,1.88,-1.2,.05],[-1.42,2.1,-1.56,.012]],
  [[.07,1.74,-.09,.17],[.57,1.95,-.66,.12],[1.32,2.1,-1.25,.077],[2.02,2.37,-1.65,.04],[2.36,2.41,-1.9,.01]]
 ]
 for(const path of limbs){
   bough(path,12,23)
   for(let j=0;j<7;j++){
     let [u,y,v,w]=path[path.length-3+j%2]
     let theta=j*2.4,xx=u+cos(theta)*1.19+.23,zz=v+sin(theta)*.65,hh=y+rand(.34,.86)+.13*xx
     bough([[u,y,v,w*.73],[u+(xx-u)*.51,y+.14,v+(zz-v)*.23,w*.54],[xx,hh,zz,.006]],6,7)
     spray(xx,hh,zz,rand(.48,.83))
   }
 }
 // Secondary pendulous branchlets under the canopy.
 for(const path of limbs){
   const [x,y,z,d]=path.at(-2)
   for(let j=0;j<4;j++){
    const s=j%2?1:-1
    const end=x+s*rand(.58,1.08),h=y+rand(-.38,.028),v=z+rand(.16,.54)
    bough([[x,y,z,d*.68],[x+.24*s,y-.28,z+.23,d*.45],[end-.16*s,h+.028,v,.014],[end,h,v,.003]],6,9)
    for(let i=0;i<10;i++){
     const root=P(end+rand(-.185,.07)*s,h+rand(-.045,.031),v+rand(-.09,.07))
     const tip=root.clone().add(new V(.066*s,-rand(.062,.127),rand(-.08,.08)))
     const mid=tip.clone().lerp(root,.52)
     const color=new C(0x9cb342).multiplyScalar(rand(.58,1.23))
     const a=crown.v(root.toArray(),[0,0],color,.037)
     crown.v([mid.x,mid.y,mid.z+.041],[.5,1],color,.041)
     crown.v(tip.toArray(),[1,0],color,.045)
     crown.v([mid.x,mid.y,mid.z-.041],[.5,0],color,.041)
     crown.quad(a,a+1,a+2,a+3)
    }
   }
 }
 wood.flush()
 crown.flush(true,true)
 for(let i=0;i<67;i++){
   const x=rand(-1.5,1.5),z=rand(-1.5,1.5)
   patch(X+x,roof,Z+z,.245)
   if(i%3===0)plants(X+x,roof+.015,Z+z,rand(.28,.53),2)
 }
 for(const [off,len,dir] of [[-1.2,3.3,1],[-1.42,3.9,1],[1.3,1.52,1],[1.38,3.65,0],[-1.46,1.22,0],[-.32,.64,1]]){
   const x=X+(dir?off:1.68),z=Z+(dir?1.68:off)
   for(let j=0;j<3;j++) vine(x+(dir?.07*j:0),roof,z+(dir?0:.07*j),len*rand(.53,1.2),dir)
 }
}

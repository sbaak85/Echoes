import * as T from '../sbaak-3d/vendor/three.core.js'
import {readFileSync} from 'node:fs'
import {V,grid,emit,oval,cl,mix,bind} from './mesh.mjs'
import {mhHair} from './hair.mjs'
function row(y,table){
 for(let i=1;i<table.length;i++){
  const [a,b]=table[i-1],[c,d]=table[i]
  if(y<=c)return mix(b,d,cl((y-a)/(c-a)))
 }
 return table.at(-1)[1]
}
// Keep the original jaw and nape topology and extend its open boundary into the shirt.
function throat(P,indices,uv){
 const edges=new Map(),adj=Array.from({length:P.length/3},()=>new Set())
 for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
  const a=indices[i+j],b=indices[i+(j+1)%3]
  if(!edges.delete(b+','+a))edges.set(a+','+b,[a,b])
  adj[a].add(b);adj[b].add(a)
 }
 const ring=[],next=new Map(edges.values())
 for(let k=9;next.has(k);){ring.push(k);const j=next.get(k);next.delete(k);k=j}
 if(ring.length!==31||next.size)throw Error('Unexpected neck boundary')
 const n=ring.length,extra=[]
 const prior=new Set(ring)
 let edge=ring
 for(let level=0;level<3;level++){
  const neighbors=[...new Set(edge.flatMap(i=>[...adj[i]]))].filter(i=>!prior.has(i))
  for(let i of edge){
   const x=P[3*i],z=P[3*i+2],theta=Math.atan2(x,z+7)
   const c=Math.cos(theta),s=Math.sin(theta)
   const a=level===0?1:level===1?.83:.48
   const y=[1591,1619,1638][level]-c*[16,11,14][level]
   const r=[73,53,48][level]
   P[3*i]=mix(x,s*r,a)
   P[3*i+1]=mix(P[3*i+1],y,a)
   P[3*i+2]=mix(z,[-5,-4,1][level]+c*[78,67,63][level],a)
  }
  edge=neighbors;neighbors.forEach(i=>prior.add(i))
 }
 let old=ring
 for(const [y,w,d] of [[1570,92,88],[1542,125,96],[1510,141,98]]){
  const row=ring.map(k=>{
   const a=Math.atan2(P[k*3],P[k*3+2]+5)
   uv.push(.5,.98)
   return P.push(w*Math.sin(a),y-17*Math.cos(a),d*Math.cos(a)-7)/3-1
  })
  for(let j=0;j<n;j++){
   const k=(j+1)%n
   extra.push(old[k],old[j],row[j],old[k],row[j],row[k])
  }
  old=row
 }
 return [...indices,...extra]
}
// Subdivide with shared edge vertices. Keep the eyelid and lip contours tight.
function soften(P,F,UV){
 const E=new Map(),adj=Array.from({length:P.length/3},()=>new Set()),out=[]
 const edge=(i,j)=>{
  const id=Math.min(i,j)*100000+Math.max(i,j)
  if(E.has(id))return E.get(id)
  const k=P.length/3
  E.set(id,k)
  for(let c=0;c<3;c++)P.push((P[3*i+c]+P[3*j+c])*.5)
  for(let c=0;c<2;c++)UV.push((UV[2*i+c]+UV[2*j+c])*.5)
  adj.push(new Set());return k
 }
 for(let i=0;i<F.length;i+=3){
  const [a,b,c]=F.slice(i,i+3),d=edge(a,b),e=edge(b,c),f=edge(c,a)
  out.push(a,d,f,d,b,e,f,e,c,d,e,f)
 }
 for(let i=0;i<out.length;i+=3)for(let j=0;j<3;j++){
  const a=out[i+j],b=out[i+(j+1)%3];adj[a].add(b);adj[b].add(a)
 }
 for(let pass=0;pass<8;pass++){
  const prev=P.slice()
  for(let i=0;i<adj.length;i++){
   const [x,y,z]=prev.slice(i*3,i*3+3)
   const w=y<1688&&z<76?.54:pass>1?0:z>88&&Math.abs(x)<49?.11:.29
   if(!w)continue
   for(let k=0;k<3;k++){
    let m=0;for(const j of adj[i])m+=prev[j*3+k]
    P[i*3+k]=mix(prev[i*3+k],m/adj[i].size,w)
   }
  }
 }
 for(let i=0;i<P.length;i+=3){
  const x=P[i],y=P[i+1],z=P[i+2]
  const f=cl((1696-y)/36)*cl((y-1562)/43)
  const a=Math.atan2(x,z),scm=Math.exp(-(((Math.abs(a)-(.35+cl((y-1575)/120)*1.4))/.21)**2))
  const w=f*(3.9*scm+5.1*Math.exp(-((a/.23)**2+((y-1635)/13)**2)))
  P[i]+=w*Math.sin(a);P[i+2]+=w*Math.cos(a)
  P[i]*=1-.046*Math.exp(-(((y-1655)/26)**2))*cl((80-z)/35)
 }
 return out
}
// Match the inner lip rolls to the closed mouth in the portrait. Keep the
// mesh landmarks and the portrait landmarks separate (in projection pixels).
function expression(P,UV,C){
 const seam=[[0,914],[35,913.5],[60,913],[88,914],[105,916],[126,921],[145,924]]
 const line=[[515,930],[549,931],[581,928],[612,927],[628,929],[651,931],[669,931],[695,927],[710,927],[740,931],[758,932],[780,931]]
 const smooth=t=>cl(t)**2*(3-2*cl(t))
 for(let i=0;i<C.length;i++){
  const u=UV[2*i]*1254,t=UV[2*i+1]*1254,x=Math.abs(u-650),z=P[3*i+2]
  const front=smooth((z-88)/20),mask=front*smooth((202-x)/68)
  const d=t-row(x,seam)
  const weight=mask*smooth((d+96)/62)*smooth((90-d)/57)
  const v=row(u,line)+.5+row(d,[[-96,-100],[-34,-35],[8,8],[39,43],[90,90]])
  // Register the nostril shadows and lower lids to the corresponding folds.
  const nose=front*smooth((94-x)/35)*Math.exp(-(((t-790)/46)**2))
  const lid=front*smooth((95-Math.abs(x-166))/46)*Math.exp(-(((t-591)/35)**2))
  UV[2*i+1]=mix(t-6*front*smooth((1060-t)/90)+13*nose+5*lid,v,weight)/1254
  // Ease the corners, bring the lower lip forward and occlude the inner fold.
  const roll=weight*smooth((d+1)/5)*smooth((54-d)/32)*smooth((141-x)/57)
  P[3*i+1]+=roll*.76+weight*(x/130)**2*1.55
  P[3*i+2]+=roll*1.6
  C[i]*=1-.72*weight*Math.exp(-((d/5.5)**2))
 }
}
// The contact crease is sheltered from overhead light. Keep its interpolated
// shading normals close to the lip surface instead of pointing at the sky.
function lipShade(P,UV,C,n){
 for(let i=0;i<C.length;i++){
  const x=Math.abs(P[i*3]),v=UV[i*2+1]*1254
  const k=cl((31-x)/10)*cl((P[i*3+2]-105)/10)*cl((v-914)/11)*cl((951-v)/13)
  if(k<=0)continue
  const normal=V().fromArray(n,i*3)
  C[i]*=1-.78*k*cl(.40+normal.y*.74)
  normal.lerp(V(P[i*3]*.019,-.16,1).normalize(),k*.9).normalize().toArray(n,i*3)
 }
}
export function head(){
 const [face]=JSON.parse(readFileSync(new URL('../sbaak-3d/mh-head.json',import.meta.url))).parts
 const tf=(x,y,z)=>{
  const h=y*1000-1571
  const t=cl((h-20)/95),back=cl((45-z*1000)/94)
  const width=1+.037*cl((92-h)/54)-.038*cl((h-150)/40)
  return V(x*974*width,1661+h*.958-5*back-7*cl((h-166)/80),(z*1000-49)*.97+18+9*t+back*(4+9*t)-cl((h-136)/90)*10)
 }
 const P=[],UV=[],C=[],idx=[],rear=[],earFaces=[]
 for(let i=0;i<face.pos.length;i+=3){
  const [x,y,z]=face.pos.slice(i,i+3),v=tf(x,y,z)
  const X=x*1000,H=y*1000-1571,Z=z*1000
  const a=Math.abs(X)
  let u=650+X*row(H,[[0,5],[55,5.05],[88,5.28],[127,5.44],[177,4.84],[246,4.5]])
  let t=row(H,[[-54,1240],[0,1170],[20,1090],[38,1000],[49,938],[61,881],[74,818],[86,768],[103,690],[121,593],[126,570],[132,550],[146,507],[165,408],[197,250],[245,68]])
  u=Math.max(316,Math.min(958,u))
  if(a>48)u=mix(u,X<0?332:941,cl((141-Z)/44)*.56)
  P.push(...v.toArray());UV.push(u/1254,t/1254)
 }
 const F=soften(P,throat(P,face.idx,UV),UV)
 for(let i=0;i<P.length;i+=3){
   const [x,y,z]=P.slice(i,i+3)
   C.push(.96-.2*cl((1680-y)/31))
 }
 expression(P,UV,C)
 for(let i=0;i<F.length;i+=3){
  const f=F.slice(i,i+3)
  {
   const avg=d=>f.reduce((v,k)=>v+Math.abs(P[k*3+d])/3,0)
   const depth=f.reduce((v,k)=>v+P[k*3+2]/3,0)
   const ears=avg(0)>69&&depth<43&&avg(1)>1723&&avg(1)<1806
   const other=depth<98+10*cl((avg(1)-1726)/42)&&avg(0)>41||depth<71||avg(1)<1664
   ;(ears?earFaces:other?rear:idx).push(...f)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex([...idx,...rear,...earFaces]);g.computeVertexNormals()
 lipShade(P,UV,C,g.attributes.normal.array)
 const joint=y=>bind(y,['Head',[1651,48,'Neck'],[1588,41,'Chest']])
 const skinUV=[],earUV=[]
 for(let i=0;i<C.length;i++){
  const [x,y,z]=P.slice(i*3,i*3+3)
  const u=Math.min(948,Math.max(342,825-z*4.52)),v=Math.min(1234,1090-(y-1660)*4.33)
  const throat=cl((1686-y)/43)
  const nape=cl((-z-20)/24)*cl((1741-y)/36)
  const vy=mix(v/1254,.863+(1650-y)*.001,throat)
  skinUV.push(mix(mix(u/1254,.61+x*.0016-z*.00055,throat),.663+x*.0019,nape),mix(vy,.88+(1677-y)*.001,nape))
  earUV.push((712-(z-28)*4.7)/1254,(773-(y-1730)*4.5)/1254)
 }
 const shade=C.map((c,i)=>{
  let t=cl((P[3*i+2]-43)/41)
  return [c*(.79-t*.24),c*(.77-.19*t),c*(.83-.15*t)]
 })
 for(const [tri,uv] of [[idx,UV],[rear,skinUV],[earFaces,earUV]])emit(tri===idx?'Face':'Profile',joint,P,tri,uv,tri===rear?shade:C,g.attributes.normal.array)
 // Feather the two UV projections across the temples, leaving eyes and mouth on the front map.
 const overlay=[],rgba=[],raised=P.map((p,i)=>p+.17*g.attributes.normal.array[i])
 for(let i=0;i<C.length;i++){
   const [x,y,z]=P.slice(3*i,3*i+3)
   const a=cl((z-81-11*cl((y-1726)/42))/17)
   rgba.push([C[i],C[i],C[i],a*a*(3-2*a)*cl((y-1660)/9)])
 }
 for(let i=0;i<rear.length;i+=3){
   const tri=rear.slice(i,i+3)
   if(tri.some(k=>rgba[k][3]>.001))overlay.push(...tri)
 }
 emit('Blend',joint,raised,overlay,UV,rgba,g.attributes.normal.array)
 // Recessed oral cavity follows the arch behind the lips. This keeps the
 // far side of the head from showing through the small anatomical opening.
 grid('Mouth','Head',30,6,(u,v)=>{
  const x=(u-.5)*62
  return [x,1713+(v-.5)*15,117-.016*x*x-4*(2*v-1)**2]
 })
 for(let s of [-1,1]){
  const p=tf(.0309*s,1.6994,.1325)
  oval('Skin','Head',p.x,p.y,p.z,14.9,14.9,15.2)
  grid('Iris','Head',36,18,(u,v)=>{
   const x=(u-.5)*29,y=(v-.5)*19
   return [p.x+x,p.y+y,p.z+Math.sqrt(Math.max(0,15.6**2-x*x-y*y)),((s<0?481:817)+x*5.45)/1254,(552-y*5.42)/1254]
  })
 }
 mhHair({pos:face.pos,idx:face.idx,tf})
}

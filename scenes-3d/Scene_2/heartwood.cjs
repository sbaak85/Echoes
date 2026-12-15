// Offline, deterministic implicit sculpt. X follows the front silhouette,
// Z points toward the camp camera. All wood is extracted at one isovalue.
// Each knot contains X, height, Z and local cambium radius in world units.
module.exports=function heartwood(){
 const {min,max,hypot,sin,cos,exp,abs,floor,sqrt,PI}=Math
 const TAU=PI*2,step=.0175,N=178,H=224,D=174,S=N*H,L=S*D
 const low=[-1.566,-.681,-1.514],strides=[1,N,S]
 const field=new Float32Array(L).fill(1),stain=new Float32Array(L)
 const sat=x=>Math.min(1,Math.max(0,x))
 function smooth(s){s=sat(s);return s*s*(3-2*s)}
 const mix=(a,b,t)=>a+(b-a)*t
 const blend=(a,b,k)=>Math.min(a,b)-Math.max(0,k-Math.abs(a-b))**2/(4*k)
 const limbs=[]
 function grow(pts,k=.059,twist=0,flute=.051,ovality=1){
  const c=[]
  for(let i=0;i<pts.length-1;i++){
   const a=pts[max(0,i-1)],b=pts[i],d=pts[i+1],e=pts[min(i+2,pts.length-1)]
   const steps=Math.max(4,Math.ceil(Math.hypot(d[0]-b[0],d[1]-b[1],d[2]-b[2])/.058))
   for(let j=0;j<steps;j++){
    let u=j/steps
    c.push(b.map((v,m)=>v+.5*u*((d[m]-a[m])+u*((2*a[m]-5*v+4*d[m]-e[m])+u*(3*(v-d[m])+e[m]-a[m])))))
   }
  }
  c.push(pts.at(-1));limbs.push({c,k,twist,flute,ovality})
 }
// One creeping, plaited strangler fig with lateral roots and a split crown.
 const bole=[[0,-.13,0,.24],[.025,.13,.01,.23],[-.062,.32,.014,.194],[-.14,.62,.07,.153],[-.02,.97,.05,.122],[.04,1.19,-.06,.13],[-.032,1.43,-.075,.173]]
 grow(bole,.067,3,.153)
 for(let i=0;i<7;i++){
  const angle=TAU*i/7+.12, s=i%3===1?-1:1, l=[1.18,.97,1.23,1.34,1.12,1.39,1.13][i]
  function q(d,turn,y,w){let a=angle+s*turn;return [cos(a)*d,y,sin(a)*d,w]}
  const roots=[[-.126+.14*cos(angle-.56),.62,.066+.118*sin(angle-.56),.049],q(.191,-.32,.315,.086),q(.316,.041,.141,.107),q(l*.432,.26,.052,.081),q(l*.635,.143,.052,.052),q(l*.77,-.05,.021,.035),q(l*.91,.063,.005,.024),q(l,.132,-.042,.017)]
  grow(roots,.043,1,.118)
  grow([roots[3].slice(0,3).concat(.05),q(l*.534,.419,.021,.037),q(l*.78,.47,.013,.026),q(l*.94,.425,-.037,.017)],.031,.4,.064)
  let rib=bole.slice(1).map(([x,y,z,d])=>[x+cos(angle+y*4)*d,y,z+sin(angle+y*4)*d,d*.316])
  grow(rib,.024,.51,.11)
 }
 grow([[-.12,.54,.04,.086],[-.28,.731,.095,.077],[-.39,.85,.19,.059],[-.451,.98,.23,.098]],.046,2,.089)
 grow([[-.096,.78,.07,.106],[.154,1.03,.185,.075],[.284,1.14,.164,.072],[.42,1.23,.071,.066]],.041,2,.14)

 // Rasterize an individual swept volume BEFORE blending it. This avoids
 // ringing at spline knots and gives each junction a genuine continuous fillet.
 let tmp=new Float32Array(L).fill(2),fiber=new Float32Array(L),touched=[]
 // Two continuous transverse coordinates approximate grain on the final
 // surface. Interpolating an angle directly would create seams on the back.
 const grainU=new Float32Array(L),grainV=new Float32Array(L)
 const barkU=new Float32Array(L),barkV=new Float32Array(L)
 function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
 function cross([x,y,z],[u,v,w]){return [y*w-z*v,z*u-x*w,x*v-y*u]}
 function norm(a){let n=hypot(...a)||1;return a.map(x=>x/n)}
 for(let {c,k,twist,flute,ovality} of limbs){
  let ax=null,len=0
  for(let i=0;i<c.length-1;i++){
   let a=c[i],b=c[i+1],d=b.map((v,j)=>v-a[j])
   let ll=dot(d,d),l=sqrt(ll)
   if(l<1e-7)continue
   let dir=norm(d.slice(0,3))
   ax=ax?norm(cross(dir,cross(ax,dir))):norm(cross(dir,abs(dir[2])>.85?[1,0,0]:[0,0,1]))
   let az=cross(dir,ax)
   let m=max(a[3],b[3])*(1+flute*1.5)+k+.029
   let start=low.map((v,j)=>max(0,floor((min(a[j],b[j])-m-v)/step)))
   let end=low.map((v,j)=>min([N,H,D][j]-1,Math.ceil((max(a[j],b[j])+m-v)/step)))
   for(let z=start[2];z<=end[2];z++)for(let y=start[1];y<=end[1];y++){
    let Y=y*step+low[1]-a[1],Z=z*step+low[2]-a[2],off=z*S+y*N
    for(let x=start[0];x<=end[0];x++){
     const X=x*step+low[0]-a[0],p=off+x
     let t=sat((d[0]*X+d[1]*Y+d[2]*Z)/ll)
     const u=X-t*d[0],v=(Y-t*d[1])*ovality,w=Z-t*d[2]
     let dis=sqrt(u*u+v*v+w*w),rad=a[3]+t*d[3]
     if(dis-rad>min(tmp[p],k+.026)+.19*rad)continue
     let theta=Math.atan2(u*az[0]+v*az[1]+w*az[2],u*ax[0]+v*ax[1]+w*ax[2])
     let h=len+t*l,f=theta+twist*h*.49+.053*sin(theta*3+h*3.5)
     let rib=.78*sin(5*f)+.32*cos(8*f+h*1.6)+.176*cos(f*13+1.7*sin(f*3))+.138*ridged(f,h)
     let dist=dis-rad*(1+flute*rib)
     if(dist>=tmp[p])continue
     if(tmp[p]===2)touched.push(p)
     tmp[p]=dist
     const angle=theta+.31*twist*h+.064*sin(theta*4+1.6*h)
     grainU[p]=cos(angle)*rad
     grainV[p]=sin(angle)*rad
     fiber[p]=.39*ridged(f,h)+.19*rib
    }
   }
   len+=l
  }
  for(let p of touched){
   let t=sat(.5+.5*(field[p]-tmp[p])/k)
   field[p]=blend(field[p],tmp[p],k)
   stain[p]=mix(stain[p],fiber[p],t)
   barkU[p]=mix(barkU[p],grainU[p],t)
   barkV[p]=mix(barkV[p],grainV[p],t)
   tmp[p]=2
  }
  touched.length=0
 }
 function ridged(f,h){
  let a=f+.046*sin(f*4+h*3.1)+.022*sin(f*6-h*5)
  return sin(a*17+.27*cos(h*4))+sin(33*a+2*h)*.45+.29*sin(a*49+cos(h*5))
 }
 // Cap below soil, smooth the implicit field, and eliminate diagonal sign
 // ambiguities on cell faces before constructing the indexed surface.
 for(let p=0;p<L;p++)field[p]=min(.1,max(field[p],-.153-low[1]-(floor(p/N)%H)*step))
 for(let d of strides){
  tmp.set(field)
  for(let p=d;p<L-d;p++)if(tmp[p]<.0999)field[p]=.6*tmp[p]+.2*(tmp[p-d]+tmp[p+d])
 }
 for(let pass=0;pass<9;pass++){
  let changed=0
  for(let p=S;p<L-S-N-1;p++){
   if(abs(field[p])>.054)continue
   for(let a=0;a<3;a++){
    const b=p+strides[a],c=p+strides[(a+1)%3],d=b+c-p
    if((field[p]<0)===(field[b]<0)||(field[p]<0)===(field[c]<0)||(field[p]<0)!==(field[d]<0))continue
    const [u,v]=field[p]>0?[p,d]:[b,c]
    field[field[u]<field[v]?u:v]=-.0035
    changed++
   }
  }
  if(!changed)break
 }
 // Surface nets. There is only one vertex per boundary cell, shared even
 // where a root divides or climbs up the central twist.
 const cells=new Int32Array(L).fill(-1),P=[],faces=[],tone=[],lines=[]
 const off=[0,1,N,N+1,S,S+1,S+N,S+N+1]
 const edges=[]
 for(let i=0;i<8;i++)for(let a=0;a<3;a++)if(!(i&(1<<a)))edges.push([i,i|(1<<a)])
 for(let z=1;z<D-1;z++)for(let y=1;y<H-1;y++)for(let x=1;x<N-1;x++){
  let p=x+y*N+z*S,v=field[p]
  if(abs(v)>.087)continue
  let A=0,B=0,C=0,W=0,h=0,u=0,vv=0
  for(let [i,j] of edges){
   let a=p+off[i],b=p+off[j],s=field[a],t=field[b]
   if((s<0)===(t<0))continue
   let k=s/(s-t)
   A+=mix(i&1,j&1,k);B+=mix((i>>1)&1,(j>>1)&1,k);C+=mix(i>>2,j>>2,k)
   h+=mix(stain[a],stain[b],k);W++
   u+=mix(barkU[a],barkU[b],k);vv+=mix(barkV[a],barkV[b],k)
  }
  if(!W)continue
  let id=cells[p]=P.length/3
  P.push(x+A/W,y+B/W,z+C/W);tone.push(h/W)
  lines.push(u/W,vv/W)
  for(let a=0;a<3;a++){
   if((v<0)===(field[p+strides[a]]<0))continue
   let u=strides[(a+1)%3],w=strides[(a+2)%3]
   if(v>0)[u,w]=[w,u]
   const b=cells[p-u],c=cells[p-u-w],d=cells[p-w]
   if(min(b,c,d)<0)throw Error('unclosed root surface '+[x,y,z,b,c,d,v])
   faces.push(id,b,c,id,c,d)
  }
 }
 // Tangent relaxation suppresses voxel stair steps, preserving the thin tips.
 const count=P.length/3,lap=new Float32Array(P.length),weight=new Uint8Array(count)
 for(let it=0;it<4;it++){
  lap.fill(0);weight.fill(0)
  for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
   let a=faces[i+j],b=faces[i+(j+1)%3]
   weight[a]++
   for(let m=0;m<3;m++)lap[a*3+m]+=P[b*3+m]
  }
  for(let i=0;i<P.length;i++)P[i]=mix(P[i],lap[i]/weight[floor(i/3)],it%2?.26:.64)
 }
 const parents=Int32Array.from({length:count},(_,i)=>i)
 function find(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i]}return i}
 const adj=new Map()
 for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
  let a=faces[i+j],b=faces[i+(j+1)%3],key=min(a,b)*count+max(a,b)
  parents[find(a)]=find(b);adj.set(key,1+(adj.get(key)||0))
 }
 const islands=new Set(parents.map(find)).size,open=[...adj.values()].filter(k=>k===1).length
 const multiple=[...adj.values()].filter(k=>k>2).length
 console.log('Heartwood:',count,'vertices,',faces.length/3,'triangles,',islands,'component(s),',open,'open edges,',multiple,'nonmanifold edges')
 if(islands!==1||open||multiple)throw Error('trunk continuity failed')
 // Pack to submillimetre precision. Quantized deltas keep the HTML self-contained.
 let positions=new Int16Array(P.length),grain=new Uint8Array(count),index=new Int16Array(faces.length)
 for(let i=0;i<P.length;i++)positions[i]=Math.round((P[i]*step+low[i%3])*8192)
 for(let i=0;i<count;i++)grain[i]=Math.round(255*sat(.52+.47*tone[i]))
 for(let i=0;i<faces.length;i++){
  let delta=faces[i]-(faces[i-1]||0)
  if(abs(delta)>32767)throw Error('index overflow')
  index[i]=delta
 }
 const pack=a=>Buffer.from(a.buffer).toString('base64')
 return {p:pack(positions),g:pack(grain),i:pack(index),bark:pack(Int16Array.from(lines,n=>Math.round(n*32768)))}
}

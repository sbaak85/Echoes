// Deterministic albedo, micro-height, patina and sky maps. No level screenshot projected onto the model.
const sharp=require('sharp'),fs=require('fs')
const {sin,cos,floor,abs,max,min,sqrt,pow,hypot,PI,exp}=Math
const sat=x=>min(1,max(0,x)), smooth=t=>(t=sat(t),t*t*(3-2*t)), lerp=(a,b,q)=>a+(b-a)*q
let seed=33777
const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
let N=1024,H=new Float32Array(N*N)
for(let i=0;i<H.length;i++)H[i]=r()
const at=(x,y)=>H[(x&1023)+((y&1023)<<10)]
function noise(x,y){
 let i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j)
 return lerp(lerp(at(i,j),at(i+1,j),a),lerp(at(i,j+1),at(i+1,j+1),a),b)-.5
}
function fb(x,y,n=5){
 let a=0,b=1
 for(let i=0;i<n;i++){
  a+=b*noise(x,y);let t=x
  x=x*1.67+y*1.18+120;y=y*1.67-t*1.18+33;b*=.57
 }
 return a
}
function rgba(p,i,a,b,c,d=255){p[i]=min(255,max(0,a));p[i+1]=min(255,max(0,b));p[i+2]=min(255,max(0,c));p[i+3]=min(255,max(0,d))}
const img=(bytes,w,h,c=4)=>sharp(bytes,{raw:{width:w,height:h,channels:c}})
const write=(file,buffer,n,m=n,q=95)=>img(buffer,n,m).jpeg({quality:q,chromaSubsampling:'4:4:4'}).toBuffer().then(b=>fs.writeFileSync('assets/'+file+'.jpg',b))
// The trail follows the actual crossing, observation ledge, ramp and cargo area.
// Distances are measured continuously over the island, never in per-tile UVs.
const layout=require('./layout.cjs'),{pitch,renewed}=layout
const prepare=routes=>routes.map(([x,z,X,Z,a,b])=>[x,z,X-x,Z-z,1/((X-x)**2+(Z-z)**2),a,b-a])
let trails,walls,towers,cracks
// Distance to the nearest crack, negative inside it; each one narrows away from the break.
function split(x,z){
 let best=9
 for(const line of cracks)for(let j=0;j<line.length-1;j++){
  const [a,b]=line[j],[c,d]=line[j+1],l=(c-a)**2+(d-b)**2,t=sat(((x-a)*(c-a)+(z-b)*(d-b))/l)
  best=min(best,hypot(x-a-t*(c-a),z-b-t*(d-b))-lerp(.024,.002,(j+t)/(line.length-1)))
 }
 return best
}
function trace(x,z){
 let dst=20
 for(let j=0;j<trails.length;j++){
  let p=trails[j],dx=x-p[0],dz=z-p[1],t=sat((dx*p[2]+dz*p[3])*p[4])
  dx-=p[2]*t;dz-=p[3]*t
  dst=min(dst,sqrt(dx*dx+dz*dz)/(p[5]+p[6]*t))
 }
 return dst
}
async function earth(){
 const n=4096,world=32,far=cracks.length?16:12
 const buf=Buffer.alloc(n*n*4),relief=Buffer.alloc(n*n),veg=Buffer.alloc(n*n)
 let moss=await sharp('assets/materials.png').extract({left:7,top:634,width:610,height:610}).removeAlpha().raw().toBuffer()
 const tile=await sharp('assets/materials.png').extract({left:7,top:7,width:610,height:610}).removeAlpha().raw().toBuffer()
 const occlusion=new Float32Array(n*n)
 for(let [x,z,X,Z,h,w] of [...walls,...towers.map(([x,z,h])=>[x,z,x,z,h,2])]){
  const M=world/n,e=w*.19+.69
  for(let u=max(0,floor((min(x,X)+16-e)/M));u<min(n,(max(x,X)+16+e)/M);u++)
   for(let v=max(0,floor((min(z,Z)+16-e)/M));v<min(n,(max(z,Z)+16+e)/M);v++){
    let d=hypot(max(0,min(x,X)+16-u*M,u*M-max(x,X)-16),max(0,min(z,Z)+16-v*M,v*M-max(z,Z)-16))
    occlusion[u+v*n]=max(occlusion[u+v*n],smooth((e-d)/.91)*min(.85,.5+h*.063))
   }
 }
 let stats=[0,0,0],sum=[0,0,0]
 const sample=x=>abs(floor((x+61000)%1218)-609)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i*world/n-16,z=j*world/n-16,idx=i+j*n
  if(x<-10||z>far||x>14)continue
  const cat=fb(.24*x+31,z*.24,5),wet=fb(.54*x-84,z*.54,6)
  const f=fb(x*1.43+13,z*1.51+6,5),b=fb(x*6,z*6,4),g=fb(29*x,29*z,3)
  const m=3*(sample(i*1.54+cat*61+f*10)+610*sample(j*1.71+wet*56+g*3))
  const fiber=(moss[m+1]-85)*.68+(moss[m]-61)*.24
  const fine=(r()-.5)*24+g*21+fiber*.21
  const d=trace(x+.29*wet+.095*b,z+.31*cat+.15*f)
  const edge=1-d*.96+cat*.35+f*.48+wet*.33+b*.31+fiber*.0032+g*.132
  const track=smooth(edge+.41)
  const c=smooth((edge+.24)*1.18)
  const hue=sat(.43+.54*cat-.36*wet+.33*f+.27*b)
  let turf=66+57*hue+fine+fiber*.35+15*b+16*wet
  let earth=116+track*40+f*25+b*25+cat*21+wet*15+fine*.77
  let red=lerp(turf-13+23*hue,earth,c),green=lerp(turf+9-3*hue,earth*.812-2*wet,c)
  let blue=lerp(26+turf*.22+7*wet-13*hue,earth*.632-2+7*f,c)

  // Large individual stones disappear under one continuous layer of dust.
  const X=(x+.013*f+.006*b+.006*g)/pitch,Z=(z+.018*f+.005*b-.007*g)/pitch
  let ix=floor(X),iz=floor(Z),u=abs(X-ix-.5),v=abs(Z-iz-.5),rnd=at(ix,iz)
  const joint=pitch*min(.5-u,.5-v,.677-.7071*(u+v))+.006*g+.008*b
  let band=sat(.5+(x+z)/23)
  const depth=band*.565+.3*rnd+.34*cat+.35*f+.27*wet+.21*b+.166*g-.45
  const cover=smooth(depth*2.55+.32)*smooth(edge+.52)
  const k=3*(sample(x*172+ix*115)+610*sample(z*172+iz*48))
  const lip=smooth((joint-.002)/.014)*(1-smooth((joint-.022)/.022)),crack=1-smooth((joint+.0001)/.018)
  const tint=.76+.26*rnd+.05*wet,drift=lip*38-crack*72+fine*.38+9*f
  red=lerp(red,27+tile[k]*tint*.87+drift,cover)
  green=lerp(green,29+tile[k+1]*tint*.89+drift,cover)
  blue=lerp(blue,36+tile[k+2]*tint*.93+drift,cover)
  if(cracks.length&&x>2&&z<-5){
   const gash=split(x+.17*f+.07*b+.016*g,z+.15*wet+.09*fb(x*5+7,z*5,4)-.016*g)+.013*g+.011*b,k=1-smooth(gash/.016),chip=smooth((.055-gash)/.055)*(1-k)
   red=lerp(red+chip*17,15,k);green=lerp(green+chip*15,15,k);blue=lerp(blue+chip*12,21,k)
  }
  const shadow=1-occlusion[idx]
  red*=shadow;green*=shadow;blue*=shadow
  if(d<.64&&abs(x)<11){let zone=min(2,floor(band*3));stats[zone]+=cover;sum[zone]++}
  const fringe=smooth(.5-abs(edge+.04)*1.72)
  let grit=(.48-sat(b+g*.64+.33))*fringe*57
  rgba(buf,idx*4,red-grit,green-grit,blue-.57*grit)
  relief[idx]=min(253,max(1,lerp(136+g*22+f*22+wet*15+b*27-33*c+fiber*(.48-.37*c)-grit,156+tile[k]*.12+g*18+fine*.27-90*crack+9*lip,cover)))
  veg[idx]=floor(255*(1-c))
 }
 // The same microfeatures emboss the relief map and the albedo.
 function dab(x,y,len,w,ang,col,alpha,depth){
  let s=sin(ang),c=cos(ang),R=Math.ceil(len+w)
  for(let u=-R;u<=R;u++)for(let v=-R;v<=R;v++){
   let t=(u*c+v*s)/len,k=(v*c-u*s)/w,h=t*t+k*k
   if(h>1)continue
   let a=(x+u)+(y+v)*n,l=alpha*sat((1-h)*4),shade=depth*(.6*h+.52*k-.23*t)
   for(let j=0;j<3;j++)buf[a*4+j]=lerp(buf[a*4+j],min(255,max(0,col[j]-shade)),l)
   relief[a]=min(255,max(0,relief[a]+l*depth*(1-h)))
  }
 }
 for(let t=0;t<112000;t++){
  let x=floor(r()*(n-64))+32,y=floor(r()*(n-64))+32,p=x+y*n
  let angle=fb(x*.004,y*.004,3)*3+.43
  if(veg[p]>170){
   let pale=r()*49+28
   for(let j=0;j<8;j++){
    let u=x+floor(r()*11),v=y+floor(r()*11),a=(u+v*n)*4,len=2+r()*5,q=r()<.5?-32:pale*.81
    let color=[buf[a]+q*1.18,buf[a+1]+q,buf[a+2]+q*.31]
    dab(u,v,len,r()*.96+.57,angle+r()*1.62,color,.73,19)
   }
  }else if(r()<.23){
   let len=1+pow(r(),4)*4.3,k=83+r()*127,w=len*(.45+r()*.46)
   dab(x+1,y+1,len+1,w+1,angle,[52,32,24],.39,0)
   dab(x,y,len,w,angle,[k,k*.843,k*.69],.88,42)
  }
 }
 console.log("Road exposure",stats.map((v,i)=>v/sum[i]))
 return {n,world,buf,relief}
}
// Paint the ground as first laid out, then once more with the two renewed ends, and keep the
// second painting only inside their windows. The rest stays exactly as it was.
async function main(){
 const start=seed
 ;({trails:trails,walls,towers}=layout);trails=prepare(trails);cracks=[]
 const old=await earth()
 seed=start
 const gone=a=>renewed.cut.some(c=>c.every((v,i)=>v===a[i]))
 const [x1,z1,x2,z2]=renewed.east[0]
 trails=prepare([...layout.trails.filter(t=>!gone(t)),...renewed.trails])
 // The parapet on the broken arm stops where the ground does.
 walls=[...layout.walls.map(w=>w[0]>x1&&w[0]<x2&&w[3]<z2&&w[3]>z1?[w[0],w[1],w[2],z2-.35,...w.slice(4)]:w),...renewed.walls]
 towers=[...layout.towers,...renewed.towers];cracks=renewed.cracks
 const now=await earth(),{n,world}=old
 for(const [a,b,c,d] of renewed.windows)for(let v=max(0,floor((b+16)*n/world));v<min(n,(d+16)*n/world);v++)for(let u=max(0,floor((a+16)*n/world));u<(c+16)*n/world;u++){
  const x=u*world/n-16,z=v*world/n-16,k=smooth(min(x-a,c-x,z-b,d>=16?9:d-z)/renewed.soft),i=u+v*n
  for(let j=0;j<4;j++)old.buf[i*4+j]=lerp(old.buf[i*4+j],now.buf[i*4+j],k)
  old.relief[i]=lerp(old.relief[i],now.relief[i],k)
 }
 await Promise.all([write('meadow',old.buf,n,n,91),img(old.relief,n,n,1).jpeg({quality:88}).toBuffer().then(b=>fs.writeFileSync('assets/ground-relief.jpg',b))])
}
main().catch(e=>{console.error(e);process.exitCode=1})
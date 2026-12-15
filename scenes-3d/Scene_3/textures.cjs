// Deterministic albedo, micro-height, patina and sky maps. No level screenshot projected onto the model.
const sharp=require('../../node_modules/.pnpm/sharp@0.34.5/node_modules/sharp')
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
const write=(file,buffer,n,m=n,q=95)=>img(buffer,n,m).jpeg({quality:q,chromaSubsampling:'4:4:4'}).toFile('assets/'+file+'.jpg')
// The trail follows the actual crossing, observation ledge, ramp and cargo area.
// Distances are measured continuously over the island, never in per-tile UVs.
const trails=[
 [2.68,17,2.81,6.61,.97,1.06],[2.81,6.61,2.61,3.85,1.01,1.32],
 [2.61,3.85,1.6,1.52,1.32,.94],[1.6,1.52,1.45,-2.34,.98,1.63],
 [2.61,3.85,5.35,4.12,1.25,.72],[5.35,4.12,11.8,4.22,.72,.86],
 [1.51,-2.3,1.28,-6.64,1.13,.65],[1.51,-2.3,.31,-4.95,1.16,1.08],
 [1.45,-2.34,-2.16,-.81,1.12,.91],[-2.16,-.81,-5.42,-2.01,.91,.39],
 [1.53,1.33,-2.16,-.81,.85,.9],[-2.16,-.81,-3.93,2.9,.71,.46],
 [1.53,1.33,-.08,4.13,.67,.52],[-.08,4.13,-3.93,2.9,.52,.46],
 [1.52,-2.37,5.89,-2.16,.65,.43],[4.57,-2.29,4.58,1.56,.41,.47],
 [4.5,1.56,2.79,3.66,.39,.84]
].map(([x,z,X,Z,a,b])=>[x,z,X-x,Z-z,1/((X-x)**2+(Z-z)**2),a,b-a])
// A soft worn loop skirts the fruit tree, leaving a grassy margin at the drop.
const westTracks=[
 [-3.93,2.9,-5.56,4.27,.46,.72],[-5.56,4.27,-7.76,4.72,.72,.89],
 [-7.76,4.72,-8.98,2.74,.89,1.06],[-8.98,2.74,-8.78,.39,1.06,.78],
 [-8.78,.39,-7.82,-1.07,.78,.53],[-7.82,-1.07,-5.42,-2.01,.53,.39],
 [-5.56,4.27,-5.26,6.42,.72,1.06],[-5.26,6.42,-4.05,6.98,1.06,.7],
 [-5.26,6.42,-7.76,4.72,1.06,.89]
].map(([x,z,X,Z,a,b])=>[x,z,X-x,Z-z,1/((X-x)**2+(Z-z)**2),a,b-a])
function trace(x,z,paths=trails){
 let dst=20
 for(let j=0;j<paths.length;j++){
  let p=paths[j],dx=x-p[0],dz=z-p[1],t=sat((dx*p[2]+dz*p[3])*p[4])
  dx-=p[2]*t;dz-=p[3]*t
  dst=min(dst,sqrt(dx*dx+dz*dz)/(p[5]+p[6]*t))
 }
 return dst
}
async function earth(){
 const n=3584,world=32
 const buf=Buffer.alloc(n*n*4),relief=Buffer.alloc(n*n),veg=Buffer.alloc(n*n),westSoil=Buffer.alloc(n*n)
 let moss=await sharp('assets/materials.png').extract({left:7,top:634,width:610,height:610}).removeAlpha().raw().toBuffer()
 const sample=x=>abs(floor((x+61000)%1218)-609)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i*world/n-16,z=j*world/n-16,idx=i+j*n
  const cat=fb(.24*x+31,z*.24,5),wet=fb(.54*x-84,z*.54,6)
  const f=fb(x*1.43+13,z*1.51+6,5),b=fb(x*6,z*6,4),g=fb(29*x,29*z,3)
  const m=3*(sample(i*1.54+cat*61+f*10)+610*sample(j*1.71+wet*56+g*3))
  const fiber=(moss[m+1]-85)*.68+(moss[m]-61)*.24
  const fine=(r()-.5)*24+g*21+fiber*.21
  const u=x+.29*wet+.095*b,v=z+.31*cat+.15*f
  const original=trace(u,v)
  // A swept elbow from the cargo spur to the north stairs of Scene 6.
  // Retain the original ground scatter stream beyond the new trail.
  let d=original
  if(u < -3 && v > -3.1)d=min(d,trace(u,v,westTracks))
  if(x>10&&z>1.8){
   const bend=u>12.53&&v<5.32?abs(hypot(u-12.53,v-5.32)-1.1):Infinity
   d=min(d,bend/.94,hypot(u-max(11.8,min(12.53,u)),v-4.22)/.91,
         hypot(u-13.63,v-max(5.32,min(9.84,v)))/1.03)
  }
  const edgeAt=dist=>1-dist*.96+cat*.35+f*.48+wet*.33+b*.31+fiber*.0032+g*.132
  const edge=edgeAt(d)
  const track=smooth(edge+.41)
  const c=smooth((edge+.33)*1.21)
  const hue=sat(.43+.54*cat-.36*wet+.33*f+.27*b)
  let turf=66+57*hue+fine+fiber*.35+15*b+16*wet
  let earth=116+track*40+f*25+b*25+cat*21+wet*15+fine*.77
  let red=lerp(turf-13+23*hue,earth,c),green=lerp(turf+9-3*hue,earth*.812-2*wet,c)
  let blue=lerp(26+turf*.22+7*wet-13*hue,earth*.632-2+7*f,c)
  const fringe=smooth(.5-abs(edge+.04)*1.72)
  let grit=(.48-sat(b+g*.64+.33))*fringe*57
  rgba(buf,idx*4,red-grit,green-grit,blue-.57*grit)
  relief[idx]=min(253,max(1,136+g*22+f*22+wet*15+b*27-33*c+fiber*(.48-.37*c)-grit))
  if(x<0&&d<original)westSoil[idx]=floor(c*255)
  veg[idx]=floor(255*(1-(d===original?c:smooth((edgeAt(original)+.33)*1.21))))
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
   // Keep the scatter sequence outside this clearing. Fade straw into
   // compressed earth and let a few small pebbles show through instead.
   const soil=westSoil[p]/255
   let pale=r()*49+28
   if(soil>.6&&pale<41){
    let k=90+3*(pale-28),len=1.4+2.3*abs(sin(p))
    dab(x+1,y+1,len+1,len*.75+1,angle,[52,32,24],.39,0)
    dab(x,y,len,len*.75,angle,[k,k*.843,k*.69],.88,42)
   }
   for(let j=0;j<8;j++){
    let u=x+floor(r()*11),v=y+floor(r()*11),a=(u+v*n)*4,len=2+r()*5,q=r()<.5?-32:pale*.81
    let color=[buf[a]+q*1.18,buf[a+1]+q,buf[a+2]+q*.31]
    dab(u,v,len,r()*.96+.57,angle+r()*1.62,color,.73*(1-soil),19*(1-soil))
   }
  }else if(r()<.23){
   let len=1+pow(r(),4)*4.3,k=83+r()*127,w=len*(.45+r()*.46)
   dab(x+1,y+1,len+1,w+1,angle,[52,32,24],.39,0)
   dab(x,y,len,w,angle,[k,k*.843,k*.69],.88,42)
  }
 }
 await Promise.all([write('meadow',buf,n,n,91),img(relief,n,n,1).jpeg({quality:88}).toFile('assets/ground-relief.jpg')])
}
async function metal(){
 const n=1024,buf=Buffer.alloc(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let v=fb(i*.01,j*.014),d=fb(i*.18,j*.21,3)
  let streak=fb(i*.19,j*.007,3)
  const corrosion=smooth((v+d*.67+streak*.52-.59)*11)
  const g=225+v*31+d*31+streak*22+(r()-.5)*17
  rgba(buf,(j*n+i)*4,g-35*corrosion,g-66*corrosion,g-86*corrosion)
 }
 for(let i=0;i<16000;i++){
  const x=floor(r()*n),y=floor(r()*n),l=r()**4*20+1,ang=6.28*r(),shade=r()*64
  for(let k=0;k<l;k++){
   let p=((floor(y+cos(ang)*k)&1023)*n+(floor(x+sin(ang)*k)&1023))*4
   for(let c=0;c<3;c++)buf[p+c]=max(0,buf[p+c]-shade)
  }
 }
 await write('ceramic',buf,n)
}
async function skies(){
 const w=2560,h=1800,buf=Buffer.alloc(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let x=i/h,y=j/h
  const f=fb(x*4+36,y*5.6,6),b=fb(x*10+.67*f,y*14+f*.3,7),d=fb(x*25+b*.67,y*31+.95*f,4)
  let density=sat(.46+.42*b+.46*f+.26*d)
  let band=.5+.5*cos(f*2+b+6*x-3.7*y)
  let brightness=(.08+density**1.64*.82+band*.29)*(.58+.57*smooth(y*1.87))
  let k=pow(brightness,.81),q=(r()-.5)*3
  rgba(buf,4*(i+w*j),2+7*k+q,13+101*k+q,32+207*k+q)
 }
 for(let i=0;i<1900;i++){
  let x=floor(r()*w),y=floor(r()*h*.6),b=pow(r(),5)*139+14
  for(let t=0;t<3;t++)buf[(x+w*y)*4+t]=min(255,buf[(x+w*y)*4+t]+b)
 }
 await write('stratus',buf,w,h)
}
Promise.all([metal(),skies(),earth()]).then(()=>console.log('texture bake OK'))



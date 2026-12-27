// Paints the soil over the entrance paving: node entrance-soil.cjs (needs sharp).
// Same recipe as Scene_6/textures.cjs (noise, trail edge, turf, earth, pebbles), laid out for this lane.
// Out: assets/entrance-soil.jpg = colour. assets/entrance-relief.jpg = R height, G how much soil covers the stone.
const sharp=require('sharp')
const {sin,cos,floor,abs,max,min,sqrt,pow}=Math
const sat=x=>min(1,max(0,x)),smooth=t=>(t=sat(t),t*t*(3-2*t)),lerp=(a,b,q)=>a+(b-a)*q
// World window [x0,x1] x [z0,z1] and pixels per metre. approach.js uses the same window.
const X0=-6.6,X1=2.6,Z0=-17.4,Z1=-2.6,D=175,W=Math.round((X1-X0)*D),L=Math.round((Z1-Z0)*D)
let seed=33777
const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const H=Float32Array.from({length:1024*1024},r),at=(x,y)=>H[(x&1023)+((y&1023)<<10)]
function noise(x,y){const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);return lerp(lerp(at(i,j),at(i+1,j),a),lerp(at(i,j+1),at(i+1,j+1),a),b)-.5}
function fb(x,y,n=5){let a=0,b=1;for(let i=0;i<n;i++){a+=b*noise(x,y);const t=x;x=x*1.67+y*1.18+120;y=y*1.67-t*1.18+33;b*=.57}return a}
;(async()=>{
 const moss=await sharp('assets/materials.png').extract({left:7,top:634,width:610,height:610}).removeAlpha().raw().toBuffer()
 const sample=x=>abs(floor((x+61000)%1218)-609)
 const buf=Buffer.alloc(W*L*3),map=Buffer.alloc(W*L*3),veg=new Float32Array(W*L)
 for(let j=0;j<L;j++)for(let i=0;i<W;i++){
  const x=X0+i/D,z=Z0+j/D,q=i+j*W
  const cat=fb(.24*x+31,z*.24,5),wet=fb(.54*x-84,z*.54,6)
  const f=fb(x*1.43+13,z*1.51+6,5),b=fb(x*6,z*6,4),g=fb(29*x,29*z,3)
  const m=3*(sample(i*.8+cat*61+f*10)+610*sample(j*.89+wet*56+g*3))
  const fiber=(moss[m+1]-85)*.68+(moss[m]-61)*.24,fine=(r()-.5)*24+g*21+fiber*.21
  // The lane narrows from the landing to the old causeway.
  const lane=lerp(1.3,.98,smooth((z+11.2)/2.9))
  // It swings right to the way out at the back, with a short spur between the two right-hand beds.
  const bend=smooth((-12-z)/5),spur=Math.hypot(max(0,-.8-x,x-1.6),z+14.75+.15*f)/.52
  const d=min(abs(x+1.9-1.1*bend+.2*wet+.095*b+.1*f)/(lane-.2*bend),spur+.12*b)
  const edge=1-d*.96+cat*.35+f*.48+wet*.33+b*.31+fiber*.0032+g*.132
  const c=smooth((edge+.24)*1.18),track=smooth(edge+.41)
  const hue=sat(.43+.54*cat-.36*wet+.33*f+.27*b)
  const turf=66+57*hue+fine+fiber*.35+15*b+16*wet,earth=116+track*40+f*25+b*25+cat*21+wet*15+fine*.77
  let R=lerp(turf-13+23*hue,earth,c),G=lerp(turf+9-3*hue,earth*.812-2*wet,c),B=lerp(26+turf*.22+7*wet-13*hue,earth*.632-2+7*f,c)
  const grit=(.48-sat(b+g*.64+.33))*smooth(.5-abs(edge+.04)*1.72)*57
  R-=grit;G-=grit;B-=.57*grit
  // Which flagstone lies below: the causeway's own grid, continued under the landing.
  const px=(x+.013*f+.006*b+2)/.97,pz=(z+.018*f+.005*b+8.77)/(z>-8.77?6.84/7:.94)
  const ix=floor(px),iz=floor(pz),joint=.95*min(.5-abs(px-ix-.5),.5-abs(pz-iz-.5)),rnd=at(ix+300,iz+500)
  // Soil thins out towards the stairs, stone by stone. Turf holds on longest.
  const band=sat((z+11.6)/7.9)
  const depth=band*.95+.72*(rnd-.5)+.34*cat+.35*f+.27*wet+.21*b+.166*g-.25
  const bare=smooth(depth*2.55+.32)*lerp(smooth(edge+.6),1,smooth((band-.55)/.4))
  // Exposed stone keeps a pale mineral dust, dark seams and worn lips, as in Scene 6.
  const fade=1-smooth((band-.35)/.55),crack=1-smooth((joint-.006)/.016),lip=smooth((joint-.014)/.014)*(1-smooth((joint-.036)/.024))
  const film=fade*max(.36+.3*b+.12*f,.86*crack,.5*lip),shown=smooth((bare-.35)/.4)
  const stone=126+46*b+30*f+fine*.8+34*lip-88*crack
  R=lerp(R,stone*1.02,shown);G=lerp(G,stone*.985,shown);B=lerp(B,stone*.96,shown)
  let cover=max(1-bare,sat(film))
  cover*=1-smooth((z+4.3+.9*f+.5*b)/1)
  if(z>-8.77)cover*=smooth((.965-abs(x+2)+.13*b+.07*g)/.07)
  // The thin rim of the soil is damp and a little darker.
  const rim=1-.22*smooth(1-abs(bare-.4)*2.8)
  veg[q]=(1-c)*cover
  buf[q*3]=min(255,max(0,R*rim));buf[q*3+1]=min(255,max(0,G*rim));buf[q*3+2]=min(255,max(0,B*rim))
  map[q*3]=min(253,max(1,136+g*22+f*22+wet*15+b*27-33*c+fiber*(.48-.37*c)-grit-70*(1-cover)))
  map[q*3+1]=255*cover;map[q*3+2]=map[q*3+1]
 }
 function dab(x,y,len,w,ang,col,alpha,depth){
  const s=sin(ang),c=cos(ang),R=Math.ceil(len+w)
  for(let u=-R;u<=R;u++)for(let v=-R;v<=R;v++){
   const t=(u*c+v*s)/len,k=(v*c-u*s)/w,h=t*t+k*k;if(h>1)continue
   const X=x+u,Y=y+v;if(X<0||Y<0||X>=W||Y>=L)continue
   const a=(X+Y*W)*3,l=alpha*sat((1-h)*4),shade=depth*(.6*h+.52*k-.23*t)
   for(let j=0;j<3;j++)buf[a+j]=lerp(buf[a+j],min(255,max(0,col[j]-shade)),l)
   map[a]=min(255,max(0,map[a]+l*depth*(1-h)));map[a+1]=map[a+2]=max(map[a+1],255*l)
  }
 }
 const K=D/128,count=112000*(X1-X0)*(Z1-Z0)/1024
 for(let t=0;t<count;t++){
  const x=floor(r()*(W-40))+20,y=floor(r()*(L-40))+20,p=x+y*W,angle=fb(x*.004/K,y*.004/K,3)*3+.43
  if(veg[p]>.6){
   const pale=r()*49+28
   for(let j=0;j<8;j++){
    const u=x+floor(r()*11*K),v=y+floor(r()*11*K);if(u>=W||v>=L)continue
    const a=(u+v*W)*3,len=(2+r()*5)*K,q=r()<.5?-32:pale*.81
    if(map[a+1]<110)continue
    dab(u,v,len,(r()*.96+.57)*K,angle+r()*1.62,[buf[a]+q*1.18,buf[a+1]+q,buf[a+2]+q*.31],.73,19)
   }
  }else if(map[p*3+1]>150&&r()<.23){
   const len=(1+pow(r(),4)*4.3)*K,k=83+r()*127,w=len*(.45+r()*.46)
   dab(x+1,y+1,len+1,w+1,angle,[52,32,24],.39,0);dab(x,y,len,w,angle,[k,k*.843,k*.69],.88,42)
  }
 }
 const save=(b,f,q)=>sharp(b,{raw:{width:W,height:L,channels:3}}).jpeg({quality:q,chromaSubsampling:'4:4:4'}).toFile('assets/'+f)
 await Promise.all([save(buf,'entrance-soil.jpg',91),save(map,'entrance-relief.jpg',92)])
 console.log('entrance soil',W,L)
})().catch(e=>{console.error(e);process.exitCode=1})

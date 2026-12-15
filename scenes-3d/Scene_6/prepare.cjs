const fs=require('fs'),get=f=>fs.readFileSync(f,'utf8'),put=(f,s)=>fs.writeFileSync(f,s)
let earth=get('../Scene_3/textures.cjs').split('async function metal')[0].replace(/const sharp=.*/,"const sharp=require('sharp')").replace(/const trails=\[[\s\S]*?\]\.map/,"const {trails:routes,pitch,walls,towers}=require('./layout.cjs')\nconst trails=routes.map")
earth=earth.replace('const n=3584','const n=4096').replace(' const sample=',` const tile=await sharp('assets/materials.png').extract({left:7,top:7,width:610,height:610}).removeAlpha().raw().toBuffer()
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
 const sample=`).replace('  const cat=', '  if(x<-10||z>12||x>14)continue\n  const cat=').replace('  const fringe=',`
  // Large individual stones disappear under one continuous layer of dust.
  const X=(x+.013*f+.006*b+.006*g)/pitch,Z=(z+.018*f+.005*b-.007*g)/pitch
  let ix=floor(X),iz=floor(Z),u=abs(X-ix-.5),v=abs(Z-iz-.5),rnd=at(ix,iz)
  const joint=pitch*min(.5-u,.5-v,.677-.7071*(u+v))+.006*g+.008*b
  let band=sat(.5+(x+z)/23)
  const depth=band*.73+.3*rnd+.34*cat+.35*f+.27*wet+.21*b+.166*g-.45
  const cover=smooth(depth*2.4+.28)*smooth(edge+.52)
  const k=3*(sample(x*172+ix*115)+610*sample(z*172+iz*48))
  const lip=smooth((joint-.002)/.014)*(1-smooth((joint-.022)/.022)),crack=1-smooth((joint+.0001)/.018)
  const tint=.76+.26*rnd+.05*wet,drift=lip*38-crack*72+fine*.38+9*f
  red=lerp(red,27+tile[k]*tint*.87+drift,cover)
  green=lerp(green,29+tile[k+1]*tint*.89+drift,cover)
  blue=lerp(blue,36+tile[k+2]*tint*.93+drift,cover)
  const shadow=1-occlusion[idx]
  red*=shadow;green*=shadow;blue*=shadow
  if(d<.64&&abs(x)<11){let zone=min(2,floor(band*3));stats[zone]+=cover;sum[zone]++}
  const fringe=`).replace('136+g*22+f*22+wet*15+b*27-33*c+fiber*(.48-.37*c)-grit','lerp(136+g*22+f*22+wet*15+b*27-33*c+fiber*(.48-.37*c)-grit,156+tile[k]*.12+g*18+fine*.27-90*crack+9*lip,cover)').replace(' await Promise.all',' console.log("Road exposure",stats.map((v,i)=>v/sum[i]))\n await Promise.all')
put('textures.cjs',earth+'\nearth().catch(e=>{console.error(e);process.exitCode=1})')

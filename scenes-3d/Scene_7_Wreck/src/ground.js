// Ground relief, generated at load as two seamless tiles. RGB is a tone around .5, alpha is height.
// Sand: wind ripples, grains and shell grit. Waste: dried, cracked crust with dust in the seams.
const SAND=5.6,WASTE=6.4
function groundTile(N,draw){
 const data=new Uint8Array(N*N*4)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const [cr,cg,cb,h]=draw(i/N,j/N),k=4*(i+j*N)
  data[k]=255*clamp(cr);data[k+1]=255*clamp(cg);data[k+2]=255*clamp(cb);data[k+3]=255*clamp(h)
 }
 const t=new T.DataTexture(data,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t
}
const cellRnd=(i,j,n,k)=>{const v=sin(((i%n+n)%n)*127.1+((j%n+n)%n)*311.7+k*74.7+n*3.1)*43758.5453;return v-floor(v)}
function soft2(u,v,n,k=0){// periodic value noise, n cells across the tile
 const x=u*n,y=v*n,i=floor(x),j=floor(y),a=x-i,b=y-j,p=a*a*(3-2*a),q=b*b*(3-2*b),g=(c,d)=>cellRnd(i+c,j+d,n,k)
 return (g(0,0)*(1-p)+g(1,0)*p)*(1-q)+(g(0,1)*(1-p)+g(1,1)*p)*q
}
const cloudy=(u,v,n,k)=>soft2(u,v,n,k)*.55+soft2(u,v,n*2,k+1)*.29+soft2(u,v,n*4,k+2)*.16
function plates(u,v,n,k){// distance to the nearest seam between irregular plates, and the plate's own number
 const x=u*n,y=v*n,i=floor(x),j=floor(y);let a=9,b=9,ax=0,ay=0,bx=0,by=0,id=0
 for(let d=-2;d<=2;d++)for(let c=-2;c<=2;c++){
  const px=i+c+.5+(cellRnd(i+c,j+d,n,k)-.5)*.86-x,py=j+d+.5+(cellRnd(i+c,j+d,n,k+1)-.5)*.86-y,q=px*px+py*py
  if(q<a){b=a;bx=ax;by=ay;a=q;ax=px;ay=py;id=cellRnd(i+c,j+d,n,k+2)}else if(q<b){b=q;bx=px;by=py}
 }
 const l=hypot(bx-ax,by-ay)||1;return [((ax+bx)*(bx-ax)+(ay+by)*(by-ay))/(2*l)/n,id,ax/n,ay/n]
}
function stones(u,v,n,k,odds,size){// half-buried grit: height above the ground and a tone
 const x=u*n,y=v*n,i=floor(x),j=floor(y);let h=0,tone=0
 for(let d=-1;d<=1;d++)for(let c=-1;c<=1;c++){
  if(cellRnd(i+c,j+d,n,k)>odds)continue
  const R=size*(.45+.55*cellRnd(i+c,j+d,n,k+1)),a=cellRnd(i+c,j+d,n,k+2)*6.28
  const dx=x-(i+c+.2+.6*cellRnd(i+c,j+d,n,k+3)),dy=y-(j+d+.2+.6*cellRnd(i+c,j+d,n,k+4))
  const e=((dx*cos(a)+dy*sin(a))/R)**2+((dy*cos(a)-dx*sin(a))/(R*.68))**2
  if(e<1){const q=sqrt(1-e);if(q>h){h=q;tone=cellRnd(i+c,j+d,n,k+5)}}
 }
 return [h,tone]
}
const sandTile=groundTile(1024,(u,v)=>{
 const warp=(cloudy(u,v,3,11)-.5)*2.6+(cloudy(u,v,9,17)-.5)*.7,f=(u*4+v*19+warp)%1,p=f<0?f+1:f
 // Ripples rise slowly on the windward side and drop on the lee; they fade in and out.
 const crest=p<.68?p/.68:(1-p)/.32,strength=clamp((cloudy(u,v,4,23)-.22)*2.8),wave=crest*crest*(3-2*crest)
 const grain=soft2(u,v,256,31)*.6+cellRnd(floor(u*512),floor(v*512),512,33)*.4,lump=cloudy(u,v,14,37)
 const [s,t]=stones(u,v,40,41,.17,.24),[g,gt]=stones(u,v,110,47,.2,.3)
 let k=.5+.25*(wave-.5)*strength+.15*(grain-.5)+.16*(lump-.5),h=.25+.34*wave*strength+.12*lump+.06*grain
 let c=[k,k*.99,k*.965]
 if(g){h+=.07*g;const w=.3+.5*gt;c=[w,w*.95,w*.88]}
 if(s){h+=.24*s;const w=(t>.62?.74:.36)+.16*(s-.5);c=[w,w*.94,w*.88]}
 return [...c,h]
})
const wasteTile=groundTile(1024,(u,v)=>{
 const wu=u+(cloudy(u,v,8,3)-.5)*.045,wv=v+(cloudy(u,v,8,7)-.5)*.045
 const [d,id,ax,ay]=plates(wu,wv,8,51),[e,id2]=plates(wu,wv,21,61)
 // Wide seams between the big plates, hair cracks inside some of them; dust drowns both in places.
 const drowned=clamp((cloudy(u,v,5,71)-.46)*4.5),broken=id>.4?1:.25
 const seam=clamp(1-d/(.0058+.005*id2)),hair=clamp(1-e/.0032)*broken,lip=clamp(1-d/.02)
 const grain=soft2(u,v,200,81)*.55+cellRnd(floor(u*512),floor(v*512),512,83)*.45,lump=cloudy(u,v,18,87),stain=cloudy(u,v,6,91)
 const [s,t]=stones(u,v,34,101,.24,.27),[g,gt]=stones(u,v,96,107,.3,.32)
 const crack=max(seam,hair*.62)*(1-.88*drowned)
 let k=.52+.24*(id-.5)*(1-drowned)+.17*(id2-.5)*broken*(1-drowned)+.17*(grain-.5)+.2*(lump-.5)-.12*lip*(1-drowned)
 k+=.07*drowned;k*=1-.8*crack
 let h=.44+(.16*(id-.5)+3.2*(ax*(id-.5)+ay*(id2-.5))*.5+.05*(id2-.5)*broken)*(1-drowned)+.1*(lump-.5)+.06*(grain-.5)-.34*crack+.05*lip*(1-drowned)+.03*drowned
 const warm=.03*(stain-.5);let c=[k*(1+warm*2),k*(.985+warm*.6),k*(1.015-warm*2)]
 if(g){h+=.09*g;const w=.28+.42*gt+.12*(g-.5);c=[w,w*.95,w*1.03]}
 if(s){h+=.28*s;const w=.3+.36*t+.2*(s-.5);c=[w,w*.95,w*1.02]}
 return [...c,h]
})
const groundUniforms={sandTile:{value:sandTile},wasteTile:{value:wasteTile}}
const groundCode=`
 uniform sampler2D sandTile,wasteTile;
 float dryness(vec3 p){return smoothstep(-.9,-1.9,p.y+.25*(texture2D(haze,p.xz*.11).r-.5)+.055*(p.x+6.)*step(-1.6,p.y));}
 float wetness(vec3 p){
  float d=p.z-(-21.6+.5*sin(p.x*.55+1.)+.3*sin(p.x*1.32));
  return 1.-smoothstep(.25,1.35,d+.7*(texture2D(haze,p.xz*.09).r-.5));
 }
 // A second, turned sample is mixed in by large patches, so the tiles never line up.
 vec4 groundAt(vec2 q,float dry){
  float m=smoothstep(.485,.515,texture2D(haze,q*.037+.21).r+.03*(texture2D(haze,q*.6).r-.5));
  mat2 turn=mat2(.81,.59,-.59,.81);
  vec4 a=mix(texture2D(sandTile,q/${SAND.toFixed(1)}),texture2D(sandTile,q/${SAND.toFixed(1)}*1.13+.37),m);
  vec4 b=mix(texture2D(wasteTile,q/${WASTE.toFixed(1)}),texture2D(wasteTile,turn*q/${WASTE.toFixed(1)}*1.1+.53),m);
  return mix(a,b,dry);
 }`

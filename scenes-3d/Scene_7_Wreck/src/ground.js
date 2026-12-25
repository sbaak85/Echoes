// Ground relief: two seamless tiles, each kept as two pictures in assets/ so they can be repainted.
// *-color multiplies the ground colour (mid grey leaves it as it is); *-height is the bumps, white is high.
const SAND=5.6,WASTE=6.4 // metres one tile covers
function groundTile(color,height){
 const w=color.width,h=color.height
 const read=im=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0,w,h);return c.getImageData(0,0,w,h).data}
 // Packed into one texture: colour in RGB, height in alpha.
 const data=new Uint8Array(read(color).buffer),up=read(height)
 for(let k=0;k<data.length;k+=4)data[k+3]=up[k]
 const t=new T.DataTexture(data,w,h,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t
}
const sandTile=groundTile(sandColor,sandHeight),wasteTile=groundTile(wasteColor,wasteHeight)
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

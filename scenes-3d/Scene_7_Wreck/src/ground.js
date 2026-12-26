// RGB holds the source albedo in sRGB, alpha is relative surface height.
// Corrections happen on decoded texels (after JPEG). Match opposite edges on both
// axes, then derive relief from local contrast. No displacement, no extra geometry.
function mineralTile(im,gain){
 const w=im.width,h=im.height,cv=document.createElement('canvas')
 cv.width=w;cv.height=h
 const c=cv.getContext('2d');c.drawImage(im,0,0)
 const data=new Uint8Array(c.getImageData(0,0,w,h).data.buffer)
 function seam(length,count,along,across){
  const edge=Math.round(length*.021)
  for(let i=0;i<count;i++)for(let j=0;j<edge;j++){
   const x=4*(i*across+j*along),y=4*(i*across+(length-1-j)*along),k=.5*pow(1-j/edge,2)
   for(let q=0;q<3;q++){
    const a=data[x+q],b=data[y+q]
    data[x+q]=Math.round(a+(b-a)*k);data[y+q]=Math.round(b+(a-b)*k)
   }
  }
 }
 seam(w,h,1,w);seam(h,w,w,1)
 const grey=new Uint8Array(w*h)
 for(let i=0;i<grey.length;i++)grey[i]=(data[4*i]*3+data[4*i+1]*6+data[4*i+2])*.1
 const rad=Math.round(w/160)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const id=j*w+i,a=i%(w-1),b=j%(h-1)
  const mean=(grey[b*w+(a-rad+w-1)%(w-1)]+grey[b*w+(a+rad)%(w-1)]+
   grey[(b-rad+h-1)%(h-1)*w+a]+grey[(b+rad)%(h-1)*w+a])*.25
  data[4*id+3]=max(0,min(255,128+(grey[id]-mean)*gain*.65+(grey[id]-128)*.52))
 }
 const t=new T.DataTexture(data,w,h)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
 return {value:t}
}
const tiles={tide:mineralTile(tideImage,2.3),rift:mineralTile(riftImage,1.1),
 basalt:mineralTile(basaltImage,1.27),heath:mineralTile(heathImage,.92),enamel:mineralTile(enamelImage,1.4)}
const mineralCode=`
 uniform sampler2D tide,rift,basalt,heath,enamel;
 // Tangent-free surface gradient. Limit steep slopes as a detail falls below a pixel.
 vec3 reliefNormal(vec3 p,vec3 n,float h){
  vec3 a=dFdx(p),b=dFdy(p),u=cross(b,n),v=cross(n,a);
  float det=dot(a,u);
  vec3 dh=sign(det)*(dFdx(h)*u+dFdy(h)*v);
  return normalize(n-dh/max(1.e-8,max(abs(det),length(dh)*1.65)));
 }
 float wetness(vec3 p){
  float d=-offshore(p.xz)+.25*(texture2D(haze,p.xz*.45).r-.5);
  return 1.-smoothstep(.08,1.44,d+.09*sin(p.x*3.1+elapsed*.76));
 }
 float strata(vec2 p){
  return texture2D(haze,p*.071+.68).r*.65+texture2D(haze,p.yx*.23).r*.35;
 }
 // Non-synchronous seams at two scales. Mask takes the long direction of the wind.
 vec4 brokenRock(vec2 q,float mask){
  vec2 turned=mat2(.858,.514,-.514,.858)*q;
  return mix(texture2D(rift,q*.19),texture2D(rift,turned*.248+.325),mask);
 }
 vec3 linearRock(vec3 c){return c*c*(.71+.29*c);}
`
const groundFragment=`
 #include <color_fragment>
 vec2 p=pWorld.xz;
 float grain=texture2D(haze,p*.49).r,drift=strata(p);
 float fold=smoothstep(.429,.563,drift+.14*(grain-.5));
 float dry=smoothstep(.10,.86,progress+.43*(drift-.5)+.19*(grain-.5));
 float damp=wetness(pWorld);
 vec2 jitter=vec2(strata(p+.84),strata(p.yx-.72))-.5;
 vec4 sand=mix(texture2D(tide,p*.23),texture2D(tide,p*.168+.41),fold);
 vec4 shale=brokenRock(p+jitter*.06,fold);
 vec4 scrub=texture2D(heath,p*.43+.03*jitter);
 // Dust travels along the old path, exposing more sharp chips at the margins.
 float flecks=texture2D(haze,p*1.35).r;
 float eroded=clamp(.51+1.6*(grain-.5)+1.45*(drift-.5)+.62*(flecks-.5),0.,1.);
 float worn=smoothstep(.12,.93,route.g+.34*(grain-.5));
 float fractures=smoothstep(.06,.9,dry+(eroded-.5)*.79+.23*(1.-worn));
 float chalk=smoothstep(.51,.78,shale.a+.21*(flecks-.5))*(1.-eroded);
 // Retain the original vertex tint for individual stones and the crushed container bed.
 vec3 silt=linearRock(sand.rgb)*vec3(.86,.84,.79)*mix(.67,1.06,worn);
 silt*=mix(vec3(1.,1.,1.),vec3(.66,.61,.55),smoothstep(.04,.41,progress));
 silt*=mix(vec3(1.),vec3(.39,.47,.52),damp);
 vec3 rock=linearRock(shale.rgb)*mix(vec3(1.36,1.25,1.08),vec3(1.12,1.24,1.52),dry);
 rock*=.58+.61*worn+.26*smoothstep(.31,.65,shale.a);
 rock+=vec3(.056,.049,.055)*chalk;
 vec3 grit=mix(silt,rock,fractures)*mix(.71,1.13,eroded);
 float growth=smoothstep(.28,.71,vWet+.77*(grain-.5)+.82*(drift-.5)+.62*(scrub.a-.4));
 vec3 leaf=linearRock(scrub.rgb)*mix(vec3(.53,.98,.63),vec3(1.11,.64,.46),smoothstep(.01,.48,dry));
 grit=mix(grit,leaf,growth*.98);
 // Elongated heat halo, impact soot and ash blown past the split shell.
 vec2 hit=p-crashCenter;hit=mat2(.814,.581,-.581,.814)*hit;
 float burn=1.-smoothstep(1.65,4.9,length(hit*vec2(.81,1.26))+1.78*(grain-.5)+1.65*(drift-.5));
 grit*=mix(vec3(1.),vec3(.16,.11,.15),burn);
 grit+=vec3(.042,.014,.004)*burn*eroded;
 float baseTone=dot(diffuseColor.rgb,vec3(.32,.51,.17));
 diffuseColor.rgb=grit*mix(1.,clamp(baseTone*1.75,.27,1.15),.57);
 float micro=mix(mix((sand.a-.6)*.014*(1.-.67*damp),(shale.a-.5)*.023,fractures),(scrub.a-.46)*.018,growth);
 float gloss=mix(.88-.26*chalk*fractures,.27+.23*grain,damp);
`
function stoneFragment(kind){
 const wall=kind==='wall',moss=kind==='moss'
 return `
 #include <color_fragment>
 vec3 nWorld=normalize(cross(dFdx(pWorld),dFdy(pWorld)));
 vec2 p=pWorld.xz;
 float drift=strata(p),grain=texture2D(haze,p*.58+.23).r;
 float dry=smoothstep(.08,.83,progress+.38*(drift-.5));
 float cap=smoothstep(.44,.9,abs(nWorld.y));
 vec2 q=vec2(p.x+p.y,-pWorld.y);
 vec4 layer=texture2D(basalt,q*vec2(.33,.202)+.019*vec2(drift,grain));
 vec4 stone=brokenRock(p+.045*(grain-.5),smoothstep(.41,.56,drift));
 vec4 moss=texture2D(heath,p*.61);
 float weather=smoothstep(.45,.74,drift*.61+grain*.39+.15*(moss.a-.45));
 float veins=smoothstep(.46,.67,layer.r-.46*(layer.b-layer.r));
 vec3 face=linearRock(layer.rgb)*mix(vec3(1.21,1.4,1.32),vec3(1.52,1.37,1.44),dry);
 face*=.87+.25*smoothstep(.26,.74,layer.a)+.27*veins;
 vec3 chalk=linearRock(stone.rgb)*mix(vec3(1.85,1.84,1.51),vec3(1.36,1.42,1.69),dry);
 chalk+=vec3(.045,.038,.031)*smoothstep(.31,.67,grain);
 float lichens=weather*(1.-dry)*.83*(1.-route.g);
 vec3 top=mix(chalk,linearRock(moss.rgb)*vec3(.87,1.1,.66),lichens);
 vec3 rock=${moss?'linearRock(moss.rgb)*vec3(.68,.86,.46)':wall?'mix(face,top,cap)':'top'};
 diffuseColor.rgb*=rock*(.73+.49*grain);
 float micro=${moss?'moss.a*.011':wall?'mix(layer.a*.013,stone.a*.017,cap)':'mix(stone.a,moss.a,lichens)*.016'};
 float gloss=mix(.83,.59,veins*(1.-cap));
 `
}

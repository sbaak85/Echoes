// The wetland's leaf atlas, plus withered copies of it for the way into the waste.
const jungle=group('Thicket')
const leafMaps=[0,1,2,3].map(i=>tex(botany,[0,315,630,942][i],43,[309,309,305,312][i],1168))
function commonShader(mat){
 const atmosphere=hazy(mat,{foliage:true}).onBeforeCompile
 mat.onBeforeCompile=s=>{
  atmosphere(s)
  s.uniforms.windTime=time
  s.vertexShader='uniform float windTime;attribute float bend;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed.xz+=bend*vec2(sin(windTime*1.22+position.z),.73*cos(windTime*1.76+position.x));
  `)
 }
 return mat
}
function withered(map,hue){
 const t=tex(map.image),c=t.image.getContext('2d'),d=c.getImageData(0,0,t.image.width,t.image.height)
 for(let i=0;i<d.data.length;i+=4){
  const l=(d.data[i]*.4+d.data[i+1]*.5+d.data[i+2]*.1)/255
  for(let k=0;k<3;k++)d.data[i+k]=min(255,(38+l*250)*hue[k])
 }
 c.putImageData(d,0,0);t.needsUpdate=true;return t
}

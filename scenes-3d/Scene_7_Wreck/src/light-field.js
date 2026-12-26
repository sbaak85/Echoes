// Orthographic material bake for this map. Read the finished static meshes only.
// R = distance along the switchbacks, G = foot traffic, B = sky visibility, A = height.
// One filtered lookup in the material, independent of camera zoom and screen size.
const fieldMap={value:null}
function bakeLightField(){
 const side=1024,scale=side/56,mid=side/2,n=side*side
 const height=new Float32Array(n).fill(-18),rgba=new Uint8Array(n*4)
 scene.updateMatrixWorld(true)
 // Sample triangles at the centres of the texels, never at a mesh's bounding box.
 // Skip animated foliage and sheets of water. They must not darken the whole bank.
 scene.traverse(o=>{
  if(!o.isMesh||!o.castShadow||o.material.alphaTest||o.material.transparent||
     /Trailers|Lagoon|Mist|Spiral|Nectar|Foundation|Beacon/.test(o.name))return
  const geo=o.geometry,a=geo.attributes.position.array,index=geo.index?.array,M=o.matrixWorld.elements
  const v=new Float32Array(a.length)
  for(let i=0;i<a.length;i+=3){
   const x=a[i],y=a[i+1],z=a[i+2]
   v[i]=(M[0]*x+M[4]*y+M[8]*z+M[12])*scale+mid-.5
   v[i+1]=M[1]*x+M[5]*y+M[9]*z+M[13]
   v[i+2]=(M[2]*x+M[6]*y+M[10]*z+M[14]+2)*scale+mid-.5
  }
  const count=index?index.length:a.length/3
  for(let i=0;i<count;i+=3){
   const s=index?3*index[i]:3*i,t=index?3*index[i+1]:s+3,u=index?3*index[i+2]:s+6
   const x=v[s],y=v[s+1],z=v[s+2],dx=v[t]-x,dz=v[t+2]-z,ex=v[u]-x,ez=v[u+2]-z
   const det=dx*ez-dz*ex
   if(abs(det)<1e-6)continue
   const l=max(0,Math.ceil(min(x,v[t],v[u]))),r=min(side-1,floor(max(x,v[t],v[u])))
   const top=max(0,Math.ceil(min(z,v[t+2],v[u+2]))),bottom=min(side-1,floor(max(z,v[t+2],v[u+2])))
   for(let j=top;j<=bottom;j++)for(let k=l;k<=r;k++){
    const b=((k-x)*ez-(j-z)*ex)/det,c=(dx*(j-z)-dz*(k-x))/det
    if(b>=0&&c>=0&&b+c<=1){
     const id=j*side+k
     height[id]=max(height[id],y+b*(v[t+1]-y)+c*(v[u+1]-y))
    }
   }
  }
 })
 const dirs=[1,side,-1,-side,side+1,1-side,-side-1,side-1]
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const id=j*side+i,y=height[id],x=(i+.5-mid)/scale,z=(j+.5-mid)/scale-2
  let shade=0
  // Local horizon at 5, 16, 44 and 110 cm. A bias rejects the actual grade of a tread.
  if(y>-10&&min(i,j,side-i,side-j)>20)for(let q=0;q<8;q++){
   const d=dirs[q],w=q<4?1:.71
   shade+=max(0,
    min(1,(height[id+d]-y-.015)*w*10),
    min(.86,(height[id+d*3]-y-.03)*w*4.6),
    min(.65,(height[id+d*8]-y-.045)*w*1.85),
    min(.43,(height[id+d*20]-y-.075)*w*.79))
  }
  // The route crosses its own x/z range repeatedly. Interpolate the original cells
  // with a one-sided filter along each cliff edge so the two decks never bleed.
  let t=clamp((z+20)/31),traffic=0
  if(x>-20&&x<11&&z>-24&&z<18){
   const a=floor(x/G),b=floor(z/G),cell=at(a,b)
   if(cell){
    let weight=0;t=0
    for(let h=-1;h<=1;h++)for(let k=-1;k<=1;k++){
     const c=at(a+h,b+k)
     if(!c||abs(c.t-cell.t)>.1)continue
     const w=max(0,1.42-abs((c.x-x)/G))*max(0,1.42-abs((c.z-z)/G))
     weight+=w;t+=c.t*w;traffic+=c.mid*w
    }
    t/=weight;traffic/=weight
   }
  }
  rgba[id*4]=Math.round(t*255);rgba[id*4+1]=Math.round(traffic*255)
  rgba[id*4+2]=Math.round(255*pow(1-shade/8,2.05));rgba[id*4+3]=Math.round(255*clamp((y+10)/22))
 }
 const map=new T.DataTexture(rgba,side,side)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 fieldMap.value=map
}

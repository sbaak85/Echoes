const hullMat=(c,rough=.54,metal=.48,extras={})=>std(c,{roughness:rough,metalness:metal,map:metalMap,bumpMap:metalMap,bumpScale:.003,...extras})
const iron=hullMat(0x49566a), charcoal=hullMat(0x232a37),black=hullMat(0x11151d),edgeMetal=hullMat(0xb2bbc1,.36,.71),gold=hullMat(0xd79544,.4,.7), brass=hullMat(0x936043,.36,.66),bluePlate=hullMat(0x526278),rust=hullMat(0xa4512e)
const amber=flat(0xffc867),icy=flat(0x61eaff),white=flat(0xf1ffff)
const sphere=new T.SphereGeometry(1,20,14),cube=new T.BoxGeometry(),unitCylinder=new T.CylinderGeometry(1,1,1,16)
const rounded=new Map()
function bevelBox(w,h,d,q){
 if(q===0)return cube
 q=min(q,w*.47,d*.47,h*.47)
 const key=[w,h,d,q].join(':')
 if(!rounded.has(key)){
  let g=new T.BoxGeometry(w,h,d,4,4,4),p=g.attributes.position,n=g.attributes.normal
  for(let i=0;i<p.count;i++){
   const v=new V().fromBufferAttribute(p,i)
   const k=vec(w/2-q,h/2-q,d/2-q)
   for(let a of ['x','y','z'])if(v[a]&&abs(v[a])<k[a]+1e-5)v[a]=Math.sign(v[a])*k[a]
   let center=v.clone().clamp(k.clone().negate(),k)
   let dv=v.sub(center).normalize()
   center.addScaledVector(dv,q)
   p.setXYZ(i,...center.toArray());n.setXYZ(i,...dv.toArray())
  }
  rounded.set(key,g)
 }
 return rounded.get(key)
}
function part(parent,g,m,x,y,z,name=''){
 const o=mesh(g,m,parent,name||m.name||'Component');o.position.set(x,y,z);return o
}
function box(parent,m,x,y,z,w,h,d,q=0,name=''){
 let o=part(parent,bevelBox(w,h,d,q),m,x,y,z,name);if(!q)o.scale.set(w,h,d);return o
}
function ball(parent,m,x,y,z,a,b=a,c=a,name=''){let o=part(parent,sphere,m,x,y,z,name);o.scale.set(a,b,c);return o}
function cyl(parent,m,x,y,z,radius,len,axis='y',sides=16,rt=radius){
 let simple=sides===16&&rt===radius
 let o=part(parent,simple?unitCylinder:new T.CylinderGeometry(rt,radius,len,sides),m,x,y,z)
 if(simple)o.scale.set(radius,len,radius)
 if(axis==='x')o.rotation.z=-pi/2
 if(axis==='z')o.rotation.x=pi/2
 return o
}
function tube(parent,m,pts,rad,segments=16,sides=7){
 let path=new T.CatmullRomCurve3(pts.map(p=>vec(...p)))
 return mesh(new T.TubeGeometry(path,segments,rad,sides,false),m,parent,'Conduit')
}
function rod(parent,m,a,b,rad,rt=rad,sides=10){
 let p=vec(...a),v=vec(...b).sub(p)
 let o=cyl(parent,m,...p.addScaledVector(v,.5).toArray(),rad,v.length(),'y',sides,rt)
 o.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize());return o
}
function hoop(parent,m,x,y,z,rad,gauge,axis='z'){
 let o=part(parent,new T.TorusGeometry(rad,gauge,7,48),m,x,y,z)
 if(axis==='y')o.rotation.x=pi*.5
 if(axis==='x')o.rotation.y=pi*.5
 return o
}
function skin(parent,m,pts,uv,indices,name){
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return mesh(g,m,parent,name)
}
function ct(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function aura(p,x,y,z,size,tint,strength,sy=1){
 let o=glow(x,y,z,size,tint,strength,sy);p.add(o);return o
}
// Occlusion planes are attached to a movable root. The elliptical and squarer
// profiles model the different silhouettes at floor height, without stale baked shadows.
function contactTexture(p){
 const N=192
 return ct(N,N,(ctx,w,h)=>{
  const im=ctx.createImageData(w,h)
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   let u=abs((x+.5)/N*2-1),v=abs((y+.5)/N*2-1)
   let d=pow(pow(u,p)+pow(v,p),1/p),a=clamp((1-d)*1.53)
   im.data.set([255,255,255,255*a*a*(3-2*a)],(y*N+x)*4)
  }
  ctx.putImageData(im,0,0)
 })
}
const footShade=contactTexture(6)
const shadeMat=flat(0x030818,{map:contactTexture(2.25),transparent:true,opacity:.83,depthWrite:false})
function shade(g,x,z,w,d,alpha=.83){
 let m=shadeMat.clone();m.opacity=alpha
 if(g.name!=='Ithaca'&&g.userData.id)m.map=footShade
 let o=part(g,new T.PlaneGeometry(w,d),m,x,.012,z,'Contact');o.rotation.x=-pi/2;o.castShadow=false;o.receiveShadow=false;o.renderOrder=1;return o
}
const objects=[],fruits=[]
function prop(id,label,x,z){
 let g=group(id,dynamic,x,0,z);g.userData={id,label};objects.push(g);return g
}
// Merge hard-surface pieces per parent and material. Movable roots and fruit pivots stay separate.
function weld(g){
 const batches=new Map()
 for(let o of [...g.children]){
  if(o.isGroup&&!o.userData.pivot)weld(o)
  if(!o.isMesh||o.userData.pivot||o.material.transparent||!o.geometry.attributes.normal||o.geometry.attributes.color)continue
  if(!batches.has(o.material))batches.set(o.material,[])
  batches.get(o.material).push(o)
 }
 for(let [mat,parts] of batches){
  if(parts.length<3)continue
  let p=[],n=[],uv=[],idx=[]
  for(let o of parts){
   o.updateMatrix()
   let geom=o.geometry.clone().applyMatrix4(o.matrix),a=geom.attributes,b=p.length/3
   for(let v of a.position.array)p.push(v)
   for(let v of a.normal.array)n.push(v)
   if(a.uv)for(let v of a.uv.array)uv.push(v)
   else for(let j=0;j<a.position.count;j++)uv.push(0,0)
   if(geom.index)for(let i of geom.index.array)idx.push(i+b)
   else for(let i=0;i<a.position.count;i++)idx.push(i+b)
   geom.dispose();g.remove(o)
  }
  let geom=new T.BufferGeometry()
  for(let [name,items,w] of [['position',p,3],['normal',n,3],['uv',uv,2]])geom.setAttribute(name,new T.Float32BufferAttribute(items,w))
  geom.setIndex(idx);mesh(geom,mat,g,parts[0].name)
 }
}



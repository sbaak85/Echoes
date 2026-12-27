// Decoration that stood where the island has since changed is still drawn from the random
// stream, so everything around it stays put, but adds no geometry.
let muted=false
class Batch{
 constructor(m,parent,name){Object.assign(this,{m,parent,name,p:[],u:[],c:[],ind:[],w:[]})}
 v(p,uv,c,w=0){if(muted)return 0;let i=this.p.length/3;this.p.push(...p);this.u.push(...uv);this.c.push(c.r,c.g,c.b);this.w.push(w);return i}
 tri(a,b,c){if(!muted)this.ind.push(a,b,c)}
 quad(a,b,c,d){if(!muted)this.ind.push(a,b,d,b,c,d)}
 flush(shadow=true,wind=false){
  if(!this.p.length)return
  let g=new T.BufferGeometry()
  for(let [n,a,k] of [['position',this.p,3],['uv',this.u,2],['color',this.c,3]])g.setAttribute(n,new T.Float32BufferAttribute(a,k))
  if(wind)g.setAttribute('bend',new T.Float32BufferAttribute(this.w,1))
  g.setIndex(this.ind);g.computeVertexNormals()
  let o=mesh(g,this.m,this.parent,this.name);o.castShadow=shadow;o.receiveShadow=true
  this.p=this.u=this.c=this.ind=this.w=null
  return o
 }
}

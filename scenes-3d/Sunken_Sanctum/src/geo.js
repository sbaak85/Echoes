// Merges many small geometries into one mesh per material. UVs are world-space:
// each triangle is projected on the axis plane its face normal points along, so
// texel density stays constant over every block regardless of its size.
const TILE={statue:5,wall:3.4,floor:4.2,rock:7,frieze:3,moss:3.2,dark:4}
class Bucket{
 constructor(key){this.key=key;this.p=[];this.n=[];this.u=[];this.c=[]}
}
const buckets={}
const bucket=k=>buckets[k]||(buckets[k]=new Bucket(k))
const _m3=new T.Matrix3(),_a=new V(),_b=new V(),_c=new V(),_n=new V(),_e1=new V(),_e2=new V(),_fn=new V()
function put(geom,matrix,o={}){
 const g=geom.index?geom.toNonIndexed():geom
 const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv
 _m3.getNormalMatrix(matrix)
 const tint=o.tint||new C(1,1,1),side=o.side||'wall',top=o.top===undefined?'floor':o.top,bottom=o.bottom||side
 const keep=o.uv==='keep'
 for(let i=0;i<P.count;i+=3){
  _a.fromBufferAttribute(P,i).applyMatrix4(matrix)
  _b.fromBufferAttribute(P,i+1).applyMatrix4(matrix)
  _c.fromBufferAttribute(P,i+2).applyMatrix4(matrix)
  _fn.crossVectors(_e1.subVectors(_b,_a),_e2.subVectors(_c,_a)).normalize()
  const key=_fn.y>.72?(top||side):_fn.y<-.72?bottom:side
  const B=bucket(key),tile=o.tile||TILE[key]
  const ax=abs(_fn.x),ay=abs(_fn.y),az=abs(_fn.z)
  const tris=[_a,_b,_c]
  for(let k=0;k<3;k++){
   const q=tris[k];B.p.push(q.x,q.y,q.z)
   if(N){_n.fromBufferAttribute(N,i+k).applyMatrix3(_m3).normalize();B.n.push(_n.x,_n.y,_n.z)}else B.n.push(_fn.x,_fn.y,_fn.z)
   if(keep&&U)B.u.push(U.getX(i+k)*(o.us||1)/tile,U.getY(i+k)*(o.vs||1)/tile)
   else if(ay>=ax&&ay>=az)B.u.push(q.x/tile,q.z/tile)
   else if(ax>=az)B.u.push(q.z/tile,q.y/tile)
   else B.u.push(q.x/tile,q.y/tile)
   const shade=o.shade?o.shade(q):1
   B.c.push(tint.r*shade,tint.g*shade,tint.b*shade)
  }
 }
}
const _M=new T.Matrix4(),_Q=new T.Quaternion(),_S=new V(),_P=new V()
// Place a geometry built in design space with optional rotation about the vertical axis.
function at(x,y,z,rotZ=0,sx=1,sy=1,sz=1){
 _Q.setFromAxisAngle(new V(0,1,0),-rotZ)
 return _M.compose(_P.set(x,z,y),_Q,_S.set(sx,sz,sy)).clone()
}
function flushAll(){
 for(const [k,B] of Object.entries(buckets)){
  if(!B.p.length)continue
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(B.p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(B.n,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(B.u,2))
  g.setAttribute('color',new T.Float32BufferAttribute(B.c,3))
  g.computeBoundingSphere()
  const m=new T.Mesh(g,MAT[k]);m.name='Stone • '+k;m.castShadow=m.receiveShadow=true;G.stone.add(m)
  delete buckets[k]
 }
}
const stoneTone=(k=1)=>{const v=r(.88,1.06)*k;return new C(v*r(.97,1.03),v,v*r(.96,1.04))}

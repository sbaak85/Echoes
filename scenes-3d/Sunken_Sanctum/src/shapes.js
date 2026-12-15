// Primitive builders in design coordinates (x east, y south, z up).
function box(x0,y0,z0,w,d,h,o={}){
 put(new T.BoxGeometry(w,h,d),at(x0+w/2,y0+d/2,z0+h/2),{tint:o.tint||stoneTone(o.k),...o})
}
// A box with lightly jittered top corners so weathered blocks never look machine cut.
function block(x0,y0,z0,w,d,h,o={}){
 const g=new T.BoxGeometry(w,h,d,1,1,1),P=g.attributes.position,j=o.jit??.05
 for(let i=0;i<P.count;i++)if(P.getY(i)>0)P.setY(i,P.getY(i)+r(-j,j)*h*.5)
 g.computeVertexNormals()
 put(g,at(x0+w/2,y0+d/2,z0+h/2,o.rot||0),{tint:o.tint||stoneTone(o.k),...o})
}
function cyl(x,y,z0,h,r0,r1=r0,seg=32,o={}){
 const g=new T.CylinderGeometry(r1,r0,h,seg,1,o.open||false)
 put(g,at(x,y,z0+h/2,o.rot||0),{uv:'keep',us:tau*max(r0,r1),vs:h,tint:o.tint||stoneTone(o.k),...o})
}
function column(x,y,z0,h,rad,o={}){
 const base=o.base??true
 if(base){box(x-rad*1.45,y-rad*1.45,z0,rad*2.9,rad*2.9,rad*.7,{k:.95});cyl(x,y,z0+rad*.7,rad*.35,rad*1.25,rad*1.05,28)}
 const z1=z0+(base?rad*1.05:0),hs=h-(base?rad*1.05:0)-rad*1.1
 const g=new T.CylinderGeometry(rad*.94,rad,hs,40,8,true),P=g.attributes.position
 if(o.flutes!==false)for(let i=0;i<P.count;i++){
  const px=P.getX(i),pz=P.getZ(i),a=atan2(pz,px),k=1-.07*pow(abs(cos(a*8)),.6)
  P.setX(i,px*k);P.setZ(i,pz*k)
 }
 if(o.broken){for(let i=0;i<P.count;i++)if(P.getY(i)>hs/2-.01)P.setY(i,P.getY(i)-r(0,.5))}
 g.computeVertexNormals()
 put(g,at(x,y,z1+hs/2),{uv:'keep',us:tau*rad,vs:hs,tint:stoneTone(o.k)})
 if(o.broken)return
 cyl(x,y,z1+hs,rad*.45,rad*.98,rad*1.3,28)
 box(x-rad*1.5,y-rad*1.5,z1+hs+rad*.45,rad*3,rad*3,rad*.65,{k:1.02})
}
// Prism between two outlines (each a list of [x,y] in plan); closed top cap.
function prism(lo,hi,z0,z1,o={}){
 const p=[],n=lo.length
 const tri=(a,b,c)=>p.push(...a,...b,...c)
 for(let i=0;i<n;i++){
  const j=(i+1)%n,a=[lo[i][0],z0,lo[i][1]],b=[lo[j][0],z0,lo[j][1]],c=[hi[j][0],z1,hi[j][1]],d=[hi[i][0],z1,hi[i][1]]
  tri(a,c,b);tri(a,d,c)
 }
 let cx=0,cy=0;for(const q of hi){cx+=q[0]/n;cy+=q[1]/n}
 for(let i=0;i<n;i++){const j=(i+1)%n;tri([cx,z1,cy],[hi[j][0],z1,hi[j][1]],[hi[i][0],z1,hi[i][1]])}
 if(o.bottomCap){let bx=0,by=0;for(const q of lo){bx+=q[0]/n;by+=q[1]/n};for(let i=0;i<n;i++){const j=(i+1)%n;tri([bx,z0,by],[lo[i][0],z0,lo[i][1]],[lo[j][0],z0,lo[j][1]])}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()
 // winding check: flip if the cap faces down
 put(g,new T.Matrix4(),{tint:o.tint||stoneTone(o.k),...o,uv:'tri'})
}
const circle=(cx,cy,rad,n=48,a0=0)=>Array.from({length:n},(_,i)=>{const a=a0+i/n*tau;return [cx+rad*cos(a),cy+rad*sin(a)]})
// Arcaded wall: solid slab with round-headed openings, extruded through its thickness.
// axis 'x' runs along x at y in [w0,w1]; axis 'y' runs along y at x in [w0,w1].
function archWall({axis,a,b,w0,w1,z0,z1,arches=[],o={}}){
 const s=new T.Shape();s.moveTo(a,z0);s.lineTo(b,z0);s.lineTo(b,z1);s.lineTo(a,z1);s.lineTo(a,z0)
 for(const [p,q,spring,bottom=z0] of arches){
  const rr=(q-p)/2,h=new T.Path()
  h.moveTo(p,bottom);h.lineTo(q,bottom);h.lineTo(q,spring);h.absarc((p+q)/2,spring,rr,0,pi,false);h.lineTo(p,bottom)
  if(bottom<=z0+.001){
   // an opening that reaches the base must be cut from the outline instead of being a hole
   s.holes.push(h)
  }else s.holes.push(h)
 }
 const g=new T.ExtrudeGeometry(s,{depth:w1-w0,bevelEnabled:false,curveSegments:14})
 const m=new T.Matrix4()
 if(axis==='x')m.makeTranslation(0,0,w0)
 else m.makeRotationY(-pi/2).premultiply(new T.Matrix4().makeTranslation(w1,0,0))
 put(g,m,{tint:o.tint||stoneTone(o.k),...o})
}
// Openings that touch the base of a wall: build the wall as piers + arch spandrels.
function arcade({axis,a,b,w0,w1,z0,z1,spans,holes=[],o={}}){
 // spans: list of [p,q,spring]; piers fill the rest
 const s=new T.Shape();let x=a
 s.moveTo(a,z0)
 for(const [p,q,spring] of spans){
  s.lineTo(p,z0);s.lineTo(p,spring);s.absarc((p+q)/2,spring,(q-p)/2,pi,0,true);s.lineTo(q,z0)
 }
 s.lineTo(b,z0);s.lineTo(b,z1);s.lineTo(a,z1);s.lineTo(a,z0)
 for(const [p,q,spring,bottom] of holes){const h=new T.Path();h.moveTo(p,bottom);h.lineTo(q,bottom);h.lineTo(q,spring);h.absarc((p+q)/2,spring,(q-p)/2,0,pi,false);h.lineTo(p,bottom);s.holes.push(h)}
 const g=new T.ExtrudeGeometry(s,{depth:w1-w0,bevelEnabled:false,curveSegments:16})
 const m=new T.Matrix4()
 if(axis==='x')m.makeTranslation(0,0,w0)
 else m.makeRotationY(-pi/2).premultiply(new T.Matrix4().makeTranslation(w1,0,0))
 put(g,m,{tint:o.tint||stoneTone(o.k),...o})
}
// Straight flight of steps. dir is the walking-up direction: '+x','-x','+y','-y'.
// Steps sit on a sloped slab (thickness t) unless solid is set.
function flight({x,y,z,dir,width,n,rise=.3,run=.32,solid=false,t=.5,k=1}){
 const dx={'+x':1,'-x':-1}[dir]||0,dy={'+y':1,'-y':-1}[dir]||0
 for(let i=0;i<n;i++){
  const top=z+(i+1)*rise,bot=solid?z-.3:top-rise-t
  const u=i*run
  let x0,y0,w,d
  if(dx){x0=dx>0?x+u:x-u-run;y0=y;w=run;d=width}else{y0=dy>0?y+u:y-u-run;x0=x;w=width;d=run}
  box(x0,y0,bot,w,d,top-bot,{k:k*r(.95,1.04)})
 }
 return {end:[x+dx*n*run,y+dy*n*run,z+n*rise]}
}
// Stone balustrade: posts with a capping rail, 1 m tall.
function rail(x0,y0,x1,y1,z,o={}){
 const L=hypot(x1-x0,y1-y0),n=max(1,Math.round(L/1.3)),ux=(x1-x0)/L,uy=(y1-y0)/L,rot=atan2(uy,ux)
 for(let i=0;i<=n;i++){const t=i/n;box(x0+ux*L*t-.11,y0+uy*L*t-.11,z,.22,.22,.86,{k:.97})}
 put(new T.BoxGeometry(L+.2,.14,.3),at((x0+x1)/2,(y0+y1)/2,z+.93,rot),{tint:stoneTone(1.04)})
 if(o.low!==false)put(new T.BoxGeometry(L,.1,.24),at((x0+x1)/2,(y0+y1)/2,z+.15,rot),{tint:stoneTone(.95)})
}
// Parapet wall (solid, 0.9 m) for bridges and the high gallery.
function parapet(x0,y0,x1,y1,z,o={}){
 const L=hypot(x1-x0,y1-y0),rot=atan2(y1-y0,x1-x0)
 put(new T.BoxGeometry(L,.82,.32),at((x0+x1)/2,(y0+y1)/2,z+.41,rot),{tint:stoneTone(.98)})
 put(new T.BoxGeometry(L+.12,.12,.42),at((x0+x1)/2,(y0+y1)/2,z+.88,rot),{tint:stoneTone(1.05)})
}
// Irregular rock lump for crests and rubble.
function rock(x,y,z,s,o={}){
 const g=new T.IcosahedronGeometry(1,1),P=g.attributes.position
 const sx=r(.8,1.4),sy=r(.8,1.4),sz=o.flat?r(.35,.6):r(.6,1)
 for(let i=0;i<P.count;i++){const k=r(.78,1.15);P.setXYZ(i,P.getX(i)*k*sx,P.getY(i)*k*sz,P.getZ(i)*k*sy)}
 g.computeVertexNormals()
 put(g,at(x,y,z,r(0,tau),s,s,s),{side:o.side||'rock',top:o.top??'moss',tint:o.tint||stoneTone(o.k||.9)})
}
// Sloped balustrade following a stair: posts plus an inclined capping rail.
function railSlope(x0,y0,z0,x1,y1,z1){
 const L=hypot(x1-x0,y1-y0),n=max(1,Math.round(L/1.2)),rot=atan2(y1-y0,x1-x0)
 for(let i=0;i<=n;i++){const t=i/n;box(x0+(x1-x0)*t-.1,y0+(y1-y0)*t-.1,z0+(z1-z0)*t,.2,.2,.9,{k:.97})}
 const g=new T.BoxGeometry(hypot(L,z1-z0)+.1,.12,.24),m=new T.Matrix4().makeRotationZ(atan2(z1-z0,L))
 m.premultiply(new T.Matrix4().makeRotationY(-rot)).premultiply(new T.Matrix4().makeTranslation((x0+x1)/2,(z0+z1)/2+.95,(y0+y1)/2))
 put(g,m,{tint:stoneTone(1.04)})
}
// Extrude a profile drawn in the (u,z) plane through [w0,w1]; axis as in archWall.
function profile(pts,axis,w0,w1,o={}){
 const s=new T.Shape(pts.map(([u,z])=>new T.Vector2(u,z)))
 const g=new T.ExtrudeGeometry(s,{depth:w1-w0,bevelEnabled:false})
 const m=new T.Matrix4()
 if(axis==='x')m.makeTranslation(0,0,w0)
 else m.makeRotationY(-pi/2).premultiply(new T.Matrix4().makeTranslation(w1,0,0))
 put(g,m,{tint:o.tint||stoneTone(o.k),...o})
}
// Segment between two design-space points (for statue limbs, chains, beams).
function limb(a,b,r0,r1=r0,o={}){
 const A=W(...a),B=W(...b),len=A.distanceTo(B)
 const g=new T.CylinderGeometry(r1,r0,len,o.seg||16,1,false)
 const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),B.clone().sub(A).normalize())
 put(g,new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5),q,new V(1,1,1)),{uv:'keep',us:tau*r0,vs:len,tint:o.tint||stoneTone(o.k),...o})
}
// Carved relief band (one medallion row of the frieze texture across its height).
function frieze(x,y,z,L,h,rot=0){
 put(new T.BoxGeometry(L,h,.1),at(x,y,z,rot),{side:'frieze',top:'floor',bottom:'floor',uv:'keep',us:L/(h*2.84),vs:1,tile:1,tint:stoneTone(1)})
}

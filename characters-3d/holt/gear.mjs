import * as T from '../sbaak-3d/vendor/three.core.js'
import {V,pi,tau,cl,mix,bind,torso,grid,geo,oval,tube,rand} from './mesh.mjs'
const {abs,sin,cos,pow,exp}=Math
const sp=(x,p)=>Math.sign(x)*pow(abs(x),p)
const sides=[-1,1],side=s=>s>0?'Left':'Right'
// Each row describes one horizontal section in millimetres, from sole to crown.
function loft(m,b,rows,{power=.87,crease=0,n=48,shape,open=0,phase=0,seam=0}={}){
 grid(m,b,n,rows.length-1,(u,v,i,j)=>{
  let [y,x,z,w,d,f=0]=rows[j],a=(u-.5)*(tau-2*open)+pi+seam
  const l=sp(sin(a),power),q=sp(cos(a),power),t=phase+y*.044+a
  let dr=crease*(.52*sin(6*a+1.1*sin(t))+.29*cos(13*a+t*.35)+.6*sin(2*t+sin(a*3)))+f*(.78+.22*cos(3*a))
  const p=[x+l*(w+dr),y+crease*(sin(2*a+t)*1.5+.8*sin(5*a-t)),z+q*(d+dr),u,1-v,cl(.89+.12*cos(2*a)+.053*dr)]
  if(shape)shape(p,l,q,a,v,j,i)
  return p
 })
}
function box(mat,b,x,y,z,w,h,d,r=4,ax=0,ay=0,az=0){
 const g=new T.BoxGeometry(w,h,d,6,6,6),a=g.attributes.position
 r=Math.min(r,.49*w,.49*h,.49*d)
 for(let i=0;i<a.count;i++){
  const p=V().fromBufferAttribute(a,i),limit=V(w/2-r,h/2-r,d/2-r)
  const c=p.clone().clamp(limit.clone().negate(),limit)
  p.sub(c).normalize().multiplyScalar(r).add(c);a.setXYZ(i,p.x,p.y,p.z)
 }
 g.computeVertexNormals();g.rotateX(ax).rotateY(ay).rotateZ(az).translate(x,y,z);geo(mat,b,g)
}
function strip(mat,b,pts,w,thick=3,axis=[1,0,0]){
 const curve=new T.CatmullRomCurve3(pts.map(p=>V(...p))),N=pts.length*5
 const path=(t,d,h)=>{
  const q=curve.getPoint(t),v=curve.getTangent(t),normal=V(...axis).cross(v).normalize()
  return q.addScaledVector(v.clone().cross(normal),d).addScaledVector(normal,h).toArray()
 }
 for(const s of sides){
  grid(mat,b,6,N,(u,v)=>[...path(v,(u-.5)*w,s*(thick*.5+sin(u*pi)*1.3)),.12+.24*u,1-v],s<0)
  grid('Seam',b,1,N,(u,v)=>path(v,s*w/2,(u-.5)*thick),s>0)
 }
}
function buckle(b,x,y,z,w,h,mat='Alloy'){
 for(let s of sides){
  box(mat,b,x+s*(w-4)/2,y,z,4,h,6,2)
  box(mat,b,x,y+s*(h-4)/2,z,w,4,6,2)
 }
 box(mat,b,x,y,z+1,w-3,4.4,6,1)
}
function pouch(b,x,y,z,w,h,d,dir=1,m='Canvas'){
 const top=y+h*.5,front=z+dir*d*.5
 box(m,b,x,y,z,w,h,d,Math.min(15,w*.16))
 box(m,b,x,y-10,front-dir*2,w*.92,h*.72,14,7)
 box(m,b,x,top-.16*h,front+dir*4,w*1.04,h*.38,20,9)
 for(const s of sides){
  tube('Edge',b,[[x+s*w*.43,top-6,front+dir*11],[x+s*w*.43,top-h*.33,front+dir*11],[x+s*w*.43,y-h*.41,front+dir*4]],1.3)
 }
 box('Webbing',b,x,y+h*.14,front+dir*14,w*.26,h*.59,5)
 oval('Alloy',b,x,y+.032*h,front+dir*18,4.6,4.6,2)
}
// Relax the coat and the underlying shirt from the ribs to the hem. The
// zipper follows the panel's finished edge, while the metalwork stays rigid.
function fitWaist(p){
 const t=cl((1400-p[1])/290)
 const f=t*t*(3-2*t)*(1-.28*cl((1060-p[1])/124))
 p[0]*=1+.119*f
 p[2]*=1+.072*f
}
function hipCase(s){
 // Set the rear corner inboard of the forearm. Wrap the flap around the
 // front of the hip rather than thickening the case towards the wrist.
 const b=torso
 box('Leather',b,s*179,1105,63,43,103,81,12,0,-s*.13)
 box('Canvas',b,s*176,1102,101,39,83,17,7,0,-s*.13)
 box('Leather',b,s*174,1135,105,44,42,18,6,0,-s*.13)
 box('Webbing',b,s*174,1114,115,13,43,5,2)
 oval('Alloy',b,s*174,1100,119,4,4,2)
 for(const y of [1072,1138]){
  tube('Edge',b,[[s*205,y,33],[s*200,y,74],[s*195,y,99],[s*191,y,110]],1.25)
 }
}
function upper(){
 oval('Shirt','Chest',0,1542,0,163,61,110)
 const core=[[951,0,0,145,98],[982,0,1,154,104],[1020,0,1,150,105],[1080,0,2,151,107],[1120,0,4,154,105],[1160,0,3,151,106],[1210,0,6,157,110],[1260,0,4,161,112],[1310,0,3,170,119],[1370,0,6,183,125],[1430,0,7,191,132],[1480,0,6,197,128],[1535,0,1,198,115],[1575,0,0,178,98],[1602,0,0,120,81],[1614,0,3,70,72]]
 loft('Shirt',torso,core,{crease:2.4,seam:pi,shape(p,l,q,a,v){
  fitWaist(p)
  p[2]+=q*3.8*sin(p[1]*.123+l*5);p[1]-=39*pow(v,12)*Math.max(0,q)
  p[1]+=cl((1390-p[1])/150)*q*12*sin(6*l+2.5*v)
 }})
 loft('Shirt','Chest',[[1538,0,0,104,117],[1574,0,0,100,105],[1599,0,0,84,91],[1615,0,1,74,77],[1616,0,1,59,60]],{shape(p,l,q){p[1]-=30*Math.max(0,q)}})
 loft('Rubber','Chest',[[1599,0,4,78,79],[1608,0,3,78,80],[1617,0,3,73,76]],{shape(p,l,q){p[1]-=30*Math.max(0,q)}})
 // Split jacket panels wrap continuously across the back.
 const coat=[[932,0,-2,185,132],[944,0,-3,186,134],[957,0,-2,180,130],
  [973,0,-3,182,128],[994,0,-4,178,126],[1010,0,-5,175,124],
  [1027,0,-2,177,125],[1044,0,-1,173,122],[1059,0,1,171,120],
  [1070,0,1,167,117],[1105,0,2,164,118],[1137,0,3,165,116],[1155,0,3,171,121],[1190,0,2,175,123],[1204,0,5,181,126],[1219,0,3,173,120],[1260,0,3,180,127],[1321,0,2,186,132],[1388,0,3,200,143],[1444,0,7,207,146],[1492,0,6,211,140],[1543,0,1,217,124],[1573,0,0,209,111],[1593,0,0,180,98],[1607,0,1,133,94],[1617,0,0,92,81]]
 const rails=[[],[]],panels=80,hemY=[],drop=[]
 loft('Shell',torso,coat,{open:.34,crease:2.9,n:panels,shape(p,l,q,a,v,j,i){
  fitWaist(p)
  // Retain the original cloth texel density above the added hem sections.
  v=(j<9?j*4/9:j-5)/20
  p[4]=1-v
  const f=cl((1100-p[1])/170),c=cl((p[1]-1400)/224)
  const fold=sin(pi*f)*(3.3*sin(12*f+5*a)+1.7*sin(19*f-7*a))
  p[0]+=l*fold;p[2]+=q*fold
  p[1]+=sin(pi*f)*11*sin(a*3+f*2)
  p[0]+=Math.sign(l)*(f*13+c*c*22-14)*pow(Math.max(0,q),5)
  p[2]+=pow(Math.max(0,q),6)*10-10*f-5*(1-q)
  p[1]-=15*l*pow(1-v,4)+39*pow(v,13)*Math.max(0,q);p[2]+=f*(14*q+6)-9*f*pow(abs(l),4)
  // The zip tape resists tiny folds along the opening.
  const stiff=cl((q-.78)/.17)*cl((1390-p[1])/100)
  p[0]=mix(p[0],Math.sign(l)*(58+12*f+3*sin(a+6*f)),.8*stiff)
  p[2]=mix(p[2],137+5*f+4*sin(6*f+a),.65*stiff)
  // The longer (+X) half is sampled first. Match its finished edge, then
  // ease the extra length out below the belt before tracing the zipper.
  if(j===0){
   hemY[i]=p[1]
   drop[i]=i>panels/2 ? p[1]-hemY[panels-i] : 0
  }
  const t=cl((coat[j][0]-coat[0][0])/(coat[8][0]-coat[0][0]))
  p[1]-=drop[i]*(1-t)*(1-t)*(1+2*t)
  if(abs(a-.34)<.001||abs(a-tau+.34)<.001)rails[l>0?1:0].push(p.slice(0,3))
 }})
 for(const rail of rails){
  const pts=rail.slice(0,-4)
  strip('Leather',torso,pts,16,6)
  tube('Edge',torso,pts.map(([x,y,z])=>[x,y,z+6]),1.9)
  for(let i=0;i<pts.length-1;i++){
   let [x,y,z]=pts[i],next=pts[i+1],n=Math.ceil((next[1]-y)/6)
   for(let j=0;j<n;j++)oval('Alloy',torso,mix(x,next[0],j/n)-Math.sign(x)*6,mix(y,next[1],j/n),mix(z,next[2],j/n)+3,2.4,1.2,1.7)
  }
 }
 // Collapsed hood with a separate shadowed inner lining and rolled rim.
 const hood=[[1502,0,-109,68,22],[1527,0,-103,119,48],[1550,0,-84,140,85],[1585,0,-48,153,132],[1612,0,-37,156,152],[1640,0,-29,163,152],[1666,0,-33,155,151],[1676,0,-34,153,148]]
 const seam=[],inside=[],ends=[[],[]]
 for(const lining of [false,true])loft(lining?'Shirt':'Shell','Chest',hood,{open:.46,n:66,crease:1.6,shape(p,l,q,a,v,j){
   p[0]*=(lining?.94:1)*(.86+.05*sin(a*3+v*5));p[2]-=lining?7*q:0
   p[1]-=v*(8+6*sin(2*a+1)+6*sin(a*4))
   p[2]+=v*9*cos(a*3+v*5);p[0]+=l*8*cos(9*v+3*a)
   p[5]*=lining?.46:.94
   p[1]-=(76+5*l)*pow(Math.max(q,0),2)*v
   if(j===7)(lining?inside:seam).push(p.slice(0,3))
   if(!lining&&(a<.47||a>tau-.47))ends[l>0?1:0].push(p.slice(0,3))
 }})
 grid('Shell','Chest',seam.length-1,4,(u,v,i)=>seam[i].map((x,j)=>mix(x,inside[i][j],v)+(j===1?3*sin(v*pi):0)))
 tube('Edge','Chest',seam,2.4)
 for(const s of sides){
  // Fold the collar into the open jacket, closing the edge of the hood at the lapel.
  const cap=ends[s>0?1:0].at(-1)
  oval('Shirt','Chest',s*86,1572,8,48,27,86)
  const inner=[[s*53,1460,146],[s*54,1511,147],[s*51,1556,134],[s*53,1579,116],cap,[s*92,1605,62],[s*105,1616,5],[s*86,1615,-68]]
  const outer=[[s*61,1462,147],[s*85,1510,142],[s*101,1554,126],[s*101,1591,107],[s*103,1597,85],[s*112,1590,57],[s*112,1590,11],[s*110,1579,-65]]
  const A=new T.CatmullRomCurve3(inner.map(p=>V(...p))),B=new T.CatmullRomCurve3(outer.map(p=>V(...p)))
  const lapel=(u,v)=>{
    const p=A.getPoint(v).lerp(B.getPoint(v),u);p.z+=3*sin(v*pi)
    p.z+=sin(pi*u)*9+3*sin(3*pi*u+v*7);p.y+=4*sin(u*pi)
    return [...p.toArray(),u*.28,v*.47,.75+.21*u]
  }
  grid('Shell','Chest',10,28,lapel,s<0)
  grid('Shell','Chest',6,28,(u,v)=>{
    const p=lapel(1,v)
    p[0]-=u*s*6;p[1]-=u*18;p[2]-=u*31;p[5]*=1-.55*u
    return p
  },s<0)
  for(const k of [0,1])tube(k?'Edge':'Seam','Chest',Array.from({length:17},(_,i)=>lapel(k,i/16).slice(0,3)),k?1.6:2.4)
  const snap=lapel(.72,.373)
  oval('Alloy','Chest',snap[0],snap[1],snap[2]+2,4,4,2)
  const x=s*116
  pouch(torso,s*120,1226,124,91,95,34,1,s>0?'Canvas':'Shell')
  strip('Leather',torso,[[s*149,1116,101],[s*162,1181,123],[s*165,1242,121]],22,7)
  tube('Thread',torso,[[s*82,1173,146],[s*82,1221,143],[s*83,1263,151]],.85)
  pouch(torso,x,1349,123,98,130,34,1,s<0?'Canvas':'Shell')
  const belt=[[s*171,1138,82],[s*174,1260,105],[s*149,1362,139],[s*136,1460,149],[s*137,1549,126],[s*139,1576,87],[s*137,1596,12],[s*137,1575,-80],[s*127,1524,-162],[s*119,1512,-211]]
  strip('Leather',torso,belt,45,19)
  strip('Shell',torso,[[s*136,1531,101],[s*139,1562,76],[s*137,1581,8],[s*137,1558,-71],[s*125,1514,-158]],42,25)
  const padded=belt.map(([x,y,z],i)=>[x,y+[0,0,0,0,4,8,11,7,2,0][i],z+[10,10,10,10,10,8,1,-8,-9,-9][i]])
  strip('Strap',torso,padded,33,5)
  for(const k of sides)tube('Edge',torso,padded.map(([x,y,z])=>[x+k*18,y,z]),1.5)
  buckle('Chest',s*136,1499,157,39,38)
  buckle(torso,s*155,1318,141,36,26)
  box('Rubber','Chest',s*136,1451,164,34,47,12)
  for(let i=0;i<4;i++)box('Webbing','Chest',s*136,1436+i*10,171,27,4,4)
 }
 box('Webbing','Chest',0,1445,169,265,26,9)
 box('Rubber','Chest',13,1445,177,53,35,15)
 for(let i of [-1,1])box('Alloy','Chest',13+i*17,1445,185,5,25,4)
 for(let x of [-87,-68,70,90])box('Leather','Chest',x,1445,177,9,31,6)
 loft('Leather',torso,[[1077,0,3,195,140],[1085,0,3,200,144],[1135,0,3,200,144],[1143,0,3,194,140]],{power:.78,seam:pi})
 for(const y of [1087,1133])tube('Edge',torso,Array.from({length:49},(_,i)=>{
  const a=tau*i/48
  return [200*sp(sin(a),.78),y,3+144*sp(cos(a),.78)]
 }),1.4)
 for(let s of sides){
  pouch(torso,s*121,1109,132,65,96,47)
  box('Webbing',torso,s*66,1110,150,19,71,11)
  hipCase(s)
  buckle(torso,s*122,1106,174,28,31)
  for(let i=0;i<4;i++)oval('Black',torso,s*(36+i*8),1108,148,1.9,2,1.5)
 }
 box('Webbing',torso,0,1110,149,76,59,14)
 buckle(torso,0,1110,160,63,50)
 box('Alloy',torso,0,1110,164,35,36,6)
}

function arms(s){
 const name=side(s),arm=name+'Arm',elbow=name+'ForeArm',hand=name+'Hand'
 const b=y=>bind(y,[arm,[1254,60,elbow],[1032,24,hand]])
 const rows=arr=>arr.map(([y,x,...rest])=>[y,x*s,...rest])
 loft('Shell',b,rows([[1191,248,-2,56,60],[1222,245,-4,62,66],[1255,240,-7,65,71],[1267,241,-6,60,64],[1278,241,-6,67,74],[1291,240,-6,69,76],[1305,239,-6,60,69],[1324,236,-6,66,75],[1337,234,-5,70,77],[1347,234,-5,65,76],[1365,232,-4,69,78],[1408,226,-3,74,82],[1431,223,-2,73,81],[1440,221,-2,76,84],[1485,212,0,78,86],[1523,203,0,80,92],[1550,201,2,75,88],[1577,194,2,64,79],[1594,185,2,48,60],[1602,181,2,22,35],[1604,175,2,1,1]]),{crease:3.8,phase:s,shape(p,l,q,a,v){p[1]+=13*sin(a*2+p[1]*.023)*sin(v*pi)-6*cl((p[1]-1500)/80); p[2]+=s*l*cl((p[1]-1340)/170)*7}})
 loft('Canvas',b,rows([[1175,249,1,53,54],[1179,249,1,65,69],[1186,249,1,67,71],[1205,247,0,65,70],[1222,245,-1,68,73],[1230,245,-1,63,68],[1236,244,-3,69,75],[1248,244,-3,68,73],[1256,244,-4,62,69]]),{crease:2.7,phase:s,shape(p,l,q){p[1]+=8*l*s}})
 strip('Shell',b,[[s*312,1189,13],[s*315,1219,16],[s*311,1250,12],[s*309,1297,6]],28,5,[0,0,1])
 oval('Rivet',b,s*313,1286,7,3,6,6)
 // Slanted shoulder patch with a two-part compass crest.
 box('Leather',arm,s*287,1469,25,15,108,88,7,-.02,-s*.32,s*.17)
 const patch=(dx,dy)=>[s*(298-.17*dy-.32*dx),1469+dy,28+dx]
 for(const line of [[[0,36],[24,0],[0,-36],[-24,0],[0,36]],[[0,27],[0,-26]],[[16,-5],[0,8],[-16,-5]]]){
  for(let i=1;i<line.length;i++)tube('Insignia',arm,[patch(...line[i-1]),patch(...line[i])],1.8)
 }
 loft('Profile',b,rows([[1027,267,32,30,37],[1062,266,26,35,40],[1094,263,19,40,45],[1127,259,13,47,51],[1161,254,6,53,57],[1196,249,0,54,60],[1227,246,-3,49,56]]),{shape(p,l,q,a,v){p[3]=.61+.10*l;p[4]=.983-.134*v;p[0]+=1.6*sin(a*6+v*2);p[5]=(.65+.12*q+.06*cos(9*a+3*v))*(1-.45*pow(v,4))}})
 loft('Boot',b,rows([[1014,268,34,34,40],[1025,268,33,38,43],[1055,267,29,40,44],[1062,266,28,35,42]]))
 loft('Rubber',b,rows([[1027,268,33,39,44],[1050,267,30,41,45]]))
 if(s>0){
  oval('Alloy',b,307,1041,39,11,22,22);oval('Black',b,316,1041,39,4,17,17)
  for(let z of [30,45])tube('Thread',b,[[320,1041,39],[320,z===30?1048:1031,z]],1.3)
 }
 loft('Leather',hand,rows([[916,264,32,14,34],[931,269,33,25,47],[946,272,34,30,50],[978,273,35,31,48],[1005,270,34,32,43],[1028,267,33,31,37]]),{crease:1.4})
 box('Boot',hand,s*300,975,35,10,57,65,5)
 for(let j=0;j<4;j++){
  const digit=name+['Index','Middle','Ring','Pinky'][j],z=69-j*23,h=[870,863,871,885][j]
  const finger=y=>bind(y,[digit,[900,12,digit+'Tip']])
  const x=269+sin(j)*3
  oval('Rubber',hand,s*293,944,z,9,15,10)
  loft('Boot',finger,rows([[907,x-5,z,11,10],[912,x-3,z,14,11],[930,x,z,15,12],[943,x,z,13,11]]),{n:18})
  loft('Profile',finger,rows([[h,239,z-3,1,1],[h+2,240,z-3,7,7],[h+7,244,z-2,11,9],[h+15,253,z,10,9],[900,x-8,z,11,10],[911,x-4,z,10,10],[923,x,z,10,10]]),{n:18,shape(p,l,q,a,v){p[3]=.59+l*.052;p[4]=.98-.067*v;p[5]=.66}})
 }
 loft('Boot',name+'Thumb',rows([[945,238,83,11,14],[957,241,79,16,16],[978,249,67,18,18],[1006,264,57,11,12]]))
 oval('Skin',name+'Thumb',s*235,939,83,12,24,12,-s*.36)
}
// Tailor the cargo cloth in millimetres. Rings get closer together at the
// boot lip, where a few millimetres separate each crease from its shadow.
function trousers(s,b){
 const rings=[
  // height, centre X/Z, half width/depth
  [237,146,-8,54,60],[257,145,-8,58,64],[263,145,-8,61,68],
  [267,145,-8,69,76],[273,144,-8,74,80],[282,144,-9,74,79],
  [295,144,-9,69,74],[314,143,-9,71,75],[349,141,-8,69,72],
  [395,138,-7,73,77],[430,136,-5,75,80],[481,133,-5,75,80],
  [509,131,-1,72,75],[532,129,3,76,81],[560,126,9,76,81],
  [599,121,14,74,80],[634,120,14,74,80],[662,117,13,78,82],
  [685,116,11,81,86],[721,113,9,85,92],[749,110,7,88,97],
  [777,109,6,90,98],[836,103,4,95,101],[862,99,1,94,103],
  [882,96,0,101,109],[901,91,-1,98,108],[924,85,-1,101,115],
  [954,80,0,102,119],[985,77,0,101,116],[1030,75,0,97,109],[1091,72,0,89,101]
 ]
 const sections=[rings[0]]
 for(let i=1;i<rings.length;i++){
  const lo=rings[i-1],hi=rings[i]
  const step=hi[0]<=350?3:hi[0]<=481||hi[0]>954?10:5.5
  const n=Math.ceil((hi[0]-lo[0])/step)
  for(let j=1;j<=n;j++)sections.push(lo.map((v,k)=>mix(v,hi[k],j/n)))
 }
 const smooth=t=>cl(t)**2*(3-2*cl(t))
 const bell=t=>exp(-t*t)
 // Each fold has a centre angle, angular reach, rising slope, curvature,
 // width and depth. The underside pinches sharper than the outward roll.
 const folds=[
  [288+s*3, .23,1.13,  9*s, -7,  9,7.6],
  [308-s*6,-.51, .83,-18,    6, 10,6.7],
  [325+s*5, .57, .95, 25,   -6, 13,5.3],
  [349-s*8,-.66, .71,-28,    9, 15,3.6],
  [296,     1.97,.91, 15,   -6, 10,6.2],
  [311+s*6,-2.02,.86,-21,   -5, 11,5.8],
  [284,     3.02,1.1,-12*s,  6,  8,5.6],
  [330,     2.92,.86, 26,    5, 14,4.8],
  [485+s*6, .25, .95,-28,  -13, 15,4.6],
  [510,    -1.08,.72, 27,   10, 13,5.2],
  [549,     2.12,.83,-38,   11, 16,5.0],
  [571-s*5,-2.76,.92, 22,   -9, 13,5.4],
  [607+s*4, 2.89,1.1,-17,   13, 12,6.4],
  [643,    -2.13, .8, 30,   -6, 13,5.1],
  [674,     2.33,.91,-29,   -4, 16,5.5],
  [692+s*5,-.24, .98, 32,    7, 14,7.2],
  [708-s*6, .61, .76,-29,    8, 12,5.9],
  [734,    -.82, .83,-21,    7, 12,4.3],
  [796+s*4, .55, .95,-28,   -9, 14,5.6],
  [832-s*7,-.36,1.04, 46,   -8, 19,7.1],
  [865+s*5, .67, .85,-35,   12, 15,5.4],
  [890,    -.64, .85, 28,    4, 13,4.1],
  [805,     2.62,.93, 31,   -6, 15,4.5],
  [855,    -2.78,1.1,-45,    7, 19,5.1]
 ]
 loft('Cargo',b,sections.map(([y,x,...p])=>[y,x*s,...p]),{
  n:64,seam:-s*pi/2,shape(p,l,q,a){
   const y=p[1],angle=s*a
   const above=smooth((y-267)/12)
   const band=smooth((y-731)/17)*smooth((794-y)/17)
   const knee=smooth((y-508)/21)*smooth((694-y)/23)*smooth((q-.52)/.21)
   const room=above*(1-band)*(1-knee)*(1-.16*smooth((y-660)/65))
   let dr=0,shade=0
   for(const [h,centre,span,tilt,bend,w,depth] of folds){
    if(abs(y-h)>abs(tilt)+abs(bend)+w*3)continue
    const d=angle-centre-.09*s
    const t=sin(d),weight=exp(-2.6*(1-cos(d))/(span*span))
    const z=(y-h-(tilt+4*s)*t-bend*t*t-2.3*sin(4*d+s))/w
    const crest=bell(z),valley=bell((z+1.04)/.65)
    dr+=weight*depth*(crest-.74*valley)
    shade+=weight*(.14*crest-.31*valley)
   }
   const gather=bell((y-303)/54)
   const warp=angle+.13*sin(y*.024+2*angle+s)
   dr+= (2.2+gather*1.6)*sin(5*warp+s)+1.35*cos(9*warp-y*.012)
   dr+= 1.15*sin(3*angle+y*.055+s)
   // Keep the thigh webbing exposed and leave clearance beneath the pads.
   p[0]+=l*(room*dr-band*1.4-knee*3)
   p[2]+=q*(room*dr-band*1.6-knee*2.8)
   p[1]+=above*bell((y-281)/38)*(3*sin(2*angle+s)+2*cos(5*angle))
   // Compress the fabric against the back of the calf pocket. Fade the
   // indentation outside its footprint to keep the adjacent folds intact.
   const pocket=smooth((y-317)/23)*smooth((487-y)/19)*smooth((57-abs(p[2]-1))/21)
   const limit=202-.096*(p[2]-1)-.07*(y-405)
   p[0]-=s*pocket*Math.max(0,s*p[0]-limit)
   if(y>906){
    p[0]*=1-.085*cl((y-906)/55)
    p[2]*=1-.14*cl((y-906)/53)
   }
   // Continuous weave down the leg, with the texture join on the inseam.
   p[4]=(1091-y)/(1091-237)
   p[5]=cl((.87+.1*cos(2*a)+room*shade-.15*band-.24*knee)*(.52+.48*above))
  }
 })
}
function legs(s){
 const name=side(s),leg=name+'Leg',up=name+'UpLeg',foot=name+'Foot'
 const b=y=>bind(y,['Hips',[1030,100,up],[605,76,leg],[133,28,foot]])
 const rows=arr=>arr.map(([y,x,...rest])=>[y,x*s,...rest])
 trousers(s,b)
 // Reinforced knee panels following the curvature of each leg.
 grid('Boot',b,24,14,(u,v)=>{
  const a=(u-.5)*1.52, y=526+v*150+9*cos(a*3)*(2*v-1)
  return [s*(122+(605-y)*.079)+sin(a)*84,y,12+cos(a)*87+4*sin(v*pi),u,1-v]
 })
 for(const j of [-1,1])tube('Seam',b,Array.from({length:7},(_,i)=>[s*123+(i-3)*18,602+j*(49+8*cos(i-3)),103-(i-3)**2*2.4]),1.6)
 loft('Webbing',up,rows([[748,110,7,92,101],[777,109,6,93,102]]))
 box('Shell',up,s*186,750,11,62,187,145,14,.04,-s*.15,s*.08)
 box('Canvas',up,s*213,730,17,26,137,129,11,0,-s*.16,s*.08)
 box('Shell',up,s*218,815,16,28,70,151,10,0,-s*.16,s*.08)
 for(let i of sides){
  box('Leather',up,s*(231-7*i),787,14+i*42,10,84,21,3,0,-s*.16,s*.08)
  oval('Alloy',up,s*(237-7*i),757,14+i*42,3,5,5)
 }
 box('Shell',leg,s*195,405,1,33,131,89,12,0,-s*.1,s*.07)
 box('Canvas',leg,s*210,447,2,10,38,91,5,0,-s*.1,s*.07)
 // Hiking boots. Layered tread, welt, vamp, tongue, lace hooks and padded ankle.
 const shoe=y=>foot
 for(const k of sides){
  // Piped knee panel and double-stitched cargo pocket gusset.
  tube('Seam',b,[[s*129+k*58,531,73],[s*123+k*58,593,78],[s*119+k*58,667,77]],1.8)
  tube('Edge',up,[[s*(232-9*k),682,15+53*k],[s*(235-9*k),720,15+53*k],[s*(227-9*k),788,15+53*k]],1.35)
  tube('Seam',foot,[[s*154+59*k,44,136],[s*154+55*k,65,124],[s*154+40*k,84,120],[s*154+27*k,92,108]],2)
  tube('Seam',foot,[[s*154+60*k,46,31],[s*154+56*k,76,43],[s*151+47*k,117,44],[s*151+45*k,169,41],[s*149+45*k,229,40]],2.5)
 }
 loft('Leather',foot,rows([[39,154,-53,62,35],[54,154,-52,60,36],[94,151,-51,57,24],[108,151,-50,54,22]]),{power:.69})
 loft('Boot',foot,rows([[143,150,-6,57,65],[148,150,-6,59,66],[160,149,-7,57,66],[165,149,-7,56,64]]))
 loft('Leather',foot,rows([[199,148,-9,61,69],[203,148,-9,62,70],[221,147,-9,62,69],[224,147,-8,61,68]]))
 box('Rubber',foot,s*206,212,10,12,30,37,5,0,-s*.22)
 for(const j of sides)oval('Alloy',foot,s*212,212,j*10+11,3,4,4)
 tube('Leather',foot,[[s*153,192,-71],[s*150,253,-87],[s*150,273,-76],[s*148,252,-61]],6)
 
 const sole=[[7,154,48,.1,.1],[7,154,48,66,134],[13,154,48,70,138],[28,154,48,70,138],[34,154,48,68,138],[39,154,48,68,135]]
 loft('Rubber',shoe,rows(sole),{power:.57})
 box('Rubber',foot,s*154,14,47,122,14,240,7)
 for(let j=0;j<10;j++)for(let k of sides)box('Black',foot,s*154+31*k,7,-68+j*25,61,14,18,3,0,k*.22)
 loft('Edge',shoe,rows([[29,154,48,71,139],[32,154,48,71,139]]),{power:.57})
 loft('Boot',shoe,rows([[33,154,48,68,135],[49,154,48,67,134],[60,154,48,66,130],[73,153,42,63,118],[83,152,33,61,101],[98,151,16,59,84],[119,151,1,58,69],[132,150,-4,58,67],[151,150,-5,55,62],[175,149,-7,54,63],[188,148,-7,56,65],[218,147,-8,57,67],[244,146,-8,58,67],[268,145,-8,61,67]]),{power:.75,crease:1.25})
 loft('Leather',leg,rows([[228,147,-7,60,70],[238,147,-7,64,71],[259,146,-9,67,74],[269,145,-9,61,68]]))
 strip('Leather',foot,[[s*151,81,136],[s*151,98,103],[s*151,120,72],[s*149,160,61],[s*147,238,65],[s*146,258,64]],60,6)
 const lace=(j,k)=>[s*(152-j*.75)+k*32,[93,106,124,145,166,187,208,228][j],[105,85,65,56,55,56,56,57][j]]
 for(let k of sides){
  strip('Boot',foot,[[s*153+k*63,44,-29],[s*151+k*57,71,-37],[s*151+k*51,131,-29],[s*151+k*54,232,-20]],21,6,[0,0,1])
  strip('Boot',foot,Array.from({length:8},(_,j)=>lace(j,k)),17,7)
  for(let j=0;j<8;j++){
   let [x,y,z]=lace(j,k)
   oval('Alloy',foot,x,y,z+4,5,5,3)
   if(j===7)continue
   const [X,Y,Z]=lace(j+1,-k)
   tube('Seam',foot,[[x,y,z+6],[(x+X)/2,(y+Y)/2,(z+Z)/2+17+2*k],[X,Y,Z+6]],2.8)
  }
 }
}

function pack(){
 const b='Backpack'
 box('Leather',b,0,1320,-134,316,364,79,33)
 box('Shell',b,0,1328,-212,302,399,172,58)
 box('Boot',b,0,1174,-210,302,109,175,37)
 box('Canvas',b,0,1297,-296,230,235,64,23)
 box('Shell',b,0,1453,-242,332,164,202,49)
 strip('Webbing',b,[[-66,1516,-239],[-49,1561,-231],[46,1561,-231],[66,1516,-239]],28,8,[0,0,1])
 for(const s of sides){
  pouch(b,s*151,1291,-211,79,223,130,-1,'Shell')
  const pts=[[s*68,1153,-290],[s*68,1206,-331],[s*68,1314,-334],[s*68,1377,-341],[s*68,1462,-347],[s*68,1516,-331],[s*68,1536,-285],[s*68,1538,-208]]
  strip('Webbing',b,pts,30,6)
  buckle(b,s*68,1360,-346,39,37)
  box('Leather',b,s*68,1320,-345,24,72,7)
  for(const h of [1240,1330])strip('Leather',b,[[s*140,h,-137],[s*186,h,-157],[s*193,h,-210],[s*186,h,-263],[s*139,h,-284]],23,5,[0,1,0])
  tube('Edge',b,[[s*134,1166,-281],[s*132,1295,-299],[s*136,1399,-310],[s*144,1474,-330],[s*119,1525,-312]],2.1)
 }
 for(let i=0;i<3;i++)box('Webbing',b,0,1226+i*35,-332,187,19,5)
 box('Boot',b,0,1445,-344,79,55,7)
 for(let i=0;i<3;i++)box('Thread',b,0,1433+i*9,-349,41-i*4,2,3)
}
export function gear(){
 upper();pack()
 for(const s of sides){arms(s);legs(s)}
}

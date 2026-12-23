import * as T from '../sbaak-3d/vendor/three.core.js'
import {grid as sheet,V,rand as r,cl,mix,pi,tau} from './mesh.mjs'
const {sin,cos,abs,exp,pow}=Math
const smooth=x=>cl(x)**2*(3-2*cl(x))
const bell=(x,w)=>exp(-((x/w)**2))
const hairline=a=>{
 const t=abs(a)
 const landmarks=[[0,.42],[.37,.443],[.57,.461],[.76,.425],[1.02,.19],[1.34,.084],[1.65,.033],[1.92,-.196],[2.28,-.60],[2.7,-.83],[pi,-.83]]
 let j=1
 while(j<landmarks.length-1&&t>landmarks[j][0])j++
 const [a0,y0]=landmarks[j-1],[a1,y1]=landmarks[j]
 return mix(y0,y1,smooth((t-a0)/(a1-a0)))+.022*sin(11*a)+.015*sin(22*a)
}
export function mhHair({pos,idx,tf}){
 const origin=V(0,1.719,.046),body=new T.BufferGeometry()
 body.setAttribute('position',new T.Float32BufferAttribute(pos,3));body.setIndex(idx)
 const mesh=new T.Mesh(body,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster()
 const dir=(a,e)=>V(sin(a)*cos(e),sin(e),cos(a)*cos(e))
 const n=128,m=62,R=[]
 for(let i=0;i<n;i++)for(let j=0;j<=m;j++){
   ray.set(origin,dir(i*tau/n,mix(-1,pi/2,j/m)))
   R.push(ray.intersectObject(mesh)[0]?.distance||.082)
 }
 const at=(a,e,h=0)=>{
  const t=(1+a/tau)%1*n,i=Math.floor(t),q=cl((e+1)/(1+pi/2))*m,j=Math.min(Math.floor(q),m-1)
  const get=k=>mix(R[k*(m+1)+j],R[k*(m+1)+j+1],q-j)
  const d=mix(get(i%n),get((i+1)%n),t-i)+h*.001
  return tf(...origin.clone().addScaledVector(dir(a,e),d).toArray())
 }
 const bulk=(a,e)=>(4.2+8*bell(a,1.24)*bell(e-.84,.67)+3*sin(3*a+e)*sin(e*4))*smooth((e-hairline(a))/.21)
 sheet('Hair','Head',118,34,(u,v)=>{
  const a=tau*(u-.5),e=mix(hairline(a),pi/2,v)
  return [...at(a,e,bulk(a,e)*.55-1.9+2*smooth(v/.12)).toArray(),u*6,v*2,.42]
 })
 // A curved ribbon runs along the scalp. Finer strands share its flow and fan out near the tips.
 const center=V(0,1799,20)
 function lock(pts,w,tint,threads=4,greying=0){
  const curve=new T.CatmullRomCurve3(pts),steps=pts.length>7?17:13
  const frames=[],phase=r()*tau
  for(let i=0;i<=steps;i++){
   const t=i/steps,p=curve.getPoint(t),d=curve.getTangent(t)
   const side=d.clone().cross(p.clone().sub(center)).normalize()
   const up=side.clone().cross(d).normalize()
   frames.push({p,side,up})
  }
  for(let k=-1;k<threads;k++){
   const base=k<0,grey=!base&&r()<greying
   const offset=base?0:(r()-.5)*1.82,seed=r()*tau
   const spread=base?w:.14+r()*.38
   const shade=tint*(grey?.42+r()*.42:base?.58:.73+r()*.6)
   sheet(grey?'Ash':'Hair','Head',base?4:1,steps,(u,t,i,j)=>{
    const {p,side,up}=frames[j],s=2*u-1
    const fan=pow(1-.999*t,.73)*(.28+.8*smooth(t/.25))
    const lateral=base?0:w*(offset*fan+.22*sin(t*8+seed)*sin(t*pi)+.32*t*t*sin(seed))
    const lift=base?1.18*(1-s*s)*fan:sin(pi*t)*(.85+1.45*sin(seed+phase+5*t)+(.85+sin(seed*13)*.7))+s*s*(-.2)
    const point=p.clone().addScaledVector(side,lateral+s*spread*fan).addScaledVector(up,lift)
    return [...point.toArray(),seed+u*(base?.22:.03),t*.58+phase,cl(shade*(.78-.21*s*s+.22*sin(t*pi)))]
   })
  }
 }

 // Flow over the sides and nape follows the distance to the hairline.
 for(const s of [-1,1])for(let j=0;j<196;j++){
  const a=.63+r()*2.47,q=r(),e0=hairline(s*a),e=mix(e0,1.39,q**1.25),p=[],f=r()*tau
  const shift=.34+r()*.51,drop=.32+r()*.55
  for(let k=0;k<8;k++){
   const t=k/7,b=a+shift*t+.05*sin(t*6+f)
   const yaw=Math.atan2(s*sin(b),cos(b))
   const v=Math.max(hairline(yaw)-.084*t,e-drop*t+.074*sin(t*6+f)+.075*sin(t*pi))
   const h=bulk(yaw,v)+sin(t*pi)*(1.6+3.2*sin(f+7*t))-(k===0?3:k===7?1.2:0)
   p.push(at(yaw,v,h))
  }
  lock(p,1.2+r()*2.7,.94+r()*.31,4,.06+.42*bell(a-1.17,.47)*bell(e-.27,.4))
 }
 // An asymmetric part above the right eyebrow, sweeping across the crown.
 for(let j=0;j<115;j++){
  const a=-1.13+r()*2.24,f=r()*tau,depth=r()**2
  const e0=hairline(a)+depth*.94,span=.63+r()*.64
  const sweep=a>.28?.29+r()*.48:-.45-r()*.54
  const p=[]
  for(let k=0;k<=9;k++){
    const t=k/9,b=a+sweep*sin(pi*t)+.09*sin(7*t+f)
    const v=e0+t*span+.05*sin(t*9+f),yaw=v>pi/2?Math.atan2(-sin(b),-cos(b)):b
    const e=v>pi/2?pi-v:v
    p.push(at(yaw,e,bulk(yaw,e)+sin(pi*t)*(5+4.5*sin(t*11+f))-(k===0?3:0)))
  }
  lock(p,1.22+r()*3.1,.85+r()*.4,5,.018)
 }

 // Loose locks at the part and above the forehead. Coordinates in the same frame as the skull.
 const guides=[
 [[29,1851,90],[24,1875,118],[-4,1874,133],[-30,1856,132],[-33,1836,127],[-27,1819,127],[-29,1801,124]],
 [[36,1851,92],[29,1877,117],[8,1882,131],[-15,1872,137],[-25,1855,135],[-42,1842,119],[-52,1821,109]],
 [[32,1863,89],[25,1884,109],[4,1893,117],[-24,1883,131],[-51,1862,111],[-64,1842,92],[-75,1831,60]],
 [[21,1859,100],[12,1880,123],[-3,1870,134],[-7,1852,132],[-20,1839,133],[-26,1840,125]],
 [[38,1860,98],[49,1875,113],[61,1868,102],[69,1849,89],[76,1844,67],[71,1827,49]],
 [[19,1870,95],[34,1879,120],[49,1865,121],[52,1849,115],[49,1832,101]],
 [[18,1889,72],[5,1899,96],[-19,1896,113],[-41,1879,114],[-70,1874,81],[-82,1848,55],[-85,1837,34]],
 [[43,1871,68],[40,1892,98],[21,1893,109],[-10,1887,125],[-42,1883,114],[-60,1861,103],[-69,1859,83]],
 [[7,1869,93],[24,1888,110],[36,1889,115],[61,1884,96],[78,1868,71],[82,1850,56],[86,1843,24]]
 ]
 for(let i=0;i<guides.length;i++)for(let j=0;j<(i===0?3:7);j++){
  const f=r(),q=r()-.5,w=r()*2+1
  let pts=guides[i].map(([x,y,z],k)=>{
   const t=k/(guides[i].length-1)
   return V(x+q*14+3*sin(k+f*7),y+f*14-4+4*sin(k*1.9+f*5),z+q*7+3*cos(t*4+q*6)-4)
  })
  lock(pts,i===0?.46:w*.74,1.26,6,.01)
 }
 for(let j=0;j<56;j++){
   const t=r(),y=1876+t*22,q=r()*tau
   const pts=[[42,y-29,85],[44,y-4,105],[28,y+2,119],[3,y,123],[-18,y-5,128],[-39,y-7,116],[-58,y-14,99],[-77,y-18,63],[-80,y-42,35]]
   lock(pts.map(([x,h,z],k)=>V(x+7*sin(k*1.7+q),h+9*sin(q+k*1.36),z-t*18+6*cos(q+k*1.6))),.6+r()*2,1.12,4,.015)
 }
 for(const s of [-1,1]){
  for(let i=0;i<46;i++){
   const t=r(),p=r()*tau
   lock([[62,1841,84],[71,1837,73],[78,1831,49],[84,1835,30],[86,1838,0],[80,1831,-27]].map(([x,y,z],k)=>
    V(s*(x+r()*4-4.1),y-t*28+6*sin(p+k),z-t*7)),.36+r()*.77,1.08,5,.55)
  }
  for(let i=0;i<9;i++){
   const z=47+r()*13
   lock([V(s*69,1818,z+10),V(s*73,1803,z+4),V(s*(69+r()*2),1789,z-2),V(s*66,1758+r()*27,z-3)],.68,.9,3,.45)
  }
  for(let i=0;i<53;i++){
   const a=s*(2.21+r()*.90),e=hairline(a),m=at(a,e,3.8)
   lock([at(a-.12,e+.36,1),at(a,e+.15,6),m,m.clone().add(V(-s*3,-11-r()*13,6+r()*5))],1.1,.73,3,.06)
  }
 }

 // Follow the occipital curve downward, breaking up the highlight on the back of the head.
 for(let i=0;i<164;i++){
  const a=1.35+r()*3.58,v=r()*1.70-.47,p=[],f=r()*tau,stretch=.53+r()*.38
  for(let j=0;j<7;j++){
   const t=j/6,b=a+.14*sin(t*6+f)+.27*sin(a)*t
   const yaw=Math.atan2(sin(b),cos(b))
   const e=Math.max(hairline(yaw)-.02*t,v-stretch*t+.08*sin(t*5+f))
   const h=bulk(yaw,e)+sin(t*pi)*(4+3*sin(f+6*t))-(j===0?3:0)
   p.push(at(yaw,e,h))
  }
  lock(p,1+r()*1.56,1.2,3,.014)
 }
 for(let i=0;i<19;i++){
  const f=r(),b=r(),x=11+f*39
  lock([V(x,1859,92),V(x-13,1870+b*15,116-9*f),V(x-21,1861+13*b,130-f*12),V(x-29,1856+10*b,134-10*f),V(x-36,1836+24*b,122-10*f)],.7+r()*.9,.83,3,.02)
 }
}
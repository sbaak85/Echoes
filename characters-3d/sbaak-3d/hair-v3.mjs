import {surface,sat} from './work-mesh.mjs';
import {point} from './rig.mjs';

// Each guide travels from forehead/temple around the head to the nape.
// Columns progress from centre to side. The last turns above the ear.
const guides=[
 [[0,284,81],[0,260,85],[0,231,72],[0,217,38],[0,216,5],[0,222,-28],[0,244,-53],[0,281,-65],[0,319,-60],[0,345,-49],[0,359,-37],[0,362,-29]],
 [[17,280,77],[21,259,84],[23,235,68],[23,221,38],[22,219,5],[22,227,-28],[21,245,-50],[19,281,-62],[18,318,-57],[16,345,-46],[13,358,-35],[12,362,-27]],
 [[32,280,70],[37,260,73],[39,242,61],[40,232,34],[39,230,4],[39,237,-25],[37,252,-42],[35,283,-54],[34,317,-50],[29,345,-39],[26,356,-29],[22,359,-22]],
 [[43,291,64],[49,271,63],[51,252,49],[53,248,28],[53,247,3],[52,252,-20],[49,267,-34],[47,290,-41],[44,316,-39],[40,339,-31],[36,350,-22],[31,354,-14]],
 [[48,306,54],[55,280,49],[58,269,39],[60,263,24],[61,264,4],[60,271,-12],[58,279,-24],[55,296,-29],[52,314,-28],[47,335,-23],[42,351,-16],[35,356,-9]],
 [[52,321,41],[56,298,34],[59,287,29],[61,282,18],[62,282,6],[61,290,-5],[60,295,-14],[58,305,-18],[55,317,-17],[51,331,-15],[46,347,-9],[39,354,-4]],
 [[54,324,32],[56,310,28],[58,309,23],[59,310,15],[60,310,6],[59,311,-3],[58,307,-8],[56,314,-10],[54,322,-9],[51,332,-7],[47,340,-4],[41,345,0]],
 [[52,338,28],[55,328,25],[56,322,21],[56,319,15],[56,319,8],[56,321,2],[55,325,-4],[54,330,-5],[52,330,-4],[50,337,-2],[47,346,1],[40,353,6]]
];
const {sin,cos,PI,abs}=Math;
const smooth=x=>sat(x)**2*(3-2*sat(x));
function cubic(a,b,c,d,t){
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
}
function path(values,f){
 const k=Math.min(values.length-2,Math.floor(f));
 const a=values[Math.max(k-1,0)],b=values[k],c=values[k+1],d=values[Math.min(k+2,values.length-1)];
 return b.map((v,i)=>cubic(a[i],v,c[i],d[i],f-k));
}
function scalp(u,t){
 const edge=abs(u),side=Math.sign(u);
 const spread=.115*sin(PI*edge)*sin(PI*sat(t/.70));
 const guide=path(guides.map(g=>path(g,t*11)),(edge+spread)*7);
 const [x,y,z]=guide;
 const w=sin(PI*t), top=1-edge**2;
 const wave=sin(9*t+u*4)*2.1+sin(17*t-u*8)*.9;
 const drift=(-10*sin(PI*t*2)+wave*1.65)*w*top+4*sin(PI*sat(t/.29))*top;
 const lift=sin(PI*sat(t/.48))*(3+1.5*sin(8*u))*top;
 const trim=.022*smooth((x-42)/18)*smooth((320-y)/43);
 const fill=3.3*smooth((x-38)/17)*smooth((z-10)/18)*smooth((327-y)/20);
 return [side*(x*(1-trim)+fill)+drift,y-lift+w*wave*.6+4*smooth((274-y)/50),z+w*wave*.5];
}
function vertex(u,t,height,shade,tex,along){
 const [x,y,z]=scalp(u,t);
 const direction=[x/59,(y-293)/78,(z-10)/78];
 const r=height/Math.hypot(...direction);
 const pos=point(x+r*direction[0],y+r*direction[1],z+r*direction[2],'Head');
 return {position:pos,bone:'Head',shade,tex,along};
}
const square=(n,m,fn)=>surface(Array.from({length:m+1},(_,i)=>Array.from({length:n+1},(_,j)=>fn(1-j/n,i/m))),p=>[19,p.tex,p.along],()=>0,false,true);
export function hair(){
 square(144,76,(a,t)=>{
   const u=2*a-1;
   const root=smooth(t/.039), tip=smooth((1-t)/.105);
   const edge=smooth((1-abs(u))/.062);
   const grain=sin(84*u+4*t+sin(u*21))+sin(51*u-3*t)*.84;
   const raised=(.8*grain+.44*sin(181*u+5*t)+.8)*edge;
   const cut=-3.6*(1-root)-7*(1-tip)-2.2*(1-edge);
   return vertex(u,t,raised+cut,.58+.22*edge*root*tip+.08*grain,.01+.98*a,.01+.98*t);
 });
 // Layered curved locks with tapered tips. V follows the length of every lock.
 let seed=442;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let layer=0;layer<3;layer++){
  const n=[31,44,55][layer];
  for(let i=0;i<n;i++){
   const center=((i+.5+(rand()-.5)*.45)/n*2-1)*.981;
   const width=(1.05+rand()*.68)/n*(layer===2?.52:1);
   const phase=rand()*2*PI;
   const start=layer===0?rand()*.034:layer===1?.24+rand()*.25:rand()*.65;
   const end=layer===0?.53+.33*rand():layer===1?.90+.086*rand():Math.min(.979,start+.21+rand()*.21);
   const high=(layer===0?2.8:layer===1?2.2:3.6)+rand()*1.65;
   const tint=.88+rand()*.38;
   const base=.07+rand()*.86;
   square(layer===2?5:9,layer===2?17:31,(a,v)=>{
     const t=start+(end-start)*v;
     const ease=smooth(v/.19)*smooth((1-v)/.32);
     const k=2*a-1;
     const curl=sin(11*t+phase)*.018+sin(t*23+phase)*.007;
     const mid=center+curl*(1-abs(center)**3)+.017*sin(PI*v)*Math.sign(center);
     const u=Math.max(-.997,Math.min(.997,mid+k*width*(.16+.84*Math.sqrt(ease))));
     const edge=smooth((1-abs(u))/.12);
     const body=(1-k*k)*ease;
     const h=(high+1.75)*body*(.70+.30*sin(phase+t*13))*edge-1.65;
     return vertex(u,t,h,tint*(.54+.56*body),base+k*width*.42,.02+.955*t);
   });
  }
 }

 // Temple locks follow the skin from immediately in front of each ear
 // into the combed-back mass; roots and tips lie below the surface.
 for(const side of [-1,1]){
   for(let i=0;i<18;i++){
     const k=i/17, tip=341-28*k+rand()*5, z0=24+24*k;
     const root=50.5-5.4*k*k;
     const guide=[[root,tip,z0],[root+2.6,tip-6,z0+1.8],[56.4-4*k,320-14*k,z0+1],[57.4-2*k,311-14*k,20+24*k],[59,301-14*k,15+19*k],[60,296-9*k,4+14*k],[55,299-13*k,-11+13*k]];
     const tex=.07+.86*rand(),size=1.35+rand()*1.5;
     square(5,14,(a,t)=>{
       const [x,y,z]=path(guide,6*t),across=side*(1-2*a),span=sin(PI*t)**.68;
       const width=span*size*across;
       const pos=point(side*(x+span*(1-across*across)*1.22),y-width*t,z+width*(1-t),'Head');
       return {position:pos,bone:'Head',shade:.72+.27*span,tex:tex+.018*across,along:.06+.76*t};
     });
   }
 }
}

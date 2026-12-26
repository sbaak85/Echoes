// One curve on a grid: drag points, double-click to add, right-click or Delete to remove. A point can also be
// moved with the arrow keys or, once picked with A, the D-pad.
const SVG='http://www.w3.org/2000/svg',svgEl=(n,a={},...kids)=>{const e=document.createElementNS(SVG,n);for(const k in a)e.setAttribute(k,a[k]);e.append(...kids);return e}
function curveEditor(host,{onLive,onCommit}){
 const W=348,H=214,L=40,R=10,Top=12,B=30
 const root=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'group'});host.append(root)
 let def,curve,ghost,bands,picked=0,drag=null,live=null
 const X=x=>L+(x-def.x[0])/(def.x[1]-def.x[0])*(W-L-R),Y=y=>H-B-(y-def.y[0])/(def.y[1]-def.y[0])*(H-Top-B)
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tidy=(v,step)=>+(Math.round(v/step)*step).toFixed(6)
 const line=c=>{let d='';for(let i=0;i<=160;i++){const x=def.x[0]+(def.x[1]-def.x[0])*i/160;d+=(i?'L':'M')+X(x).toFixed(1)+' '+clamp(Y(curveAt(c,x)),Top-6,H-B+4).toFixed(1)}return d}
 const locked=i=>def.lock==='last'&&i===curve.points.length-1||def.lock==='first'&&i===0
 const edge=i=>def.lock&&(i===0||i===curve.points.length-1)   // these two stay at the ends
 const say=()=>{const p=curve.points[picked];return p?`${def.xName} ${(p[0]*def.xShow).toFixed(def.xDigits)}${def.xUnit}　→　${def.yName} ${(p[1]*def.yShow).toFixed(def.yDigits)} ${def.yUnit}${locked(picked)?'（固定，避免速度跳動）':''}`:''}
 function put(i,x,y,commit){
  const p=curve.points,a=i?p[i-1][0]+def.xStep:def.x[0],b=i<p.length-1?p[i+1][0]-def.xStep:def.x[1]
  if(!edge(i))p[i][0]=clamp(tidy(x,def.xStep),a,b)
  if(!locked(i))p[i][1]=clamp(tidy(y,def.yStep),Math.max(def.y[0],def.least||0),def.y[1])
  draw();onLive();if(commit)onCommit()
 }
 function add(x,y){
  const p=curve.points;x=tidy(x,def.xStep);if(p.length>=8||p.some(q=>Math.abs(q[0]-x)<def.xStep))return
  if(def.lock&&(x<=p[0][0]||x>=p[p.length-1][0]))return
  picked=p.filter(q=>q[0]<x).length;p.splice(picked,0,[x,0]);put(picked,x,y,true);focusPoint()
 }
 function remove(i){if(curve.points.length<3||edge(i))return;curve.points.splice(i,1);picked=Math.min(picked,curve.points.length-1);draw();onLive();onCommit();focusPoint()}
 const focusPoint=()=>root.querySelector(`[data-i="${picked}"]`)?.focus({preventScroll:true})
 function draw(){
  const had=root.contains(document.activeElement);root.replaceChildren()
  // What the height stands for, painted behind the grid: [from, to, colour, name] in the curve's own units.
  for(const [a,b,color,name] of bands||[]){
   const y=Y(Math.min(b,def.y[1])),h=Y(a)-y;root.append(svgEl('rect',{x:L,y,width:W-L-R,height:Math.max(0,h),fill:color,class:'band'}))
   if(name&&h>11)root.append(svgEl('text',{x:W-R-5,y:y+h/2+4,'text-anchor':'end',class:'bandText',style:`fill:${color}`},name))
  }
  for(let i=0;i<=4;i++){
   const x=def.x[0]+(def.x[1]-def.x[0])*i/4,y=def.y[0]+(def.y[1]-def.y[0])*i/4
   root.append(svgEl('path',{d:`M${X(x)} ${Top}V${H-B}M${L} ${Y(y)}H${W-R}`,class:'grid'}),
    svgEl('text',{x:X(x),y:H-B+13,'text-anchor':i===4?'end':i?'middle':'start'},(x*def.xShow).toFixed(def.xShow*(def.x[1]-def.x[0])>12?0:1)),
    svgEl('text',{x:L-5,y:Y(y)+3.5,'text-anchor':'end'},(y*def.yShow).toFixed(def.yShow*(def.y[1]-def.y[0])>12?0:1)))
  }
  root.append(svgEl('text',{x:W-R,y:H-4,'text-anchor':'end',class:'axis'},def.xName+(def.xUnit?'（'+def.xUnit.trim()+'）':'')),svgEl('text',{x:L+5,y:Top+9,class:'axis'},def.yName+'（'+def.yUnit+'）'))
  for(const m of def.marks||[])root.append(svgEl('path',{d:`M${X(m.x)} ${Top}V${H-B}`,class:'mark'}),svgEl('text',{x:X(m.x)+(m.x>.6?-4:4),y:H-B-6,class:'markText','text-anchor':m.x>.6?'end':'start'},m.text))
  root.append(svgEl('path',{d:line(ghost),class:'ghost'}),svgEl('path',{d:line(curve),class:'line'}))
  live=svgEl('circle',{r:4.5,class:'live',visibility:'hidden'});root.append(live)
  curve.points.forEach((p,i)=>{
   const g=svgEl('g',{class:'point'+(i===picked?' is-picked':'')+(locked(i)?' is-locked':''),tabindex:0,'data-i':i,'data-sel':'','role':'button','aria-label':`第 ${i+1} 點`,transform:`translate(${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)})`},svgEl('circle',{r:15,class:'hit'}),svgEl('circle',{r:6,class:'dot'}))
   root.append(g)
  })
  if(had)focusPoint()
  host.dataset.read=say();host.dispatchEvent(new Event('read'))
 }
 const at=e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(root.getScreenCTM().inverse());return [def.x[0]+(q.x-L)/(W-L-R)*(def.x[1]-def.x[0]),def.y[0]+(H-B-q.y)/(H-Top-B)*(def.y[1]-def.y[0])]}
 const pointOf=e=>{const g=e.target.closest?.('.point');return g?+g.dataset.i:-1}
 root.addEventListener('pointerdown',e=>{const i=pointOf(e);if(i<0||e.button)return;e.preventDefault();picked=i;const [x,y]=at(e),p=curve.points[i];drag={id:e.pointerId,dx:p[0]-x,dy:p[1]-y,moved:false};root.setPointerCapture(e.pointerId);draw()})
 root.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const [x,y]=at(e);drag.moved=true;put(picked,x+drag.dx,y+drag.dy)})
 for(const n of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(n,()=>{if(drag?.moved)onCommit();drag=null})
 root.addEventListener('dblclick',e=>{if(pointOf(e)<0)add(...at(e))})
 root.addEventListener('contextmenu',e=>{e.preventDefault();const i=pointOf(e);if(i>=0)remove(i)})
 root.addEventListener('focusin',e=>{const i=pointOf(e);if(i>=0&&i!==picked&&!drag){picked=i;for(const g of root.querySelectorAll('.point'))g.classList.toggle('is-picked',+g.dataset.i===i);host.dataset.read=say();host.dispatchEvent(new Event('read'))}})
 const nudge=(dx,dy,big=1)=>{const p=curve.points[picked];put(picked,p[0]+dx*def.xStep*big,p[1]+dy*def.yStep*big,true)}
 root.addEventListener('keydown',e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
  if(d){e.preventDefault();e.stopPropagation();nudge(...d,e.shiftKey?5:1)}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove(picked)}
 })
 return {nudge,draw,
  show(d,c,g,paint){def=d;bands=paint;if(c!==curve)picked=Math.min(picked,c.points.length-1);curve=c;ghost=g;draw()},
  addMiddle(){const p=curve.points;let i=0;for(let k=1;k<p.length-1;k++)if(p[k+1][0]-p[k][0]>p[i+1][0]-p[i][0])i=k;const x=(p[i][0]+p[i+1][0])/2;add(x,curveAt(curve,x))},
  removePicked(){remove(picked)},
  mark(x){if(x==null||!Number.isFinite(x)){live?.setAttribute('visibility','hidden');return}x=clamp(x,...def.x);live.setAttribute('visibility','visible');live.setAttribute('cx',X(x));live.setAttribute('cy',clamp(Y(curveAt(curve,x)),Top,H-B))}}
}

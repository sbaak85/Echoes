const $=s=>document.querySelector(s),panel=$('#panel'),graph=$('#graph'),status=t=>{$('#status').textContent=t}
let owner='mouse',L=null
const claim=m=>{if(owner===m)return;owner=m;document.body.dataset.mode=m;if(m!=='pad')setAdjust(false)}
document.body.dataset.mode=owner
for(const n of ['pointermove','pointerdown'])addEventListener(n,e=>{if(n==='pointerdown'||e.movementX||e.movementY)claim(e.pointerType==='touch'?'touch':'mouse')},true)
const walker=installSceneWalk({label:'Holt 移動測試場',spawn:[0,0,.02,Math.PI/4],half:5,extent:29,hooks:{owner:()=>owner,claim,step:d=>stepPanel(d),press:()=>pressPanel(),editing:()=>false}})

// ---- What can be tuned ------------------------------------------------------------------
const TOP=16/3.6,KMH=3.6,percent={xShow:100,xDigits:0,xUnit:'%',xStep:.01,x:[0,1]},bySpeed={xName:'速度',xShow:KMH,xDigits:1,xUnit:' km/h',xStep:.1/3.6,x:[0,TOP]}
const CURVES={
 stick:{tab:'推桿→速度',...percent,xName:'推桿',yName:'速度',yUnit:'km/h',yShow:KMH,yDigits:1,yStep:.1/3.6,y:[0,TOP],marks:[{x:.55,text:'鍵盤、滑鼠'}],
  hint:'左搖桿推多深，就走多快。鍵盤和滑鼠用虛線的位置，由下方「鍵盤、滑鼠走到」決定。按 Shift 或 L2 不看這條，用下方的「慢跑鍵速度」。'},
 jogStick:{tab:'慢跑（LT）',...percent,xName:'推桿',yName:'慢跑速度',yUnit:'km/h',yShow:KMH,yDigits:1,yStep:.1/3.6,y:[0,TOP],
  hint:'按住 LT（鍵盤 Shift）時改用這條曲線。鍵盤慢跑固定用 100% 的位置。'},
 accel:{tab:'加速',...bySpeed,yName:'加速力道',yUnit:'km/h 每秒',yShow:KMH,yDigits:1,yStep:.5/3.6,y:[0,24/3.6],least:.2,
  hint:'走動中變快的速度。越高越快跟上推桿。從站著起步的那一段由「起步」控制。'},
 decel:{tab:'減速',...bySpeed,yName:'減速力道',yUnit:'km/h 每秒',yShow:KMH,yDigits:1,yStep:.5/3.6,y:[0,24/3.6],least:.2,
  hint:'還推著搖桿、但推得比較淺時，慢下來的速度。完全放開由「停步」控制。'},
 turn:{tab:'轉向',...bySpeed,yName:'轉向速度',yUnit:'度／秒',yShow:1,yDigits:0,yStep:10,y:[0,1200],least:30,
  hint:'走動中轉身的速度。越高轉得越俐落，越低弧線越大。'},
 start:{tab:'起步',...percent,xName:'起步動作進度',yName:'快慢',yUnit:'%',yShow:100,yDigits:0,yStep:.05,y:[0,2],least:.3,lock:'last',
  hint:'起步動作播多快，移動距離跟著動作走，所以腳不會滑，也不會衝過目標速度。100% 是原速。'},
 stop:{tab:'停步',...percent,xName:'停步動作進度',yName:'快慢',yUnit:'%',yShow:100,yDigits:0,yStep:.05,y:[0,2],least:.3,lock:'first',
  hint:'停步動作播多快。停下所需的距離不變，時間會變。'}
}
const corner=v=>v<=0?'U 形弧線':v>=100?'V 形折角':v.toFixed(0)+'%'
const seconds=v=>v<=0?'無':v.toFixed(2)+' 秒'
const border=v=>v<=0?'不用':v>=12?'全程':v.toFixed(1)+' km/h',trim=v=>(v>100?'+':v<100?'−':'')+Math.abs(v-100).toFixed(0)+'%'
const NUMBERS=[   // the last entry: 1 only in direct mode, 0 only with start and stop clips
 ['keyPush','鍵盤、滑鼠走到',10,100,1,100,v=>v.toFixed(0)+'%・'+(curveAt(move.stick,v/100)*KMH).toFixed(1)+' km/h',()=>true,'#numbers'],
 ['fastSpeed','慢跑鍵速度',4,11,.1,KMH,v=>v.toFixed(1)+' km/h',m=>!m.jogOnHold,'#numbers'],['deadZone','搖桿死區',0,.4,.01,1,v=>v<=0?'無':(v*100).toFixed(0)+'%',,'#bothNumbers'],
 ['easeTime','搖桿速度漸進',0,.6,.01,1,seconds,1],['keyEase','鍵鼠速度漸進',0,.6,.01,1,seconds,1],['turnTime','搖桿半圈轉身時間',0,.6,.01,1,seconds,1],['keyTurn','鍵鼠半圈轉身時間',0,.6,.01,1,seconds,1],['pivot','折返路線',0,100,5,100,corner,1],['poseTime','姿勢銜接',0,.4,.01,1,seconds,1,'#bothNumbers'],
['standTurn','原地與起步轉向',120,1440,10,1,v=>v.toFixed(0)+' 度／秒',0],
 ['startSkip','略過起步前搖',0,.25,.01,1,v=>v.toFixed(2)+' 秒',0],['startFade','起步動作銜接',.03,.5,.01,1,v=>v.toFixed(2)+' 秒',0],
 ['stopFade','停步動作銜接',.03,.5,.01,1,v=>v.toFixed(2)+' 秒',0],['stepWait','等腳落地再停',0,1,.05,1,v=>v<=0?'不等':(v*100).toFixed(0)+'% 步內',0],
 ['walkTo','走路播到',0,12,.1,KMH,border,m=>m.gaitMode===4],['fastTo','快走播到',0,12,.1,KMH,border,m=>m.gaitMode===4&&!m.jogOnHold],
 ['walkPlay','走路快慢',50,160,1,100,trim,m=>[0,1,4].includes(m.gaitMode)],['fastPlay','快走快慢',50,160,1,100,trim,m=>[0,2,4].includes(m.gaitMode)||m.jogOnHold&&m.gaitMode===3],['jogPlay','慢跑快慢',50,160,1,100,trim,m=>m.jogOnHold||[0,3,4].includes(m.gaitMode),'#jogNumbers'],
 ['jogEase','搖桿速度漸進',0,.6,.01,1,seconds,m=>m.jogOnHold&&m.direct,'#jogNumbers'],['jogKeyEase','鍵鼠速度漸進',0,.6,.01,1,seconds,m=>m.jogOnHold&&m.direct,'#jogNumbers'],['jogTurn','搖桿半圈轉身時間',0,.6,.01,1,seconds,m=>m.jogOnHold&&m.direct,'#jogNumbers'],['jogKeyTurn','鍵鼠半圈轉身時間',0,.6,.01,1,seconds,m=>m.jogOnHold&&m.direct,'#jogNumbers'],['jogPivot','折返路線',0,100,5,100,corner,m=>m.jogOnHold&&m.direct,'#jogNumbers'],['jogBlend','與走路銜接',0,.6,.01,1,seconds,m=>m.jogOnHold,'#jogNumbers']]
const GAITS=[['自動','依速度在三個動作之間漸變：4.8 走路、6 快走、8 慢跑。'],['只走路','不管多快，都播走路。'],['只快走','不管多快，都播快走。'],['只慢跑','不管多快，都播慢跑。'],['分段','自己決定走路、快走、慢跑在哪個速度切換。']]
const GAIT_NAMES=['走路','快走','慢跑'],GAIT_COLORS=['#5fc794','#ffc04d','#ff7a5c']
// The stick graph's height is a speed, so it can show which loop plays there.
function gaitBands(jog){
 const out=[];for(let i=0;i<120;i++){const a=TOP*i/120,b=TOP*(i+1)/120,w=L.mixAt((a+b)/2,jog),k=w.indexOf(Math.max(...w)),last=out[out.length-1];if(last?.[4]===k)last[1]=b;else out.push([a,b,GAIT_COLORS[k],GAIT_NAMES[k],k])}
 return out
}

// What this page opens with: nothing between the stick and the ground. Once the game has tuned values (Holt-move.json) it opens with those.
const DIRECT={direct:1,jogOnHold:1,deadZone:0,easeTime:0,turnTime:0,poseTime:.1}
const fresh=()=>{if(built)return copy(built);const m=copy(original);Object.assign(m,DIRECT);m.stick.points[0][1]=0;return m}
const KEY='echoes-holt-move-2',built=SCENE3D.holt?.meta.move||null
// Settings saved before the LT jog or the push of the keys existed get them here; nothing else about them changes.
const adopt=m=>{const {VW,VF,VJ}=L.speeds;return moveFrom({jogOnHold:1,keyPush:.75,pivot:1,jogPivot:1,...m},[VW,VF,VJ])}
let move,original,tab='stick',compare=false,history=[]
const copy=v=>JSON.parse(JSON.stringify(v))
function remembered(){try{const m=JSON.parse(localStorage.getItem(KEY));return m&&m.built===JSON.stringify(built)?m.move:null}catch{return null}}
function use(){L?.setMove(compare?null:move)}
function commit(){
 const now=JSON.stringify(move);if(now===history[history.length-1])return
 history.push(now);if(history.length>80)history.shift()
 try{localStorage.setItem(KEY,JSON.stringify({built:JSON.stringify(built),move}))}catch{}
 refresh()
}
const editor=curveEditor(graph,{onLive(){leaveCompare();use();label('keyPush')},onCommit:commit})
graph.addEventListener('read',()=>{$('#read').textContent=graph.dataset.read;paintSelection()})
function leaveCompare(){if(compare){compare=false;$('[data-act=compare]').setAttribute('aria-pressed','false')}}

for(const [k,c] of Object.entries(CURVES)){
 const b=document.createElement('button');b.type='button';b.textContent=c.tab;b.dataset.tab=k;b.dataset.sel='';b.setAttribute('role','tab');b.addEventListener('click',()=>{tab=k;refresh()});$('#tabs').append(b)
}
for(const b of $('#modes').children)b.addEventListener('click',()=>{if(!L)return;leaveCompare();move.direct=+b.dataset.modeSet;commit();refresh()})
GAITS.forEach(([name],i)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.gait=i;b.dataset.sel='';b.addEventListener('click',()=>{if(!L)return;leaveCompare();move.gaitMode=i;commit();refresh()});$('#gaits').append(b)})
for(const [k,name,lo,hi,step,show,,when,box] of NUMBERS){
 const l=document.createElement('label');l.className='num';l.innerHTML=`<span>${name}</span><input type="range" min="${lo}" max="${hi}" step="${step}" data-sel data-num="${k}"><output></output>`
 const i=l.querySelector('input');i.addEventListener('input',()=>{leaveCompare();move[k]=+i.value/show;use();label(k);if(typeof when==='function')showCurve()});i.addEventListener('change',commit);$(box||(typeof when==='function'?'#gaitNumbers':'#numbers')).append(l)
}
function label(k){const [,,,,,show,text]=NUMBERS.find(n=>n[0]===k),i=$(`[data-num=${k}]`),v=move[k]*show;i.closest('label').querySelector('output').textContent=text(v);return v}
const showCurve=()=>{CURVES.stick.marks[0].x=move.keyPush;editor.show(CURVES[tab],move[tab],original[tab],tab==='stick'?gaitBands(0):tab==='jogStick'?gaitBands(1):null)}
function refresh(){
 if(!move)return
 use();if(move.direct&&tab!=='jogStick'||tab==='jogStick'&&!move.jogOnHold)tab='stick'
 $('[data-tab=jogStick]').hidden=!move.jogOnHold;$('[data-gait="3"]').hidden=!!move.jogOnHold;$('[data-act=hold]').setAttribute('aria-pressed',String(!!move.jogOnHold))
 // The numbers under the graph belong to the curve shown there: the walk's or the jog's.
 $('#jogHint').textContent=move.jogOnHold?'按住 LT、Shift 或雙擊時':'';$('#walkHint').textContent=move.jogOnHold?'慢跑的在「慢跑（LT）」分頁':'';$('#walk').hidden=tab==='jogStick'
 $('#jog').hidden=!!move.jogOnHold&&tab!=='jogStick'||!NUMBERS.some(n=>n[8]==='#jogNumbers'&&n[7](move))
 for(const b of $('#gaits').children)b.setAttribute('aria-pressed',String(+b.dataset.gait===move.gaitMode))
 $('#gaitHint').textContent=move.jogOnHold?['依速度由走路漸變到快走。','都播走路。','都播快走。','都播快走。','自己決定走路在哪個速度換成快走。'][move.gaitMode]+'按住 LT 才播慢跑。':GAITS[move.gaitMode][1];$('[data-act=sync]').setAttribute('aria-pressed',String(!!move.gaitSync))
 for(const b of $('#modes').children)b.setAttribute('aria-pressed',String(+b.dataset.modeSet===+!!move.direct))
 $('#modeHint').textContent=move.direct?'推桿在哪，速度當格就在哪；放開當格停，方向當格轉。':'播放起步、停步動作，速度與轉向逐漸變化。'
 const c=CURVES[tab];$('#hint').textContent=tab==='stick'&&move.jogOnHold?'左搖桿推多深，就走多快。鍵盤和滑鼠用虛線的位置，由下方「鍵盤、滑鼠走到」決定。按住 LT 或 Shift 時改用「慢跑（LT）」那條。':c.hint;for(const b of $('#tabs').children){b.setAttribute('aria-selected',String(b.dataset.tab===tab));b.disabled=!!move.direct&&b.dataset.tab!=='stick'&&b.dataset.tab!=='jogStick'}
 showCurve();for(const n of NUMBERS){const i=$(`[data-num=${n[0]}]`);i.value=label(n[0]);i.closest('label').hidden=typeof n[7]==='function'?!n[7](move):n[7]!==undefined&&n[7]!==+!!move.direct}
 $('[data-act=smooth]').setAttribute('aria-pressed',String(move[tab].smooth));$('[data-act=undo]').disabled=history.length<2
 $('[data-act=compare]').setAttribute('aria-pressed',String(compare));use();paintSelection()
}

// ---- Fixed runs: the same input every time, so two settings can be compared -------------------
const rec=recorder($('#strip'),$('#facts')),AX=[1,0],BACK=[-1,0],AZ=[0,1]
const hold=(...parts)=>t=>{for(const [s,mag,dir,fast] of parts){if(t<s)return {mag:mag==='key'?L.move.keyPush:mag,dir,fast,keys:mag==='key'};t-=s}return null}
const TESTS={
 '走路起停':hold([.4,0,AX],[3,'key',AX],[1.2,0,AX]),'慢跑起停':hold([.4,0,AX],[2.4,1,AX,true],[1.2,0,AX]),
 '走路折返':hold([.4,0,AX],[2.2,'key',AX],[2.6,'key',BACK],[1.2,0,AX]),'慢跑折返':hold([.4,0,AX],[1.8,1,AX,true],[2.2,1,BACK,true],[1.2,0,AX]),
 '走→慢跑→走':t=>t<.4?{mag:0,dir:AX}:t<6?{mag:.75,dir:AX,fast:t>=2&&t<4}:t<7.2?{mag:0,dir:AX}:null,
 '慢跑直角':hold([.4,0,AX],[1.6,1,AX,true],[1.6,1,AZ,true],[1.2,0,AX]),
 '繞圈':t=>t<.4?{mag:0,dir:AX}:t<6.4?{mag:1,fast:true,dir:[Math.cos((t-.4)*Math.PI/3),Math.sin((t-.4)*Math.PI/3)]}:t<7.6?{mag:0,dir:AX}:null,
 '搖桿漸推':t=>t<.4?{mag:0,dir:AX}:t<4.9?{mag:Math.min(1,.05+(t-.4)/4),dir:AX}:t<7.4?{mag:Math.max(.05,1-(t-4.9)/2.5),dir:AX}:t<8.6?{mag:0,dir:AX}:null
}
let script=null
for(const name of Object.keys(TESTS)){const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.sel='';b.dataset.test=name;b.addEventListener('click',()=>runTest(name));$('#tests').append(b)}
function runTest(name){
 if(!L)return
 endTest(false);walker.place(name==='繞圈'?0:-3,name==='繞圈'?-1.5:0,.02,Math.PI/2,false);aim(1);rec.begin(name);script={name,t:0,at:TESTS[name]}
 status('測試中：'+name+(compare?'（原本的參數）':''));for(const b of $('#tests').children)b.setAttribute('aria-pressed',String(b.dataset.test===name))
}
function endTest(done){if(!script)return;script=null;rec.end(done);status(done?(rec.ghost?'完成。灰線與深色腳印是上一次。':'完成。改了參數再按一次，就能疊著比較。'):'測試中斷');for(const b of $('#tests').children)b.setAttribute('aria-pressed','false')}

function meetHolt(){
 L=window.holt.locomotion;const {VW,VF,VJ}=L.speeds;original=moveDefaults([VW,VF,VJ]);move=adopt(remembered()||fresh());history=[JSON.stringify(move)]
 // Settings tuned before this page opened with the direct mode are one 復原 away.
 if(!remembered())try{const m=JSON.parse(localStorage.getItem('echoes-holt-move'));if(m?.move)history.unshift(JSON.stringify(moveFrom(m.move,[VW,VF,VJ])))}catch{}
 const step=L.update
 L.update=(dt,d)=>{
  if(script&&d.mag>.04)endTest(false)
  if(script){
   script.t+=dt;const s=script.at(script.t)
   d=s?{dirX:s.dir[0],dirZ:s.dir[1],mag:s.mag,fast:!!s.fast,keys:!!s.keys}:{dirX:0,dirZ:0,mag:0}
   if(!s&&L.state==='idle')endTest(true)
  }
  const want=Math.atan2(d.dirX,d.dirZ),gap=()=>d.mag>.04?((want-L.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI:0
  const off=gap(),m=step(dt,d);heard={d,target:L.targetSpeed(d),off,left:gap()};return m
 }
 if(remembered())status('已載入上次在這台電腦調的參數');refresh();meetModel();document.body.dataset.ready='1'
}
let heard={d:{mag:0},target:0,off:0,left:0}

// ---- Ready-made settings: only what they name changes, the rest stays as tuned ------------------
const PRESETS={
 '遊戲原本':()=>original,
 '俐落起步':{direct:0,deadZone:.18,startFade:.1,startSkip:.1,standTurn:1000,start:{points:[[0,2],[.45,1.8],[1,1]],smooth:false},accel:{points:[[0,5],[8/3.6,5]],smooth:false}}
}
for(const [name,m] of Object.entries(SAVED))PRESETS['存檔 '+name]=()=>adopt(m)
for(const [name,set] of Object.entries(PRESETS)){
 const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.sel='';b.dataset.preset=name
 b.addEventListener('click',()=>{if(!L)return;leaveCompare();Object.assign(move,copy(typeof set==='function'?set():set));tab=name==='俐落起步'?'start':tab;commit();refresh();status('已套用「'+name+'」，不喜歡可以按「復原」')});$('#presets').append(b)
}

// ---- Buttons ----------------------------------------------------------------------------
const RATES=[1,.5,.25];let rate=0
// Every save asks for a name and offers the next free number, so an earlier save is not replaced unasked.
let turnOf=1+Math.max(1,...Object.keys(SAVED).map(n=>+/(\d+)$/.exec(n)?.[1]||1))
async function save(){
 const text=JSON.stringify(move,null,1)+'\n',name='Holt-move'+turnOf+'.json';let why=''
 if(window.showSaveFilePicker){
  let f=null
  try{f=await showSaveFilePicker({id:'holt-move',suggestedName:name,types:[{description:'Holt 移動參數',accept:{'application/json':['.json']}}]})}
  catch(e){if(e.name==='AbortError'){status('沒有選擇存檔位置，還沒存檔');return}why=e.message}
  if(f)try{
   const w=await f.createWritable();await w.write(text);await w.close()
   if(await (await f.getFile()).text()!==text)throw Error('寫入的內容不完整')
   turnOf=Math.max(turnOf,1+(+/(\d+)\.json$/i.exec(f.name)?.[1]||0));status('已存檔並確認：'+f.name);return
  }catch(e){why=e.message}   // a browser that refuses the folder also reports this as an abort
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);turnOf++
 status((why?'選的位置寫不進去（'+why+'），':'')+'已改存到瀏覽器的下載資料夾：'+name)
}
const ACTS={
 hide(){const shut=!panel.hidden;panel.hidden=shut;$('#open').hidden=!shut;document.body.classList.toggle('wide',shut);fit();if(owner==='pad'){selected=shut?$('#open'):null;stepPanel(0)}},
 hold(){leaveCompare();move.jogOnHold=+!move.jogOnHold;if(move.jogOnHold)tab='jogStick';commit();refresh();status(move.jogOnHold?'按住 LT 才慢跑，沒按時不會慢跑':'慢跑回到依速度切換')},
 sync(){leaveCompare();move.gaitSync=+!move.gaitSync;commit();status(move.gaitSync?'步伐跟著移動速度加快或放慢，0% 時腳不會滑':'動作用原本的速度播，0% 是原速，腳可能會滑')},
 load(){$('#file').click()},
 smooth(){leaveCompare();move[tab].smooth=!move[tab].smooth;commit()},add:()=>editor.addMiddle(),remove:()=>editor.removePicked(),
 resetOne(){leaveCompare();move[tab]=copy((move.direct?fresh():original)[tab]);commit()},resetAll(){leaveCompare();move=fresh();commit();status('已還原成本頁的預設（直接反應），可以按「復原」拿回來')},
 undo(){if(history.length<2)return;history.pop();move=JSON.parse(history[history.length-1]);leaveCompare();try{localStorage.setItem(KEY,JSON.stringify({built:JSON.stringify(built),move}))}catch{}refresh()},
 compare(){compare=!compare;refresh();status(compare?'現在用的是遊戲原本的手感':'現在用的是你調的參數')},
 speed(e){rate=(rate+1)%RATES.length;$('[data-act=speed]').textContent='播放速度 '+['1×','½×','¼×'][rate]},
 // The angle and scale every scene opens with; Holt stays where he is.
 view(){aim(1);camera.position.copy(controls.target).addScaledVector(view,60);camera.zoom=walker.walkZoom;camera.updateProjectionMatrix();controls.update()},
 freeze(){freeze(!frozen)},wires(){showWires($('[data-act=wires]').getAttribute('aria-pressed')!=='true')},
 home(){endTest(false);walker.place(0,0,.02,Math.PI/4,false);aim(1);rec.clearTrail()},save
}
for(const b of document.querySelectorAll('[data-act]'))b.addEventListener('click',()=>{if(L)ACTS[b.dataset.act]()})
$('#file').addEventListener('change',async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||!L)return
 try{const m=JSON.parse(await f.text());if(!m?.stick?.points)throw 0;leaveCompare();move=adopt(m);commit();refresh();status('已讀取 '+f.name+'，可以按「復原」退回')}catch{status('這個檔案不是移動參數')}
})
// The mouse leaves no keyboard focus behind, so the arrow keys go back to walking.
panel.addEventListener('pointerup',()=>setTimeout(()=>{if(owner!=='pad')document.activeElement?.blur()},0))
panel.addEventListener('keydown',e=>{if(/^Arrow/.test(e.key)&&e.target.matches('input'))e.stopPropagation()})

// ---- Tab and D-pad through the panel. The left stick stays with Holt: the panel does not block the field. ----
let selected=null,adjusting=false,again=0,padB=false
const stops=()=>[...document.querySelectorAll('[data-sel]')].filter(e=>!e.disabled&&!e.closest('[hidden]'))
const keep=e=>e?.classList.contains('point')?()=>graph.querySelector('.is-picked'):()=>e
function paintSelection(){
 const now=typeof selected==='function'?selected():selected
 for(const e of document.querySelectorAll('.is-selected,.is-adjusting'))e.classList.remove('is-selected','is-adjusting')
 if(owner!=='pad'||!now)return
 now.classList.add('is-selected');now.classList.toggle('is-adjusting',adjusting)
}
function setAdjust(on){adjusting=on;again=0;paintSelection()}
function stepPanel(d){
 if(adjusting)return
 claim('pad');const list=stops(),now=typeof selected==='function'?selected():selected,i=list.indexOf(now),e=list[i<0?0:(i+d+list.length)%list.length]
 e.focus({preventScroll:true});selected=keep(e);e.scrollIntoView({block:'nearest'});paintSelection()
}
function pressPanel(){
 const e=typeof selected==='function'?selected():selected;if(!e||!stops().includes(e)){stepPanel(0);return}
 if(e.matches('button'))e.click();else setAdjust(!adjusting)
}
addEventListener('keydown',e=>{if(e.key==='Tab')claim('pad')},true)
document.addEventListener('focusin',e=>{if(owner==='pad'&&e.target.matches?.('[data-sel]')){if(typeof selected!=='function'||selected()!==e.target)selected=keep(e.target);paintSelection()}})
function pollAdjust(dt){
 const pad=document.hasFocus()&&[...navigator.getGamepads?.()||[]].find(Boolean),down=i=>!!(pad&&pad.buttons[i]?.pressed)
 if(down(1)&&!padB&&adjusting)setAdjust(false)
 padB=down(1);if(!adjusting)return
 const dx=down(15)-down(14),dy=down(12)-down(13);if(!dx&&!dy){again=0;return}
 if(again>0){again-=dt;return}
 again=again===0?.35:.05
 const e=selected?.();if(!e)return
 if(e.classList.contains('point'))editor.nudge(dx,dy);else{e.value=+e.value+(dx||dy)*e.step;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'))}
}

// ---- Frame ------------------------------------------------------------------------------
function fit(){
 const w=innerWidth,h=innerHeight,side=panel.hidden||w<=760?0:372,low=$('#log').offsetHeight
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h)
 Object.assign(camera,{left:-6*w/h,right:6*w/h,top:6,bottom:-6});camera.setViewOffset(w,h,side/2,low/2,w,h)
}
if(innerWidth<=760){panel.hidden=true;$('#open').hidden=false;document.body.classList.add('wide')}
addEventListener('resize',fit);fit()
const lead=new T.Vector3()
function aim(k){lead.copy(walker.feet);lead.y+=.6;lead.sub(controls.target).multiplyScalar(k);controls.target.add(lead);camera.position.add(lead)}
const clock=new T.Clock()
function frame(){
 requestAnimationFrame(frame)
 const real=Math.min(.08,clock.getDelta()),dt=real*RATES[rate]
 if(!L&&window.holt)meetHolt()
 if(looking)stepLooking(dt);else{walker.update(dt);aim(1-Math.exp(-real*14))}
 controls.update();pollAdjust(real)
 if(L&&walker.live()&&!looking){
  const now=L.playing;$('[data-fact=play]').textContent=now?GAIT_NAMES.map((n,i)=>now.w[i]>.04?n+(now.w[i]<.96?' '+Math.round(now.w[i]*100)+'%':''):'').filter(Boolean).join('＋')+'　動作速度 '+Math.round(now.tempo*100)+'%'+(Math.abs(now.grip-1)>.03?'　腳步'+(now.grip>1?'多':'少')+'踩 '+Math.round(Math.abs(now.grip-1)*100)+'%':''):'–'
  rec.sample(dt,{v:L.speed,target:heard.target,off:heard.off,left:heard.left,state:L.state,x:walker.feet.x,z:walker.feet.z,floor:window.holt.root.position.y});rec.draw()
  const using=L.using;for(const k of ['easeTime','keyEase','turnTime','keyTurn','jogEase','jogKeyEase','jogTurn','jogKeyTurn'])$(`[data-num=${k}]`).closest('label').classList.toggle('is-used',using.includes(k))
  for(const [k,on] of [['stick',using[0]&&!using[0].startsWith('jog')],['jogStick',!!using[0]?.startsWith('jog')]])$(`[data-tab=${k}]`).classList.toggle('is-used',!!on)
  const v=L.speed;editor.mark(tab==='stick'?(heard.d.mag>.02&&!heard.d.fast?heard.d.mag:null):tab==='jogStick'?(heard.d.mag>.02&&heard.d.fast?heard.d.mag:null):tab==='start'||tab==='stop'?(L.state===tab?L.progress:null):v>.02?v:null)
 }
 render(real)
}
window.fieldTest={get look(){return {ship,look,setPage,setRoom,showWires,aimAt}},walker,renderer,scene,controls,camera,rec,runTest,get move(){return move},get script(){return script},get owner(){return owner}}

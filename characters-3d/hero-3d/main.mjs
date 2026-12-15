import * as T from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {loadHero,buildHero as buildCharacter,SLIDERS,defaults,AVERAGE} from './hero.mjs';
import {pose} from './anim.mjs';

const byId=id=>document.getElementById(id);
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(30,1,.02,60);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
Object.assign(orbit,{enableDamping:true,enablePan:false,minDistance:.4,maxDistance:9,maxPolarAngle:Math.PI*.53,minPolarAngle:.15});

scene.add(new T.HemisphereLight(0xf6f1e8,0x4a5660,1.5));
const key=new T.DirectionalLight(0xfff1e0,2.4);key.position.set(-2,4,3);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:2.4,bottom:-.3,near:.5,far:12});key.shadow.normalBias=.02;
scene.add(key);
const fill=new T.DirectionalLight(0xcfe0ff,.7);fill.position.set(3,1.5,2);scene.add(fill);
const rim=new T.DirectionalLight(0xffe2b0,1.6);rim.position.set(1.5,3,-3);scene.add(rim);
const ground=new T.Mesh(new T.CircleGeometry(4,64),new T.ShadowMaterial({opacity:.32}));
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
for(const r of [.62,.635]){const m=new T.Mesh(new T.RingGeometry(r,r+.002,128),new T.MeshBasicMaterial({color:0x879699,transparent:true,opacity:.33}));m.rotation.x=-Math.PI/2;m.position.y=.001;scene.add(m)}

// 第一階段只做素模：所有部位共用同一個灰色材質
const clay=new T.MeshStandardMaterial({color:0xc6cacd,roughness:.82,metalness:0});
const wire=new T.MeshBasicMaterial({color:0x8fe1ea,wireframe:true,transparent:true,opacity:.55});

let char=null,group=null,helper=null,wireOn=false,bonesOn=false;
function rebuild(shape){
  const t=performance.now();
  const next=buildCharacter(shape);
  if(group){scene.remove(group);group.traverse(o=>o.geometry?.dispose());if(helper){scene.remove(helper);helper=null}}
  group=new T.Group();
  group.add(next.bones[0]);
  group.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(next.bones);
  for(const g of Object.values(next.geos)){
    const m=new T.SkinnedMesh(g,clay);
    m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
    m.bind(skeleton,new T.Matrix4());
    group.add(m);
    const w=new T.SkinnedMesh(g,wire);w.frustumCulled=false;w.bind(skeleton,new T.Matrix4());w.visible=wireOn;w.userData.wire=true;
    group.add(w);
  }
  scene.add(group);
  helper=new T.SkeletonHelper(next.bones[0]);helper.material.depthTest=false;helper.visible=bonesOn;scene.add(helper);
  char=next;
  const st=next.stats;
  byId('ratio').textContent=st.heads.toFixed(2)+' 頭身';
  byId('stats').innerHTML=`三角面　<b>${st.tris.toLocaleString()}</b>（身體 ${st.bodyTris.toLocaleString()}＋服裝配件 ${st.accessoryTris.toLocaleString()}）<br>身高　<b>${(st.height*100).toFixed(1)} cm</b><br>肩寬　<b>${st.shoulder.toFixed(2)}</b> 頭長<br>腰寬　<b>${st.waist.toFixed(2)}</b> 頭長<br>重建　${(performance.now()-t).toFixed(0)} ms`;
}

// ───── 身形面板 ─────
const KEY='hero3d.shape.v2';
const VIEWS={mine:'我的設定',reference:'參考體型',average:'一般男性'};
const panel=byId('panel'),fields={};
let values=defaults(),view='mine';
try{const o=JSON.parse(localStorage.getItem(KEY));if(o)for(const [k,,,mn,mx] of SLIDERS)if(Number.isInteger(o[k])&&o[k]>=mn&&o[k]<=mx)values[k]=o[k]}catch{}
let previous={...values};
const shown=()=>view==='reference'?defaults():view==='average'?{...defaults(),...AVERAGE}:values;
let group0='';
for(const [k,label,grp,mn,mx] of SLIDERS){
  if(grp!==group0){const h=document.createElement('h2');h.textContent=grp;byId('sliders').append(h);group0=grp}
  const line=document.createElement('label');
  line.innerHTML=`<span>${label}</span><input type="range" min="${mn}" max="${mx}" step="1" aria-label="${label}"><span class="num"><input type="number" inputmode="numeric" min="${mn}" max="${mx}" aria-label="${label}百分比">%</span>`;
  const [r,num]=line.querySelectorAll('input');
  r.style.setProperty('--mark',(100-mn)/(mx-mn)*100+'%');
  const change=x=>{values[k]=Math.max(mn,Math.min(mx,Math.round(x)));save()};
  r.oninput=()=>change(+r.value);
  num.oninput=()=>{if(+num.value>=mn&&+num.value<=mx)change(+num.value)};
  num.onchange=()=>{if(num.value)change(+num.value);num.value=values[k]};
  num.onblur=()=>num.value=shown()[k];
  for(const el of [r,num])el.onfocus=()=>{previous={...values}};
  fields[k]=[r,num,mn,mx];
  byId('sliders').append(line);
}
let pendingShape=null;
function refresh(){
  const p=shown(),locked=view!=='mine';
  panel.dataset.view=view;
  for(const b of document.querySelectorAll('#panel [data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
  for(const [k,[r,num,mn,mx]] of Object.entries(fields)){
    r.value=p[k];r.disabled=num.disabled=locked;
    if(document.activeElement!==num||locked)num.value=p[k];
    r.style.setProperty('--fill',(p[k]-mn)/(mx-mn)*100+'%');
    num.parentElement.classList.toggle('changed',p[k]!==100);
  }
  if(locked)byId('info').textContent='檢視'+VIEWS[view]+'中（唯讀）';
  pendingShape={...p};
}
function save(){
  view='mine';
  try{localStorage.setItem(KEY,JSON.stringify(values));byId('info').textContent='已自動儲存'}catch{byId('info').textContent='請匯出保留設定'}
  refresh();
}
function setView(v){if(v===view)return;view=v;if(v==='mine')byId('info').textContent='已切回我的設定';refresh()}
for(const b of document.querySelectorAll('#panel [data-view]'))b.onclick=()=>setView(b.dataset.view);
byId('applyRef').onclick=()=>{previous={...values};values=defaults();save()};
byId('defaults').onclick=()=>{previous={...values};values=defaults();save()};
byId('undo').onclick=()=>{[values,previous]=[previous,values];save()};
byId('export').onclick=()=>{
  const data=Object.fromEntries(SLIDERS.map(([k,label])=>[label,values[k]]));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download='新角色身形.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
byId('import').onclick=()=>byId('presetFile').click();
byId('presetFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const o=JSON.parse(await file.text()),next={...values};
    for(const [k,label,,mn,mx] of SLIDERS){const v=o[label]??o[k];if(v!==undefined){if(!Number.isInteger(v)||v<mn||v>mx)throw 0;next[k]=v}}
    previous={...values};values=next;save();
  }catch{byId('info').textContent='設定檔格式錯誤'}
  e.target.value='';
};
byId('edit').onclick=()=>{
  panel.hidden=!panel.hidden;byId('edit').setAttribute('aria-pressed',String(!panel.hidden));
  if(panel.hidden&&view!=='mine'){view='mine';refresh()}
  resize();
};

// ───── 鏡頭 ─────
let closeUp=false;
function framing(angle=.32){
  const h=char?.stats.height??1.85;
  const d=closeUp?.95:Math.max(4.3*h/1.85,2.4/camera.aspect);
  orbit.target.set(0,closeUp?h-.13:h*.5,closeUp?.05:0);
  const el=closeUp?.04:.1;
  camera.position.set(Math.sin(angle)*d,Math.sin(el)*d,Math.cos(angle)*d).add(orbit.target);
  orbit.update();
}
function resize(){
  const small=innerWidth<=680,hidden=panel.hidden;
  const w=hidden||small?innerWidth:innerWidth-panel.offsetWidth-24;
  const h=hidden||!small?innerHeight:innerHeight-panel.offsetHeight-10;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);
}
addEventListener('resize',()=>{resize();framing(orbit.getAzimuthalAngle())});
const pressed=(id,v)=>byId(id).setAttribute('aria-pressed',String(v));
byId('face').onclick=()=>{closeUp=!closeUp;pressed('face',closeUp);framing(closeUp?0:.32)};
byId('reset').onclick=()=>{closeUp=false;pressed('face',false);framing()};
byId('wire').onclick=()=>{wireOn=!wireOn;pressed('wire',wireOn);group?.traverse(o=>{if(o.userData.wire)o.visible=wireOn})};
byId('bones').onclick=()=>{bonesOn=!bonesOn;pressed('bones',bonesOn);if(helper)helper.visible=bonesOn};

// ───── 動作 ─────
let clip='Idle',paused=false,time=0;
function play(id){clip=id;paused=false;byId('pause').textContent='暫停';for(const b of document.querySelectorAll('[data-clip]'))b.setAttribute('aria-pressed',String(b.dataset.clip===id))}
for(const b of document.querySelectorAll('[data-clip]'))b.onclick=()=>play(b.dataset.clip);
byId('pause').onclick=()=>{paused=!paused;byId('pause').textContent=paused?'繼續':'暫停'};

// ───── 鍵盤、滑鼠、觸控、手把（依最後使用的輸入顯示對應的選取框）─────
const targets=[...document.querySelectorAll('nav button,#panel button,#panel input[type=range],footer button')];
let index=targets.findIndex(b=>b.dataset.clip==='Idle'),held=0,confirmHeld=false,yHeld=false,repeat=0;
const usable=el=>el.getClientRects().length&&!el.disabled;
function owner(mode){
  document.body.dataset.mode=mode;
  for(const t of targets)delete t.dataset.selected;
  if(mode==='directional'){
    if(document.activeElement?.tagName==='INPUT')document.activeElement.blur();
    if(!usable(targets[index]))index=targets.findIndex(usable);
    targets[index].dataset.selected='true';targets[index].scrollIntoView({block:'nearest'});
  }
}
function move(dir){do{index=(index+dir+targets.length)%targets.length}while(!usable(targets[index]));owner('directional')}
function step(dir){const el=targets[index];if(el.type!=='range'||!usable(el))return move(dir);owner('directional');el.value=+el.value+dir;el.dispatchEvent(new Event('input'))}
function activate(){owner('directional');const el=targets[index];if(!usable(el))return move(1);if(el.type==='range')move(1);else el.click()}
function toggleCompare(){if(panel.hidden)return;setView(view==='reference'?'mine':'reference');if(document.body.dataset.mode==='directional'&&!usable(targets[index])){index=targets.findIndex(b=>b.dataset.view==='mine');owner('directional')}}
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY)&&document.body.dataset.mode!=='pointer')owner('pointer')});
addEventListener('pointerdown',e=>{const i=targets.indexOf(e.target);if(i>=0)index=i;owner(e.pointerType==='touch'?'touch':'pointer')},true);
addEventListener('keydown',e=>{
  if(e.target.type==='number'){if(e.key==='Enter'||e.key==='Escape')e.target.blur();return}
  if(e.target.type==='range'&&document.body.dataset.mode!=='directional'&&e.key.startsWith('Arrow'))return;
  if((e.key==='c'||e.key==='C')&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){toggleCompare();return}
  if(['Tab','ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)){
    e.preventDefault();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')step(e.key==='ArrowLeft'?-1:1);else move(e.shiftKey||e.key==='ArrowUp'?-1:1);
  }else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)activate()}
});
function pad(now){
  const d=[...(navigator.getGamepads?.()??[])].find(Boolean);
  if(!d){held=0;confirmHeld=yHeld=false;return}
  const down=i=>d.buttons[i]?.pressed;
  const dir=down(13)||d.axes[1]>.57?1:down(12)||d.axes[1]<-.57?-1:down(15)||d.axes[0]>.57?2:down(14)||d.axes[0]<-.57?-2:0;
  if(dir&&(dir!==held||(document.body.dataset.mode==='directional'&&now>repeat))){Math.abs(dir)===2?step(dir/2):move(dir);repeat=now+(held===dir?150:380)}
  held=dir;
  if(down(0)&&!confirmHeld)activate();confirmHeld=down(0);
  if(down(3)&&!yHeld)toggleCompare();yHeld=down(3);
}

// ───── 主迴圈 ─────
await loadHero();
refresh();
rebuild(pendingShape);pendingShape=null;
resize();framing();
byId('status').hidden=true;
const clock=new T.Clock();
renderer.setAnimationLoop(now=>{
  const dt=Math.min(clock.getDelta(),.1);
  pad(now);
  if(pendingShape){const old=char.stats.height;rebuild(pendingShape);pendingShape=null;const dh=char.stats.height-old;if(Math.abs(dh)>1e-4&&!closeUp){orbit.target.y+=dh*.5;camera.position.y+=dh*.5}else if(closeUp){orbit.target.y+=dh;camera.position.y+=dh}}
  if(!paused)time+=dt;
  pose(char,clip,time);
  orbit.update();
  renderer.render(scene,camera);
});
// 檢查用：從指定角度與高度看角色
window.__hero={get char(){return char},setView,values:()=>values,
  look(angle,y,dist,elev=.05){orbit.target.set(0,y,0);camera.position.set(Math.sin(angle)*dist,y+Math.sin(elev)*dist,Math.cos(angle)*dist);orbit.update()},
  pause(v){paused=v}};

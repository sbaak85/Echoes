import {equipmentView} from './gear-view.mjs';
import * as T from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { makeClayView } from './clay.mjs';
import { stature,unit,panelY } from './leg-fit.mjs';
import {setupEditor} from './editor.mjs';
import {createProportions,measurements,neutral} from './proportions.mjs';

const byId = id => document.getElementById(id);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(30,1,.012,80);
const renderer = new T.WebGLRenderer({ antialias:true, alpha:true });
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const orbit = new OrbitControls(camera,renderer.domElement);
orbit.enableDamping=true;
orbit.enablePan=false;
orbit.minDistance=.36;
orbit.maxDistance=9;
orbit.maxPolarAngle=Math.PI*.526;
orbit.minPolarAngle=.15;
const sky=new T.HemisphereLight(0xfff5e9,0xc7d4e8,1.65);
scene.add(sky);
function light(x,y,z,color,intensity,shadow=false) {
  const l=new T.DirectionalLight(color,intensity);
  l.position.set(x,y,z);
  if (shadow) {
    l.castShadow=true;
    l.shadow.mapSize.set(2048,2048);
    Object.assign(l.shadow.camera,{left:-1.6,right:1.6,top:2.25,bottom:-1.4,near:.1,far:12});
    l.shadow.normalBias=.0028;
    l.shadow.bias=-.00016;
  }
  scene.add(l);
  return l;
}
light(-2,4,3,0xffedda,2.04,true);
light(3,1,2,0xcbdffc,.84);
light(1.9,2.7,-2,0xf4d59e,2.8);
const ground=new T.Mesh(new T.PlaneGeometry(14,14),new T.ShadowMaterial({opacity:.36}));
ground.rotation.x=-Math.PI/2;
ground.position.y=-.006;
ground.receiveShadow=true;
scene.add(ground);
for (const radius of [.66,.674]) {
  const ring=new T.Mesh(new T.RingGeometry(radius,radius+.0016,128),new T.MeshBasicMaterial({color:0x879699,transparent:true,opacity:.33,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  ring.position.y=-.005;
  scene.add(ring);
}
const ticks=[];
for (let i=0;i<96;i++) {
  const a=i*Math.PI/48;
  for (const r of [.68,i%8===0?.719:.689]) ticks.push(Math.sin(a)*r,-.004,Math.cos(a)*r);
}
const tickGeo=new T.BufferGeometry();
tickGeo.setAttribute('position',new T.Float32BufferAttribute(ticks,3));
scene.add(new T.LineSegments(tickGeo,new T.LineBasicMaterial({color:0xbaab89,transparent:true,opacity:.45})));
const panel=new T.Group();
function panelPiece(x,y,z,w,h,d,color,glow=0) {
  const component=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,emissive:glow,roughness:.58}));
  component.position.set(x,y,z);
  panel.add(component);
}
panelPiece(0,0,0,.57,.29,.046,0x25323a);
panelPiece(0,0,-.024,.53,.25,.008,0x142c34,0x051e26);
for (let i=0;i<5;i++) panelPiece(.095,.071-i*.033,-.03,.25-i*.026,.009,.005,0x64aab6,0x1e6070);
for (let i=0;i<3;i++) for (let j=0;j<3;j++) panelPiece(-.194+i*.058,.064-j*.062,-.03,.042,.042,.008,0x478594,0x163e4d);
panel.position.set(.023,panelY,.605);
panel.visible=false;
scene.add(panel);
let model,helper,mixer,playing,paused=false,closeUp=new URLSearchParams(location.search).get('face')==='1';
let active='Idle';
const actions={};
let fit, pending=neutral(), dimensions=measurements(pending);
function updateShape(values){
  pending=values;
  const old=dimensions;
  dimensions=measurements(values);
  const shift=(dimensions.total-old.total)*(closeUp?1:.48);
  camera.position.y+=shift;
  orbit.target.y+=shift;
  if(!closeUp){
    const scale=dimensions.total/old.total;
    camera.position.sub(orbit.target).multiplyScalar(scale).add(orbit.target);
  }
}
function framing(angle=.28) {
  const distance=closeUp?1.05:Math.max(4.48*dimensions.total/1.843,2.54/camera.aspect);
  const height=closeUp?dimensions.total-.20:dimensions.total*.48;
  orbit.target.set(0,height,closeUp?.037:0);
  const elevation=closeUp?.045:.109;
  camera.position.set(Math.sin(angle)*distance,Math.sin(elevation)*distance,Math.cos(angle)*distance).add(orbit.target);
  orbit.update();
}
function resize() {
  const edit=byId('editor'),small=innerWidth<=680;
  const width=edit.hidden||small?innerWidth:innerWidth-edit.offsetWidth-16;
  const height=edit.hidden||!small?innerHeight:innerHeight-edit.offsetHeight-10;
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  renderer.setSize(width,height);
}
const editor=setupEditor(updateShape,resize,{
  key:'sbaak.workwear.shape.v1',
  // Rig order places the boots before the trapezius and deltoids.
  defaults:[146,134,150,146,122,126,124,128,128,131,112,114,130,119,121,109,122,148,137,119,126,124,129]
});
new ResizeObserver(resize).observe(byId('editor'));
resize();
pressed('face',closeUp);
framing(closeUp?0:.28);
window.addEventListener('resize',()=>{resize();framing(orbit.getAzimuthalAngle());});
function pressed(id,value) {byId(id).setAttribute('aria-pressed',String(value));}
let applyClay, syncGear;
let clayEnabled=new URLSearchParams(location.search).get('clay')==='1';
pressed('clay',clayEnabled);
byId('clay').onclick=()=>{
  clayEnabled=!clayEnabled;
  applyClay?.(clayEnabled);
  syncGear?.();
  pressed('clay',clayEnabled);
};
function pause(value) {
  paused=value;
  byId('pause').textContent=value?'繼續':'暫停';
}
function play(id) {
  active=id;
  pause(false);
  const action=actions[id];
  if (!action) return;
  if (playing && playing!==action) playing.fadeOut(.19);
  playing=action.reset().fadeIn(.19).play();
  for (const btn of document.querySelectorAll('[data-clip]')) btn.setAttribute('aria-pressed',String(btn.dataset.clip===id));
  panel.visible=id==='Operate';
  if (panel.visible && !closeUp) framing(-1.08);
  else if (Math.abs(orbit.getAzimuthalAngle()+1.08)<.005 && !closeUp) framing();
}
byId('reset').onclick=()=>{closeUp=false;pressed('face',false);framing(panel.visible?-1.08:.28);};
byId('bones').onclick=()=>{if (helper) pressed('bones',helper.visible=!helper.visible);};
byId('face').onclick=()=>{
  closeUp=!closeUp;
  pressed('face',closeUp);
  framing(closeUp?0:panel.visible?-1.08:.28);
};
byId('compare').onclick=()=>{
  const show=byId('ref').classList.toggle('show');
  pressed('compare',show);
  if (show) {closeUp=false;pressed('face',false);framing(0);}
};
byId('pause').onclick=()=>pause(!paused);
for (const btn of document.querySelectorAll('[data-clip]')) btn.onclick=()=>play(btn.dataset.clip);

const buttons=[...document.querySelectorAll('footer button,nav button,#editor button,#editor input[type=range]')];
let index=buttons.findIndex(btn=>btn.dataset.clip==='Idle');
let held=0,confirm=false,compareHeld=false,repeat=0;
const usable=el=>el.getClientRects().length&&!el.disabled;
function owner(mode) {
  document.body.dataset.mode=mode;
  for (const btn of buttons) delete btn.dataset.selected;
  if (mode==='directional') {
    if(document.activeElement?.tagName==='INPUT')document.activeElement.blur();
    buttons[index].dataset.selected='true';
    buttons[index].scrollIntoView({block:'nearest'});
  }
}
function move(direction) {
  do {index=(index+direction+buttons.length)%buttons.length;} while(!usable(buttons[index]));
  owner('directional');
}
function step(direction){
  const el=buttons[index];
  if(el.type!=='range')return move(direction);
  owner('directional');
  el.value=Number(el.value)+direction;
  el.dispatchEvent(new Event('input'));
}
function activate(){
  owner('directional');
  if(!usable(buttons[index]))return move(1);
  if(buttons[index].type==='range')move(1);
  else buttons[index].click();
}
// 切換對照後，原本選到的滑桿可能被鎖定；把方向鍵選取移到可用的對照按鈕上。
function toggleCompare(){
  editor.toggleCompare();
  if(document.body.dataset.mode==='directional'&&!usable(buttons[index])){
    index=buttons.findIndex(b=>b.dataset.view==='mine');
    owner('directional');
  }
}
window.addEventListener('pointermove',e=>{
  if (e.pointerType==='mouse' && (e.movementX||e.movementY) && document.body.dataset.mode!=='pointer') owner('pointer');
});
window.addEventListener('pointerdown',e=>{
  const target=buttons.indexOf(e.target);
  if (target>=0) index=target;
  owner(e.pointerType==='touch'?'touch':'pointer');
},true);
window.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT'&&e.target.type==='number'){
    if(e.key==='Enter'||e.key==='Escape')e.target.blur();
    return;
  }
  if(e.target.type==='range' && document.body.dataset.mode!=='directional' && e.key.startsWith('Arrow'))return;
  if((e.key==='c'||e.key==='C')&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){toggleCompare();return;}
  if (['Tab','ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(e.key)) {
    e.preventDefault();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')step(e.key==='ArrowLeft'?-1:1);
    else move(e.shiftKey||e.key==='ArrowUp'?-1:1);
  } else if (e.key==='Enter'||e.key===' ') {
    e.preventDefault();
    if (!e.repeat) activate();
  }
});
function pad(now) {
  const device=Array.from(navigator.getGamepads?.()??[]).find(Boolean);
  if (!device) {held=0;confirm=false;compareHeld=false;return;}
  const down=i=>device.buttons[i]?.pressed;
  const direction=down(13)||device.axes[1]>.57?1:down(12)||device.axes[1]<-.57?-1:
    down(15)||device.axes[0]>.57?2:down(14)||device.axes[0]<-.57?-2:0;
  if (direction && (direction!==held||(document.body.dataset.mode==='directional'&&now>repeat))) {
    if(Math.abs(direction)===2)step(direction/2);else move(direction);
    repeat=now+(held===direction?170:390);
  }
  held=direction;
  if (down(0)&&!confirm) activate();
  confirm=down(0);
  if (down(3)&&!compareHeld) toggleCompare();
  compareHeld=down(3);
}
const clock=new T.Clock();
function animate(now) {
  const elapsed=Math.min(clock.getDelta(),.1);
  pad(now);
  fit.unground();
  if(pending){
    const pose=fit.apply(pending);
    panel.position.set(.023,pose.panelY,pose.panelZ);
    pending=null;
  }
  if (mixer && !paused) mixer.update(elapsed);
  fit.ground(active==='Run');
  orbit.update();
  renderer.render(scene,camera);
}
new GLTFLoader().load('./Sbaak-work.glb',gltf=>{
  model=gltf.scene;
  scene.add(model);
  model.traverse(child=>{
    if (child.isMesh) {
      child.castShadow=child.receiveShadow=true;
      child.frustumCulled=false;
      if (child.material.map) child.material.map.anisotropy=8;
    }
  });
  fit=createProportions(model);
  syncGear=equipmentView(model,[...document.querySelectorAll('[data-gear]')]);
  applyClay=makeClayView(model);
  applyClay(clayEnabled);
  helper=new T.SkeletonHelper(model);
  helper.material.depthTest=false;
  helper.material.transparent=true;
  helper.material.opacity=.89;
  helper.renderOrder=10;
  helper.visible=false;
  scene.add(helper);
  mixer=new T.AnimationMixer(model);
  for (const clip of gltf.animations) actions[clip.name]=mixer.clipAction(clip);
  play(active);
  byId('status').hidden=true;
  renderer.setAnimationLoop(animate);
},undefined,error=>{byId('status').textContent='角色載入失敗';console.error(error);});

import * as T from './vendor/three.core.js';
import {unit,jaw,knee,waist,headLength,armWidth,armDepth,panelY} from './leg-fit.mjs';
export {unit};

// Art coordinates are also used for UVs. Apply the new landmarks only to the
// rest mesh and the skeleton, keeping the original painted features registered.
// Keep the boots, knee guards and belt close to their drawn sizes. Spread
// the extra length above the boot cuff and between the hip and knee.
const heightStops = [
  [1312,0], [1229,83], [1119,219], [1048,knee-58], [993,knee],
  [937,knee+58], [826,605], [768,675], [725,waist],
  [432,1023], [376,jaw], [290,jaw+78]
];
function height(y) {
  for (let i=1; i<heightStops.length; i++) {
    const [v,h]=heightStops[i];
    if (y>=v || i===heightStops.length-1) {
      const [previousV,previousH]=heightStops[i-1];
      return h+(y-v)*(previousH-h)/(previousV-v);
    }
  }
}
// Keep the skull, wrists and waist fixed. Lower the shoulder girdle and
// spread the extra height of the neck from the skull base to the clavicles.
// Evaluate this for both the bind pose and the mesh so the sleeve, harness
// and shoulder joint stay together, even as the arm swings forward.
function shoulderDrop(x,y,part) {
  if (y>=732) return 0;
  const base=14;
  if (part==='Neck') return base*Math.max(0,Math.min(1,(y-316)/74));
  const arm=/^(Left|Right)(Shoulder|Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(part);
  const t=Math.max(0,Math.min(1,(Math.abs(x)-50)/93));
  const drop=base+7*t*t*(3-2*t);
  if (arm) return drop*(1-Math.max(0,(y-432)/300));
  const fade=Math.max(0,Math.min(1,(y-420)/210));
  return drop*(1-fade*fade*(3-2*fade));
}
export function point(x,y,z,part) {
  if (part==='Head') {
    // Anchor by the jaw so restoring the crown does not bury the throat.
    return new T.Vector3(x*.966,jaw+(403-y)*headLength/192,12+(z-11)*.925).multiplyScalar(unit);
  }
  let h=height(y);
  const arm=/^(Left|Right)(Shoulder|Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(part);
  if (arm && y>432) {
    h=height(432)-Math.min(y-432,300)*1.17-Math.max(0,y-732)*1.035;
  }
  const leg=arm?0:Math.max(0,Math.min(1,(y-768)/225));
  const shoe=arm?0:Math.max(0,Math.min(1,(y-993)/126));
  const width=armWidth+(.955-armWidth)*leg+.045*shoe;
  const depth=armDepth+(1-armDepth)*leg;
  return new T.Vector3(x*width,h-shoulderDrop(x,y,part),z*depth).multiplyScalar(unit);
}
export const bones = [];
export const joints = {};
export const sides = [-1, 1];
export const tag = side => side > 0 ? 'Left' : 'Right';
function joint(name, parent, x, y, z) {
  joints[name] = bones.length;
  bones.push({ name, parent, position: point(x, y, z,name) });
}
joint('Root', null, 0, 1312, 0);
joint('Hips', 'Root', 0, 766, 0);
joint('Spine', 'Hips', 0, 690, 0);
joint('Spine1', 'Spine', 0, 580, 0);
joint('Chest', 'Spine1', 0, 487, 0);
joint('Neck', 'Chest', 0, 391, -1);
joint('Head', 'Neck', 0, 346, 10);
joint('Backpack', 'Chest', 0, 449, -93);
for (const side of sides) {
  const id = tag(side);
  joint(id+'Shoulder', 'Chest', side * 61, 412, 0);
  joint(id+'Arm', id+'Shoulder', side * 142, 432, 0);
  joint(id+'ForeArm', id+'Arm', side * 172, 602, -6);
  joint(id+'Hand', id+'ForeArm', side * 185, 732, 20);
  for (const [i, name] of ['Index', 'Middle', 'Ring', 'Pinky'].entries()) {
    joint(id+name, id+'Hand', side * 185, 792, 46 - 16*i);
    joint(id+name+'Tip', id+name, side * 179, 818, 45 - 16*i);
  }
  joint(id+'Thumb', id+'Hand', side * 165, 766, 49);
  joint(id+'UpLeg', 'Hips', side * 64, 768, 0);
  joint(id+'Leg', id+'UpLeg', side * 82, 993, 9);
  joint(id+'Foot', id+'Leg', side * 98, 1229, -5);
  joint(id+'ToeBase', id+'Foot', side * 105, 1286, 61);
}

const rad = Math.PI / 180;
const hipRest = bones[joints.Hips].position.y;
const thighHeight = height(768)-height(993);
const shinHeight = height(993)-height(1229);
const thighLength = Math.hypot(thighHeight,9);
const shinLength = Math.hypot(shinHeight,14);
const restThigh = Math.atan2(9,thighHeight)/rad;
const restKnee = restThigh+Math.atan2(14,shinHeight)/rad;
const stepScale = (thighHeight+shinHeight)/461;
const clamp = x => Math.min(1,Math.max(0,x));
function ease(value) {
  const x = clamp(value);
  return x*x*(3-2*x);
}

function worldPose(rotations,hips) {
  const world={};
  for (const bone of bones) {
    const parent=world[bone.parent];
    const position=bone.name==='Hips'?new T.Vector3(...hips):bone.position.clone();
    const rotation=new T.Quaternion().fromArray(rotations[bone.name]??[0,0,0,1]);
    if (parent) {
      if (bone.name!=='Hips') position.sub(bones[joints[bone.parent]].position);
      position.applyQuaternion(parent.rotation).add(parent.position);
      rotation.premultiply(parent.rotation);
    }
    world[bone.name]={position,rotation};
  }
  return world;
}

function aimFinger(rotations,hips,side,target,amount) {
  const id=tag(side);
  const world=worldPose(rotations,hips);
  const shoulder=world[id+'Shoulder'];
  const arm=world[id+'Arm'], forearm=world[id+'ForeArm'];
  const finger=world[id+'IndexTip'];
  const tip=new T.Vector3(-side*19*armWidth,-24*1.035,-3*armDepth).multiplyScalar(unit).applyQuaternion(finger.rotation).add(finger.position);
  const upper=forearm.position.clone().sub(arm.position);
  const lower=tip.sub(forearm.position);
  const direction=target.clone().sub(arm.position);
  const a=upper.length(),b=lower.length();
  const d=Math.min(direction.length(),a+b-.0001);
  direction.normalize();
  const pole=new T.Vector3(side*.53,-1,0);
  pole.addScaledVector(direction,-direction.dot(pole)).normalize();
  const reach=(a*a+d*d-b*b)/(2*d);
  const elbow=direction.clone().multiplyScalar(reach).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-reach*reach)));
  const armTarget=new T.Quaternion().setFromUnitVectors(upper.normalize(),elbow.clone().normalize()).multiply(arm.rotation);
  const forearmTarget=new T.Quaternion().setFromUnitVectors(lower.normalize(),direction.multiplyScalar(d).sub(elbow).normalize()).multiply(forearm.rotation);
  function local(name,from,to) {
    const dest=from.clone().invert().multiply(to);
    rotations[name]=new T.Quaternion().fromArray(rotations[name]).slerp(dest,amount).toArray();
  }
  local(id+'Arm',shoulder.rotation,armTarget);
  local(id+'ForeArm',armTarget,forearmTarget);
}
function pose(clip,t) {
  const rotations = {};
  const at = (name,x=0,y=0,z=0) => {
    rotations[name] = new T.Quaternion().setFromEuler(new T.Euler(x*rad,y*rad,z*rad,'YXZ')).toArray();
  };
  const theta = t*Math.PI*2;
  const stride = clip==='Walk' || clip==='Run';
  const run = clip==='Run';
  const panel = clip==='Operate';
  const breath = Math.sin(theta);
  const reach = panel ? ease((t-.035)/.25) * ease((.965-t)/.25) : 0;
  const key = (center,width) => Math.exp(-Math.pow((t-center)/width,2));
  const press = reach*(key(.392,.035)+key(.55,.035)+key(.657,.035));
  const f = stride ? Math.cos(theta) : 0;
  const bounce = stride ? -Math.cos(theta*2) : 0;
  const hipY = stride ? (run ? -27 + bounce * 19 : -11 + bounce*8) : breath*1.6 - reach*5;
  const hipX = stride ? Math.sin(theta)*(run ? 6 : 13) : breath*2;
  const hipTurn = (run ? 9 : 6)*f;
  at('Hips',0,hipTurn, stride ? -2*Math.sin(theta) : breath*.25);
  at('Spine',(run?9:stride?3:0)+reach*5 - breath*.48, -hipTurn*.86 - reach*5, -hipX*.08);
  at('Spine1',(run?6:0)+reach*2, -hipTurn*.64 - reach*3,0);
  at('Chest',-breath*.44, -hipTurn*.55 + reach*(2-press*3),hipX*.12);
  at('Neck',(run?-5:0)+reach*2,hipTurn*.35,0);
  at('Head',(stride ? (run?-6:-2) + bounce*1.3 : .75*breath) + reach*(7+2*press),
    stride ? hipTurn*.45 : Math.sin(theta)*2 + reach*(7+4*Math.sin(theta*2)), -hipX*.08);
  at('Backpack',bounce*1.25,0,hipX*.05);
  for (const side of sides) {
    const id = tag(side);
    const phase = (t+(side<0 ? .5 : 0))%1;
    const swing = Math.cos(phase*Math.PI*2);
    const operating = side<0;
    const liftArm = operating ? 1 : .65;
    at(id+'Shoulder',0, -side*(reach*liftArm*(10+press*4) + (stride ? -swing*4 : 0)),side * reach * 3);
    let arm = 0, elbow = 0, hand = 0;
    if (stride) {
      arm = (run?47:24)*swing + (run?28:9);
      elbow = run ? -69+15*swing : -14+8*swing;
      hand = run ? -3 : 3*Math.sin(theta)*side;
    } else {
      // The resting elbow sits slightly behind the shoulder. Let this
      // bend relax fully into the existing control-panel reach.
      arm = 7*(1-reach) - 1.8*breath + reach * (operating ? -50-press*10 : -27);
      elbow = -2 - 15*(1-reach) + reach * (operating ? -52+press*14 : -62);
      hand = 6*(1-reach) + reach * (operating ? 13-press*8 : 18);
    }
    at(id+'Arm',arm,side*reach*6,side*(2+reach*5+(run?6:0)));
    at(id+'ForeArm',elbow,side*reach*5,0);
    at(id+'Hand',hand,side*reach*(operating?9:14),side*(reach*5));
    for (const name of ['Index','Middle','Ring','Pinky']) {
      const curl = (run?26:stride?10:0) + (operating && name==='Index' ? -reach*16 : reach*31);
      at(id+name,0,0,-side*curl);
      at(id+name+'Tip',0,0,-side*curl*.85);
    }
    at(id+'Thumb',reach*14,side*reach*6,0);
    if (!stride) {
      at(id+'UpLeg',0,0,side*reach*.2);
      at(id+'Leg',0);
      at(id+'Foot',0);
      at(id+'ToeBase',0);
      continue;
    }
    // Solve in the sagittal plane. During support, the ankle travels at the belt speed.
    const contact = run ? .355 : .59;
    const u = phase/contact;
    const v = clamp((phase-contact)/(1-contact));
    const lift = Math.sin(Math.PI*v);
    const strideRadius = run ? 132 : 113;
    const forward = stepScale*(strideRadius*(phase < contact ? 1-2*u : -Math.cos(Math.PI*v)) + (run ? -44 : -10)*lift);
    const ankleLift = stepScale*(run ? 173 : 81)*lift*lift*(1.22-.79*v);
    const footTilt = (run ? 53 : 23)*lift*(1-v) - (run ? 6 : 8)*Math.cos(phase*2*Math.PI);
    const dy = thighHeight+shinHeight+hipY-ankleLift - Math.max(0,footTilt)*1.38;
    const dz = forward-5 + side*64*armWidth*Math.sin(hipTurn*rad);
    const a = thighLength, b = shinLength;
    const distance = Math.min(a+b-.1, Math.hypot(dy,dz));
    const thigh = Math.atan2(dz,dy)+Math.acos((a*a+distance*distance-b*b)/(2*a*distance));
    const knee = Math.acos((distance*distance-a*a-b*b)/(2*a*b));
    const upper = -thigh/rad+restThigh;
    const lower = knee/rad-restKnee;
    at(id+'UpLeg',upper,-hipTurn*.8,-side*(run?3:1)-hipX*.05);
    at(id+'Leg',lower);
    at(id+'Foot',footTilt-upper-lower,0,side*2);
    at(id+'ToeBase',-Math.max(0,footTilt)*.55);
  }
  const hips=[hipX*unit,hipRest+hipY*unit,0];
  const support=worldPose(rotations,hips);
  const sole=[];
  for (const side of sides) {
    const id=tag(side);
    for (const [joint,x,y,z] of [['Foot',0,-83,-31],['ToeBase',0,-26,18],['ToeBase',0,-22,62]]) {
      const part=support[id+joint];
      sole.push(new T.Vector3(x,y,z).multiplyScalar(unit).applyQuaternion(part.rotation).add(part.position).y);
    }
  }
  const floor=Math.min(...sole);
  hips[1]-=run?Math.min(floor,0):floor;
  if (reach>0) {
    const column=ease((t-.42)/.10)-ease((t-.58)/.065);
    const row=ease((t-.57)/.08);
    aimFinger(rotations,hips,-1,new T.Vector3(-.171+column*.058,panelY+.064-row*.062,.526+.045*press),reach);
    aimFinger(rotations,hips,1,new T.Vector3(.194,panelY-.095,.559),reach);
  }
  return {rotations,hips};
}

export function clips() {
  return [['Idle',3.6,90],['Walk',1,52],['Run',.64,40],['Operate',3.2,96]].map(([name,duration,frames])=>{
    const keys = Array.from({length:frames+1},(_,i)=>pose(name,i===frames?0:i/frames));
    const times = keys.map((_,i)=>duration*i/frames);
    const channels = [{node:joints.Hips,path:'translation',values:keys.flatMap(key=>key.hips)}];
    for (const bone of Object.keys(keys[0].rotations)) {
      channels.push({node:joints[bone],path:'rotation',values:keys.flatMap(key=>key.rotations[bone])});
    }
    return {name,times,channels};
  });
}

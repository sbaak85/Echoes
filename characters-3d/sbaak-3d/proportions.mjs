import {Vector3} from 'three';
import {jaw,headLength,stature,unit,waist,panelY} from './leg-fit.mjs';

const floorToWaist=waist*unit, chin=jaw*unit, neckBase=chin-54*unit;
const skull=headLength*unit, shoulder=1002*unit, armPivot=128.084*unit;
const clamp=t=>Math.max(0,Math.min(1,t));
const blend=t=>{t=clamp(t);return t*t*(3-2*t)};
const arm=/^(Left|Right)(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky|Shoulder)/;
// 肩寬：從胸口下緣到肩線逐漸加寬，手臂整支平移出去，粗細不變。
// 腰寬：以皮帶上方為中心的鐘形範圍收窄或放寬。
const chestLow=1.26, waistMid=floorToWaist+.05, waistSpan=.19;
const cuff=219*unit;
export const COUNT=23;
export function withBoots(p){
  // Earlier presets scaled boots with leg height and width.
  if(!Array.isArray(p))return p;
  if([10,12,14].includes(p.length))p=[...p,...Array(14-p.length).fill(100),p[8],p[9],p[9]];
  return [17,18,20].includes(p.length)?[...p,...Array(COUNT-p.length).fill(100)]:p;
}
export const neutral=()=>Array(COUNT).fill(100);
export function measurements(p){
  const head=skull*p[0]/100;
  const base=(floorToWaist-cuff)*p[8]/100+cuff*(p[14]??p[8])/100+(neckBase-floorToWaist)*p[4]/100;
  const total=base+(chin-neckBase)*p[2]/100+head;
  return {total,head,ratio:total/head};
}

// Work in the rest pose, separately from any animation currently playing.
// Height is anchored to the floor, belt, collar, jaw or shoulder. Width
// scales the cross-section about the local centre of the part.
function project(v,name,p,skin=false,vertex=false){
  const out=baseShape(v,name,p,skin,vertex);
  if(name==='Head'||name==='Neck'||skin)return out;
  const {x,y,z}=v, lateral=Math.abs(x), isArm=arm.test(name);
  // Slope the clavicle and its clothing down from the fixed neck.
  // Below the cap the whole arm follows the socket, preserving arm length.
  const ramp=blend((lateral-.065)/.163);
  const sleeve=isArm?blend((1.565-y)/.115):0;
  const garment=blend((y-1.36)/.175)*blend((.19-Math.abs(z))/.079);
  out.y-=.082*(p[20]-1)*(sleeve+(1-sleeve)*ramp*garment);
  if(!isArm)return out;
  // Redistribute the outer sleeve rings vertically, keeping the shoulder
  // width fixed. Fade before the elbow and soften the seam at the vest.
  if(vertex){
    const outer=blend((lateral-.155)/.101);
    const curve=blend((y-1.38)/.138)*blend((1.611-y)/.085);
    out.y-=.086*(p[21]-1)*outer*curve;
  }
  // Gradually turn the upper arm outward below the cap. Translate the
  // entire forearm and hand together with the elbow, including bind joints.
  const distance=Math.max(0,1.526-y);
  const eased=t=>t<.055?t*t/.11:t-.0275;
  const reach=eased(distance)-eased(Math.max(0,distance-.251));
  out.x+=Math.sign(x)*.39*reach*(p[22]-1);
  return out;
}
function baseShape(v,name,p,skin,vertex){
  // 每個參數都必須保持線性（不可兩個參數相乘），預先算好的位移量才能直接疊加。
  const [hh,hw,nh,nw,th,tw,ah,aw,lh,lw,sw,ww,pec,tri,bh,bw,bl]=p;
  const {x,y,z}=v;
  const lift=cuff*(bh-lh);
  const belt=floorToWaist*lh+lift;
  // Scale around each ankle. Fade into the trouser leg below the knee.
  if(y<cuff+95*unit && !arm.test(name)){
    const t=blend((cuff+95*unit-y)/(95*unit));
    const axis=Math.sign(x)*98*unit;
    return new Vector3(x*lw+(x-axis)*(bw-lw)*t,
      y<=cuff?y*bh:y*lh+lift,
      z*lw+(z+5*unit)*(bl-lw)*t);
  }
  const torso=t=>belt+(t-floorToWaist)*th;
  const top=torso(neckBase)+(chin-neckBase)*nh;
  const broad=t=>(sw-1)*blend((t-chestLow)/(shoulder-chestLow));
  const d=Math.abs(y-waistMid)/waistSpan, pinch=d<1?(ww-1)*(.5+.5*Math.cos(Math.PI*d)):0;
  if(skin||name==='Neck'){
    const t=blend((y-neckBase+.017)/.055);
    const body=tw+broad(y)+pinch;
    const h=y<neckBase?torso(y):y<chin?top+(y-chin)*nh:top+(y-chin)*hh;
    return new Vector3(x*(body+(nw-body)*t),h,z*(tw+(nw-tw)*t));
  }
  if(name==='Head') return new Vector3(x*hw,top+(y-chin)*hh,z*hw);
  if(arm.test(name)){
    if(name.endsWith('Shoulder')&&Math.abs(x)<.1) return new Vector3(x*(tw+broad(y)),torso(y),z*tw);
    const side=Math.sign(x);
    const anchor=side*armPivot;
    const join=blend((shoulder+.058-y)/.103);
    const axis=anchor+side*.062*clamp((shoulder-y)/.51);
    const bx=anchor*(tw+broad(shoulder))+(axis-anchor)+(x-axis)*aw;
    // Triceps sit behind the upper arm. Taper before the elbow and deltoid,
    // and keep the armature and forearm independent of muscle volume.
    const u=(shoulder-y)/.282;
    const back=blend((.021-z)/.08);
    const bulk=vertex?(tri-1)*blend(u/.48)*blend((1-u)/.46)*back:0;
    const outer=(x-axis)*.48*bulk;
    return new Vector3(x*(tw+broad(y))*(1-join)+bx*join+outer,
      torso(shoulder)+(y-shoulder)*(th+(ah-th)*join),
      z*(tw+(aw-tw)*join)-.078*bulk);
  }
  const f=blend((y-floorToWaist+.105)/.21);
  const w=lw+(tw-lw)*f;
  // Carry the vest, buckles and pouches with the chest. Leave the spine,
  // collar and pack in place. Softer centre line between the two pecs.
  const chest=vertex && z>0 && y>1.23 && y<1.59
    ?(pec-1)*blend((y-1.23)/.136)*blend((1.59-y)/.144)*blend(z/.086)*
      blend((.207-Math.abs(x))/.086)*(.76+.24*blend(Math.abs(x)/.068)):0;
  return new Vector3(x*(w+broad(y)+pinch),y<=floorToWaist?y*lh+lift:torso(y),z*(w+.5*pinch)+.099*chest);
}

export function createProportions(scene){
  const skins=new Set(),data=[];
  scene.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    skins.add(m.skeleton);
    const a=m.geometry.attributes;
    const raw=a.position.array.slice(),norm=a.normal.array.slice();
    const neck=m.material.name==='Sbaak • neck';
    const labels=m.skeleton.bones.map(b=>b.name);
    // Precompute the linear offsets once. Sliders always start at the
    // original vertices so repeated edits never accumulate rounding errors.
    const deltas=Array.from({length:COUNT},()=>new Float32Array(raw.length));
    const v=new Vector3();
    const basis=Array.from({length:COUNT},(_,j)=>Array.from({length:COUNT},(_,i)=>+(i===j)));
    for(let i=0;i<a.position.count;i++){
      v.fromArray(raw,3*i);
      const label=labels[a.skinIndex.getX(i)];
      const origin=project(v,label,Array(COUNT).fill(0),neck,true);
      for(let k=0;k<COUNT;k++)if(k<17||k>=20)project(v,label,basis[k],neck,true).sub(origin).toArray(deltas[k],3*i);
      // Deltoid cap: displace only vertically and in depth. Both the
      // lateral silhouette bounds and the shoulder rig stay fixed.
      if(/^(Left|Right)(Shoulder|Arm)$/.test(label)){
        const {x,y,z}=v, side=Math.abs(x);
        const cap=blend((y-1.416)/.155)*blend((side-.130)/.065);
        const crown=Math.exp(-(((side-.202)/.066)**2)-((z+.005)/.095)**2);
        deltas[18][3*i+1]=.057*cap*crown;
        const depth=blend((y-1.36)/.138)*blend((1.615-y)/.066)*blend((side-.132)/.060);
        const center=-.005-.065*clamp(1.53-y);
        deltas[19][3*i+2]=.85*(z-center)*depth;
      }
      // Upper trapezius: carry collar, harness and sleeves together without moving joints.
      // Taper at both the neck and the acromion. Keep the throat and jaw clear.
      if(label!=='Head'||neck){
        const {x,y,z}=v, lateral=Math.abs(x);
        const arc=blend((lateral-.036)/.055)*blend((.229-lateral)/.138);
        const band=blend((y-1.455)/.133)*blend((1.696-y)/.068);
        const depth=blend((.134-z)/.094)*blend((z+.191)/.090);
        const volume=arc*band*depth;
        deltas[17][3*i+1]=.069*volume;
        deltas[17][3*i+2]=-.017*volume*blend(-z/.09);
      }
    }
    data.push({geo:m.geometry,raw,norm,deltas});
  });
  const skeleton=[...skins][0],bones=skeleton.bones;
  const original=skeleton.boneInverses.map(mat=>new Vector3().setFromMatrixPosition(mat.clone().invert()));
  const parents=bones.map(b=>bones.indexOf(b.parent));
  const hips=bones.find(b=>b.name==='Hips');
  const feet=['Left','Right'].flatMap(side=>[['Foot',-83,-31],['ToeBase',-26,18],['ToeBase',-22,62]].map(([id,y,z])=>[bones.find(b=>b.name===side+id),y*unit,z*unit]));
  let p=Array(COUNT).fill(1),correction=0;
  function unground(){hips.position.y-=correction;correction=0}
  function ground(run){
    unground();
    if([8,9,14,15,16].every(i=>p[i]===1))return;
    const before=hips.position.y;
    hips.position.y=before*p[8]+cuff*(p[14]-p[8]);
    scene.updateMatrixWorld(true);
    let low=Infinity;
    for(const [b,y,z] of feet){
      const e=b.matrixWorld.elements;
      low=Math.min(low,e[13]+e[5]*y*p[14]+e[9]*z*p[16]);
    }
    const adjust=run?Math.min(0,low):low;
    correction=hips.position.y-before-adjust;
    hips.position.y-=adjust;
    scene.updateMatrixWorld(true);
  }
  function apply(percent){
    unground();
    percent=withBoots(percent);
    p=Array.from({length:COUNT},(_,i)=>(percent[i]??100)/100);
    const changed=p.map((value,i)=>value===1?-1:i).filter(i=>i>=0);
    const rest=original.map((v,i)=>project(v,bones[i].name,p));
    bones.forEach((b,i)=>{
      if(b!==hips&&parents[i]>=0)b.position.copy(rest[i]).sub(rest[parents[i]]);
      for(const s of skins)s.boneInverses[i].makeTranslation(-rest[i].x,-rest[i].y,-rest[i].z);
    });
    for(const {geo,raw,norm,deltas} of data){
      const {position,normal}=geo.attributes;
      position.array.set(raw);
      for(const k of changed){
        const mult=p[k]-1,delta=deltas[k],a=position.array;
        for(let j=0;j<a.length;j++)a[j]+=mult*delta[j];
      }
      position.needsUpdate=true;
      if(changed.length)geo.computeVertexNormals();
      else {normal.array.set(norm);normal.needsUpdate=true}
      geo.boundingBox=null;geo.boundingSphere=null;
    }
    const dy=project(new Vector3(0,shoulder,0),'Chest',p).y-shoulder;
    return {panelY:panelY+dy-.082*(p[20]-1)+(panelY-shoulder)*(p[6]-1),panelZ:.605+.54*(p[6]-1)};
  }
  return {apply,unground,ground};
}

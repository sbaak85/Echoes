// 程式動畫：待機呼吸與走路循環，最後把鞋底貼回地面。
import * as T from 'three';
const D=Math.PI/180, e=new T.Euler(), tmp=new T.Vector3();
export function pose(char,clip,time){
  const {bones,rest,contacts}=char;
  const by=Object.fromEntries(bones.map(b=>[b.name,b]));
  const rot=(name,x=0,y=0,z=0)=>by[name].quaternion.setFromEuler(e.set(x*D,y*D,z*D,'YXZ'));
  for(const b of bones)b.quaternion.identity();
  by.Hips.position.copy(rest[0]);
  let bob=0;
  if(clip==='Walk'){
    const t=(time/1.05)%1,th=t*Math.PI*2;
    rot('Hips',0,5*Math.sin(th),2*Math.sin(th));
    rot('Spine',2,-3*Math.sin(th),0);
    rot('Chest',0,-4*Math.sin(th),-1.5*Math.sin(th));
    rot('Neck',-1,2*Math.sin(th),0);
    rot('Head',0,1*Math.sin(th),.5*Math.sin(th));
    for(const side of [1,-1]){
      const n=side>0?'Left':'Right',ph=side>0?th:th+Math.PI;
      const a=24*Math.sin(ph),flex=6+52*Math.pow(Math.max(0,Math.cos(ph)),1.6);
      rot(n+'UpLeg',-a,0,side*1.5);
      rot(n+'Leg',flex);
      rot(n+'Foot',(a-flex)*.85+6*Math.max(0,Math.cos(ph+.6)));
      rot(n+'Arm',16*Math.sin(ph),0,side*4);
      rot(n+'ForeArm',-(12+12*Math.max(0,-Math.sin(ph))));
      rot(n+'Hand',0,0,0);
    }
    bob=.010*Math.cos(th*2);
  }else{
    const t=time/3.6,b=Math.sin(t*Math.PI*2);
    rot('Hips',0,0,.6*Math.sin(t*Math.PI*2*.5));
    rot('Spine',-.4*b,0,0);
    rot('Chest',-.8*b,0,0);
    rot('Head',.6*b,2*Math.sin(t*Math.PI*1.3),0);
    for(const side of [1,-1]){
      const n=side>0?'Left':'Right';
      rot(n+'Arm',1.5*b,0,side*(2.5+.6*b));
      rot(n+'ForeArm',-6);
      rot(n+'UpLeg',0,0,side*.6);
    }
  }
  bones[0].parent.updateMatrixWorld(true);
  let low=Infinity;
  for(const [foot,off] of contacts)low=Math.min(low,bones[foot].localToWorld(tmp.copy(off)).y);
  by.Hips.position.y-=low;
  by.Hips.position.y+=clip==='Walk'?Math.max(0,bob)*.3:0;
}

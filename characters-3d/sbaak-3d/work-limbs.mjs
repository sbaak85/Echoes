import {equipment,loft,box,oval,cable,weights,swatch,solid,F,S,B,sat,mix} from './work-mesh.mjs';
import {sides,tag} from './rig.mjs';

export function buildArms() {
  for (const s of sides) {
    const id=tag(s);
    const arm=p=>weights(p.y,[id+'Arm',[599,31,id+'ForeArm'],[731,15,id+'Hand']]);
    // The inner part of the sleeve cap is sewn to the shoulder. Weight it
    // across the clavicle and upper arm rather than rotating it as one piece.
    const sleeveBind=p=>p.y<448 ? weights(p.y,[id+'Shoulder',[407,41,id+'Arm']]) : arm(p);
    const sleeve=[[392,s*118,-3,5,9],[395,s*122,-3,15,23],[399,s*128,-3,22,32],
      [405,s*134,-3,26,38],[414,s*139,-3,32,45],[425,s*141,-3,38,51],
      [440,s*143,-3,42,55],[466,s*149,-5,44,53],[497,s*155,-8,42,52],[523,s*160,-9,40,49],
      [532,s*160,-9,42,51],[547,s*163,-10,39,47],[556,s*166,-10,43,51],
      [564,s*167,-9,39,48],[578,s*168,-8,43,51],[586,s*170,-7,39,47],[597,s*172,-6,42,50],
      [606,s*172,-5,39,46],[619,s*173,-2,40,46],[631,s*174,0,35,42],[635,s*174,0,27,32]];
    loft(sleeve,sleeveBind,(p,a)=>{
      return [13,.25+.238*Math.asin(Math.sin(p.angle))/(Math.PI/2),.509+.483*p.t];
    },{n:32,sideAt:.59,shape:p=>{
      if(p.y<438) p.y+=p.a*s*3.8*sat((438-p.y)/28);
      if(p.y>515) p.y+=Math.sin(p.i*1.8+p.angle*2)*4.5+p.q*Math.cos(p.i*2)*3;
    }});
    loft([[606,s*172,-3,40,47],[610,s*173,-2,42,48],[633,s*174,1,40,46],[638,s*174,1,36,43]],arm,
      p=>[13,.74+.14*p.a,.022+.048*p.t],{n:28,shape:p=>{p.y-=4*p.q;}});
    // The patch follows the rounded cap of the sleeve.
    const wrap={shape:p=>{p.x+=s*((p.y-479)*.115-5.1*((p.z+2)/23)**2);}};
    box([s*194,479,-2],[8,44,46],id+'Arm',p=>[14,.75-.246*p.q*s,.505+.49*p.t],wrap);
    loft([[619,s*173,0,34,39],[642,s*175,3,35,39],[667,s*178,8,33,37],
      [695,s*182,14,26,31],[721,s*184,19,22,25],[751,s*185,24,21,23]],arm,
      (p,a)=>a===1?S(604+35*p.t+p.q*20,653+Math.min(1,p.t*1.27)*88):F(640+s*(175+p.t*7)+p.a*(25-p.t*8),641+Math.min(1,p.t*1.26)*72),
      {n:24,sideAt:.6});
    const hand=id+'Hand';
    loft([[713,s*184,17,25,29],[719,s*184,18,29,34],[741,s*185,22,27,36],[751,s*185,24,21,23],
      [765,s*186,24,28,40],[785,s*185,25,29,42],[801,s*186,25,24,38],[811,s*182,24,19,32]],arm,
      (p,a)=>[14,.25+.23*(a===1?p.q:p.a),.51+.48*p.t],{n:24,power:.8});
    box([s*209,735,22],[12,24,44],arm,p=>[14,.24+.16*p.q,.71+.115*p.t]);
    box([s*213,777,24],[10,29,48],hand,p=>[14,.25+.17*p.q,.576+.105*p.t]);
    for (let i=0;i<4;i++) {
      const digit=id+['Index','Middle','Ring','Pinky'][i];
      const z=46-16*i,end=[842,847,842,832][i];
      const finger=p=>weights(p.y,[hand,[793,6,digit],[817,6,digit+'Tip']]);
      oval([s*206,794,z],[9,10,8],hand,solid(15),{n:10});
      loft([[788,s*186,z,10,9],[803,s*185,z,12,9.2],[814,s*182,z,10.4,8.4],[822,s*178,z-2,9,7.6]],finger,
        solid(15),{n:12});
      loft([[815,s*181,z-1,9,7.2],[823,s*178,z-1,8.8,7.4],[end-6,s*167,z-3,8,7],[end,s*160,z-4,3,3]],finger,
        solid(15),{n:12});
    }
    loft([[755,s*172,42,9,9],[775,s*163,53,13,12],[800,s*158,61,11,10],[814,s*156,58,9,8]],id+'Thumb',
      solid(15),{n:12});
    oval([s*156,815,57],[8.5,13,8],id+'Thumb',solid(15),{n:12});
  }
}

export function buildLegs() {
  loft([[726,0,0,108,70],[750,0,0,122,87],[779,0,-1,129,88],[806,0,-2,126,81],
    [824,0,0,113,70],[839,0,0,81,49],[845,0,0,36,33]],'Hips',
    p=>[13,.75+.215*p.a,.511+.111*p.t],{n:36,power:.83});
  for (const s of sides) {
    const id=tag(s), leg=id+'UpLeg', shin=id+'Leg',foot=id+'Foot';
    const pants=p=>weights(p.y,['Hips',[778,50,leg],[993,42,shin]]);
    const pantsMap=(p,a)=>{
      // Map one full circumference with the seam on the inside of each leg.
      const u=s>0?(p.angle+Math.PI/2)%(Math.PI*2):(p.angle+1.5*Math.PI)%(Math.PI*2);
      const seam=s>0?1.5*Math.PI:Math.PI/2;
      const turn=Math.abs(p.angle-seam)<1e-5 ? (a===1?0:1) : u/(Math.PI*2);
      return [13,.513+.474*turn,.51+.477*sat((1.054-p.position.y)/.794)];
    };
    const trouser=[[751,s*61,0,54,67],[774,s*62,0,65,83],[802,s*64,1,66,80],[836,s*67,2,67,80],
      [852,s*68,3,64,78],[866,s*69,3,61,77],[888,s*71,5,61,71],[915,s*75,7,57,68],
      [937,s*78,9,55,64],[957,s*80,9,50,60],[969,s*81,10,52,60],[985,s*82,11,48,57],
      [1008,s*83,8,49,55],[1034,s*85,3,48,55],[1046,s*86,-1,51,58],[1066,s*87,-5,54,63],
      [1085,s*88,-7,51,59],[1096,s*90,-8,55,63],[1108,s*91,-8,52,57],[1119,s*92,-9,54,56],
      [1136,s*93,-9,47,51],[1145,s*94,-7,42,46],[1162,s*95,-7,37,43]];
    loft(trouser,pants,pantsMap,{seamSide:s,n:32,sideAt:.61,shape:p=>{
      if (p.y>884) p.y+=4*Math.sin(p.i*2+p.angle*2);
    }});
    box([s*128,896,-7],[32,108,91],leg,(p,a)=>a===1?[13,.113+.087*p.q,.159+.168*p.t]:[13,.69+.046*p.a,.581+.204*p.t],{n:20});
    box([s*133,860,-5],[34,34,96],leg,(p,a)=>a===1?[13,.113+.087*p.q,.149+.062*p.t]:[13,.69+.046*p.a,.581+.061*p.t]);
    equipment('legs');
    for (const mid of s>0?[849,886]:[854]) {
      loft([[-12,60,75],[-9,65,80],[9,65,80],[12,60,75]].map(([d,w,h])=>[mid+d,s*69,4,w,h]),leg,
        p=>[14,.25+.208*p.a,.07+.33*p.t],{n:28,shape:p=>{p.y-=s*p.a*12;}});
      box([s*67,mid,85],[24,20,6],leg,solid(15));
      box([s*67,mid,89],[17,12,5],leg,solid(17));
      box([s*67,mid,92],[11,7,3],leg,solid(16));
    }
    equipment('knees');
    for (const y of [968,1015]) {
      loft([[y-10,s*82,9,50,59],[y-8,s*82,9,53,62],[y+8,s*82,9,53,62],[y+10,s*82,9,50,59]],
        pants,p=>[14,.25+.213*p.a,.07+.33*p.t],{n:24});
    }
    const pad=p=>weights(p.y,[leg,[988,85,shin]]);
    oval([s*82,991,61],[47,56,23],pad,p=>[14,.25+.215*p.a,.524+.178*p.t],{n:24});
    oval([s*82,991,74],[40,46,17],pad,p=>[14,.25+.208*p.a,.086+.332*p.t],{n:24});
    for (const dx of [-22,22]) for (const dy of [-25,25]) {
      oval([s*82+dx,991+dy,86],[3.2,3.2,2.4],pad,solid(17),{n:8});
    }
    equipment('');
    const ankle=p=>weights(p.y,[shin,[1226,32,foot],[1350,1,id+'ToeBase']]);
    const toe=p=>weights(p.z,[foot,[67,24,id+'ToeBase']]);
    const bootMap=(p,a)=>[14,.25+.217*(a===1?p.q:p.a),.051+.40*p.t];
    loft([[1119,s*94,-7,37,44],[1124,s*94,-7,44,49],[1140,s*95,-7,43,48],
      [1152,s*95,-6,39,45],[1182,s*97,-6,36,41],[1205,s*98,-5,37,42],[1223,s*98,-5,40,44],
      [1246,s*99,4,42,54],[1267,s*101,13,45,69],[1283,s*103,23,45,80]],
      ankle,bootMap,{n:24,power:.84});
    loft([[1227,s*99,5,31,42],[1240,s*101,15,39,64],[1253,s*103,31,43,84],[1262,s*104,38,45,94],
      [1275,s*105,40,47,98],[1294,s*105,40,47,98],[1299,s*105,40,45,96]],toe,
      bootMap,
      {n:32,power:.76,shape:p=>{p.x+=s*sat(p.z/138)*14;}});
    loft([[1288,s*105,40,47,99],[1292,s*105,40,49,101],[1300,s*105,40,49,101],
      [1309,s*105,40,47,100],[1312,s*105,40,44,96],[1312.1,s*105,40,.1,.1]],toe,
      (p,a)=>[14,.75+.231*(a===1?p.q:p.a),.07+.36*p.t],
      {n:32,power:.72,shape:p=>{p.x+=s*sat(p.z/138)*14; p.y-=sat((p.z-90)/52)**2*10;}});
    for (let i=0;i<6;i++) {
      const y=1149+15*i;
      const z=39+Math.max(0,i-3)*5;
      for (const dir of sides) {
        const x=s*98;
        oval([x+dir*17,y,z-3],[3.6,3.6,3],ankle,solid(17),{n:8});
        cable([[x+dir*17,y,z],[x,y+6,z+5],[x-dir*17,y+13,z+3]],1.9,ankle,15,5);
      }
    }
  }
}

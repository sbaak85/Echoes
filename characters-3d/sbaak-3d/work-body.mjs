import {hair} from './hair-v3.mjs';
import {equipment,loft,box,oval,cable,weights,swatch,tex,solid,F,S,B,sat,mix,writeModel} from './work-mesh.mjs';
import {sides,tag} from './rig.mjs';
import {buildArms,buildLegs} from './work-limbs.mjs';

const bell=(x,center,width)=>Math.exp(-Math.pow((x-center)/width,2));
const torso=p=>weights(p.y,['Chest',[486,42,'Spine1'],[600,57,'Spine'],[702,41,'Hips']]);
function neck() {
  // The nape sits under the occiput. The throat slopes toward the collarbones
  // and the two sternocleidomastoids converge just above the shirt opening.
  const rings=[
    [290,0,12,27,27],[302,0,11,36,37],[314,0,10,40,43],[322,0,9,40,43],
    [330,0,8,39,42],[338,0,7,37,41],[345,0,6,35.5,39],[353,0,4,34,38],
    [361,0,3,34,39],[368,0,1,36,40],[375,0,0,39.5,42],[382,0,-1,44,44],
    [389,0,-2,48,47],[394,0,-2,50,50],[399,0,-2,51,54],[404,0,-2,52,57],
    [410,0,-2,54,61],[415,0,-2,53,66],
    [424,0,-2,52,68],[434,0,-3,50,62],[447,0,-4,47,57]
  ];
  const binding=p=>weights(p.y,['Head',[329,27,'Neck'],[388,30,'Chest']]);
  loft(rings,binding,(p,half)=>{
    const angle=half && p.angle!==0?p.angle-2*Math.PI:p.angle;
    const u=.5+.493*(angle+.94*Math.sin(angle))/Math.PI;
    const front=Math.max(0,p.q);
    const shadowEdge=318+43*front**2;
    const v=sat((p.y-shadowEdge)/(380+35*front**2-shadowEdge));
    return [11,u,.02+.96*v];
  },{n:80,space:'Neck',wrap:true,shape:p=>{
    const down=sat((p.y-339)/68);
    const x=Math.abs(p.x),front=sat(p.q*2.2);
    // Sweep the neck muscles from just behind the ear around to the chest.
    // Their paths are angular so the relief continues around both profiles.
    const angle=Math.acos(p.q),ridge=1.64-1.43*down;
    const tendon=bell(angle,ridge,.204)*bell(p.y,370,41);
    const groove=bell(angle,ridge+.285,.195)*bell(p.y,373,34);
    const larynx=bell(x,0,8)*bell(p.y,378,8);
    const hollow=bell(x,0,10)*bell(p.y,405,9);
    const clavicle=bell(p.y,413-x*.29,4.8)*bell(x,24,17);
    const volume=3.1*tendon-1.35*groove;
    p.z+=p.q*volume+front*(3.2*larynx-4.1*hollow+2*clavicle);
    p.x+=p.a*volume;
    // Taper under the jaw, then fan out towards the back of the collar.
    const rear=Math.max(0,-p.q);
    p.z-=sat((p.y-351)/39)**2*rear*12;
    p.x*=1+.14*rear*bell(p.y,384,20);
    const jawShade=sat((p.y-337-25*Math.max(0,p.q)**2)/26);
    const rimShade=sat((p.y-364-35*Math.max(0,p.q)**2)/12);
    const trap=bell(angle,2.12-.48*down,.24)*bell(p.y,365,30);
    p.shade=(.14+.78*jawShade)*(.51+.49*front)*(1+.31*tendon-.42*groove-.42*hollow+.16*clavicle+.28*trap)*(1-.56*rimShade);
  }});
}
function head() {
  // Brow, orbit, cheekbone, bridge, lips and chin have their own depth relief.
  const skull=[[226,0,10,11,12],[238,0,11,34,43],[260,0,14,48,58],[278,0,15,55,66],[302,0,17,56,67],
    [318,0,17,54,65],[324,0,17,53,65],[329,0,17,52,64],[334,0,17,51,63],[339,0,18,50,62],[344,0,20,49,60],
    [350,0,23,47.5,58],[355,0,26,46,55],[360,0,29,45,52],[365,0,32,43.5,49],[371,0,36,42,46],
    [376,0,40,40,43],[382,0,44,36,38],[389,0,49,30,33],[396,0,54,23,25],[401,0,56,13,16],[403,0,56,1,2]];

  // Independent painted landmarks for the front and profile. Coordinates are
  // in the new 1774 x 887 atlas; the head ring heights are in rig art units.
  const uv=(x,y,mat=18)=>[mat,x/1774,y/887];
  const rows=[[226,55],[278,199],[302,265],[318,345],[324,375],[333,416],[344,474],[353,531],[359,564],[365,596],[373,645],[378,674],[389,721],[396,759],[403,790]];
  const faceY=y=>{
    const i=rows.findIndex(r=>r[0]>=y);
    if(i<=0)return i===0?rows[0][1]:790;
    const [h,v]=rows[i-1], [h2,v2]=rows[i];
    return mix(v,v2,(y-h)/(h2-h));
  };
  const front=(p,mat)=>uv(498+p.x*(4.98-.36*sat((Math.abs(p.x)-26)/16)),faceY(p.y),mat);
  const profile=(p,area)=>{
    if(area===0)return front(p,18);
    // Project the cheek in the profile plane. Place the painted lobe
    // inside the solid ear, taper toward the outer cheek and temple.
    const z=p.z;
    const u=1248+3.13*z-(1.95-1.48*sat((p.y-342)/18))*Math.max(0,z-48);
    const v=faceY(p.y)+sat((34-z)/35)*33+sat((3-z)/21)*39;
    return uv(u,v);
  };
  function sculpt(p) {
    p.shade=1-.4*sat((.83-p.q)*4)*sat((p.y-320)/20);
    const x=Math.abs(p.x),y=p.y;
    const bridge=bell(x,0,7.7)*(14*bell(y,353,10)+7*bell(y,338,16));
    const wings=6*bell(x,7.5,5.6)*bell(y,359,3.6);
    const cheeks=bell(x,28,14)*(5.7*bell(y,346,10)-4.6*bell(y,333,5)+5*bell(y,324,5));
    const lips=bell(x,0,18)*(3.2*bell(y,371,3)+4*bell(y,378,3)+3*bell(y,391,6));
    p.z+=sat(p.q*3)*(bridge+wings+cheeks+lips);
  }
  loft(skull,'Head',profile,{n:80,sideAt:.89,power:.85,shape:sculpt});
  // A narrow overlap at the cheeks fades the painted front into the profile.
  loft(skull,'Head',p=>front(p,12),{n:80,power:.85,shape:p=>{
    sculpt(p);
    p.z+=.23;
    const f=sat((p.q-.44)/.22);
    p.alpha=f*f*(3-2*f);
  }});
  for (const s of sides) {
    oval([s*51,334,10],[10,18,12],'Head',p=>uv(1157+4.15*(p.z-10),393+p.t*175));
  }
  hair();
}

function clothing() {
  loft([[371,0,-5,34,36],[376,0,-5,48,44],[381,0,-4,68,53],[386,0,-4,89,60],
    [393,0,-4,113,68],[402,0,-3,131,74],[414,0,-3,143,80],[429,0,-4,150,85],
    [464,0,-4,145,88],[508,0,-3,135,90],[568,0,-2,120,86],[632,0,0,111,79],
    [682,0,0,109,76],[734,0,0,112,75],[767,0,0,116,82],[783,0,0,96,69]],
    torso,(p,a)=>{
      const v=.009+.48*sat((1.636-p.position.y)/.50);
      if(a===0)return [13,.251+.246*p.a,v];
      const arc=Math.asin(Math.sin(p.angle))/(Math.PI/2);
      return [13,.75-.243*arc,v];
    },
    {n:64,power:.88,sideAt:.45,shape:p=>{
      p.y+=Math.max(0,p.q)**3*sat((460-p.y)/91)*49;
    }});
  // Nested cloth rings follow the neck opening and tuck underneath the harness.
  const neckline=[[372,0,-2,35,43],[371,0,-1,42,50],[371.3,0,0,46,54],
    [373.5,0,1,48,56],[376,0,2,50,58],[379,0,3,54,60],[383,0,4,60,64],[393,0,4,66,69]];
  loft(neckline,'Chest',p=>[13,.72+.12*p.a,.015+.047*p.t],{n:80,shape:p=>{
    const front=Math.max(0,p.q);
    p.y+=front**2*39-6*Math.max(0,-p.q)+.55*Math.sin(7*p.angle);
    p.z+=front*14;
    p.shade=(.23+.58*front)*[.32,.59,1.24,1,.63,.96,1,.75][p.i];
  }});
  for (const s of sides) {
    const collar=[[381,s*42,-28,7,10],[382,s*59,-23,14,24],[384,s*73,1,16,38],
      [396,s*75,29,16,38],[414,s*68,55,17,29],[432,s*55,72,16,21],[450,s*36,83,14,14],
      [466,s*21,85,10,10],[473,s*14,84,3,4]];
    loft(collar,'Chest',p=>[13,.74+.16*p.a,.014+.053*p.t],{n:24});
    const edge=[[s*51,383,-28],[s*70,385,15],[s*75,398,66],[s*60,425,90],[s*22,462,95]];
    cable(edge,2.3,'Chest',15,20);
    cable(edge.map(([x,y,z])=>[x+s*3,y+1,z+1]),1.05,'Chest',16,20);
  }
  loft([[700,0,0,110,81],[706,0,0,119,87],[742,0,0,120,89],[747,0,0,114,83]],'Hips',
    p=>[14,.24+.21*p.a,.05+.35*p.t],{power:.78,n:36});
  box([0,725,92],[45,26,10],'Hips',solid(17));
  box([0,724,99],[25,10,5],'Hips',solid(15));
  equipment('pack');
  const canvas=(p,a)=>[14,.25+.212*(a===1?p.q:p.a),.043+.417*p.t];
  const padded=(p,a)=>[13,.75+.219*(a===1?p.q:p.a),.576+.329*p.t];
  const flap=(p,a)=>[14,.25+.229*(a===1?p.q:p.a),.563+.118*p.t];
  const web=(p,a)=>[14,.25+.17*(a===1?p.q:p.a),.067+.341*p.t];
  for(const s of sides){
    // Carry the narrow straps around the ribs instead of terminating on the vest.
    loft([[378,s*99,-6,11,14],[389,s*103,28,14,18],[416,s*103,56,14,12],
      [452,s*106,66,14,10],[491,s*107,63,13,11],[532,s*111,50,11,13],
      [565,s*117,25,9,14],[587,s*120,-6,8,15],[604,s*111,-39,9,15],
      [617,s*94,-67,10,14],[625,s*78,-91,12,12]],torso,web,{power:.45,n:20});
    loft([[378,s*99,-6,11,14],[398,s*98,-54,14,16],[445,s*85,-76,15,16],
      [506,s*67,-95,15,13]],'Chest',web,{power:.5,n:16});
    box([s*106,451,76],[30,20,5],torso,solid(15));
    box([s*106,451,79],[25,14,3],torso,solid(17));
    box([s*106,451,81],[19,8,3],torso,solid(15));
    box([s*106,470,75],[23,4,4],torso,solid(16));
  }
  // Rear bag, gussets, zip piping and webbing. Its weight stays on the chest.
  const pack='Backpack';
  box([0,571,-130],[165,287,114],pack,canvas,{n:32,power:.54});
  box([0,528,-181],[144,147,46],pack,padded,{n:28,power:.55});
  box([0,661,-178],[142,111,50],pack,padded,{n:28,power:.52});
  box([0,500,-205],[132,49,14],pack,flap);
  box([0,569,-208],[17,90,12],pack,web);
  box([0,567,-215],[23,20,7],pack,solid(17));
  for (const s of sides) {
    box([s*81,611,-125],[42,126,84],pack,canvas);
    box([s*84,569,-134],[43,45,80],pack,flap);
    box([s*46,651,-205],[13,98,9],pack,web);
    box([s*46,658,-211],[17,17,5],pack,solid(17));
    cable([[s*74,695,-172],[s*77,521,-173],[s*64,455,-157],[s*27,433,-139],[0,430,-137]],2.4,pack,15,21);
    cable([[s*64,707,-197],[s*68,667,-201],[s*65,615,-202],[s*42,609,-202],[0,607,-202]],2.1,pack,16,18);
  }
  cable([[-35,441,-123],[-23,420,-124],[23,420,-124],[35,441,-123]],6,pack,15,14);
  equipment('');
}

neck();
head();
clothing();
buildArms();
buildLegs();
writeModel();

import {loft,box,oval,cable,weights,swatch,tex,solid,F,S,B,sat,mix,writeModel} from './mesh.mjs';
import {sides,tag} from './rig.mjs';
import {buildArms,buildLegs} from './limbs.mjs';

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
  const profile=(p,area)=>{
    if (area===0) return F(640+p.x*1.017,Math.min(399,p.y));
    if (area===2 && p.y<348) return B(639-p.x*.92,Math.min(340,204+(p.y-225)*.88));
    // Ease around the ear. A hard UV jump here made slivers of the ear
    // reappear along the lower jaw as the rings narrowed toward the neck.
    const underEar=sat((p.z+6)/29);
    const profileX=615+(p.z-9)*.68+30*underEar*underEar*(3-2*underEar);
    const behindLobe=bell(p.z,10,16)*sat((p.y-314)/20);
    return S(profileX,Math.min(326,268+(p.y-332)*.948+14*behindLobe));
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
  loft(skull,'Head',p=>tex(12,640+p.x*1.017,Math.min(399,p.y)),{n:80,power:.85,shape:p=>{
    sculpt(p);
    p.z+=.23;
    const f=sat((p.q-.54)/.30);
    p.alpha=f*f*(3-2*f);
  }});
  for (const s of sides) {
    oval([s*51,334,10],[10,18,12],'Head',p=>S(635+10*p.q,258+p.t*36));
    for (let i=0;i<4;i++) {
      const z=28+i*7, x=s*(56-i*3.5);
      loft([[252,x*.84,z-13,2,3],[275,x,z-9,7,11],[296,x+4*s,z-3,7,11],
        [315-i*3,x+4*s,z,6,7],[340-i*8,x,z-4,.6,1]],'Head',
        p=>S(653+i*5+6*p.q,207+p.t*40),{n:12});
    }
  }
  // A second, tucked-in layer underneath the cap follows the occiput down
  // behind both ears. The last ring runs inside the neck when looking down.
  loft([[268,0,-20,42,36],[294,0,-22,54,42],[310,0,-23,54,41],
        [330,0,-24,51,37],[344,0,-23,47,33],[355,0,-22,43,28],
        [360,0,-18,37,22],[353,0,-12,29,16]],'Head',
    (p,a)=>a===2?B(637-p.x*.88,256+(p.y-268)*.72):S(616+(p.z+13)*.62,218+(p.y-268)*.76),
    {n:80,shape:p=>{
      const taper=sat((p.y-310)/48);
      const lock=Math.cos(23*p.angle)+.5*Math.sin(13*p.angle);
      p.x*=1+lock*.024*taper;
      p.y+=taper*(lock*5.2-10*p.q);
      p.shade=.83-.2*taper;
    }});
  // The crown and fringe overlap the forehead and fall lower at the temples and nape.
  const cap=[[211,0,9,1,1],[216,0,8,24,33],[228,0,8,44,53],[244,0,9,56,67],[265,0,10,63,75],
    [282,0,10,65,77],[301,0,11,64,78],[315,0,12,61,77],[322,0,13,59,74],[323,0,13,48,63]];
  loft(cap,'Head',(p,area)=>{
    if (area===0) return F(640+p.x*.938,Math.max(218,Math.min(321,p.y)));
    if (area===2) {
      // The rear illustration narrows below the ears. Keep the UVs inside
      // the painted hair, including the lower tips that extend past its rim.
      const nape=sat((p.y-284)/58);
      return B(637-p.x*(.92-.19*nape),Math.max(203,Math.min(313,201+(p.y-211)*.97-21*nape)));
    }
    return S(633+(p.z-10)*.65,Math.max(189,Math.min(247,189+(p.y-212)*.52)));
  },{n:96,sideAt:.38,shape:p=>{
    const w=sat((p.y-265)/57);
    const fringe=Math.sin(11*p.angle)*3.5+Math.sin(24*p.angle)*2.8+Math.cos(17*p.angle)*2;
    p.y+=w*(14-24*p.q+fringe-sat(1-Math.abs(p.q)*5)*19) - (p.i===9?11:0);
    const ripple=1+w*.024*Math.cos(22*p.angle);
    p.x*=ripple; p.z=11+(p.z-11)*ripple;
  }});
  for (let i=-6;i<=6;i++) {
    const x=i*7.55, s=i<0?-1:1;
    const end=312+Math.cos(3.6*i)*5+Math.abs(i)*.6;
    const zAt=(x)=>12+Math.sqrt(Math.max(.04,1-Math.pow(x/63,2)))*78;
    const lock=[[246,x*.42,zAt(x*.42)-17,1,1],[269,x*.68,zAt(x*.68)-4,9,5.5],
      [289,x*.83,zAt(x*.83),8,4],[303,x,zAt(x),6,3],[end,x+s*7,zAt(x+s*7)-1,.38,.5]];
    loft(lock,'Head',p=>F(640+p.x*.97,Math.min(319,p.y)),{n:10});
  }
}

function clothing() {
  loft([[371,0,-5,34,36],[376,0,-5,48,44],[381,0,-4,68,53],[386,0,-4,89,60],
    [393,0,-4,113,68],[402,0,-3,131,74],[414,0,-3,143,80],[429,0,-4,150,85],
    [464,0,-4,145,88],[508,0,-3,135,90],[568,0,-2,120,86],[632,0,0,111,79],
    [682,0,0,109,76],[734,0,0,112,75],[767,0,0,116,82],[783,0,0,96,69]],
    torso,(p,a)=>a===0?F(640+p.x*.88,p.y+sat((476-p.y)/63)*bell(p.x,0,54)*29):
      a===2?B(636-p.x*.94,p.y+11):S(560+p.q*15,412+p.t*167),
    {n:64,power:.88,sideAt:.45,shape:p=>{
      p.y+=Math.max(0,p.q)**3*sat((460-p.y)/91)*49;
    }});
  // Nested cloth rings follow the neck opening and tuck underneath the harness.
  const neckline=[[372,0,-2,35,43],[371,0,-1,42,50],[371.3,0,0,46,54],
    [373.5,0,1,48,56],[376,0,2,50,58],[379,0,3,54,60],[383,0,4,60,64],[393,0,4,66,69]];
  loft(neckline,'Chest',p=>F(640+45*p.a,443+31*p.t-19*p.a**2),{n:80,shape:p=>{
    const front=Math.max(0,p.q);
    p.y+=front**2*39-6*Math.max(0,-p.q)+.55*Math.sin(7*p.angle);
    p.z+=front*14;
    p.shade=(.23+.58*front)*[.32,.59,1.24,1,.63,.96,1,.75][p.i];
  }});
  // Grey folded hood, its inner cavity and stitched edging.
  loft([[349,0,-69,4,6],[352,0,-67,48,22],[358,0,-65,69,36],
    [371,0,-61,83,46],[382,0,-55,86,48],[394,0,-50,93,56],
    [407,0,-47,96,57],[430,0,-43,78,57],[450,0,-37,52,54],[463,0,-35,22,44]],'Chest',
    (p,a)=>a===2?B(636-p.x*.85,356+p.t*92):S(561+p.q*24,317+p.t*38),
    {n:48,shape:p=>{p.y+=Math.abs(p.a)*7;p.shade=p.q>0?.19:.95;}});
  for (const s of sides) {
    const collar=[[363,s*57,-55,7,10],[370,s*69,-36,14,30],[381,s*76,1,16,44],
      [396,s*75,29,16,38],[414,s*68,55,17,29],[432,s*55,72,16,21],[450,s*36,83,14,14],
      [466,s*21,85,10,10],[473,s*14,84,3,4]];
    loft(collar,'Chest',p=>F(640+s*(76-59*Math.pow(p.t,2))+p.a*11,357+p.t*106),{n:24});
    const edge=[[s*62,368,-38],[s*74,378,15],[s*75,398,66],[s*60,425,90],[s*22,462,95]];
    cable(edge,2.3,'Chest',9,20);
    cable(edge.map(([x,y,z])=>[x+s*3,y+1,z+1]),1.05,'Chest',10,20);
    const strap=[[378,s*94,-2,10,14],[388,s*100,25,17,22],[416,s*96,56,17,19],
      [452,s*92,72,17,15],[501,s*86,82,16,12],[544,s*81,85,17,13]];
    loft(strap,torso,p=>F(640+p.x,400+139*p.t),{power:.44,n:16});
    // Seat both ends of each buckle in the webbing. Follow the local slope
    // and curvature of the shoulder rather than projecting out in one plane.
    for (const [y,offset,z,slope] of [[416,96,74,.56],[452,92,88,.27],[478,89,91,.12]]) {
      const x=s*offset;
      const seat={shape:p=>{p.z+=(p.y-y)*slope-3*((p.x-x)/18)**4;}};
      box([x,y,z],[35,6,5],torso,solid(4),seat);
      box([x,y-1,z+2],[28,2.1,2.8],torso,solid(3),seat);
      for (const edge of sides) box([x+edge*16,y,z-5],[3.4,6,12],torso,solid(4),seat);
    }
    loft([[375,s*90,-11,10,12],[397,s*108,-53,16,16],[458,s*86,-80,18,15],[519,s*67,-92,16,13]],
      'Chest',p=>B(636-p.x,p.y),{power:.5,n:16});
  }
  // Plate carrier and the independent front pouches, with raised closure flaps and tabs.
  box([0,583,56],[208,192,82],torso,[0,536,493,209,204],{n:32,power:.6});
  function pouch(x,y,z,w,h,u,v,tw,th,bone=torso) {
    const d=Math.min(43,w*.67);
    const bend=p=>{ p.z-=(Math.abs(p.x)-Math.abs(x))*Math.abs(x)*.005; };
    box([x,y,z],[w,h,d],bone,[0,u,v,tw,th],{shape:bend,n:20});
    box([x,y-h*.265,z+d*.45],[w*.97,h*.43,11],bone,[0,u+1,v+1,tw-2,th*.44],{shape:bend});
    box([x,y+h*.07,z+d*.55],[w*.29,h*.45,6],bone,[0,u+tw*.35,v+th*.31,tw*.29,th*.46]);
    box([x,y-h*.026,z+d*.55+4],[w*.34,9,4],bone,solid(4));
    box([x,y-h*.026,z+d*.55+6],[w*.28,5,2],bone,solid(3));
  }
  pouch(-72,564,100,42,76,548,528,44,72);
  pouch(-21,561,107,49,83,598,521,46,80);
  pouch(51,562,103,81,91,651,518,79,91);
  for (const s of sides) {
    pouch(s*25,656,104,48,99,s>0?649:593,607,46,101);
    pouch(s*75,649,88,44,94,s>0?707:540,606,42,93);
    pouch(s*108,635,51,35,83,506,592,32,89);
    box([s*108,659,-22],[47,93,62],torso,[2,513,618,46,105]);
    box([s*119,738,34],[46,89,62],'Hips',[0,s>0?733:493,696,48,95]);
    box([s*117,718,64],[45,34,12],'Hips',[0,496,697,39,37]);
    box([s*123,736,-45],[38,81,61],'Hips',[2,477,697,45,94]);
  }
  loft([[700,0,0,110,81],[706,0,0,119,87],[742,0,0,120,89],[747,0,0,114,83]],'Hips',
    (p,a)=>a===2?B(636-p.x*.82,748+p.t*40):F(640+p.x*.8,712+p.t*43),{power:.78,n:36});
  box([0,725,92],[45,26,10],'Hips',[0,613,724,47,20]);
  box([0,724,99],[25,10,5],'Hips',solid(7));
  // Rear bag, gussets, zip piping and webbing. Its weight stays on the chest.
  const pack='Backpack';
  box([0,571,-130],[165,287,114],pack,[2,552,450,164,283],{n:32,power:.54});
  box([0,528,-181],[144,147,46],pack,[2,564,490,144,142],{n:28,power:.55});
  box([0,661,-178],[142,111,50],pack,[2,566,633,140,104],{n:28,power:.52});
  box([0,500,-205],[132,49,14],pack,[2,569,496,127,59]);
  box([0,569,-208],[17,90,12],pack,[2,623,544,17,88]);
  box([0,567,-215],[23,20,7],pack,[2,621,557,24,22]);
  for (const s of sides) {
    box([s*81,611,-125],[42,126,84],pack,[1,458,489,61,132]);
    box([s*84,569,-134],[43,45,80],pack,[1,465,487,52,47]);
    box([s*46,651,-205],[13,98,9],pack,[2,574,627,16,98]);
    box([s*46,658,-211],[17,17,5],pack,[2,572,647,19,17]);
    cable([[s*74,695,-172],[s*77,521,-173],[s*64,455,-157],[s*27,433,-139],[0,430,-137]],2.4,pack,7,21);
    cable([[s*64,707,-197],[s*68,667,-201],[s*65,615,-202],[s*42,609,-202],[0,607,-202]],2.1,pack,4,18);
  }
  cable([[-35,441,-123],[-23,420,-124],[23,420,-124],[35,441,-123]],6,pack,4,14);
}

neck();
head();
clothing();
buildArms();
buildLegs();
writeModel();

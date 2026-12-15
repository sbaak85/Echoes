import {readFileSync} from 'node:fs';
const source=f=>readFileSync(new URL(f,import.meta.url),'utf8');
export function backpack(body){
  const orig=source('sbaak.mjs');
  const maps=[
    'canvas','padded','padded','flap','web','solid(17)',
    'canvas','flap','web','solid(17)'
  ];
  let i=0;
  const pack=orig.slice(orig.indexOf('  // Rear bag'),orig.indexOf('\n}\n\nneck();'))
    .replace(/,pack,\[[12],[\d,]+\]/g,()=>',pack,'+maps[i++])
    .replace(',pack,7,21',',pack,15,21').replace(',pack,4,18',',pack,16,18').replace(',pack,4,14',',pack,15,14');
  if(i!==maps.length)throw Error('Bag layout changed');
  const harness=`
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
`;
  return body.replace('\n}\n\nneck();',harness+pack+"\n  equipment('');"+'\n}\n\nneck();');
}
export function guards(legs){
  const orig=source('limbs.mjs');
  const straps=orig.slice(orig.indexOf('    for (const mid of'),orig.indexOf('    const ankle='))
    .replace('p=>F(640+s*(69+p.a*s*53),844+22*p.t)','p=>[14,.25+.208*p.a,.07+.33*p.t]')
    .replaceAll('solid(4)','solid(15)').replaceAll('solid(3)','solid(17)')
    .replace('p=>S(609+30*p.q,966+p.t*23)','p=>[14,.25+.213*p.a,.07+.33*p.t]')
    .replace('p=>F(541+43*p.a*Math.sin(p.t*Math.PI)**.5,948+p.t*105)','p=>[14,.25+.215*p.a,.524+.178*p.t]')
    .replace('p=>F(542+37*p.a*Math.sin(p.t*Math.PI)**.5,955+88*p.t)','p=>[14,.25+.208*p.a,.086+.332*p.t]')
    .replace('[11,7,3],leg,solid(15)','[11,7,3],leg,solid(16)');
  return legs.replace('    const ankle=',"    equipment('legs');\n"+straps.replace('    for (const y of [968,1015])',"    equipment('knees');\n    for (const y of [968,1015])")+"    equipment('');\n    const ankle=");
}

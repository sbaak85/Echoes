export function faceMaterials(src){
 return src.replace("['Sbaak • portrait',0]","['Sbaak • portrait',6]")
 .replace("['Brushed steel','#87949e',.45]","['Brushed steel','#87949e',.45],['Sbaak • face',6]")
 .replaceAll("'workgear']","'workgear','sbaak-face-v2']");
}
export function faceMapping(src){
 const start=src.indexOf('  const profile=(p,area)=>');
 const end=src.indexOf('  function sculpt',start);
 if(start<0||end<start)throw Error('Head layout changed');
 return (src.slice(0,start)+`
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
`+src.slice(end))
 .replace('p=>tex(12,640+p.x*1.017,Math.min(399,p.y))','p=>front(p,12)')
 .replace('p=>S(635+10*p.q,258+p.t*36)','p=>uv(1157+4.15*(p.z-10),393+p.t*175)')
 .replace('(p.q-.54)/.30','(p.q-.44)/.22');
}

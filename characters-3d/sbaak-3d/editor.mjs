import {neutral,measurements,COUNT,withBoots} from './proportions.mjs';

// 依序對應 proportions.mjs 的參數。保留舊設定檔的肩、腰欄位。
const PARTS=[
  ['頭部',['高','寬']],['頸部',['高','寬']],['上半身',['高','寬']],
  ['雙臂',['高','寬']],['下半身',['高','寬']],['肩腰',['肩','腰']],
  ['肌肉',['胸肌','三頭肌','斜方肌'],[12,13,17]],
  ['三角肌',['圓弧','厚度'],[18,19]],
  ['肩臂',['肩斜度','肩臂過渡','上臂外展'],[20,21,22]],
  ['靴子',['靴高','靴寬','鞋長'],[14,15,16]],
];
const slots=PARTS.map(([,dims,indices],n)=>indices??dims.map((_,k)=>n*2+k));
// 依兩張參考圖量測：約 8 頭身、肩寬約 2.55 個頭長、腰約 1.45、
// 胯下約在身高 47～48%，肩腰比約 1.8。由 fit-reference.mjs 驗證。
export const REFERENCE=withBoots([93,93,100,92,98,102,100,105,104,97,123,95,100,100]);
const VIEWS={mine:'我的設定',reference:'參考體型',original:'原始'};
const byId=id=>document.getElementById(id);
const valid=p=>Array.isArray(p)&&p.length===COUNT&&p.every(x=>Number.isInteger(x)&&x>=60&&x<=150);
const upgrade=withBoots;
export function setupEditor(update,layout,{defaults=neutral(),key='sbaak.shape.v1'}={}){
  if(!valid(defaults))throw Error('Invalid preset');
  const ui=byId('editor'), fields=[],rows=byId('parts');
  const viewButtons=[...document.querySelectorAll('#editor [data-view]')];
  let values=defaults.slice(),view='mine';
  try{const old=upgrade(JSON.parse(localStorage.getItem(key)));if(valid(old))values=old}catch{}
  let previous=values.slice();
  const shown=()=>view==='reference'?REFERENCE:view==='original'?neutral():values;
  function refresh(){
    const p=shown(),locked=view!=='mine';
    ui.dataset.view=view;
    byId('ratio').textContent=measurements(p).ratio.toFixed(2)+' 頭身';
    for(const b of viewButtons)b.setAttribute('aria-pressed',String(b.dataset.view===view));
    fields.forEach(([range,num],i)=>{
      range.value=p[i];range.disabled=num.disabled=locked;
      if(document.activeElement!==num||locked)num.value=p[i];
      range.style.setProperty('--fill',(p[i]-60)/.9+'%');
      num.parentElement.classList.toggle('changed',p[i]!==defaults[i]);
    });
    for(const b of rows.querySelectorAll('button'))b.disabled=locked;
    if(locked)byId('info').textContent='檢視'+VIEWS[view]+'中（唯讀）';
    update(p.slice());
  }
  function setView(next){
    if(next===view)return;
    view=next;
    if(view==='mine')byId('info').textContent='已切回我的設定';
    refresh();
  }
  function save(){
    view='mine';
    try{localStorage.setItem(key,JSON.stringify(values));byId('info').textContent='已自動儲存'}catch{byId('info').textContent='請匯出保留設定'}
    refresh();
  }
  for(const [n,[name,dims]] of PARTS.entries()){
    const row=document.createElement('section');
    if(n>=5)row.className=name==='肩臂'?'detail shoulderFit':'detail';
    row.innerHTML='<div class="partName"><b>'+name+'</b><button aria-label="重設'+name+'">重設</button></div>';
    const group=slots[n];
    row.firstElementChild.style.gridRow='span '+dims.length;
    row.querySelector('button').onclick=()=>{previous=values.slice();for(const i of group)values[i]=defaults[i];save()};
    for(const [k,dim] of dims.entries()){
      const i=group[k], line=document.createElement('label');
      const text=name==='肩腰'?dim+'寬':dim;
      const desc=n>=5&&name!=='三角肌'?text:name+' '+dim;
      line.innerHTML='<span>'+dim+'</span><input type="range" min="60" max="150" step="1" aria-label="'+desc+'"><span class="number"><input type="number" inputmode="numeric" min="60" max="150" step="1" aria-label="'+desc+'百分比">%</span>';
      const [r,num]=line.querySelectorAll('input');
      line.firstElementChild.textContent=text;
      line.title=({肩斜度:'向左調平肩線，向右讓肩頭自然下斜',肩臂過渡:'向右拉長肩頭轉入袖身的弧線，向左縮短轉折',上臂外展:'向右增加手肘與身體的間距，肩寬不變',圓弧:'調整肩頭外側的弧線，維持肩寬',厚度:'調整三角肌前後厚度，維持肩寬',斜方肌:'頸根到肩頭的肌肉弧度，數值越高越飽滿',靴高:'鞋底至靴筒上緣',靴寬:'左右腳各自的寬度',鞋長:'鞋跟至鞋尖的長度',肩寬:'肩線與雙臂間距',腰寬:'腰帶附近寬度',胸肌:'胸前厚度與背心輪廓',三頭肌:'雙臂後側肌肉厚度'})[text]||desc;
      const change=x=>{values[i]=Math.max(60,Math.min(150,Math.round(x)));save()};
      r.oninput=()=>change(+r.value);
      num.oninput=()=>{if(+num.value>=60&&+num.value<=150)change(+num.value)};
      num.onchange=()=>{if(num.value)change(+num.value);num.value=values[i]};
      num.onblur=()=>num.value=shown()[i];
      for(const el of [r,num])el.onfocus=()=>{previous=values.slice()};
      fields[i]=[r,num];row.append(line);
    }
    rows.append(row);
  }
  for(const b of viewButtons)b.onclick=()=>setView(b.dataset.view);
  byId('applyRef').onclick=()=>{previous=values.slice();values=REFERENCE.slice();save();byId('info').textContent='已套用參考體型，可再微調'};
  byId('defaults').onclick=()=>{previous=values.slice();values=defaults.slice();save()};
  byId('undo').onclick=()=>{[values,previous]=[previous,values];save()};
  byId('export').onclick=()=>{
    const data=Object.fromEntries(PARTS.map(([name,dims],n)=>[name,Object.fromEntries(dims.map((d,k)=>[d,values[slots[n][k]]]))]));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    link.download='Sbaak-'+measurements(values).ratio.toFixed(2)+'.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  const file=byId('presetFile');
  byId('import').onclick=()=>file.click();
  file.onchange=async()=>{
    if(!file.files.length)return;
    try{
      const obj=JSON.parse(await file.files[0].text());
      const p=neutral();
      PARTS.forEach(([name,dims],n)=>{
        if(name==='靴子'&&obj[name]===undefined){p[14]=p[8];p[15]=p[16]=p[9];return}
        if(obj[name]===undefined&&n>=5)return;
        dims.forEach((d,k)=>{
          if(d==='斜方肌'&&obj[name][d]===undefined)return;
          p[slots[n][k]]=obj[name][d];
        });
      });
      if(!valid(p))throw Error();
      previous=values.slice();values=p;save();
    }catch{byId('info').textContent='設定檔格式錯誤'}
    file.value='';
  };
  byId('edit').onclick=()=>{
    ui.hidden=!ui.hidden;byId('edit').setAttribute('aria-pressed',String(!ui.hidden));
    if(ui.hidden&&view!=='mine'){view='mine';refresh()}
    layout();
  };
  refresh();
  // C 鍵／手把 Y：在「我的設定」與「參考體型」之間快速切換。
  return {toggleCompare(){if(!ui.hidden)setView(view==='reference'?'mine':'reference')}};
}

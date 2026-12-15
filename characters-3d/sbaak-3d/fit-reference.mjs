// 依參考圖量到的比例（以頭長為單位）搜尋最接近的 12 個滑桿值。
import {measure} from './measure-shape.mjs';
const TARGET={heads:7.9,shoulder:2.55,waist:1.45,hip:1.66,crotchPct:47.5,neck:.58,total:1.92};
const WEIGHT={heads:4,shoulder:3,waist:3,hip:2,crotchPct:.25,neck:2,total:6};
const args=process.argv.slice(2);
if(args[0]==='probe'){
  for(const s of args.slice(1)){const p=s.split(',').map(Number);console.log(s.padEnd(48),JSON.stringify(measure(p)))}
  process.exit(0);
}
const cost=m=>Object.entries(TARGET).reduce((c,[k,v])=>c+WEIGHT[k]*((m[k]-v)/(k==='crotchPct'?1:v))**2*(k==='crotchPct'?.01:1),0);
// 只搜尋與參考差異有關的部位；頸高、手臂長保持原值。
const free=[0,1,3,4,5,7,8,9,10,11];
let p=[92,92,100,100,100,100,100,104,104,100,120,92];
let best=cost(measure(p)), step=6;
while(step>=1){
  let improved=false;
  for(const i of free)for(const dir of [1,-1]){
    const q=p.slice();q[i]=Math.max(60,Math.min(150,q[i]+dir*step));
    const c=cost(measure(q));
    if(c<best-1e-6){best=c;p=q;improved=true}
  }
  if(!improved)step=Math.floor(step/2);
  console.log(step,p.join(','),best.toFixed(5));
}
console.log('RESULT',p.join(','),JSON.stringify(measure(p)));

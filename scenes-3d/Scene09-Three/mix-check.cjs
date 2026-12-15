const {chromium}=require('playwright'),fs=require('fs')
;(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:fs.readFileSync('src/ambience.js','utf8')+';window.make=gorgeMix'})
 const str=await page.evaluate(async()=>{
 const rate=24000,ct=new OfflineAudioContext(2,rate*16,rate)
 const o=make(ct)
 o.place({zoom:1,matrixWorld:{elements:[Math.SQRT1_2,0,-Math.SQRT1_2]}},{x:0,y:0,z:0},true)
 o.start();o.fade(true)
 const b=await ct.startRendering()
 const a=new Uint8Array(b.length*4+44),v=new DataView(a.buffer)
 const t=(i,s)=>[...s].forEach((c,j)=>v.setUint8(i+j,c.charCodeAt(0)))
 const l=(i,k)=>v.setUint32(i,k,true),w=(i,k)=>v.setUint16(i,k,true)
 t(0,'RIFF');l(4,a.length-8);t(8,'WAVEfmt ');l(16,16);w(20,1);w(22,2);l(24,rate);l(28,rate*4);w(32,4);w(34,16);t(36,'data');l(40,a.length-44)
 const metrics=[]
 for(let c=0;c<2;c++){
  const z=b.getChannelData(c);let rms=0,peak=0
  for(let j=0;j<b.length;j++){
   peak=Math.max(Math.abs(z[j]),peak);rms+=z[j]*z[j]
   v.setInt16(44+4*j+2*c,32767*z[j]*Math.min(1,(b.length-j)/rate),true)
  }
  metrics.push([20*Math.log10(peak),10*Math.log10(rms/b.length)])
 }
 let s='';for(let j=0;j<a.length;j+=8192)s+=String.fromCharCode(...a.subarray(j,j+8192))
 return [btoa(s),metrics]
 })
 fs.writeFileSync('Scene09-sample.wav',Buffer.from(str[0],'base64'));console.log(str[1])
}finally{await browser.close()}
})()

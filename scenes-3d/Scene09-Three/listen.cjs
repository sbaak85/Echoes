const {chromium}=require("playwright"),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
 try{
 const p=await browser.newPage()
 for(let [i,f] of ['alien-night-1','alien-night-2','Seamless_looping_spa_3','Sombra_Forest_BGM'].entries()){
 const res=await p.evaluate(async d=>{
 const ctx=new OfflineAudioContext(1,1,16000)
 const a=await ctx.decodeAudioData(Uint8Array.from(atob(d),v=>v.charCodeAt(0)).buffer)
 const pcm=a.getChannelData(0).subarray(16000*9,16000*14)
 let b=new Uint8Array(44+pcm.length*2),v=new DataView(b.buffer)
 const t=(i,s)=>[...s].forEach((c,j)=>v.setUint8(i+j,c.charCodeAt(0)))
 const l=(i,k)=>v.setUint32(i,k,true),w=(i,k)=>v.setUint16(i,k,true)
 t(0,'RIFF');l(4,b.length-8);t(8,'WAVEfmt ');l(16,16);w(20,1);w(22,1);l(24,16000);l(28,32000);w(32,2);w(34,16);t(36,'data');l(40,b.length-44)
 const peak=pcm.reduce((m,x)=>Math.max(m,Math.abs(x)),.001)
 for(let j=0;j<pcm.length;j++)v.setInt16(44+j*2,pcm[j]*24000/peak,true)
 let s='';for(let j=0;j<b.length;j+=8192)s+=String.fromCharCode(...b.subarray(j,j+8192))
 return [a.duration,peak,btoa(s)]
 },fs.readFileSync('../../public/audio/'+f+'.mp3','base64'))
 console.log(f,res[0],res[1]);fs.writeFileSync('check'+i+'.wav',Buffer.from(res[2],'base64'))
 }
 }finally{await browser.close()}
})()

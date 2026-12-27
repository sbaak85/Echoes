// Renders the rune floor's sounds to mp3: node rune-sounds.cjs [path to blender.exe]
// They belong to the events runePuzzleCorrect and runePuzzleWrong in AudioEventManager; the scene plays
// whatever files those events name. Run this only to redo the originals. Needs Chrome (synthesis) and
// Blender (its bundled mp3 encoder). Writes Assets/Audio (originals) and public/audio (game copies).
//
// right(n): a struck crystal chime; n = how many runes are lit already, each one a step higher.
// wrong(): two sinking, muffled notes over a dull settling stone.
function runeSounds(ctx,volume){
 const out=ctx.createGain(),room=ctx.createConvolver(),wet=ctx.createGain(),rate=ctx.sampleRate
 out.gain.value=volume;out.connect(ctx.destination)
 // The gorge answers softly.
 let s=90173
 const noise=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2147483648-1)
 const ir=ctx.createBuffer(2,Math.ceil(rate*1.6),rate)
 for(let c=0;c<2;c++){
  const d=ir.getChannelData(c);let lp=0
  for(let i=Math.round(rate*(.012+.004*c));i<d.length;i++){lp+=.38*(noise()-lp);d[i]=lp*Math.exp(-4.2*i/rate)}
 }
 room.buffer=ir;wet.gain.value=.3;room.connect(wet).connect(out)
 const hiss=ctx.createBuffer(1,Math.ceil(rate*.4),rate)
 {const d=hiss.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=noise()}
 function shape(t,level,attack,decay){
  const g=ctx.createGain()
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+attack)
  g.gain.setTargetAtTime(0,t+attack,decay/5)
  return g
 }
 function send(node){node.connect(out);node.connect(room)}
 function tone(t,f,level,attack,decay,type='sine',to=f,through=null){
  const o=ctx.createOscillator(),g=shape(t,level,attack,decay)
  o.type=type;o.frequency.setValueAtTime(f,t)
  if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t+decay*.8)
  o.connect(g);through?g.connect(through):send(g)
  o.start(t);o.stop(t+attack+decay*1.6)
 }
 function knock(t,kind,f,level,decay){
  const n=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=shape(t,level,.001,decay)
  n.buffer=hiss;b.type=kind;b.frequency.value=f;b.Q.value=.8
  n.connect(b).connect(g);send(g);n.start(t);n.stop(t+.4)
 }
 // D major pentatonic: any order of runes still makes a rising phrase.
 const scale=[587.33,659.26,739.99,880,987.77,1174.66,1318.51,1479.98]
 function bell(t,f,level,decay){
  for(const [k,a,d] of [[.5,.2,1.1],[1,1,1],[2.003,.3,.62],[3.01,.12,.38],[4.17,.05,.2]])tone(t,f*k,level*a,.004,decay*d)
 }
 return {
  right(n=0){
   const t=ctx.currentTime+.004,f=scale[Math.max(0,Math.min(7,n))]
   knock(t,'bandpass',2600,.05,.02)
   bell(t,f,.2,1.5);bell(t+.085,f*1.5,.115,1.4);bell(t+.175,f*2,.06,1.6)
  },
  wrong(){
   const t=ctx.currentTime+.004,soft=ctx.createBiquadFilter()
   soft.type='lowpass';soft.frequency.value=820;soft.Q.value=.4;send(soft)
   tone(t,96,.3,.004,.26,'sine',48);knock(t,'lowpass',340,.3,.12)
   tone(t+.03,311.13,.2,.018,.34,'triangle',302,soft);tone(t+.03,155.56,.1,.018,.34,'sine',151,soft)
   tone(t+.27,233.08,.24,.03,.95,'triangle',196,soft);tone(t+.27,116.54,.13,.03,.95,'sine',98,soft)
  }
 }
}
const {chromium}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process')
const root=path.resolve(__dirname,'../..'),blender=process.argv[2]||'I:/Blender/blender-5.3.1-windows-x64/blender.exe'
const files=[...Array(8)].map((_,i)=>['right',i,'符文踩對_'+(i+1),'rune-step-correct-'+(i+1)])
files.push(['wrong',0,'符文踩錯','rune-step-wrong'])
;(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rune-')),browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 const jobs=[]
 try{
  const page=await browser.newPage();await page.addScriptTag({content:runeSounds+';window.runeSounds=runeSounds'})
  for(const [kind,n,name,file] of files){
   // 2.2 keeps the loudest file just under full scale, so the event's volume has room both ways.
   const data=Buffer.from(await page.evaluate(async([kind,n])=>{
    const len=2.1,rate=48000,c=new OfflineAudioContext(2,rate*len,rate);runeSounds(c,2.2)[kind](n)
    const b=await c.startRendering(),out=new Int16Array(b.length*2)
    for(let k=0;k<2;k++){const d=b.getChannelData(k);for(let i=0;i<d.length;i++){const fade=Math.min(1,(d.length-i)/(rate*.25));out[i*2+k]=Math.round(32767*Math.max(-1,Math.min(1,d[i]*fade)))}}
    let s='';const u=new Uint8Array(out.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)
   },[kind,n]),'base64')
   const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+data.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22)
   h.writeUInt32LE(48000,24);h.writeUInt32LE(192000,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(data.length,40)
   const wav=path.join(tmp,file+'.wav');fs.writeFileSync(wav,Buffer.concat([h,data]))
   jobs.push([wav,path.join(tmp,file+'.mp3'),path.join(root,'Assets/Audio',name+'.mp3'),path.join(root,'public/audio',file+'.mp3')])
  }
 }finally{await browser.close()}
 const py=path.join(tmp,'encode.py')
 fs.writeFileSync(py,'import aud\nfor a,b in '+JSON.stringify(jobs.map(j=>j.slice(0,2)))+':\n aud.Sound.file(a).write(b,48000,aud.CHANNELS_STEREO,aud.FORMAT_S16,aud.CONTAINER_MP3,aud.CODEC_MP3,192000)\n')
 execFileSync(blender,['-b','--factory-startup','--python-exit-code','1','-P',py],{stdio:['ignore','ignore','inherit']})
 for(const [,mp3,original,game] of jobs){fs.copyFileSync(mp3,original);fs.copyFileSync(mp3,game);console.log(path.relative(root,game),fs.statSync(game).size)}
 fs.rmSync(tmp,{recursive:true})
})().catch(e=>{console.error(e);process.exitCode=1})

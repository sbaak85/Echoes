// Scene 06. All sound is generated locally. Independent, crossfaded source periods
// keep the distant calls, water impacts and wind from repeating in lockstep.
function gorgeMix(ctx,seed=583771){
 const rate=24000, twoPi=Math.PI*2
 function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const choose=(a,b)=>a+(b-a)*rnd(),white=()=>2*rnd()-1
 const output=ctx.createGain(),room=ctx.createConvolver(),wet=ctx.createGain()
 const roomRate=ctx.sampleRate,ir=ctx.createBuffer(2,Math.ceil(roomRate*1.4),roomRate)
 for(let c=0;c<2;c++){
  let data=ir.getChannelData(c),lp=0
  for(let i=Math.round(roomRate*.0375);i<data.length;i++){
   lp+=.47*(white()-lp)
   data[i]=lp*Math.exp(-5.4*i/roomRate)
  }
  for(const d of [.048,.074,.127,.186,.24])data[Math.floor((d+c*.004)*roomRate)]+=choose(2,4)
 }
 seed=17823276;room.buffer=ir;wet.gain.value=.24;room.connect(wet).connect(output)
 const voices=[]
 function layer(period,rms,site,paint,send=.15){
  const size=Math.floor(period*rate),over=rate
  const buf=ctx.createBuffer(1,size,rate),data=buf.getChannelData(0)
  const a=new Float32Array(size+over)
  paint(a)
  let energy=0
  for(let i=0;i<size;i++){
   const b=Math.min(1,i/over)*Math.PI/2
   data[i]=i<over?a[i]*Math.sin(b)+a[size+i]*Math.cos(b):a[i]
   energy+=data[i]**2
  }
  const k=rms/Math.sqrt(energy/size)
  for(let i=0;i<size;i++)data[i]*=k
  const src=ctx.createBufferSource(),volume=ctx.createGain(),pan=ctx.createStereoPanner(),echo=ctx.createGain()
  src.buffer=buf;src.loop=true
  echo.gain.value=send
  src.connect(volume).connect(pan).connect(output);volume.connect(echo).connect(room)
  voices.push({src,volume,pan,site})
 }
 // Overlapping bands with independently varying energy and irregular splash bursts.
 function wash(a,bands){
  for(const [lo,hi,level,depth,speed] of bands){
   let l=0,h=0,h2=0,env=1,dest=1,n=0
   const cut=1-Math.exp(-twoPi*lo/rate),pass=1-Math.exp(-twoPi*hi/rate)
   const gain=level/Math.sqrt((hi-lo)/rate)
   for(let i=0;i<a.length;i++){
    if(--n<0){dest=1+depth*white();n=rate*speed*choose(.25,1.75)}
    env+=(dest-env)*(4/(speed*rate))
    let v=white()
    l+=cut*(v-l);h+=pass*(v-l-h);h2+=pass*(h-h2)
    a[i]+=h2*gain*env
   }
  }
 }
 function bubbles(a,density){
  const end=a.length/rate-.15
  for(let t=0;t<end;t+=choose(.001,1.98)/density){
   const f=choose(335,965)*choose(.69,1.83),b=choose(.065,.43),env=choose(.009,.036)
   const amp=choose(.018,.24)*(1+.36*Math.sin(t*6.4)+.23*Math.sin(t*1.32))
   let phi=0
   for(let i=0;i<rate*env*4;i++){
    const u=i/rate/env
    phi+=twoPi*f/rate*(1+b*(1-Math.exp(-.73*u)))
    a[Math.floor(rate*t)+i]+=amp*Math.sin(phi)*Math.min(1,u*7)*Math.exp(-u)
   }
  }
 }
 layer(9.71,.033,[-.48,-2,5.3,'fall'],a=>wash(a,[[36,155,.69,.17,.86],[110,374,.49,.22,.37],[280,885,.32,.23,.17],[740,2100,.22,.11,.069],[1600,5700,.125,.17,.114]]),.43)
 for(let s of [-1,1]){
  layer(s<0?7.03:8.33,.016,[s<0?-12.5:-.55,-2,s<0?-3.35:5.4,'spray'],a=>{
   wash(a,[[106,614,.55,.31,.72],[470,1750,.42,.27,.18],[1300,4100,.38,.32,.082],[3900,8350,.21,.28,.074]])
   bubbles(a,84)
  },.27)
  layer(s<0?11.23:13.15,.023,[s<0?-12.4:-.55,-3.6,s<0?-3.3:5.43,'brook'],a=>{
   wash(a,[[113,520,.21,.52,.21],[460,1560,.29,.46,.089],[1240,3980,.26,.5,.061],[2800,7780,.23,.4,.041]])
   bubbles(a,58)
   bubbles(a,33)
  },.31)
  layer(s<0?12.1:15.89,.012,[s*.77,0,0,'wind'],a=>{
   wash(a,[[91,386,.4,.79,1.42],[310,1350,.21,.84,1.16],[710,3240,.26,.93,.24],[2540,8400,.39,.78,.162]])
   let gust=.45,target=.45
   for(let i=0;i<a.length;i++){
    if(i%18320===0)target=choose(.14,1.62)
    gust+=(target-gust)*.000164
    a[i]*=gust
   }
  },.1)
 }
 // Broken chains of air bubbles released as water flows around foreground stones.
 for(const s of [-1,1]){
  layer(s<0?10.67:12.21,.0066,[s<0?-13.6:-.55,0,s<0?-3.35:4.45,'brook'],a=>{
   for(let t=.01;t<a.length/rate-.26;t+=choose(.041,.155)){
    let amp=choose(.09,.88),pitch=choose(305,1110)
    for(let i=0;i<choose(5,16);i++){
     let start=Math.floor(rate*(t+choose(0,.105)))
     let hz=pitch*choose(.59,1.58),dur=choose(.015,.061),p=0
     let gain=amp*choose(.07,.87)
     for(let j=0;j<dur*rate;j++){
      let u=j/(dur*rate)
      p+=twoPi*hz*(1+.38*u)/rate
      a[start+j]+=gain*Math.sin(p)*Math.min(1,u*12)*Math.exp(-4.4*u)
     }
    }
   }
  },.54)
 }
 // Distant canopy phrases with breath, pitch slides and a quiet second harmonic.
 layer(38.67, .0034,[.63,0,0,'calls'],a=>{
  function chirp(t,f,steps,duration,amp){
   let phi=0,noise=0
   for(let i=0;i<duration*rate;i++){
    const u=i/(duration*rate),pos=u*(steps.length-1),k=Math.floor(pos)
    const pitch=steps[k]+(steps[k+1]-steps[k])*(pos-k)
    noise=.82*noise+.18*white()
    phi+=twoPi*f*(pitch+.007*Math.sin(68*i/rate)+.008*noise)/rate
    a[Math.floor(t*rate)+i]+=amp*(Math.sin(phi)+.075*Math.sin(2*phi)+.085*noise)*Math.sin(u*Math.PI)**1.45
   }
  }
  for(let t of [3.7,16.5,30.2]){
   const f=choose(1630,2270)
   chirp(t,f,[.8,.94,1,1.03,.99,.96],.286,.66)
   chirp(t+.345,f,[.94,1.19,1.24,1.04,.92,.84],.212,.5)
   if(t!==16.5)for(let j=0;j<4;j++)chirp(t+.77+j*.113,f,[1.13,1.03,.88],.085,.245-j*.034)
   if(t===3.7)chirp(t+2.12,1360,[1,.91,.83,1.1],.33,.27)
  }
 },1.5)
 const master=ctx.createGain()
 output.connect(master).connect(ctx.destination)
 master.gain.value=0
 function place(cam,target,immediate=false){
  cam.updateMatrixWorld?.()
  const right=cam.matrixWorld.elements,zoom=cam.zoom
  for(const {site,volume,pan} of voices){
   const [x,y,z,kind]=site,ambient=kind==='calls'||kind==='wind'
   const dx=x-target.x,dz=z-target.z,dy=y-target.y
   const dist=Math.hypot(dx,dz,.47*dy)
   const projected=dx*right[0]+dy*right[1]+dz*right[2]
   const lr=ambient?x: .79*Math.tanh(projected*zoom*.114)
   const scale=kind==='brook'?5.6:3.6
   const gain=ambient ? .92:Math.min(1.6,(.31+1.21*Math.sqrt(zoom)/Math.sqrt(1+(dist*zoom/scale)**2)))
   for(let [param,v] of [[volume.gain,gain],[pan.pan,lr]]){
    if(immediate)param.value=v
    else param.setTargetAtTime(v,ctx.currentTime,.27)
   }
  }
 }
 function fade(live){
  const p=master.gain,now=ctx.currentTime
  p.cancelScheduledValues(now)
  p.setTargetAtTime(live ? .68:0,now,live ? .34:.038)
 }
 return {place,fade,master,start(){for(const {src} of voices)src.start(ctx.currentTime)}}
}

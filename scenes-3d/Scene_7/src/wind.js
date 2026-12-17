function gorgeMix(ctx){
 const master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
 const noise=ctx.createBuffer(1,ctx.sampleRate*7,ctx.sampleRate)
 const data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 const sources=[]
 for(let i=0;i<3;i++){
  const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),lfo=ctx.createOscillator(),depth=ctx.createGain(),vol=ctx.createGain(),pan=ctx.createStereoPanner()
  s.buffer=noise;s.loop=true;s.playbackRate.value=.79+.13*i
  filter.type='bandpass';filter.frequency.value=[124,327,810][i];filter.Q.value=[1,14,6][i]
  lfo.frequency.value=.043+i*.032;depth.gain.value=[65,47,230][i]
  lfo.connect(depth).connect(filter.frequency);vol.gain.value=[.73,.29,.11][i];pan.pan.value=(i-1)*.56
  s.connect(filter).connect(vol).connect(pan).connect(master);sources.push(s,lfo)
 }
 return {master,start(){sources.forEach(s=>s.start())},place(){},fade(on){master.gain.setTargetAtTime(on?.68:0,ctx.currentTime,.16)}}
}
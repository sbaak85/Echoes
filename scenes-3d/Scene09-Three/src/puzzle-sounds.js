// Plays the rune floor's events as AudioEventManager defines them: files, volume, delay and fades.
// build.cjs embeds them as audioEvents, so rebuild this scene after changing an event.
// Decoded in advance and played through Web Audio: a step must sound the moment the stone sinks.
function eventSounds(ctx,events){
 const clips=new Map()
 for(const {sources} of Object.values(events))for(const uri of sources)if(!clips.has(uri))
  clips.set(uri,fetch(uri).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(err=>{console.warn('音效無法讀取',err);return null}))
 // n picks the file for a run of steps; past the end the last one repeats.
 return async function play(name,n=0){
  const e=events[name],clip=e&&await clips.get(e.sources[Math.min(n,e.sources.length-1)])
  if(!clip)return
  const src=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime+(e.delaySeconds||0)
  const rise=clip.duration*(e.fadeInPercent||0)/100,fall=clip.duration*(e.fadeOutPercent||0)/100
  g.gain.setValueAtTime(rise?0:e.volume,t)
  if(rise)g.gain.linearRampToValueAtTime(e.volume,t+rise)
  if(fall){g.gain.setValueAtTime(e.volume,Math.max(t+rise,t+clip.duration-fall));g.gain.linearRampToValueAtTime(0,t+clip.duration)}
  src.buffer=clip;src.connect(g).connect(ctx.destination);src.start(t)
 }
}

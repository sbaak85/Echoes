const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../../../output/Sanctum_Cavern')
;(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
    args:[...(process.env.SOFTWARE?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]),'--enable-webgl','--no-first-run']})
 try{
 const page=await browser.newPage({viewport:{width:930,height:1120},hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,650))})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(-1600));errors.push(m.text().slice(0,120))}})
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame
  window.requestAnimationFrame=f=>f.name==='frame'?(window.tick=f,0):raf(f)
  window.pad={buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0,0,0]}
  navigator.getGamepads=()=>[pad]
 })
 await page.goto(pathToFileURL(path.join(dir,'Sanctum.html')).href+'#free',{timeout:90000})
 await page.waitForSelector('body[data-ready="1"]',{timeout:35000})
 const snap=async label=>{
   await page.evaluate(()=>tick(performance.now()))
   await page.screenshot({path:path.join(dir,'view-'+label+'.png')})
 }
 await snap('free')
 await page.setViewportSize({width:1360,height:890})
 await page.waitForFunction(()=>sanctum.renderer.domElement.width===1360)
 await snap('wide')
 await page.setViewportSize({width:930,height:1120})
 const info=await page.evaluate(()=>{
   const s=window.sanctum,w=s.walker
   const xyz=([x,y,z])=>({x,y:z,z:-y})
   const spans=[]
   const {grid}=w
   const gaps=[];let minimum=2
   for(const line of s.stage.routes){
   const p=line.map(xyz)
   for(let i=0;i<p.length-1;i++)for(const [u,v] of [[p[i],p[i+1]],[p[i+1],p[i]]])spans.push(w.route(u,w.nodeAt(v.x,v.z,v.y)).length)
   for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],len=Math.hypot(b.x-a.x,b.z-a.z)
    const probes=Math.ceil(len/grid.cell)
    for(let j=0;j<probes;j++){
     const f=j/probes,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,z=a.z+(b.z-a.z)*f
     const dx=(a.z-b.z)/len,dz=(b.x-a.x)/len
     let run=0,max=0
     for(let k=-24;k<=24;k++){
      const scale=k*.04
      const node=w.nodeAt(x+dx*scale,z+dz*scale,y)
      run=node>=0?run+1:0
      max=Math.max(run,max)
     }
     minimum=Math.min(minimum,(max-1)*.04)
     if((max-1)*.04<1.16)gaps.push([i,j,+x.toFixed(2),+y.toFixed(2),+z.toFixed(2),(max-1)*.04])
    }
   }
   }
   const [a,b]=s.stage.piers.map(xyz)
   const path=(u,v)=>w.route(u,w.nodeAt(v.x,v.z,v.y)).length
   const [high,low,west]=s.stage.routes.map(l=>l.map(xyz))
   const closed=[path(high.at(-1),low[0]),path(low[0],high.at(-1)),path(a,b),path(b,high[0]),path(a,west[0]),s.field.length]
   // The stone is a jump: standable on top, but not joined to the landing or the dais.
   const stone=xyz(s.stage.stone),landing=west.at(-1),dais=low.at(-1)
   for(const [u,v] of [[landing,stone],[stone,landing],[stone,dais],[dais,stone],[landing,dais]])closed.push(path(u,v))
   // Probe along the stone's own axes; it lies askew, square to the landing.
   const q=west.at(-2),n=Math.hypot(landing.x-q.x,landing.z-q.z),ax=(landing.x-q.x)/n,az=(landing.z-q.z)/n
   const step=[-.35,0,.35].every(f=>[-.8,-.4,0,.4,.8].every(l=>{const x=stone.x+ax*f-az*l,z=stone.z+az*f+ax*l;return w.nodeAt(x,z,stone.y)>=0&&Math.abs(w.groundAt(x,z,stone.y)-stone.y)<.01}))
   const caps=[a,b].map(p=>[p.x-.66,p.x,p.x+.66].every(x=>[p.z-.66,p.z,p.z+.66].every(z=>w.nodeAt(x,z,p.y)>=0&&Math.abs(w.groundAt(x,z,p.y)-p.y)<.01)))
   return {minimum,narrow:gaps.length,examples:gaps.filter((v,i)=>!i||v[0]!==gaps[i-1][0]).slice(0,10),closed,caps,step,spans,triangles:s.renderer.info.render.triangles}
 })
 console.log(JSON.stringify(info))
 for(const name of ['altar','entrance','falls','west']){
   await page.evaluate(n=>{location.hash=n},name)
   await page.waitForTimeout(160)
   await snap(name)
 }
 await page.evaluate(()=>location.hash='walk')
 await page.waitForTimeout(120)
 const result=await page.evaluate(()=>{
  const {walker:w,stage}=sanctum
  const walk=p=>{
    const [x,y,z]=p,ok=w.walkTo(x,-y,z)
    let frames=0
    while(w.moving&&frames++<2400)w.update(.03333)
    return {ok,frames,position:w.feet.toArray(),error:Math.hypot(x-w.feet.x,-y-w.feet.z,z-w.feet.y)}
  }
  const [upper,lower,west,gallery]=stage.routes
  const tests=[walk(west.at(-1)),walk(west[0])]
  w.reset()
  // The entrance leads both down the stair and along the gallery.
  tests.push(walk(upper.at(-1)),walk(upper[0]),walk(gallery.at(-1)),walk(upper[0]))
  return tests
 })
 console.log('walk',result)
 await page.evaluate(()=>location.hash='free')
 await page.waitForTimeout(160)
 await page.mouse.click(850,1081)
 await page.keyboard.press('r')
 await page.touchscreen.tap(836,1082)
 const modes=await page.evaluate(()=>{
  const angles=[]
  for(const [axis,button] of [[0,0],[1,0],[0,1],[0,0]]){
   pad.axes[1]=axis;pad.buttons[0].pressed=!!button
   tick(performance.now())
   angles.push([document.body.dataset.mode,document.querySelector('#resetView b').textContent])
  }
  return angles
 })
 console.log('controls',JSON.stringify(modes))
 assert.ok(info.minimum>1.085,'Clear passage must exceed even a full 1.085 m split paver')
 assert.ok(info.closed.every(n=>n===0)&&info.caps.every(Boolean)&&info.step&&info.spans.every(n=>n>0))
 assert.ok(result.every(x=>x.ok&&x.error<.18))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

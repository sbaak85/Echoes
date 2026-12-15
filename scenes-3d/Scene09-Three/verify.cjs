const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl','--no-first-run']})
try{
 const page=await browser.newPage({viewport:{width:+process.argv[2]||1180,height:+process.argv[3]||920}})
 page.on('pageerror',e=>console.error(e.message.slice(-1600)))
 page.on('console',msg=>console.log(msg.type(),msg.text().slice(-1800)))
 await page.addInitScript(()=>{const raf=window.requestAnimationFrame; window.requestAnimationFrame=f=>f.name==='render'?(window.tick=f,0):raf(f)})
 await page.goto(pathToFileURL(path.resolve('Scene09.html')).href,{waitUntil:'load',timeout:60000})
 await page.waitForFunction(()=>!!window.terrain,null,{timeout:70000})
 console.log(await page.evaluate(()=>[terrain.renderer.info.render,terrain.time.value]))
 await page.screenshot({path:'view.png',timeout:60000})
  const state=()=>[...terrain.camera.position.toArray(),terrain.camera.zoom,...terrain.controls.target.toArray()]
 const start=await page.evaluate(state)
 await page.evaluate(()=>{terrain.time.value=1.47;tick()})
 await page.screenshot({path:"motion.png",timeout:60000})
 const sharp=require('../../node_modules/.pnpm/sharp@0.34.5/node_modules/sharp')
 for(const [key,x,y,width,height] of [['falls',.34,.24,.066,.26],['fern',.635,.21,.047,.057],['runoff',.268,.686,.06,.061],['terrace',.65,.59,.045,.052]]){
 const rect={left:Math.floor(x*1536),top:Math.floor(y*1100),width:Math.floor(width*1536),height:Math.floor(height*1100)}
 const [a,b]=await Promise.all(['view.png','motion.png'].map(p=>sharp(p).extract(rect).raw().toBuffer()))
 let change=0
 for(let i=0;i<a.length;i++)change+=Math.abs(a[i]-b[i])>5
 console.log(key,change/a.length)
 }
 if(process.argv[4]){
 await page.mouse.move(600,400);await page.mouse.down();await page.mouse.move(505,433,{steps:2});await page.mouse.up()
 await page.mouse.move(421,436);await page.mouse.wheel(0,-350)
 await page.evaluate(()=>{for(let i=0;i<40;i++)terrain.controls.update();tick()})
 await page.screenshot({path:'view2.png',timeout:60000})
 console.log(await page.evaluate(()=>[terrain.camera.position.toArray(),terrain.camera.zoom,terrain.time.value]))
 }
 await page.mouse.dblclick(614,460)
 const restore=await page.evaluate(state)
 console.log("reset",restore,restore.every((v,i)=>Math.abs(v-start[i])<1e-6))
}finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(-1500));process.exitCode=1})



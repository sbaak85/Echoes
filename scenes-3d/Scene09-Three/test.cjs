const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--enable-webgl','--no-first-run']})
try{
 const page=await browser.newPage({viewport:{width:+process.argv[2]||1180,height:+process.argv[3]||920}})
 page.on('pageerror',e=>console.error(e.message.slice(-1600)))
 page.on('console',msg=>console.log(msg.type(),msg.text().slice(-1800)))
 await page.goto(pathToFileURL(path.resolve('Scene09.html')).href,{waitUntil:'load',timeout:60000})
 await page.waitForFunction(()=>!!window.terrain,null,{timeout:20000})
 console.log(await page.evaluate(()=>[terrain.renderer.info.render,terrain.time.value]))
 await page.screenshot({path:'view.png',timeout:60000})
 if(process.argv[4]){
 await page.mouse.move(600,400);await page.mouse.down();await page.mouse.move(505,433,{steps:2});await page.mouse.up()
 await page.mouse.move(421,436);await page.mouse.wheel(0,-350)
 await page.waitForTimeout(2400)
 await page.screenshot({path:'view2.png',timeout:60000})
 console.log(await page.evaluate(()=>[terrain.camera.position.toArray(),terrain.camera.zoom,terrain.time.value]))
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(-1500));process.exitCode=1})

const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:925,height:690},hasTouch:true})
 const errs=[]
 page.on('pageerror',e=>console.log('ERROR',e.message.slice(-300)))
 page.on('console',m=>{console.log(m.type(),m.text().slice(-500))})
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame
  window.requestAnimationFrame=f=>f.name==='render'?(window.tick=f,0):raf(f)
  window.fake={axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[fake]})
 })
 await page.goto(pathToFileURL(path.resolve('Scene09.html')).href)
 await page.waitForFunction(()=>window.sceneAudio!==undefined)
 const button=page.locator('#ambience')
 const check=async active=>{await page.waitForFunction(a=>sceneAudio.active===a,active,{timeout:5500});assert.equal(await button.getAttribute('aria-pressed'),String(active))}
 await check(false)
 await page.mouse.click(184,238);console.log(await page.evaluate(()=>[sceneAudio.active,sceneAudio.context?.state,document.elementFromPoint(184,238).tagName]))
 await check(true)
 await page.evaluate(()=>{
  const c=sceneAudio.context,split=c.createChannelSplitter(2)
  sceneAudio.mix.master.connect(split)
  window.meters=[0,1].map(i=>{let m=c.createAnalyser();m.fftSize=8192;split.connect(m,i);return m})
 })
 const levels=async()=>{
  await page.waitForTimeout(1100)
  return page.evaluate(()=>meters.map(m=>{let a=new Float32Array(8192);m.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((n,x)=>n+x*x,0)/8192)}))
 }
 const before=await levels()
 console.log('initial RMS',before)
 assert(before[0]>.005&&before[0]>before[1])
 await page.screenshot({path:'sound-preview.png'})
 await page.evaluate(()=>{terrain.camera.position.set(-20,16.3299316186,-20);terrain.controls.update()})
 const after=await levels()
 console.log('reversed',after)
 assert(after[1]>after[0])
 await page.keyboard.press('m');await check(false)
 await page.mouse.click(240,240);await check(false)
 const off=await levels();console.log('muted',off)
 assert(off[0]<.00001&&off[1]<.00001)
 await button.tap();await check(true)
 await page.evaluate(()=>{fake.axes[0]=.9;tick()})
 assert(await button.evaluate(e=>e.classList.contains('selected')))
 await page.evaluate(()=>{fake.axes[0]=0;fake.buttons[0].pressed=true;tick();tick()})
 await check(false)
 await page.mouse.move(607,190)
 await button.click();await check(true)
 await page.keyboard.press('Space');await check(false)
 await button.tap();await check(true)
 await page.keyboard.press('m');await check(false)
 await page.evaluate(()=>{fake.buttons[0].pressed=false;tick();fake.buttons[0].pressed=true;tick()})
 await check(true)
 await button.tap();await check(false)
 await page.evaluate(()=>{fake.buttons[0].pressed=false;tick();fake.buttons[14].pressed=true;tick()})
 await page.keyboard.press('m');await check(true)
 console.log('audio controls passed',errs)
 assert.equal(errs.length,0)
}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(-900));process.exitCode=1})


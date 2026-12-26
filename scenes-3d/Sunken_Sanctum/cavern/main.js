const walker=installSceneWalk({
 label:'沉水聖殿 · 岩洞',layers:12,spawn:()=>location.hash==='#west'?[-7.01,-3.6,5.5]:[8.25,-14.28,11.25],half:8.2,
 water:/Lake|Ripple|Spume|Falls/i,alsoSkip:/Forest|Crust|Sprigs|Pad|Silt/i,
 hooks:{owner:()=>toolOwner,claim,step:()=>claim('pad'),press:()=>presetButton.click(),editing:()=>false}
})
function viewAt(){
 home()
 const mark={entrance:[7.2,9.83,-11.63,12.67,40,-8],altar:[-.3,.5,8.2,10.8,51,-17],falls:[-1.62,6.7,-9.25,16.8,29,5]}
 mark.west=[-3.55,2.4,2.8,19.5,47,5]
 if(location.hash==='#west'||location.hash==='#entrance')walker.reset()
 if(mark[location.hash.slice(1)])setView(...mark[location.hash.slice(1)])
}
addEventListener('hashchange',viewAt)
canvas.addEventListener('dblclick',()=>{if(!walker.live())home()})
const walkOK=walker.rebake()
viewAt()
const [cx,cy,cz]=stage.EAST.at(-1)
const goal=walker.nodeAt(cx,-cy,cz)
const field=walker.route({x:8.25,z:-14.28,y:11.25},goal)
const detour=walker.route({x:-7.01,z:-3.6,y:5.5},goal)
if(!walkOK||field.length||detour.length)console.error('Unexpected crossing or inaccessible west path')
document.body.dataset.path=!detour.length&&!field.length?'stone':'failed'
window.sanctum={walker,scene,camera,controls,world,renderer,field,stage,home,time}
let then=performance.now()
function frame(now){
 const dt=Math.min(.08,(now-then)*.001)
 then=now;time.value+=dt
 pollPad();controls.update();walker.update(dt)
 for(const s of spark)s.intensity=5.1+.39*Math.cos(time.value*5+s.position.x)
 reflect()
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
frame(then)
document.getElementById('boot').remove()
document.body.dataset.ready='1'

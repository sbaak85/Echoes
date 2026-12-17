flushRipples()
flushAll()
// Viewpoints: #altar #temple #falls #entrance #colonnade #lift
const marks={altar:[0,16,0,11,32],temple:[0,22,-16,13,28],falls:[15,14,-15,13,30],entrance:[-17,26,-8,9,30],colonnade:[-8,3,10,10,34],lift:[8,12,-10,12,30]}
function focus(){
 home()
 const m=marks[location.hash.slice(1)];if(!m)return
 const [x,y,z,span,ang]=m
 controls.target.set(x,y,z)
 camera.position.copy(controls.target).add(new V(70,70*sqrt(2)*Math.tan(ang*pi/180),70))
 camera.zoom=min(camera.top/span,controls.maxZoom);camera.updateProjectionMatrix();controls.update()
}
addEventListener('hashchange',focus);focus()
addEventListener('keydown',e=>{
 if(e.key==='h'||e.key==='H')G.people.visible=!G.people.visible
})
const hint=document.createElement('div');hint.id='hint'
hint.innerHTML='<b>沉水聖殿</b><span>點地或按住行走 · WASD 移動 · Shift 加速 · 右鍵旋轉 · 中鍵平移 · 滾輪縮放 · R 固定視角 · H 比例人形 · 網址加 #free 改回自由視角</span>'
document.body.append(hint)
const clock=new T.Clock()
function frame(){
 pollPad()
 const dt=min(.1,clock.getDelta());time.value+=dt
 controls.update()
 for(const f of onFrame)f(time.value,dt)
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
frame()
window.sanctum={scene,renderer,camera,controls,home,time,G}

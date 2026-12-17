// Viewpoints: #probe #ledge #gap #nest #rim
const marks={
 probe:[PROBE.x,1,PROBE.y,7,34],ledge:[...(([x,y,z])=>[x,z,y])(ledgePoint(.2)),8,30],gap:[...(([x,y,z])=>[x,z,y])(ledgePoint(PATH.gapS)),7,32],
 nest:[NEST.pos[0],1.5,NEST.pos[1],5,24],rim:[0,8,15,9,30],
}
function focus(){
 home()
 const m=marks[location.hash.slice(1)];if(!m)return
 const [x,y,z,span,ang]=m
 controls.target.copy(W(x,z,y))
 camera.position.copy(controls.target).add(new V(70,70*sqrt(2)*Math.tan(ang*pi/180),70))
 camera.zoom=min(camera.top/span,controls.maxZoom);camera.updateProjectionMatrix();controls.update()
}
addEventListener('hashchange',focus);focus()
addEventListener('keydown',e=>{
 if(e.key==='h'||e.key==='H')G.people.visible=!G.people.visible
})
const hint=document.createElement('div');hint.id='hint'
hint.innerHTML='<b>墜星坑</b><span>點地或按住行走 · WASD 移動 · Shift 加速 · 右鍵旋轉 · 中鍵平移 · 滾輪縮放 · R 固定視角 · H 比例人形 · 網址加 #free 改回自由視角</span>'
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
window.scene5={scene,renderer,camera,controls,home,time,G,H}

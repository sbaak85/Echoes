// Viewpoints: #ladder #ledge #arch #slot #basalt
const marks={
 ladder:[cx(CLIFF_Y),3,CLIFF_Y,9,32],ledge:[cx(-1)-5,3,-1,9,30],arch:[cx(ARCH_Y),5,ARCH_Y,10,26],
 slot:[cx(19),4,19,9,30],basalt:[cx(8)+4,2,8,8,30],
}
function focus(){
 home()
 const m=marks[location.hash.slice(1)];if(!m)return
 const [x,y,z,span,ang]=m
 controls.target.copy(WW(x,z,y))
 camera.position.copy(controls.target).add(new V(70,70*sqrt(2)*Math.tan(ang*pi/180),70))
 camera.zoom=min(camera.top/span,controls.maxZoom);camera.updateProjectionMatrix();controls.update()
}
addEventListener('hashchange',focus);focus()
addEventListener('keydown',e=>{
 if(e.key==='h'||e.key==='H')G.people.visible=!G.people.visible
 if(e.key==='r'||e.key==='R')home()
})
const hint=document.createElement('div');hint.id='hint'
hint.innerHTML='<b>迴聲峽谷</b><span>拖曳旋轉 · 右鍵平移 · 滾輪縮放 · 雙擊或 R 重設 · H 顯示 1.8 m 比例人形</span>'
document.body.append(hint)
const clock=new T.Clock()
function frame(){
 const dt=min(.1,clock.getDelta());time.value+=dt
 controls.update()
 for(const f of onFrame)f(time.value,dt)
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
frame()
window.scene4={scene,renderer,camera,controls,home,time,G,H,cx}

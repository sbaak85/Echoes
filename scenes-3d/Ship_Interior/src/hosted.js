// ---- The ship as the map of the 2D game: scenes-3d/_shared/scene-hosted3d.js ---------------------------
if(embedded){
 // How near the ship is where a spot of the scene shows, from its depth pictures.
 const look1=document.createElement('canvas').getContext('2d',{willReadFrequently:true});look1.canvas.width=look1.canvas.height=1
 function front(p){
  const dx=p.x-middle.x,dy=p.y-middle.y,dz=p.z-middle.z,u=dx*right.x+dy*right.y+dz*right.z,v=dx*up.x+dy*up.y+dz*up.z,L=look.uniforms,q=L.uHole.value
  // around him the walls are cut away: there the room's own picture shows
  let x=u/VIEW.width+.5,y=v/VIEW.height+.5,im=shipDepth.image
  const r1=L.uRectB.value,x1=(x-r1.x)/(r1.z-r1.x),y1=(y-r1.y)/(r1.w-r1.y)
  if(Math.hypot((u-q.x)/q.z,(v-q.y)/q.w)<.6&&x1>=0&&x1<=1&&y1>=0&&y1<=1){x=x1;y=y1;im=L.tOpenBD.value.image}
  look1.drawImage(im,Math.floor(x*im.width),Math.floor((1-y)*im.height),1,1,0,0,1,1)
  const [r,g]=look1.getImageData(0,0,1,1).data;return VIEW.depth[0]+(VIEW.depth[1]-VIEW.depth[0])*(r*256+g)/65535/VIEW.depth[2]
 }
 const K=.0131029   // fitted over the furniture both versions share
 host.arrived=ids=>chapter.arrived(ids)
 hostScene({sceneId:'ship_interior',walker,layout3d:window.layout3d,director:chapter,middle,right,up,view,frame:{metre:1/K,origin:[15.92256/K,15.41623/K]},
  heights:[.02,-.455],   // the bridge lies lower than the rest
  tick:dt=>walker.update(dt),draw,front,within:(p,f)=>roomAt(p.x,p.z)===roomAt(f.x,f.z),fit,fire:chapter.effects,under:under.canvas,
  ready:()=>{try{return document.body.dataset.ready==='1'&&walker.nodeAt(-6.2,1.9,.02)>=0}catch{return false}},pause(){window.ship.paused=true}})
}

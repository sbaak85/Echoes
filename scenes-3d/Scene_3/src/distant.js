// Distant moons on a camera-aligned, depth-tested layer. Orthographic scale stays constant while orbiting.
const backdrop=group('Parallax',air)
scene.add(camera);camera.add(backdrop)
function planet(x,y,size,ring){
 const stage=group('Orbital companion',backdrop)
 const map=ct(512,512,(ctx,w,h)=>{
  const d=ctx.createImageData(w,h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   let u=i/256-1,v=j/256-1,k=u*u+v*v;if(k>1)continue
   let l=sqrt(1-k),edge=(1-l)**2.1
   let f=u*.318+v*.952
   let a=sin(11*f-2*u+.9*cos(10*u+f))+.4*sin(23*f-4*u)
   let band=sin(37*f+.58*a+sin(9*u))*.4+.28*sin(f*78+1.47*a)+.17*cos(179*f+2*a)
   const shine=clamp(-.678*u-.58*v+.39*l)
   const c=pow(shine,.65)*(.78+.26*a+.35*band+.043*r())+edge*(.27+.83*shine)
   let rgb=ring?[17+139*c+edge*65,43+189*c+edge*35,101+181*c+edge*41]:[47+225*c,41+145*c,89+143*c]
   d.data.set([...rgb.map(k=>min(255,max(0,k))),min(255,l*4900)],(i+j*w)*4)
  }
  ctx.putImageData(d,0,0)
 })
 const p=part(stage,new T.PlaneGeometry(2,2),flat(0xffffff,{map,fog:false,transparent:true,depthWrite:false}),0,0,0)
 p.renderOrder=-6;p.castShadow=false
 let halo=aura(stage,0,0,-.15,5.12,ring?0x468bff:0xc495ff,.72)
 halo.renderOrder=-9;halo.material.fog=false
 if(ring){
  for(let j=0;j<2;j++){
   let c=ct(1024,224,(ctx,w,h)=>{
    for(let k=0;k<165;k++){
     let factor=1-k/380
     if(k>45&&k<52||k>104&&k<121)continue
     ctx.strokeStyle='rgba('+[pick([204,183,248]),219,255,r(.06,.45)*(k<19?.47:1)].join(',')+')'
     ctx.lineWidth=r(.64,2)
     ctx.beginPath();ctx.ellipse(512,112,510*factor,111*factor,0,pi*j,pi*(j+1));ctx.stroke()
    }
   })
   let o=part(stage,new T.PlaneGeometry(4.6,1.006),flat(0xe1eaff,{map:c,transparent:true,fog:false,depthWrite:false}),0,0,j===1?-.014:.014)
   o.renderOrder=j===1?-7:-5;o.rotation.z=.347;o.castShadow=false
  }
 }
 onFrame.push(()=>{
  const w=camera.right/camera.zoom,h=camera.top/camera.zoom,k=min(h,w)
  stage.position.set(-w+k*x,h-k*y,-98)
  stage.scale.setScalar(k*size)
 })
}
planet(.241,.177,.079,true);planet(.47,.121,.032,false)


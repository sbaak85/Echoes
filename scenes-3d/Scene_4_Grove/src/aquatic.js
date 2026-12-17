// The four colonies float in the notches of the drowned stone plaza.
function buildAquatic(){
 const life=group('Aquatic life')
 life.userData.keepSeparate=true
 let state=41588
 function rand(a,b){state=(Math.imul(state,1664525)+1013904223)>>>0;return a+(b-a)*state/4294967296}
 const paint=(hex,f=1)=>new C(hex).multiplyScalar(f)
 const pads=new Batch(std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.43}),life,'Lily pads and flowers')
 const sedge=new Batch(std(0xffffff,{side:T.DoubleSide,vertexColors:true,roughness:.62}),life,'Reeds')

 function pad(x,z,R,rot){
  // Small wedge cut out at the petiole. Alternating radial ridges and cupped rim.
  const tone=rand(.66,1.06), n=52, y=rand(.018,.029)
  const root=pads.v([x,y,z],[0,0],paint(0x466326))
  for(let j=0;j<4;j++){
   const d=[.26,.79,.96,1][j]
   for(let i=0;i<=n;i++){
    const a=rot+.19+i/n*(tau-.38)
    const radius=R*d*(1+.036*sin(a*5)+.017*cos(a*10)-.085*cos(a-rot))
    const rib=i%4===0
    const c=paint([0x99bd42,0x759c2b,0x537e24,0xb6c755][j],tone*(rib?1.25:1))
    const p=pads.v([x+radius*cos(a),y+R*d*d*(.08+.038*sin(a*4))+(rib?.002:0),z+radius*sin(a)],[d,i/n],c)
    if(i){
     if(j===0)pads.tri(root,p,p-1)
     else pads.quad(p-n-2,p-n-1,p,p-1)
    }
   }
  }
 }

 function blossom(x,z,s,pink){
  const rot=rand(-pi,pi)
  for(const [ring,count,len,h,w] of [[0,10,.218,.088,.046],[1,8,.157,.119,.041],[2,6,.104,.136,.032]]){
   for(let k=0;k<count;k++){
    const a=rot+ring*.28+k*tau/count, u=cos(a),v=sin(a), scale=s*rand(.89,1.08)
    const base=paint(0xffb435), mid=paint(pink?0xffc6d1:0xfff4de),tip=paint(pink?0xec8eac:0xffe2ed)
    for(let i=0;i<=7;i++){
     const t=i/7,d=scale*(.008+t*len)
     const lift=scale*(.05+h*(t*t*.72+t*.28)+.026*sin(pi*t))
     const col=t<.54?base.clone().lerp(mid,t/.54):mid.clone().lerp(tip,(t-.54)/.46)
     for(let j=-1;j<=1;j++){
      const q=j*w*scale*(.035+pow(max(0,sin(pi*t)),.72))
      const p=pads.v([x+d*u-q*v,lift+abs(q)*.45,z+d*v+q*u],[t,j],col.clone().multiplyScalar(j===0?1.1:.92))
      if(i&&j>-1)pads.quad(p-4,p-3,p,p-1)
     }
    }
   }
  }
  // Amber center with upright, uneven stamens.
  for(let i=0;i<26;i++){
   const a=i*2.4,d=.054*sqrt(i/26),u=cos(a),v=sin(a),h=rand(.127,.158)-d*.48
   const p=pads.v([x+s*(d*u-v*.012),s*.063,z+s*(d*v+u*.012)],[0,0],paint(0xd14600))
   pads.v([x+s*(d*u+v*.012),s*.063,z+s*(d*v-u*.012)],[1,0],paint(0xe24b00))
   pads.v([x+s*d*u*1.25,s*h,z+s*d*v*1.25],[0,1],paint(0xffd838))
   pads.tri(p,p+1,p+2)
  }
 }

 for(const [x,z,s,num,flowers] of [[-12.9,2.73,1.15,7,2],[-9.1,-2.32,1,7,1],[-7.49,4.38,.83,5,1],[6.2,8.08,1.14,11,2],[8.32,-2.47,1.07,10,2],[6.62,-6.17,1.05,8,1],[2,-11,.83,7,1]]){
  const phase=rand(0,tau)
  for(let j=0;j<num;j++){
   const a=phase+2.4*j,d=s*sqrt(j)*.31
   pad(x+cos(a)*d,z+sin(a)*d,rand(.14,.225)*s,a+rand(-.66,.66))
  }
  blossom(x,z,s,false)
  if(flowers>1)blossom(x+.32*s,z-.32*s,.75*s,true)
 }

 for(const [x,z,s] of [[-13.68,2.08,.68],[-8.52,4.84,.76],[5.39,8.51,.93],[8.26,-3.2,.78],[6.65,-6.72,.91]]){
  for(let j=0;j<23;j++){
   const a=j*2.4,u=cos(a),v=sin(a), q=j/23,w=rand(.025,.058)*s
   const H=rand(.9,1.27)*s*(1-q*.41),D=s*(.08+.62*q)*rand(.67,1.13)
   const c=paint(j%3===0?0xdac841:0x81ab26,rand(.68,1.1))
   for(let i=0;i<=10;i++){
    const t=i*.1,d=s*q*.154+D*t*t*t
    const height=-.43+(H+.15)*t-.26*q*t**5*s
    for(let k=-1;k<=1;k++){
     const skew=w*k*(1-t**3)
     const tint=paint(0x0c4230).lerp(c,t).multiplyScalar(k===0?1.35:.82)
     const p=sedge.v([x+u*d-v*skew,height+abs(skew)*.37,z+v*d+u*skew],[t,k],tint,t*t*.033)
     if(i&&k>-1)sedge.quad(p-4,p-3,p,p-1)
    }
   }
  }
 }
 const flowers=pads.flush(true), rushes=sedge.flush(true,true)
 flowers.userData.keepSeparate=rushes.userData.keepSeparate=true
 rushes.material.onBeforeCompile=shader=>{
  shader.uniforms.lagoonTime=time
  shader.vertexShader='uniform float lagoonTime; attribute float bend;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ntransformed.xz += bend*vec2(sin(1.7*lagoonTime+position.z*1.9),cos(1.38*lagoonTime+position.x));')
 }

 // A single fish mesh with a silver flank, dark back and forked tail.
 const body=new Batch(flat(0xffffff,{side:T.DoubleSide,vertexColors:true}),life,'Silver shoals')
 for(const [i,[length,radius]] of [[-.24,.016],[-.1,.036],[.12,.092],[.29,.076],[.45,.012]].entries()){
  for(let j=0;j<=8;j++){
   const a=j*tau/8
   const p=body.v([length,cos(a)*radius,sin(a)*radius*.72],[0,0],paint(cos(a)>.84?0x8be8f1:0xe3fffe,1.3))
   if(i&&j)body.quad(p-10,p-9,p,p-1)
  }
 }
 for(const k of [-1,1]){
  const p=body.v([-.18,0,0],[0,0],paint(0xa1e2ff))
  body.v([-.55,.1*k,.09*k],[0,0],paint(0xabe4dc))
  body.v([-.386,0,0],[0,0],paint(0x64bcd1))
  body.tri(p,p+1,p+2)
 }
 const fish=[]
 for(const [x,z,n] of [[8.3,11.3,5],[10,-5.5,4],[7,-10,4],[10.5,7,6],[12,-2,5],[5.9,13.7,4],[6.2,16.7,4]]){
  const phase=rand(0,tau),speed=rand(.28,.48)
  for(let i=0;i<n;i++){
   fish.push({x,z,depth:rand(.124,.243),a:phase-i*.39,speed,radius:rand(.51,.96),size:rand(.31,.46),lane:rand(-.16,.16)})
  }
 }
 const prototype=body.flush(false)
 const shoal=new T.InstancedMesh(prototype.geometry,prototype.material,fish.length)
 life.remove(prototype)
 shoal.name='Silver shoals'
 shoal.frustumCulled=false
 shoal.userData.keepSeparate=true
 shoal.instanceMatrix.setUsage(T.DynamicDrawUsage)
 life.add(shoal)
 const pose=new T.Object3D()
 function animate(t){
  flowers.position.y=.008*sin(1.8*t)
  for(let i=0;i<fish.length;i++){
   const f=fish[i],a=t*f.speed+f.a, w=sin(9*t+2*i)
   pose.position.set(f.x+f.radius*cos(a)+f.lane,-f.depth+.015*sin(3*a),f.z+.84*f.radius*sin(a)-f.lane)
   pose.rotation.set(0,Math.atan2(-.84*cos(a),-sin(a))+.088*w,.03*w)
   pose.scale.setScalar(f.size)
   pose.updateMatrix()
   shoal.setMatrixAt(i,pose.matrix)
  }
  shoal.instanceMatrix.needsUpdate=true
 }
 animate(0)
 onFrame.push(animate)
}

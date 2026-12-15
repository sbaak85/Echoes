// The scramble beside the pool. Coordinates are local to the island, not
// projected onto the camera. Bake once into the actual maps used by the GLB.
const scramble=(()=>{
 const mix=(a,b,t)=>a+(b-a)*t
 const ease=x=>(x=clamp(x),x*x*(3-2*x))
 const range=(v,a,b)=>ease((v-a)/(b-a))
 // This grain has its own seed so that the rest of the meadow never shifts.
 const noise=new Float32Array(256*256)
 let key=803619
 for(let i=0;i<noise.length;i++)noise[i]=(key=(Math.imul(key,1664525)+1013904223)>>>0)/4294967296-.5
 const at=(x,y)=>noise[(x&255)+((y&255)<<8)]
 function grain(x,y){
  const i=floor(x),j=floor(y),a=ease(x-i),b=ease(y-j)
  return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b)
 }
 function mottling(x,y){
  return grain(x,y)+.57*grain(1.72*x-y,x+1.72*y)+.31*grain(4*x+23,4*y)+.16*grain(8*x,8*y-41)
 }
 // Swept patches taper into the two existing paths. Wider where people
 // turn to find a foothold, narrower by the little landing at the bottom.
 const runs=[
  [2.93,1.02,2.87,1.62,.32,.59],
  [2.87,1.62,3.20,2.22,.59,.49],
  [3.20,2.22,3.23,2.55,.49,.34],
  [3.19,3.09,3.18,3.6,.31,.39],
  [3.18,3.6,3.09,4.03,.39,.36],
  [3.09,4.03,2.93,4.49,.36,.31]
 ]
 function pressure(x,z){
  if(x<1.98||x>3.93||z<.48||z>4.98)return 0
  let d=3
  for(const [u,v,U,V,w,W] of runs){
   const a=U-u,b=V-v,t=clamp(((x-u)*a+(z-v)*b)/(a*a+b*b))
   d=min(d,hypot(x-u-t*a,z-v-t*b)/mix(w,W,t))
  }
  const fray=.41*mottling(6*x,6*z)+.21*grain(25*x,25*z)+.16*grain(77*x,77*z)
  return (1-range(d+fray,.48,1.24))*range(z,.74,1.38)*(1-range(z,4.04,4.66))
 }
 function earth(map,bump){
  const size=map.image.width,scale=size/32
  const i0=floor(18*scale),j0=floor(16.45*scale),w=Math.ceil(2*scale),h=Math.ceil(4.6*scale)
  const ctx=map.image.getContext('2d'),height=bump.image.getContext('2d')
  const color=ctx.getImageData(i0,j0,w,h),relief=height.getImageData(i0,j0,w,h)
  const rgb=color.data,b=relief.data
  // Rubbed clay with dispersed grains and tiny gravel pushed to the margins.
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=(i0+i)/scale-16,z=(j0+j)/scale-16,p=4*(i+j*w),a=pressure(x,z)
   if(!a)continue
   const mud=mottling(x*3.8,z*3.8),sand=mottling(x*18,z*18),dust=at(i,j)
   const drag=grain(65*x-17*z,10*z)+.5*grain(97*x+26*z,15*z)
   const grit=range(grain(x*37,z*37)+dust*.12,.25,.45)*(1-.55*a)
   // Contact shadows follow the wall and the projecting basalt foot.
   const footing=hypot(max(0,abs(x-3.26)-.208),max(0,z-3.21))
   const shade=(1-.51*range(z,2.01,2.49)*(1-range(z,2.78,3.31)))*(1-.49*range(z,2.8,3.02)*(1-range(footing,.01,.17)))
   const tone=(133+23*a+31*mud+25*sand+19*drag+dust*27-81*grit)*shade
   rgb[p]=mix(rgb[p],tone,a)
   rgb[p+1]=mix(rgb[p+1],tone*.797+4*mud,a)
   rgb[p+2]=mix(rgb[p+2],tone*.59+5*mud,a)
   b[p]=b[p+1]=b[p+2]=mix(b[p],103-12*a+17*mud+15*sand+12*drag+11*dust+64*grit,a)
  }
  // Small, partly buried chips throw a short shadow into the clay.
  for(let i=0;i<540;i++){
   const u=floor((at(i,7)+.5)*w),v=floor((at(i,61)+.5)*h)
   const wear=pressure((i0+u)/scale-16,(j0+v)/scale-16)
   if(wear<.21||at(i,173)<wear*.68-.44)continue
   const l=1.3+3.9*pow(at(i,84)+.5,2),s=l*(.61+.47*at(i,37)),a=at(i,145)*pi
   const light=at(i,25)*109+123
   for(let dy=-8;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){
    const p=((v+dy)*w+u+dx)*4
    const R=(x,y)=>hypot((x*cos(a)+y*sin(a))/l,(y*cos(a)-x*sin(a))/s)
    const d=R(dx,dy),body=1-range(d,.69,1.11)
    const shadow=1-.39*(1-range(R(dx-1,dy+.5),1,1.72))*wear
    const stone=light-24*d+36*(dy-dx)/l
    for(let k=0;k<3;k++)rgb[p+k]=mix(rgb[p+k]*shadow,stone*[1,.84,.68][k],body*wear)
    b[p]=b[p+1]=b[p+2]=b[p]+43*body*wear
   }
  }
  ctx.putImageData(color,i0,j0);height.putImageData(relief,i0,j0)
  map.needsUpdate=bump.needsUpdate=true
 }
 // Unfold the two ledges and the parapet over the front faces. The same
 // material follows the bevels. No extra coplanar polygons or floating decals.
 const width=448,height=1408,scale=320
 function rockBatch(){
  const cv=document.createElement('canvas');cv.width=width;cv.height=height
  const ctx=cv.getContext('2d'),img=ctx.createImageData(width,height)
  const basalt=stoneMaps[1].image,n=basalt.width
  const src=basalt.getContext('2d').getImageData(0,0,n,n).data
  const mirror=k=>abs((k%(2*n-2))-(n-1))
  // Discontinuous load points at the rim, toe holds, slab shoulder and foot.
  // Distances along the unfolded rock, with the upper lip at 0.50.
  const spots=[
   [3.17,.34,.26,.22,.73],[3.33,.46,.18,.14,.78],[3.12,.56,.17,.17,.92],
   [3.25,.78,.24,.23,.58],[3.11,1.02,.16,.16,.89],[3.28,1.20,.24,.32,.90],
   [3.08,1.46,.16,.22,.70],[3.30,1.69,.19,.24,.66],[3.18,1.91,.25,.21,.86],
   [3.29,2.16,.24,.21,.87],[3.15,2.31,.19,.22,.98],[3.24,2.55,.16,.25,.47],
   [3.13,2.86,.16,.24,.92],[3.26,3.19,.17,.29,.83],[3.17,3.48,.22,.20,.74]
  ]
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=2.5+i/scale,t=j/scale,p=4*(i+width*j)
   const k=4*(mirror(i+79)+n*mirror(floor(j*.78)+141))
   const warp=mottling(7*x,6*t),fleck=mottling(33*x,24*t),dust=at(i,j)
   const drag=grain(66*x+11*t+warp,6*t)+.52*grain(173*x-27*t,17*t)
   const scar=range(grain(81*x+14*t+warp,5*t)+drag*.16,.24,.51)
   let contact=0
   for(const [u,v,w,h,a] of spots){
    const dx=(x-u+.045*warp)/w,dy=(t-v)/h
    contact=max(contact,a*max(0,1-.77*dx*dx-.76*dy*dy))
   }
   const worn=range(contact+.21*warp+.26*drag+.18*fleck,.14,.85)
   const bare=range(src[k+1],12,89)
   const amount=(.77*worn+.23*contact)*(.46+.54*bare)
   const powder=188+32*warp+20*fleck+57*drag+19*dust+44*scar
   const tint=range(t,2.95,3.59)+1-range(t,.96,1.36)
   img.data[p]=mix(src[k],powder*(1.08+.09*tint),amount)
   img.data[p+1]=mix(src[k+1],powder*.93,amount)
   img.data[p+2]=mix(src[k+2],powder*(.78-.14*tint),amount)
   img.data[p+3]=255
  }
  ctx.putImageData(img,0,0)
  const map=tex(cv);map.wrapS=map.wrapT=T.ClampToEdgeWrapping
  const material=commonShader(std(0xffffff,{map,bumpMap:map,bumpScale:.022,roughness:.61,vertexColors:true,side:T.DoubleSide}))
  return new Batch(material,ruins,'Scramble • rubbed basalt')
 }
 const rock=rockBatch()
 // Preserve the generated topology and original random stream. Send only
 // exposed stone faces to the new UV strip, keeping back faces in basalt.
 function stone(x,z,y,kind){
  if(kind===2||x<2.84||x>3.45||z<2.52||z>2.9||y<-.9)return
  const toe=y<-.6,cap=y>.15,face=toe?3.23:cap?2.72:2.85
  const shift=toe?1.46:cap?1.01:1.09
  return {
   front:face-.13,top:toe||y>.5,
   v(p,uv,c){
    const [X,Y,Z]=p,t=shift-Y+Z-face
    const u=X+Math.sign(X-x)*.45*max(0,face-Z-.02)*range(abs(X-x),.14,.22)
    const shaded=uv===null
     ?c.clone().multiply(new C(1.34,1.18,1.03)).multiplyScalar(toe?1.55:1.14)
     :c.clone().multiplyScalar(toe?.77:.87)
    return rock.v(p,[(u-2.5)*scale/width,1-t*scale/height],shaded)
   }
  }
 }
 return {earth,pressure,stone,rock}
})()

// The ship's light on a figure: the lamps of the Blender scene, the light measured in every room and
// Blender's film look. Used by the ship itself and by Holt_Field, so both show him the same way.
// Needs T, vec and the Math names from the page's first file.
// Blender's film look, as a 32-step table over log2 of the light (assets/tone.png in tTone)
const FILM_GLSL=`vec3 film(vec3 c){
 c=clamp((log2(max(c,vec3(1e-6)))+11.)/18.,0.,1.)*31.;float b=floor(min(c.b,30.));vec2 uv=vec2((c.r+.5)/1024.,(c.g+.5)/32.);
 return mix(texture2D(tTone,uv+vec2(b/32.,0.)).rgb,texture2D(tTone,uv+vec2((b+1.)/32.,0.)).rgb,c.b-b);
}`
function shipLight(scene,VIEW){
 // ---- Which room a spot belongs to. Doorways change over once the header is behind him. ------
 function roomAt(x,z){
  if(x<-8.33)return 'bridge'
  if(x<-3.98)return 'command'
  if(z<-.97)return x<.8?'galley':x<7.3?'core':'shop'
  if(z>1.53)return x<-.85?'bath':x<3.4?'quarters':'cargo'
  return x<5.95?'hall':'aft'
 }

 // ---- Light on Holt --------------------------------------------------------------------------
 // Every lamp of the Blender scene belongs to the room it shines into. The two spots that reach him
 // best are real lights with shadows; the rest is added to the measured surroundings.
 for(const l of VIEW.lamps){const t=l.d[1]<-.05?(l.p[1]-.6)/-l.d[1]:0;l.room=l.kind==='SUN'?'*':roomAt(l.p[0]+l.d[0]*t,l.p[2]+l.d[2]*t);l.id=VIEW.lamps.indexOf(l)}
 const slots=[0,1].map(()=>{
  const l=new T.SpotLight(0xffffff,0,0,.5,.6,2);l.castShadow=true;l.shadow.mapSize.set(1024,1024);l.shadow.camera.near=.3;l.shadow.camera.far=6;l.shadow.bias=-.0015;l.shadow.normalBias=.01
  scene.add(l,l.target);return {light:l}
 })
 const direction=(color,power,from)=>{const l=new T.DirectionalLight(0xffffff,power);l.color.setRGB(...color);scene.add(l,l.target);l.userData.from=vec(...from);return l}
 const key=direction([1,.86,.7],3.9,[-.6,1.6,1.7]),rim=direction([.55,.78,1],4.6,[-1,1.9,-1.6]),keyWarm=new T.Color(1,.86,.7)
 const probe=new T.LightProbe();scene.add(probe);const sh=probe.sh.coefficients
 const basis=d=>[.282095,.488603*d.y,.488603*d.z,.488603*d.x,1.092548*d.x*d.y,1.092548*d.y*d.z,.315392*(3*d.z*d.z-1),1.092548*d.x*d.z,.546274*(d.x*d.x-d.y*d.y)]
 const chest=new T.Vector3(),to=new T.Vector3()
 // What each figure is lit by: how much every room counts, and which two spots reach him. Eased across doorways.
 const lit=new Map(),litBy=id=>{if(!lit.has(id))lit.set(id,{share:{},spots:[{lamp:null,on:0},{lamp:null,on:0}]});return lit.get(id)}
 // How strongly a lamp reaches a point, and from which side.
 function reach(l,p){
  if(l.kind==='SUN'){to.set(...l.d).negate();return l.w*(l.d[1]<-.75?1:.5)}
  let x=l.p[0],z=l.p[2];if(l.kind==='AREA'&&l.long>2){const e=l.long/2;if(l.alongx)x=max(x-e,min(x+e,p.x));else z=max(z-e,min(z+e,p.z))}
  to.set(x-p.x,l.p[1]-p.y,z-p.z);const d=max(.4,to.length());to.normalize();const c=-(to.x*l.d[0]+to.y*l.d[1]+to.z*l.d[2])
  if(l.kind==='POINT')return l.w/(4*PI*d*d)
  if(l.kind==='AREA')return max(0,c)*l.w/(PI*d*d)*min(1,PI*d/(2*l.long))
  const outer=cos(l.angle),inner=cos(l.angle*(1-l.blend)),k=max(0,min(1,(c-outer)/(inner-outer)));return l.w/(4*PI*d*d)*k*k*(3-2*k)
 }
 // What the chapter adds: the red alarm (0..1, breathing) and the fires near a figure.
 const story={alarm:0,pulse:1,fires:[]}
 function lightAt(p,dt,id='player'){
  key.intensity=id==='player'?3.9:2;rim.intensity=id==='player'?4.6:2.4   // his own two lights make up for Holt's dark clothes
  const {share,spots:held}=litBy(id),room=roomAt(p.x,p.z);chest.copy(p);chest.y+=1.05
  for(const n in VIEW.rooms){const goal=n===room?1:0;share[n]=share[n]===undefined?goal:share[n]+max(-dt*3.5,min(dt*3.5,goal-share[n]))}
  for(const c of sh)c.set(0,0,0)
  let sum=0;for(const n in VIEW.rooms)sum+=share[n]
  for(const n in VIEW.rooms){
   if(!share[n])continue
   let total=0;for(const q of VIEW.probe[n])total+=q.w=1/((q.x-p.x)**2+(q.z-p.z)**2+.12)**2
   for(const q of VIEW.probe[n])sh.forEach((c,k)=>{const f=q.w/total*share[n]/sum;c.x+=q.sh[k][0]*f;c.y+=q.sh[k][1]*f;c.z+=q.sh[k][2]*f})
  }
  if(story.alarm>0){const k=1-story.alarm*.68;for(const c of sh)c.multiplyScalar(k);const e=story.alarm*story.pulse*1.5;to.set(-.25,.9,.35).normalize();basis(to).forEach((b,k)=>{sh[k].x+=b*e;sh[k].y+=b*e*.1;sh[k].z+=b*e*.07})}
  for(const f of story.fires){to.set(f.x-p.x,f.y+.4-chest.y,f.z-p.z);const d=max(.5,to.length());if(d>5)continue;to.normalize();const e=min(6,2.2*f.power/(d*d));basis(to).forEach((b,k)=>{sh[k].x+=b*e;sh[k].y+=b*e*.42;sh[k].z+=b*e*.12})}
  const spots=[]
  for(const l of VIEW.lamps){
   const s=l.room==='*'?1:share[l.room]/sum;if(!s)continue
   const e=reach(l,chest)*s;if(l.kind==='SPOT'){spots.push([e+(held.some(q=>q.lamp===l)?.15:0),l]);continue}
   if(e>.002)basis(to).forEach((b,k)=>{sh[k].x+=b*e*l.c[0];sh[k].y+=b*e*l.c[1];sh[k].z+=b*e*l.c[2]})
  }
  // a spot is dimmed before its place is given to another one
  const best=spots.filter(s=>s[0]>.02).sort((a,b)=>b[0]-a[0]).slice(0,2).map(s=>s[1])
  held.forEach((q,i)=>{
   if(!best.includes(q.lamp)&&q.on<=0)q.lamp=best.find(l=>!held.some(o=>o.lamp===l))||null
   q.on=max(0,min(1,q.on+(best.includes(q.lamp)?1:-1)*dt*5))
   const l=q.lamp,s=slots[i].light;s.intensity=l?l.w/(4*PI)*q.on*(1-.8*story.alarm):0
   if(l){s.color.setRGB(...l.c);s.angle=l.angle;s.penumbra=l.blend;s.position.set(...l.p);s.target.position.set(l.p[0]+l.d[0],l.p[1]+l.d[1],l.p[2]+l.d[2])}
  })
  // the light that always stays with him takes on some of the room's colour
  const a=sh[0],m=max(a.x,a.y,a.z,1e-4);key.color.copy(keyWarm);key.color.r+=(a.x/m-key.color.r)*.45;key.color.g+=(a.y/m-key.color.g)*.45;key.color.b+=(a.z/m-key.color.b)*.45
  key.intensity*=1-.45*story.alarm;rim.intensity*=1-.35*story.alarm;rim.color.setRGB(.55+.45*story.alarm,.78-.6*story.alarm,1-.85*story.alarm)
  for(const l of [key,rim]){l.target.position.copy(p);l.position.copy(p).add(l.userData.from)}
  return room
 }

 // Buckles and zips one pixel wide would flicker as white dots: limit how bright a highlight can get.
 function calm(o){
  for(const m of o.isMesh?[o.material].flat():[]){
   if(m.userData.calm||m.isMeshBasicMaterial)continue   // unlit: the depth pass of a figure that fades (scene-npc3d.js)
   m.userData.calm=true;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=min(outgoingLight,reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+totalEmissiveRadiance+vec3(.16));\n#include <opaque_fragment>')};m.needsUpdate=true
  }
 }
 return {story,roomAt,lightAt,litBy,lit,slots,key,rim,probe,calm}
}

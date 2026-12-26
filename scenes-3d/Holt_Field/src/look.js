// ---- Light: the ship's own (Ship_Interior/src/light.js), or plain daylight -----------------------
// The lamps stand around Holt as they do at one spot in the ship and go along with him, so he looks
// the same wherever he is on the field. Boot prints, numbers and wire lines keep their own colours.
const OVER=5,ship=shipLight(scene,VIEW),DAY='日光'
const SPOTS={hall:[1.3,.02,.1],command:[-6.22,.02,1.94],bridge:[-10.3,-.28,.02],galley:[-1.42,.02,-1.66],core:[3.62,.07,-1.5],shop:[10.02,.02,-2.22],bath:[-2.54,.1,2.58],quarters:[1.22,.03,2.82],cargo:[8.42,.02,2.98],aft:[8.98,.02,.1]}
const shipLamps=[...ship.slots.map(s=>s.light),ship.key,ship.rim,ship.probe],dayLamps=scene.children.filter(o=>o===sun||o.isHemisphereLight),daySky=scene.background,shipSky=new T.Color(.004,.006,.01)
let room='hall';try{const r=localStorage.getItem('echoes-holt-light');if(r===DAY||SPOTS[r])room=r}catch{}
const film=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)})
const toneTable=new T.TextureLoader().load(TONE);Object.assign(toneTable,{colorSpace:T.NoColorSpace,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
const develop=new T.ShaderMaterial({depthFunc:T.AlwaysDepth,uniforms:{tFilm:{value:film.texture},tDepth:{value:film.depthTexture},tTone:{value:toneTable},uPixel:{value:new T.Vector2()}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`#include <common>
varying vec2 vUv;uniform sampler2D tFilm,tDepth,tTone;uniform vec2 uPixel;
${FILM_GLSL}
void main(){
 // a single pixel far brighter than all around it is a glint on a seam, as in the ship
 vec3 most=vec3(0.);for(int i=0;i<4;i++)most=max(most,texture2D(tFilm,vUv+vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.)*uPixel).rgb);
 gl_FragColor=vec4(film(min(texture2D(tFilm,vUv).rgb,most*1.1+.01))+(rand(gl_FragCoord.xy)-.5)/255.,1.);
 gl_FragDepth=texture2D(tDepth,vUv).r+.0002;   // 3 cm back: what lies on the ground is drawn after this
}`})
const darkroom=new T.Scene(),flat=new T.Camera();darkroom.add(new T.Mesh(new T.PlaneGeometry(2,2),develop));darkroom.children[0].frustumCulled=false
// The two lights that follow Holt are his alone; in the ship they do not reach the floor either.
field.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )','( NUM_DIR_LIGHTS == 1 )'))}
const place=new T.Vector3(),away=new T.Vector3()
function setRoom(name){
 room=name;const day=name===DAY
 field.material.color.setScalar(day?1:.22)   // as dark as the ship's decks
 for(const l of shipLamps)l.visible=!day;for(const l of dayLamps)l.visible=day
 try{localStorage.setItem('echoes-holt-light',name)}catch{}
 for(const b of $('#lights').children)b.setAttribute('aria-pressed',String(b.dataset.light===name))
}
for(const [k,name] of [...Object.keys(SPOTS).map(k=>[k,VIEW.rooms[k].name]),[DAY,DAY]]){const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.sel='';b.dataset.light=k;b.addEventListener('click',()=>setRoom(k));$('#lights').append(b)}
for(const o of scene.children)if(/^(Trail|Field number)$/.test(o.name))o.layers.set(OVER)
setRoom(room)
function render(dt){
 if(room===DAY){camera.layers.enable(OVER);renderer.render(scene,camera);camera.layers.disable(OVER);return}
 ship.lightAt(place.set(...SPOTS[room]),dt);away.copy(walker.feet).sub(place)
 ship.slots.forEach(({light:l},i)=>{if(ship.litBy('player').spots[i].lamp){l.position.add(away);l.target.position.add(away)}});for(const l of [ship.key,ship.rim]){l.position.add(away);l.target.position.add(away)}
 const s=renderer.getDrawingBufferSize(new T.Vector2());if(film.width!==s.x||film.height!==s.y){film.setSize(s.x,s.y);develop.uniforms.uPixel.value.set(1/s.x,1/s.y)}
 scene.background=shipSky;renderer.setRenderTarget(film);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(darkroom,flat)
 scene.background=null;renderer.autoClear=renderer.shadowMap.autoUpdate=false;camera.layers.set(OVER);renderer.render(scene,camera);camera.layers.set(0);renderer.autoClear=renderer.shadowMap.autoUpdate=true;scene.background=daySky
}

// ---- A close look at the model -------------------------------------------------------------------
// The camera turns freely around a point that goes along with Holt; the angle counts from where he faces.
const GAME=1.2,DEG=180/Math.PI,turned=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI
const LOOKS=[   // name, bones to centre on (or a height), metres above them, metres in view, angle from his front, angle above level
 ['全身',null,.92,2.2,25,8],['上半身',null,1.36,1.05,25,8],['臉',['Head'],.03,.36,18,2],['背包',null,1.28,1,155,8],
 ['左手',['LeftHand'],-.06,.34,60,5],['右手',['RightHand'],-.06,.34,-60,5],['腿',null,.5,1.1,25,5],['靴子',['LeftFoot','RightFoot'],-.03,.55,35,20]]
let looking=false,frozen=false,wires=null
const aimAt=(p,zoom,side,above)=>{
 const a=L.yaw+side/DEG,e=above/DEG;controls.target.copy(p);camera.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(60).add(p)
 camera.zoom=Math.max(controls.minZoom,Math.min(controls.maxZoom,zoom));camera.updateProjectionMatrix();controls.update();showLook()
}
function look(name){
 const [,bones,up,tall,side,above]=LOOKS.find(l=>l[0]===name),p=new T.Vector3(),b=new T.Vector3()
 if(bones){let n=0;window.holt.root.updateMatrixWorld(true);window.holt.root.traverse(o=>{if(o.isBone&&bones.includes(o.name.replace(/.*:/,''))){p.add(o.getWorldPosition(b));n++}});p.divideScalar(n||1)}else p.copy(walker.feet)
 p.y+=up;const free=innerHeight/(camera.top-camera.bottom);aimAt(p,(innerHeight-40)/free/tall,side,above)
}
for(const [name] of LOOKS){const b=document.createElement('button');b.type='button';b.textContent=name;b.dataset.sel='';b.dataset.look=name;b.addEventListener('click',()=>{if(L)look(name)});$('#looks').append(b)}
const DIALS=[['zoom','放大',0,6.3,.05,v=>(2**v).toFixed(v<3?1:0)+'×',()=>Math.log2(camera.zoom/GAME)],
 ['side','左右繞',-180,180,1,v=>v.toFixed(0)+'°',()=>turned(controls.getAzimuthalAngle()-L.yaw)*DEG],
 ['above','上下繞',-60,88,1,v=>v.toFixed(0)+'°',()=>90-controls.getPolarAngle()*DEG]]
const dial=k=>$(`[data-dial=${k}]`)
for(const [k,name,lo,hi,step] of DIALS){
 const l=document.createElement('label');l.className='num';l.innerHTML=`<span>${name}</span><input type="range" min="${lo}" max="${hi}" step="${step}" data-sel data-dial="${k}"><output></output>`
 l.firstElementChild.nextElementSibling.addEventListener('input',()=>{if(L)aimAt(controls.target.clone(),k==='zoom'?GAME*2**+dial('zoom').value:camera.zoom,+dial('side').value,+dial('above').value)});$('#dials').append(l)
}
function showLook(){if(L)for(const [k,,,,,text,now] of DIALS){const i=dial(k),v=now();if(document.activeElement!==i||Math.abs(+i.value-v)>+i.step*1.5)i.value=v;i.nextElementSibling.textContent=text(v)}}
controls.addEventListener('change',()=>{if(looking)showLook()})
function showWires(on){
 if(on&&!wires){
  wires=[];const m=new T.MeshBasicMaterial({color:'#8ff3ff',wireframe:true,transparent:true,opacity:.55,depthWrite:false,toneMapped:false})
  m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ngl_Position.z-=.00003*gl_Position.w;')}
  window.holt.root.traverse(o=>{if(o.isSkinnedMesh&&!wires.includes(o))wires.push(o)})
  wires=wires.map(o=>{const w=new T.SkinnedMesh(o.geometry,m);w.bind(o.skeleton,o.bindMatrix);w.name='Wires';w.frustumCulled=false;w.layers.set(OVER);o.add(w);return w})
 }
 for(const w of wires||[])w.visible=on;$('[data-act=wires]').setAttribute('aria-pressed',String(on))
}
function setPage(on){
 if(!L||looking===on)return
 looking=on;for(const b of $('#pages').children)b.setAttribute('aria-selected',String((b.dataset.page==='look')===on))
 $('#movePage').hidden=on;$('#lookPage').hidden=!on;$('#log').hidden=on;$('#speeds').hidden=on
 for(const o of scene.children)if(/^(Trail|Field number)$/.test(o.name))o.visible=!on
 Object.assign(controls,{maxZoom:on?96:4,maxPolarAngle:on?Math.PI*5/6:Math.PI*.49,zoomToCursor:on,mouseButtons:{LEFT:on?T.MOUSE.ROTATE:null,MIDDLE:T.MOUSE.PAN,RIGHT:on?T.MOUSE.PAN:T.MOUSE.ROTATE},touches:{ONE:on?T.TOUCH.ROTATE:null,TWO:on?T.TOUCH.DOLLY_PAN:T.TOUCH.DOLLY_ROTATE}})
 fit();if(on){endTest(false);look('全身')}else{freeze(false);showWires(false);ACTS.view()}
 panel.scrollTop=0
}
function freeze(on){frozen=on;$('[data-act=freeze]').setAttribute('aria-pressed',String(on))}
for(const b of $('#pages').children)b.addEventListener('click',()=>setPage(b.dataset.page==='look'))
// The left button turns the camera here, so it must not send Holt walking; a double click must not reset the view.
canvas.addEventListener('pointerdown',()=>{if(looking)walker.halt()})
addEventListener('dblclick',e=>{if(looking&&e.target===canvas)e.stopPropagation()},true)
const was=new T.Vector3(),spot=new T.Vector3(),stand=new T.Vector3()
// Steps Holt; while looking, the camera only goes along with his feet.
function stepLooking(dt){
 was.copy(walker.feet);spot.copy(controls.target);stand.copy(camera.position);walker.update(frozen?1e-6:dt)
 was.subVectors(walker.feet,was);controls.target.copy(spot).add(was);camera.position.copy(stand).add(was)
}
function meetModel(){
 let faces=0,big=0;const maps=new Set()
 window.holt.root.traverse(o=>{ship.calm(o);if(!o.isMesh)return;faces+=(o.geometry.index||o.geometry.attributes.position).count/3;for(const m of [o.material].flat())for(const v of Object.values(m))if(v?.isTexture)maps.add(v)})
 for(const t of maps)big=Math.max(big,t.image?.width||0)
 $('#model').textContent=`遊戲用模型：${Math.round(faces).toLocaleString()} 面，貼圖 ${maps.size} 張，最大 ${big} 像素`
}

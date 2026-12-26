// An empty, level field with a metre grid, seen from the same angle as every other 3D scene.
import * as T from 'three'
import {OrbitControls} from 'orbit'
const {sin,cos,max,min,PI}=Math,vec=(x,y,z)=>new T.Vector3(x,y,z)   // what the ship's light.js expects
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'}),canvas=renderer.domElement,scene=new T.Scene()
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.NeutralToneMapping
document.body.prepend(canvas);scene.background=new T.Color('#6d757b')
const el=40*Math.PI/180,view=new T.Vector3(Math.cos(el)*Math.SQRT1_2,Math.sin(el),Math.cos(el)*Math.SQRT1_2)
const camera=new T.OrthographicCamera(-9,9,5,-5,.1,160),controls=new OrbitControls(camera,canvas)
controls.target.set(0,.6,0);camera.position.copy(controls.target).addScaledVector(view,60)
Object.assign(controls,{enableDamping:false,minZoom:.35,maxZoom:4,maxPolarAngle:Math.PI*.49});controls.update()
scene.add(new T.HemisphereLight('#e6eef8','#a39a8c',3.4))
const sun=new T.DirectionalLight('#fff1dc',3.6);sun.position.set(9,12,1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.02
Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:32});scene.add(sun,sun.target)

const SIZE=60
function tile(){   // five metres: thin lines every metre, a strong one at the edge
 const c=document.createElement('canvas');c.width=c.height=1280;const g=c.getContext('2d'),m=256
 g.fillStyle='#7f8685';g.fillRect(0,0,1280,1280)
 for(let i=0;i<5;i++)for(let j=0;j<5;j++)if((i+j)%2){g.fillStyle='#7a8181';g.fillRect(i*m,j*m,m,m)}
 g.strokeStyle='#69716f';g.lineWidth=4;for(let i=1;i<5;i++){g.beginPath();g.moveTo(i*m,0);g.lineTo(i*m,1280);g.moveTo(0,i*m);g.lineTo(1280,i*m);g.stroke()}
 g.strokeStyle='#e8ecec';g.lineWidth=16;g.strokeRect(0,0,1280,1280)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(SIZE/5,SIZE/5);t.anisotropy=8;return t
}
const field=new T.Mesh(new T.PlaneGeometry(SIZE,SIZE).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:tile(),roughness:.95}))
field.name='Field';field.receiveShadow=true;scene.add(field)
function number(text,x,z){
 const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d')
 g.font='700 84px "Microsoft JhengHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f4f7f7';g.fillText(text,128,66)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 const o=new T.Mesh(new T.PlaneGeometry(1.2,.6).rotateX(-Math.PI/2).rotateY(Math.PI/4),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false}))
 o.position.set(x,.012,z);o.name='Field number';o.userData.capsule=true;scene.add(o)
}
for(let i=-25;i<=25;i+=5){number(i+' m',i+.55,.55);if(i)number(i+' m',.55,i+.55)}

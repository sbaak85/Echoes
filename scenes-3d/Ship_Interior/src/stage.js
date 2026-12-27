// 伊薩卡號艦內, walkable. The ship itself is a set of pictures rendered in Blender (blender/bake.py):
// the ship as it stands, one picture per room with everything in front of that room removed, and how
// far away every pixel is. This page only draws Holt, lights him with the lamps and the light measured
// in Blender, and blends the pictures around him. Walking, stories and MapEditor's 3D mode are the shared
// modules (scenes-3d/_shared); NPCs and items they put into the scene are lit and blended like Holt.
import * as T from 'three'
import {OrbitControls} from 'orbit'
const {sin,cos,sqrt,max,min,abs,PI}=Math,vec=(x,y,z)=>new T.Vector3(x,y,z)
const renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:false,preserveDrawingBuffer:true}),canvas=renderer.domElement,scene=new T.Scene()
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.autoClear=false
document.body.prepend(canvas)

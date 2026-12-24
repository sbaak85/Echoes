"""Run in Blender background mode with --factory-startup. Final output via -- save."""
import sys, bpy
sys.dont_write_bytecode=True
from pathlib import Path
from mathutils import Vector as V
from math import radians, sin,cos
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import body
from silk import material
project=here.parents[2]
out=project/'output/echo-v01'
out.mkdir(parents=True,exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='Echo | Pearl mantle'
def new_collection(name):
    col=bpy.data.collections.new(name);scene.collection.children.link(col)
    return col
model=new_collection('ECHO  |  Character')
studio=new_collection('STUDIO  |  Render only')
objects,rig,limbs=body.build_model(out,model)
def stage():
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=5
    scene.cycles.diffuse_bounces=2
    scene.render.fps=26
    scene.render.resolution_x=840;scene.render.resolution_y=1000
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('Blue hour')
    scene.world.color=(.19,.24,.33)
    def light(label,pos,power,size,color,target=(0,0,.86)):
        data=bpy.data.lights.new(label,'AREA');data.energy=power;data.shape='DISK'
        data.size=size;data.color=color
        ob=bpy.data.objects.new(label,data);studio.objects.link(ob)
        ob.location=pos;ob.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler()
        return ob
    light('01 Sunlit window',(-1.85,-2.1,3.55),162,1.6,(1.,.844,.697))
    light('02 Water bounce',(1.85,-1.5,1.9),58,1.85,(.64,.8,1.))
    light('03 Pearl edge',(.5,1.65,2.88),137,1.2,(1.,.8,.54))
    light('04 Iris pin',(-.2,-1.34,1.74),6,.21,(1.,.96,.9))
    ground=bpy.data.meshes.new('Seamless')
    ground.from_pydata([(-50,-50,0),(50,-50,0),(50,50,0),(-50,50,0)],[],[(0,1,2,3)])
    ground.materials.append(material('Satin slate',(.031,.062,.09),.76))
    plane=bpy.data.objects.new('Cyclorama',ground);studio.objects.link(plane)
    plane.location.z=-.0015
    for name,ang,el in [('Portrait',-38,18),('Front',0,12),('Side',90,10),('Back',157,23),('Game',44,33)]:
        lens=bpy.data.cameras.new(name);lens.type='ORTHO';lens.ortho_scale=1.79
        cam=bpy.data.objects.new(name,lens);studio.objects.link(cam)
        a=radians(ang);t=radians(el)
        delta=4*V((cos(t)*sin(a),-cos(t)*cos(a),sin(t)))
        cam.location=V((0,0,.715))+delta
        cam.rotation_euler=(-delta).to_track_quat('-Z','Y').to_euler()
    scene.camera=bpy.data.objects['Portrait']
    studio.hide_select=True
stage()
if 'rest' not in args:
    import motion
    arm=motion.animate(scene,model,objects,rig,limbs,project,here)
if 'save' in args:
    target=here.parent/'Echo-v01.blend'
    assert not target.exists(),target
    for ob in studio.objects: ob.hide_set(True)
    scene.render.filepath='//../../output/echo-v01/Echo-'
    txt=bpy.data.texts.new('Echo  •  迴聲  |  Read Me')
    txt.write("""迴聲    /    ECHO    •    01
Z 向上，-Y 向前。角色原地循環，骨架物件叫作 Echo。
按空白鍵可預覽待機，F12 查看已設定的棚拍渲染。材質和金色脈紋使用六張內嵌貼圖。
在 Dope Sheet 的 Action Editor 切換動作，請同步調整播放範圍，排除尾端重複幀。
Idle    1–78      26 fps
Walk    1–26      26 fps      -Y  0.2341 m/s
Run     1–14      26 fps      -Y  1.6029 m/s
四足是具有伸縮的分段柔性骨鏈，動作已烘焙。Paw 控制足端，Fore 和 Hind 控制連續的腿身。
可用右上角 Overlays 按鈕切換骨架顯示。
""")
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active
                sp.overlay.show_overlays=False
                sp.region_3d.view_location=(0,0,.73)
                sp.region_3d.view_distance=2.1
                sp.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
                sp.region_3d.view_perspective='ORTHO'
                sp.shading.color_type='MATERIAL'
                sp.shading.show_cavity=True;sp.shading.cavity_type='WORLD'
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
elif 'test' in args:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'test.blend'),compress=True)
else:
    import render_echo
    render_echo.render(scene,out,[n for n in args if n!='rest'] or ['Portrait'])

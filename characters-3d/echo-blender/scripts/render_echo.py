import bpy,sys
from pathlib import Path
def gpu(scene):
    try:
        p=bpy.context.preferences.addons['cycles'].preferences
        p.compute_device_type='OPTIX';p.get_devices()
        for d in p.devices:d.use=d.type=='OPTIX'
        if any(d.use for d in p.devices):scene.cycles.device='GPU'
    except Exception as ex:print(ex)
def pose(scene,clip,frame):
    arm=bpy.data.objects['Echo'];a=bpy.data.actions[clip]
    arm.animation_data.action=a;arm.animation_data.action_slot=a.slots[0]
    scene.frame_set(frame)
def render(scene,out,views):
    gpu(scene);scene.cycles.samples=20
    scene.render.use_persistent_data=True
    scene.render.resolution_percentage=130
    for v in views:
        scene.camera=bpy.data.objects[v]
        scene.render.filepath=str(out/(v+'.png'))
        bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    scene=bpy.context.scene
    args=sys.argv[sys.argv.index('--')+1:]
    out=Path(__file__).resolve().parents[3]/'output/echo-v01'
    studio=bpy.data.collections['STUDIO  |  Render only']
    studio.hide_viewport=False
    if 'sheet' in args:
        pose(scene,'Idle',1)
        render(scene,out,['Portrait','Front','Side','Back','Game'])
    else:
        gpu(scene)
        scene.render.use_persistent_data=True
        for cmd in args:
            clip,view=cmd.split('-')[:2]
            samples=list(map(int,cmd.split('-')[2:]))
            frames=bpy.data.actions[clip]['cycle_samples']
            scene.cycles.samples=8 if not samples else 7
            scene.render.resolution_x=480
            scene.render.resolution_y=572
            scene.camera=bpy.data.objects[view]
            scene.camera.data.ortho_scale=1.81 if clip!='Run' else 1.93
            scene.camera.location.z=.715+4*scene.camera.matrix_world.col[2].z+(.025 if clip=='Run' else 0)
            dest=out/(clip+'-'+view)
            dest.mkdir(exist_ok=True)
            for i in samples or range(1,frames+1):
                pose(scene,clip,i)
                scene.render.filepath=str(dest/f'{i:03d}.png')
                bpy.ops.render.render(write_still=True)


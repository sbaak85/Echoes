"""Export a game build of Echo for the browser 3D scenes.

blender -b --factory-startup Echo-v05-40k.blend -P scripts/echo_game_export.py -- <out.glb>

Never saves the .blend. Writes <out.glb> plus <out>.json (clip lengths, ground speeds, reach).
- The legs stretch (bones with inherit_scale NONE), which glTF cannot express down a chain. In the
  exported rig every leg bone hangs straight from the mantle, so each keeps its own scale exactly.
- The Blender materials multiply a painted texture with a tint and bump it. Here the tint becomes
  the colour factor, the relief a normal map and the glowing filaments an emissive map.
- All petals are joined into one skinned mesh, one draw per material.
"""
import bpy,sys,json
import numpy as np
from pathlib import Path
from mathutils import Matrix as M

out=Path(sys.argv[sys.argv.index('--')+1]).resolve();assert out.suffix=='.glb'
out.parent.mkdir(parents=True,exist_ok=True)
sc=bpy.context.scene;arm=bpy.data.objects['Echo'];ad=arm.animation_data;fps=sc.render.fps
CLIPS=[c for c in ('Idle','Idle2','Walk','Run','idle_loop','start_use','use_loop','End_use','LookTurn') if c in bpy.data.actions]
meshes=[o for o in arm.children if o.type=='MESH']
meta={'source':Path(bpy.data.filepath).name,'fps':fps,'forward':'-Y','clips':{}}

# ---- 1. Pose of every bone, every frame, in armature space ------------------------------
names=[b.name for b in arm.data.bones];poses={}
paws=[b for b in names if b.startswith('Paw.Fore')]
for clip in CLIPS:
    a=bpy.data.actions[clip];ad.action=a;ad.action_slot=a.slots[0]
    n=a['cycle_samples'];poses[clip]=[]
    for f in range(1,n+2):
        sc.frame_set(f);poses[clip].append({p.name:p.matrix.copy() for p in arm.pose.bones})
    meta['clips'][clip]={'duration':n/fps,'loop':bool(a.use_cyclic),'speed':round(a['ground_speed_mps'],4)}
    # A take that ends facing elsewhere: the game adds the angle (left is positive) and goes on with the next one.
    if 'turn_degrees' in a:meta['clips'][clip].update(turn=a['turn_degrees'],next=a['next'])
# How far ahead of the body the front paws reach while rummaging, and how high.
tip=min((p[b].translation[1],p[b].translation[2]) for p in poses['use_loop'] for b in paws)
meta['reach']={'forward':round(-tip[0],3),'height':round(tip[1],3)}

# ---- 2. Rig: leg bones straight under the mantle ----------------------------------------
bpy.context.view_layer.objects.active=arm;arm.select_set(True)
ad.action=None
bpy.ops.object.mode_set(mode='EDIT')
eb=arm.data.edit_bones
for b in eb:
    b.use_connect=False
    if b.name.startswith(('Fore','Hind','Paw.')):b.parent=eb['Mantle']
bpy.ops.object.mode_set(mode='OBJECT')
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
rest={b.name:b.matrix_local.copy() for b in arm.data.bones}
for clip in CLIPS:
    a=bpy.data.actions.new(clip);a.use_fake_user=True;ad.action=a;prev={}
    for i,pose in enumerate(poses[clip]):
        for pb in arm.pose.bones:
            par=pb.parent
            args=dict(parent_matrix=pose[par.name],parent_matrix_local=rest[par.name]) if par else {}
            loc,rot,scale=pb.bone.convert_local_to_pose(pose[pb.name],rest[pb.name],invert=True,**args).decompose()
            if pb.name in prev and prev[pb.name].dot(rot)<0:rot.negate()
            prev[pb.name]=rot.copy();pb.rotation_mode='QUATERNION'
            pb.location=loc;pb.rotation_quaternion=rot;pb.scale=scale
            for ch in ('location','rotation_quaternion','scale'):pb.keyframe_insert(ch,frame=i+1,group=pb.name)
    for fc in a.layers[0].strips[0].channelbag(a.slots[0]).fcurves:
        for k in fc.keyframe_points:k.interpolation='LINEAR'
    print('CLIP',clip,len(poses[clip])-1,meta['clips'][clip],flush=True)
ad.action=None

# ---- 3. Materials -----------------------------------------------------------------------
def pixels(im):
    a=np.empty(im.size[0]*im.size[1]*4,'f');im.pixels.foreach_get(a);return a.reshape(im.size[1],im.size[0],4)
def image(name,rgb,data):
    h,w=rgb.shape[:2];im=bpy.data.images.new(name,w,h)
    im.colorspace_settings.name='Non-Color' if data else 'sRGB'
    a=np.ones((h,w,4),'f');a[...,:3]=np.clip(rgb,0,1);im.pixels.foreach_set(a.ravel());im.update();im.pack();return im
normals={}
def normal_map(relief):
    if relief.name not in normals:
        h=pixels(relief)[...,0]
        # soften one texel of grain, then take the slope
        h=(h+np.roll(h,1,0)+np.roll(h,-1,0)+np.roll(h,1,1)+np.roll(h,-1,1))/5
        dx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;dy=(np.roll(h,-1,0)-np.roll(h,1,0))/2
        n=np.stack([-dx*5,-dy*5,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
        normals[relief.name]=image(relief.name.replace('Relief.png','')+'Normal',n*.5+.5,True)
    return normals[relief.name]
for m in {s.material for o in meshes for s in o.material_slots}:
    nt=m.node_tree;bs=nt.nodes['Principled BSDF'];mix=nt.nodes.get('Mix (Legacy)')
    if not mix:continue
    paint=nt.nodes['Image Texture'];relief=nt.nodes['Image Texture.001'];tint=tuple(mix.inputs[2].default_value)
    print('MAT',m.name,'tint',[round(x,3) for x in tint[:3]],flush=True)
    glow=nt.nodes.get('Math');col=nt.nodes.new('ShaderNodeMix');col.data_type='RGBA';col.blend_type='MULTIPLY'
    col.inputs[0].default_value=1
    nt.links.new(paint.outputs[0],col.inputs[6]);col.inputs[7].default_value=tint
    nt.links.new(col.outputs[2],bs.inputs['Base Color'])
    t=nt.nodes.new('ShaderNodeTexImage');t.image=normal_map(relief.image);t.extension='EXTEND'
    nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(t.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
    if glow:
        lum=glow.inputs[1].default_value
        if glow.operation!='MULTIPLY':lum=nt.nodes['Math.001'].inputs[1].default_value
        s=np.clip(pixels(relief.image)[...,1]*lum,0,None)**1.7;top=float(np.percentile(s,99.9)) or 1
        # sRGB-encode so the narrow filaments keep their falloff
        e=np.clip(s/top,0,1)[...,None]*np.array((1,.43,.068));e=np.where(e<=.0031308,e*12.92,1.055*np.maximum(e,1e-9)**(1/2.4)-.055)
        t=nt.nodes.new('ShaderNodeTexImage');t.image=image('AureoleGlow',e,False);t.extension='EXTEND'
        nt.links.new(t.outputs[0],bs.inputs['Emission Color'])
        for l in list(bs.inputs['Emission Strength'].links):nt.links.remove(l)
        bs.inputs['Emission Strength'].default_value=1;meta['glow']={'material':m.name,'peak':round(top,3)}
    for k in ('Transmission Weight','Subsurface Weight','Sheen Weight','Coat Weight'):bs.inputs[k].default_value=0

# ---- 4. One mesh ------------------------------------------------------------------------
for x in bpy.context.selected_objects:x.select_set(False)
for o in meshes:o.select_set(True)
bpy.context.view_layer.objects.active=meshes[0];bpy.ops.object.join()
body=meshes[0];body.name=body.data.name='Echo_mesh';arm.select_set(True);bpy.context.view_layer.objects.active=arm
sc.frame_set(1)
meta['tris']=sum(len(p.vertices)-2 for p in body.data.polygons)
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,
    export_texcoords=True,export_normals=True,export_image_format='WEBP',export_image_quality=88,
    export_skins=True,export_influence_nb=4,export_def_bones=False,export_morph=False,
    export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_step=1,
    export_optimize_animation_size=True,export_anim_slide_to_zero=True,export_rest_position_armature=True,
    export_leaf_bone=False,export_lights=False,export_cameras=False)
out.with_suffix('.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1),encoding='utf-8')
print('EXPORTED',round(out.stat().st_size/1e6,2),'MB',meta['tris'],'tris',meta['reach'],meta.get('glow'),flush=True)

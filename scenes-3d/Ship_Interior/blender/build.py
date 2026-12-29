# Builds the whole ship interior: blender -b --python build.py -- <out.blend>
import bpy,sys,os,json,gzip,math,random
import numpy as np
from mathutils import Matrix,Vector
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import kit,mats,shell,props
from kit import C,CI
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.name='伊薩卡號艦內'
d=json.load(gzip.open(os.path.join(HERE,'draft.json.gz'),'rt',encoding='utf8'))
# ---- camera: the same 45 / 40 degree orthographic view as every other scene
EL=math.radians(40);view=Vector((math.cos(EL)*math.cos(-math.pi/4),math.cos(EL)*math.sin(-math.pi/4),math.sin(EL)))
cam=bpy.data.objects.new('遊戲鏡頭',bpy.data.cameras.new('遊戲鏡頭'));S.collection.objects.link(cam);cam.data.type='ORTHO';Q=view.to_track_quat('Z','Y');cam.rotation_mode='QUATERNION';cam.rotation_quaternion=Q;tgt=Vector((-.15,0,.35));cam.location=tgt+view*60;cam.data.clip_end=200;cam.data.ortho_scale=29.0;S.camera=cam
rev=bpy.data.objects.new('Reveal',None);S.collection.objects.link(rev);rev.empty_display_type='CIRCLE';rev.rotation_mode='QUATERNION';rev.rotation_quaternion=Q;rev.location=(0,0,.9)
mats.cutgroup();mats.EMIT['holo']=('#3cc4ff',3.2)
k=kit.Kit()
names={'port':'W_後側外壁','starboard':'W_前側矮牆','ends':'W_船尾艙壁','partitions':'W_隔間牆','door':'W_門側牆','bow':'W_船頭艙壁','airlock':'W_門側牆'}
for i,it in enumerate(d['items']):
    if it['k'] not in('wall','door'):continue
    M=C@Matrix(np.array(it['m']).reshape(4,4).T.tolist())@CI;k.push(M)
    if it['k']=='wall':
        k.g=names[it['side']];it['ext']=it['side']=='door' and abs(-M.translation.y-5)<.1;shell.wall(k,it,100+i)
    else:k.g='W_艙門';shell.door(k,it)
    k.pop()
shell.decks(k);shell.hull(k);props.importdraft(k,d,None);props.holotable(k);props.reactor(k);props.softs(k);props.clutter(k);props.marks(k);props.basin(k);props.screenwall(k)
for q in [q for q in k.m if q[0]=='_drop']:del k.m[q]
root=S.collection;objs=k.build(mats.get,root)
for o in objs:
    if o.data.materials and o.data.materials[0].name.startswith(('L_holo','dec_')):o.visible_shadow=False   # a decal must not dirty the paint around its letters
# ---- light: every room keeps its own temperature
LC=bpy.data.collections.new('燈光');root.children.link(LC)
def lamp(n,kind,p,color,power,size=1.,to=None,sy=None,spread=None,blend=.6,ang=1.2):
    l=bpy.data.lights.new(n,kind);l.color=mats.hexc(color)[:3];l.energy=power;o=bpy.data.objects.new(n,l);LC.objects.link(o);o.location=(p[0],-p[1],p[2]);t=Vector((to[0],-to[1],to[2])) if to else Vector((p[0],-p[1],0));o.rotation_mode='QUATERNION';o.rotation_quaternion=(o.location-t).to_track_quat('Z','Y')
    if kind=='AREA':
        l.size=size
        if sy:l.shape='RECTANGLE';l.size_y=sy
        if spread:l.spread=spread
    if kind=='SPOT':l.spot_size=ang;l.spot_blend=blend;l.shadow_soft_size=size
    if kind=='POINT':l.shadow_soft_size=size
    if kind=='SUN':l.angle=size
    o.visible_camera=False;return o
lamp('頂部星光','SUN',(-14,6,22),'#a9c0dc',1.25,.6,(0,0,0));lamp('側面輪廓光','SUN',(-3,20,13),'#e9dccb',1.35,.35,(0,0,0))
lamp('駕駛艙冷光','AREA',(-11.6,0,3.2),'#5cb0ff',190,2.4,sy=4.4);lamp('駕駛艙前窗光','SPOT',(-14.0,-2.6,5.2),'#8fd0ff',420,.12,(-10.8,.5,-.4),ang=1.0)
lamp('指揮室頂光','AREA',(-6.4,-3.2,3.0),'#a9e0ff',150,1.6,sy=2.);lamp('指揮室聚光','SPOT',(-6.5,0,4.6),'#cfeaff',380,.10,(-6.5,0,0),ang=.95);lamp('氣閘暖光','SPOT',(-6.4,3.0,3.4),'#ffbd78',240,.10,(-6.4,3.9,0),ang=1.25)
lamp('廚房暖光','AREA',(-1.7,-3.3,2.7),'#ffb66e',130,1.8,sy=1.6);lamp('餐桌吊燈','SPOT',(-1.05,-3.1,3.1),'#ffcf96',190,.06,(-1.05,-3.12,0),ang=1.0)
lamp('引擎紅光','AREA',(4.2,-3.2,3.1),'#ff3c1e',150,2.6,sy=1.6);lamp('引擎側光','SPOT',(6.9,-1.8,3.2),'#ffd2ae',420,.12,(4.3,-3.1,1.1),ang=1.0);lamp('引擎底光','AREA',(4.0,-1.55,.12),'#ff2a10',30,3.0,(4,-3.2,.6),.2)
lamp('工作間頂光','AREA',(10.4,-3.7,2.9),'#dcecff',170,3.4,sy=1.0);lamp('工作燈','SPOT',(11.6,-1.9,3.2),'#ffd7a0',160,.08,(11.4,-2.6,0),ang=1.0)
lamp('浴室頂光','AREA',(-2.5,3.0,2.8),'#c9f1f2',70,1.6,sy=2.0);lamp('臥鋪頂光','AREA',(1.25,3.1,2.9),'#ffa863',80,1.0,sy=2.2)
for s in(-1,1):
    for y in(.86,1.96):lamp('床頭燈','POINT',(1.25+s*1.66,4.25,y),'#ffb060',9,.04)
lamp('貨艙電腦光','AREA',(5.0,3.4,2.7),'#8fd8ff',90,1.4,sy=1.4);lamp('貨艙頂光 1','SPOT',(8.7,3.0,4.6),'#ffd09a',760,.16,(8.7,3.3,0),ang=1.05);lamp('貨艙頂光 2','SPOT',(12.2,2.7,4.4),'#ffc07c',620,.14,(12.0,3.1,0),ang=1.05)
lamp('貨艙補光','AREA',(9.2,7.5,3.4),'#ffdcb8',150,5.0,(9.2,3.5,.6),1.6);lamp('臥鋪補光','AREA',(0,7.6,3.2),'#ffd0a6',90,6.0,(0,3.4,.7),1.4)
for x in(-3.0,.2,3.4,6.6,9.9,12.8):lamp('走道燈','SPOT',(x,0,3.3),'#ffd0a0',230,.10,(x,0,0),ang=.95)
lamp('走道連續補光','AREA',(.85,-.55,3.0),'#ffc898',95,9.6,(.85,.25,0),.35,1.5);lamp('後段走道補光','AREA',(9.9,-.55,3.0),'#ffc898',75,7.4,(9.9,.25,0),.35,1.5)
# ---- haze and space behind the ship
def cubevol():
    me=bpy.data.meshes.new('艙內薄霧');n=len(shell.OUT);p=[(max(x*.985,-13.6),-z*.95) for x,z in shell.OUT];me.from_pydata([(*q,h) for h in(-.45,2.2) for q in p],[],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]);o=bpy.data.objects.new('艙內薄霧',me);root.objects.link(o);m,g=mats.new('薄霧');n=g.node('ShaderNodeVolumePrincipled');p=g.node('ShaderNodeSeparateXYZ');g.l.new(g.pos(),p.inputs[0]);f=g.math('MULTIPLY',g.rng(p.outputs[0],-13.4,-11.2,0,.021,True),g.rng(p.outputs[2],2.2,1.0,0,1,True));f=g.math('MULTIPLY',f,g.rng(p.outputs[1],-4.75,-3.7,0,1,True));g.l.new(f,n.inputs['Density']);n.inputs['Anisotropy'].default_value=.25;n.inputs['Color'].default_value=(.75,.85,1,1);g.l.new(n.outputs[0],g.node('ShaderNodeOutputMaterial').inputs['Volume']);me.materials.append(m);o.display_type='WIRE';return o
cubevol()
W=bpy.data.worlds.new('太空');S.world=W;W.use_nodes=True;bg=next(n for n in W.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.030,.044,.070,1);bg.inputs[1].default_value=1.0
# stars: a picture square to the camera, far behind the ship, lit only for the camera
import subprocess
bk=bpy.data.objects.new('星空',bpy.data.meshes.new('星空'));root.objects.link(bk);w=34;bk.data.from_pydata([(-w,-w*.75,0),(w,-w*.75,0),(w,w*.75,0),(-w,w*.75,0)],[],[(0,1,2,3)]);u=bk.data.uv_layers.new(name='UVMap')
for i,c in enumerate(((0,0),(1,0),(1,1),(0,1))):u.data[i].uv=c
bk.rotation_mode='QUATERNION';bk.rotation_quaternion=Q;bk.location=tgt-view*45;m,g=mats.new('星空');t=g.node('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(mats.TEX,'space.png'));e=g.node('ShaderNodeEmission');g.l.new(t.outputs[0],e.inputs[0]);g.l.new(e.outputs[0],g.node('ShaderNodeOutputMaterial').inputs[0]);bk.data.materials.append(m)
for a_ in('visible_diffuse','visible_glossy','visible_transmission','visible_volume_scatter','visible_shadow'):setattr(bk,a_,False)
S.render.film_transparent=False
# ---- render
S.render.engine='CYCLES';cy=S.cycles;pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
for q in pr.devices:q.use=q.type=='OPTIX'
cy.device='GPU';cy.samples=256;cy.adaptive_threshold=.015;cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=8;cy.diffuse_bounces=4;cy.glossy_bounces=4;cy.transparent_max_bounces=96;cy.volume_bounces=0;cy.sample_clamp_indirect=6;cy.caustics_reflective=cy.caustics_refractive=False
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.55
S.render.resolution_x=2560;S.render.resolution_y=2080;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
# ---- glow around lamps and screens, slight lens falloff
def comp():
    t=bpy.data.node_groups.new('光暈','CompositorNodeTree');t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor');S.compositing_node_group=t;rl=t.nodes.new('CompositorNodeRLayers');o=t.nodes.new('NodeGroupOutput');last=rl.outputs['Image']
    for th,st,sz in((1.6,.16,.55),(1.0,.05,.95)):
        gl=t.nodes.new('CompositorNodeGlare');ip=gl.inputs;ip['Type'].default_value='Fog Glow' if sz<.9 else 'Bloom';ip['Threshold'].default_value=th;ip['Strength'].default_value=st;ip['Size'].default_value=sz;t.links.new(last,ip['Image']);last=gl.outputs['Image']
    t.links.new(last,o.inputs[0])
comp()
out=sys.argv[sys.argv.index('--')+1];bpy.ops.wm.save_as_mainfile(filepath=out,relative_remap=True);print('SAVED',out,len(objs),'objects',sum(len(o.data.polygons) for o in objs),'faces')

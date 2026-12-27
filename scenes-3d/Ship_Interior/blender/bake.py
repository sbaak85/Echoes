# Renders what the walkable version needs. blender -b ship.blend --python bake.py -- <outdir> <job> [px per metre] [samples]
#  full   the ship as it stands            rooms  one picture per room (rooms.py) with everything in front of it removed; 'rooms:bath,hall' for some
#  alert  the same pictures under the red alarm lights ('alert' = ship and rooms, 'alert:full' or 'alert:bath,hall' for some)    mask  what is ship and what is open space, for all of them
#  depth  distance of all those pictures (exact, one sample)    probe  light arriving at walk.py's points    lamps  the lamps as a list    tone  the film look as a table
import bpy,sys,os,math,json
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from rooms import ROOMS
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];out,job=a[0],a[1];job,_,only=job.partition(':');LIST=[n for n in ROOMS if not only or n in only.split(',')];PX=float(a[2]) if len(a)>2 else 180;N=int(a[3]) if len(a)>3 else 140
os.makedirs(out,exist_ok=True);S=bpy.context.scene;R=S.render;cy=S.cycles;c=S.camera
pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='OPTIX';pr.get_devices()
for q in pr.devices:q.use=q.type=='OPTIX'
cut=bpy.data.node_groups['Cutaway'].nodes;cut['strength'].outputs[0].default_value=0;room=cut['room'].outputs[0]
def open_room(n):
    room.default_value=1 if n else 0
    for q in range(4):
        b=ROOMS[n]['cut'][q] if n and q<len(ROOMS[n]['cut']) else (99,99,99,99)
        for k,v in zip(('x0','x1','z0','z1'),b):cut[f'{q+1} {k}'].outputs[0].default_value=v
W,H=c.data.ortho_scale,c.data.ortho_scale*2080/2560;R.resolution_x=round(W*PX/2)*2;R.resolution_y=round(H*PX/2)*2;R.resolution_percentage=100
# the part of the picture a room needs: its floor and a standing figure, with room to spare for the opening around him
def window(n,m=1.5):
    b=ROOMS[n]['area'];e=math.radians(40);t=(-.15,.35,0);u=[];v=[]
    for x in b[:2]:
        for z in b[2:]:
            for y in(ROOMS[n]['floor'],ROOMS[n]['floor']+1.9):X,Y,Z=x-t[0],y-t[1],z-t[2];u.append((X-Z)*.70711);v.append(Y*math.cos(e)-(X+Z)*.70711*math.sin(e))
    return max(0,(min(u)-m)/W+.5),min(1,(max(u)+m)/W+.5),max(0,(min(v)-m)/H+.5),min(1,(max(v)+m)/H+.5)
def frame(n):
    R.use_border=bool(n);R.use_crop_to_border=False
    if n:R.border_min_x,R.border_max_x,R.border_min_y,R.border_max_y=window(n)
def grab(img):
    n=np.empty(img.size[0]*img.size[1]*img.channels,np.float32);img.pixels.foreach_get(n);return n.reshape(img.size[1],img.size[0],img.channels)
def exr(path):
    s=R.image_settings;s.file_format='OPEN_EXR';s.color_mode='RGB';s.color_depth='32';R.filepath=path;bpy.ops.render.render(write_still=True);im=bpy.data.images.load(path,check_existing=False);im.colorspace_settings.name='Non-Color';v=grab(im);bpy.data.images.remove(im);return v
if job in('full','rooms'):
    cy.samples=N;R.use_persistent_data=True
    for n in LIST if job=='rooms' else [None]:open_room(n);frame(n);R.filepath=f"{out}/{n or 'full'}.png";bpy.ops.render.render(write_still=True);print('DONE',n or 'full',flush=True)
elif job=='alert':   # lamps down, one red alarm light under the ceiling of every room; the engine room and the wash room keep their own light, as in the 2D game
    KEEP=('引擎紅光','引擎側光','引擎底光','浴室頂光')
    for o in bpy.data.collections['燈光'].objects:
        n=o.name.split('.')[0]
        if n not in KEEP:o.data.energy*=.34 if o.data.type=='SUN' else .22
    RED=[(-11.4,-3.2,1.9,190),(-11.0,3.0,1.9,150),(-9.0,.0,1.9,90),(-6.9,-4.3,2.5,120),(-4.4,-3.0,2.5,70),(-6.4,4.3,2.5,150),(-8.2,2.2,2.4,70),(-3.6,-4.4,2.5,75),(.2,-4.3,2.5,95),(-1.6,-1.35,2.4,45),
         (-2.2,.0,2.6,70),(1.2,.0,2.6,70),(4.4,.0,2.6,70),(8.0,.0,2.6,75),(11.8,.0,2.6,75),(8.4,-4.4,2.5,95),(12.6,-4.4,2.5,95),(10.3,-1.4,2.5,60),(-.3,4.5,2.4,75),(2.8,4.5,2.4,75),(4.4,2.0,2.5,80),(7.4,4.4,2.6,110),(11.2,4.2,2.6,120),(13.2,2.2,2.6,90)]
    for i,(x,z,y,w) in enumerate(RED):
        l=bpy.data.lights.new('警戒紅燈','POINT');l.color=(1,.035,.018);l.energy=w*3.4;l.shadow_soft_size=.09;o=bpy.data.objects.new('警戒紅燈',l);S.collection.objects.link(o);o.location=(x,-z,y);o.visible_camera=False
    cy.samples=N;R.use_persistent_data=True
    for n in ([None]+LIST if not only else [None if q=='full' else q for q in only.split(',')]):open_room(n);frame(n);R.filepath=f"{out}/alert_{n or 'full'}.png";bpy.ops.render.render(write_still=True);print('DONE',n or 'full',flush=True)
elif job=='mask':
    bpy.data.objects['星空'].hide_render=True;bpy.data.objects['艙內薄霧'].hide_render=True;R.film_transparent=True;S.compositing_node_group=None;R.use_compositing=False;cy.samples=24;cy.use_denoising=False;cy.max_bounces=0;R.image_settings.color_mode='RGBA'
    for o in bpy.data.collections['燈光'].objects:o.hide_render=True
    for n in [None]+LIST:open_room(n);frame(n);R.filepath=f"{out}/mask_{n or 'full'}.png";bpy.ops.render.render(write_still=True);print('DONE',n or 'full',flush=True)
elif job=='depth':
    vl=S.view_layers[0];vl.use_pass_z=True;cy.samples=1;cy.use_denoising=False;cy.max_bounces=0;cy.pixel_filter_type='BOX';cy.filter_width=.01
    bpy.data.objects['艙內薄霧'].hide_render=True
    for m in bpy.data.materials:   # glass counts as solid, or its distance comes out as noise
        if m.use_nodes and any(k in m.name for k in('shower','window','liquid')):
            for q in m.node_tree.nodes:
                if q.type=='BSDF_PRINCIPLED':
                    for l in list(q.inputs['Alpha'].links):m.node_tree.links.remove(l)
                    q.inputs['Alpha'].default_value=1;print('SOLID',m.name)
    t=bpy.data.node_groups.new('深度','CompositorNodeTree');t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor');S.compositing_node_group=t
    rl=t.nodes.new('CompositorNodeRLayers');o=t.nodes.new('NodeGroupOutput');t.links.new(rl.outputs['Depth'],o.inputs[0])
    for n in [None]+LIST:
        open_room(n);frame(n);v=exr(f"{out}/depth.exr")[:,:,0];np.save(f"{out}/depth_{n or 'full'}.npy",v[::-1])
    json.dump({n:window(n) for n in ROOMS},open(f'{out}/windows.json','w'));print('DEPTH')
elif job=='lamps':
    L=[]
    for o in bpy.data.collections['燈光'].objects:
        l=o.data;q=o.matrix_world.to_quaternion();d=q@Vector((0,0,-1));p=o.matrix_world.translation;x=q@Vector((1,0,0));L.append(dict(n=o.name.split('.')[0],kind=l.type,p=[round(p.x,3),round(p.z,3),round(-p.y,3)],d=[round(d.x,4),round(d.z,4),round(-d.y,4)],c=[round(v,4) for v in l.color],w=l.energy))
        if l.type=='SPOT':L[-1].update(angle=l.spot_size/2,blend=l.spot_blend)
        if l.type=='AREA':L[-1].update(long=max(l.size,l.size_y if l.shape=='RECTANGLE' else l.size),alongx=abs(x.x)>.7 and l.size>=(l.size_y if l.shape=='RECTANGLE' else 0))
    json.dump(L,open(f'{out}/lamps.json','w'),ensure_ascii=False);print('LAMPS',len(L))
elif job=='probe':
    S.compositing_node_group=None;R.use_compositing=False;cy.samples=128;cy.use_denoising=False;R.resolution_x,R.resolution_y=64,32;p=c.copy();p.data=bpy.data.cameras.new('光源取樣');S.collection.objects.link(p);p.data.type='PANO';p.data.panorama_type='EQUIRECTANGULAR';S.camera=p;p.rotation_mode='XYZ';p.rotation_euler=(math.pi/2,0,0)
    R.use_persistent_data=True;P=json.load(open(f'{out}/probes.json'));res={}
    # picture row j, column i -> direction; blender camera looks along +y with +x to the right
    th=(np.arange(32)+.5)/32*math.pi;ph=((np.arange(64)+.5)/64-.5)*2*math.pi;TH,PH=np.meshgrid(th,ph,indexing='ij')
    bx,by,bz=np.sin(TH)*np.sin(PH),np.sin(TH)*np.cos(PH),np.cos(TH);x,y,z=bx,bz,-by   # to the page's axes: x, up, z
    dw=np.sin(TH)*(math.pi/32)*(2*math.pi/64);Y=np.stack([.282095*np.ones_like(x),.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)])
    for n,l in P.items():
        res[n]=[]
        for q in l:p.location=(q[0],-q[2],q[1]);v=exr(f'{out}/probe.exr')[::-1];res[n].append(dict(x=q[0],z=q[2],sh=np.einsum('kij,ijc,ij->kc',Y,np.minimum(v,40),dw).round(4).tolist()))
    json.dump(res,open(f'{out}/probe.json','w'));print('PROBE',sum(map(len,res.values())))
elif job=='tone':   # log2 input -11..7 on each axis, 32 steps, slices side by side
    n=32;g=2.**(np.arange(n)/(n-1)*18-11);b_,g_,r_=np.meshgrid(g,g,g,indexing='ij');v=np.stack([r_,g_,b_,np.ones_like(r_)],-1).transpose(1,0,2,3).reshape(n,n*n,4)
    im=bpy.data.images.new('tone',n*n,n,float_buffer=True);im.colorspace_settings.name='Linear Rec.709';im.pixels.foreach_set(v.astype(np.float32).ravel());s=R.image_settings;s.file_format='PNG';s.color_mode='RGB';s.color_depth='8';im.save_render(f'{out}/tone.png',scene=S);print('TONE',out)
# what the page needs to line its camera up with the pictures
q=c.matrix_world.to_quaternion() if job!='probe' else None
if job=='full':
    v=q@Vector((0,0,1));t=c.location-v*60;json.dump(dict(width=W,height=H,target=[t.x,t.z,-t.y],back=60),open(f'{out}/view.json','w'))

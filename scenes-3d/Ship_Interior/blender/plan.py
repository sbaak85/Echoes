# Heights seen from above, starting 1.95 m over the deck: what stands on every floor. blender -b ship.blend --python plan.py -- <out.npy>
import bpy,sys,os
import numpy as np
from mathutils import Matrix
out=sys.argv[sys.argv.index('--')+1];S=bpy.context.scene;R=S.render;cy=S.cycles;bpy.data.objects['艙內薄霧'].hide_render=True;bpy.data.objects['星空'].hide_render=True
c=bpy.data.objects.new('俯視',bpy.data.cameras.new('俯視'));S.collection.objects.link(c);c.data.type='ORTHO';c.data.ortho_scale=30;c.data.clip_start=.001;c.data.clip_end=20;c.location=(0,0,1.95);S.camera=c;R.resolution_x,R.resolution_y=1500,600;R.resolution_percentage=100;R.pixel_aspect_x=R.pixel_aspect_y=1
S.view_layers[0].use_pass_z=True;S.view_layers[0].pass_alpha_threshold=0;cy.samples=1;cy.use_denoising=False;cy.max_bounces=0;cy.pixel_filter_type='BOX';cy.filter_width=.01
t=bpy.data.node_groups.new('深度','CompositorNodeTree');t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor');S.compositing_node_group=t;rl=t.nodes.new('CompositorNodeRLayers');o=t.nodes.new('NodeGroupOutput');t.links.new(rl.outputs['Depth'],o.inputs[0])
s=R.image_settings;s.file_format='OPEN_EXR';s.color_mode='RGB';s.color_depth='32';R.filepath=out+'.exr';bpy.ops.render.render(write_still=True);im=bpy.data.images.load(out+'.exr');im.colorspace_settings.name='Non-Color';n=np.empty(im.size[0]*im.size[1]*im.channels,np.float32);im.pixels.foreach_get(n)
n=n.reshape(im.size[1],im.size[0],im.channels)[::-1,:,0];np.save(out,1.95-n);print('PLAN',n.shape)   # row 0 = plan z -6, column 0 = x -15, 2 cm cells

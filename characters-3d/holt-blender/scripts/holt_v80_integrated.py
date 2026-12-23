"""Blender 5.3: blender -b Holt-v79-collar.blend -P holt_v80_integrated.py -- <new.blend>"""
import bpy,sys,numpy as np
from pathlib import Path

dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists(),dest
view=bpy.context.view_layer
body=bpy.data.objects['Holt_mesh']
collar=bpy.data.objects['Holt_collar']
arm=body.parent
assert arm==collar.parent and body.matrix_world==collar.matrix_world
assert all(len(o.modifiers)==1 and o.modifiers[0].type=='ARMATURE' and
           o.modifiers[0].object==arm and not o.modifiers[0].use_deform_preserve_volume for o in (body,collar))
assert not collar.data.shape_keys
old_active=view.objects.active
selected=[o for o in bpy.context.selected_objects if o!=collar]
def read(data,prop,width):
    a=np.empty((len(data),width),dtype='f')
    data.foreach_get(prop,a.ravel())
    return a
def normals(obj):
    return read(obj.data.corner_normals,'vector',3)
def uv(obj):
    return read(obj.data.uv_layers['UVMap'].uv,'vector',2)
expected_normals=np.concatenate([normals(o) for o in (body,collar)])
expected_uv=np.concatenate([uv(o) for o in (body,collar)])
first=len(body.data.vertices)
n=len(collar.data.vertices)
slots=list(body.data.materials)+list(collar.data.materials)
keys=body.data.shape_keys
orig=read(collar.data.vertices,'co',3)
bpy.ops.object.select_all(action='DESELECT')
view.objects.active=body
body.select_set(True)
collar.select_set(True)
assert bpy.ops.object.join()=={'FINISHED'}
mesh=body.data
assert len(mesh.vertices)==first+n and list(mesh.materials)==slots
assert mesh.shape_keys==keys and len(keys.animation_data.drivers)==4
for key in keys.key_blocks:
    assert np.allclose(read(key.data,'co',3)[first:],orig,atol=1e-7)
assert np.array_equal(uv(body),expected_uv)
# Retain the original split normals on Holt and the smooth lining.
if not np.allclose(normals(body),expected_normals,atol=.0002):
    mesh.normals_split_custom_set(expected_normals)
    mesh.update()
print('normal error',abs(normals(body)-expected_normals).max())
assert np.max(abs(normals(body)-expected_normals))<.001
# Provide a non-deforming selection group for future tailoring.
body.vertex_groups.new(name='Collar_v79').add(list(range(first,first+n)),1.,'REPLACE')
bpy.ops.object.select_all(action='DESELECT')
for obj in selected:obj.select_set(True)
view.objects.active=old_active
view.update()
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,check_existing=False)


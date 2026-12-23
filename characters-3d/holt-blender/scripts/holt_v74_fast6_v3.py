"""Blender 5.3: run on Holt-v73-fast6-v2.blend with -- <newfile>.blend.
Use the evaluated thorax as input. Change only the Neck/Head channels in a new action.
"""
from pathlib import Path
import sys, math, bpy
from mathutils import Matrix, Vector, Euler

dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
assert dest.suffix=='.blend' and not dest.exists()
s=bpy.context.scene
arm=bpy.data.objects['Holt_mesh'].parent
a=arm.animation_data
P=arm.pose.bones
B=arm.data.bones
src=bpy.data.actions['Fast6_v2']
assert 'Fast6_v3' not in bpy.data.actions
assert tuple(src.curve_frame_range)==(1,22) and s.render.fps==24
a.action=src
bones=('Neck','Head')
assert all(P[n].rotation_mode=='QUATERNION' for n in bones)
assert P['Head'].parent==P['Neck'] and P['Neck'].parent==P['Chest']
N=42  # half-frame intervals, excluding the loop key

def sample(i):
    s.frame_set(1+i//2,subframe=.5*(i%2))

def pose_angles(n):
    return Vector((P[n].matrix @ B[n].matrix_local.inverted()).to_euler('XYZ'))

# Preserve the character's mean posture and source stride. Sample the driven
# chest (including the additive abdominal and ribcage controls) before editing.
angles={n:[] for n in ('Chest',*bones)}
loc={n:[] for n in bones}
heights=[]
for i in range(N):
    sample(i)
    for n in angles: angles[n].append(pose_angles(n))
    for n in bones: loc[n].append(P[n].location.copy())
    heights.append(P['Chest'].head.z)

def mean(values):
    return sum(values,Vector((0,0,0)))/N

baseline={n:mean(v) for n,v in angles.items()}
restloc={n:mean(v) for n,v in loc.items()}
swings=[r-baseline['Chest'] for r in angles['Chest']]

def follow(i,delay):
    # Fractional-frame, circular FIR with a light low pass on sharp changes.
    x=i-2*delay
    j=math.floor(x)
    def get(k):
        return .2*swings[(k-1)%N]+.6*swings[k%N]+.2*swings[(k+1)%N]
    return get(j).lerp(get(j+1),x-j)

# Local rotations are solved against the actual animated parent. Y follows the
# long axis of each bone: ease off the old stretch compensation there.
settings={
    'Neck':(.55, (.66,.64,.70), .38, .09),
    'Head':(1.25,(.40,.32,.32), .39, .10),
}
records=[]
update=bpy.context.view_layer.update
for i in range(N):
    sample(i)
    rec={}
    # Soft settling after load, derived from vertical velocity, in metres/frame.
    vz=heights[(i+1)%N]-heights[(i-1)%N]
    for n in bones:
        delay,gain,stretch,lag=settings[n]
        b=P[n]
        delta=follow(i,delay)
        angle=baseline[n]+Vector([v*k for v,k in zip(delta,gain)])
        rot=Euler(angle,'XYZ').to_matrix()@B[n].matrix_local.to_3x3()
        b.matrix=Matrix.Translation(b.head)@rot.to_4x4()
        offset=loc[n][i]-restloc[n]
        b.location=restloc[n]+Vector((.53*offset.x,stretch*offset.y-lag*vz,.48*offset.z))
        update()
        q=b.rotation_quaternion.copy()
        if records and q.dot(records[-1][n][1])<0:
            q.negate()
        rec[n]=(b.location.copy(),q)
    records.append(rec)
records.append(records[0])
act=src.copy()
act.name='Fast6_v3'
act.use_fake_user=True
a.action=act
bag=act.layers[0].strips[0].channelbag(a.action_slot)
changed=0
for f in bag.fcurves:
    n=f.data_path.split('"')[1]
    if n not in bones:continue
    channel=('location','rotation_quaternion').index(f.data_path.rsplit('.',1)[1])
    assert len(f.keyframe_points)==N+1
    assert any(m.type=='CYCLES' for m in f.modifiers)
    for i,k in enumerate(f.keyframe_points):
        assert abs(k.co.x-(1+i*.5))<1e-5
        k.co.y=records[i][n][channel][f.array_index]
    f.update()
    changed+=1
assert changed==14
s.frame_start=1
s.frame_end=21
s.frame_set(4)
print('Active:',act.name,'updated channels:',changed)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),check_existing=False,relative_remap=True)


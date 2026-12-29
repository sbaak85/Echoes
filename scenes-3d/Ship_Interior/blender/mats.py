# Materials. Every painted or metal surface shares one layered recipe:
# base coat, tone per part, grime in creases, dust streaks, chipped bright edges, smudged gloss.
import bpy,os,math
EL=math.radians(40)   # camera elevation
HERE=os.path.dirname(os.path.abspath(__file__));TEX=os.path.join(HERE,'textures')
def hexc(h):
    h=h.lstrip('#');f=lambda c:c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2],16)/255) for i in(0,2,4))+(1,)
class G:
    def __init__(s,t):s.t=t;s.n=t.nodes;s.l=t.links
    def node(s,k,**p):
        n=s.n.new(k)
        for a,b in p.items():setattr(n,a,b)
        return n
    def set(s,sock,v):
        if hasattr(v,'is_output') or hasattr(v,'node'):s.l.new(v,sock)
        else:sock.default_value=v
    def math(s,op,a,b=0,c=0,clamp=False):
        n=s.node('ShaderNodeMath',operation=op,use_clamp=clamp);s.set(n.inputs[0],a);s.set(n.inputs[1],b)
        if op in('MULTIPLY_ADD','SMOOTH_MIN','COMPARE'):s.set(n.inputs[2],c)
        return n.outputs[0]
    def rng(s,v,a,b,c=0,d=1,smooth=False):
        n=s.node('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR');[s.set(n.inputs[i],x) for i,x in enumerate((v,a,b,c,d))];return n.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        n=s.node('ShaderNodeMix',data_type='RGBA',blend_type=mode);ip={i.identifier:i for i in n.inputs};s.set(ip['Factor_Float'],f);s.set(ip['A_Color'],a);s.set(ip['B_Color'],b);return next(o for o in n.outputs if o.identifier=='Result_Color')
    def noise(s,v,scale,detail=4,rough=.55,dist=0):
        n=s.node('ShaderNodeTexNoise');s.set(n.inputs['Vector'],v);n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;n.inputs['Distortion'].default_value=dist;return n.outputs[0]
    def scale(s,v,x):
        n=s.node('ShaderNodeVectorMath',operation='MULTIPLY');s.l.new(v,n.inputs[0]);n.inputs[1].default_value=x;return n.outputs[0]
    def pos(s):return s.node('ShaderNodeNewGeometry').outputs['Position']
CUT=None
def cutgroup():
    """Fades whatever stands between the camera and the figure. The empty 'Reveal' is turned like the camera:
    x/y are screen offsets from the figure, z points at the viewer. Only camera rays see the opening, so light and shadow stay."""
    global CUT
    t=bpy.data.node_groups.new('Cutaway','ShaderNodeTree');t.interface.new_socket('Shader',in_out='INPUT',socket_type='NodeSocketShader');t.interface.new_socket('Shader',in_out='OUTPUT',socket_type='NodeSocketShader')
    g=G(t);i=g.node('NodeGroupInput');o=g.node('NodeGroupOutput');co=g.node('ShaderNodeTexCoord');co.object=bpy.data.objects['Reveal'];co.name='reveal';sp=g.node('ShaderNodeSeparateXYZ');g.l.new(co.outputs['Object'],sp.inputs[0])
    val=lambda n,v:(lambda q:(setattr(q,'name',n),setattr(q,'label',n),setattr(q.outputs[0],'default_value',v),q.outputs[0])[3])(g.node('ShaderNodeValue'))
    rx,ry=val('half width',1.2),val('half height',1.65);d=g.math('SQRT',g.math('ADD',g.math('POWER',g.math('DIVIDE',sp.outputs[0],rx),2),g.math('POWER',g.math('DIVIDE',sp.outputs[1],ry),2)))
    # soft rim: fully open up to 45 % of the radius, closed at 100 %
    hole=g.rng(d,val('soft from',.45),1,1,0,True);near=g.math('SUBTRACT',g.math('MULTIPLY',sp.outputs[2],math.cos(EL)),g.math('MULTIPLY',sp.outputs[1],math.sin(EL)))   # level distance towards the viewer
    wz=g.node('ShaderNodeSeparateXYZ');g.l.new(g.pos(),wz.inputs[0]);front=g.math('MULTIPLY',g.rng(near,.16,.34,0,1,True),g.rng(wz.outputs[2],.05,.20,0,1,True))   # the foot of the wall stays, so its line can still be read
    cam=g.node('ShaderNodeLightPath').outputs['Is Camera Ray']
    # game layers: with 'room' at 1, everything standing inside boxes 1-4 (plan x and z ranges) is removed for the camera
    zz=g.math('MULTIPLY',wz.outputs[1],-1);wide=None
    for q in range(1,5):
        b=None
        for n,src,op in(('x0',wz.outputs[0],'GREATER_THAN'),('x1',wz.outputs[0],'LESS_THAN'),('z0',zz,'GREATER_THAN'),('z1',zz,'LESS_THAN')):t_=g.math(op,src,val(f'{q} {n}',99));b=t_ if b is None else g.math('MULTIPLY',b,t_)
        wide=b if wide is None else g.math('MAXIMUM',wide,b)
    wide=g.math('MULTIPLY',g.math('MULTIPLY',wide,g.rng(wz.outputs[2],.05,.20,0,1,True)),val('room',0))
    f=g.math('MULTIPLY',g.math('MAXIMUM',g.math('MULTIPLY',g.math('MULTIPLY',hole,front),val('strength',0)),wide),cam)
    m=g.node('ShaderNodeMixShader');g.l.new(f,m.inputs[0]);g.l.new(i.outputs[0],m.inputs[1]);g.l.new(g.node('ShaderNodeBsdfTransparent').outputs[0],m.inputs[2]);g.l.new(m.outputs[0],o.inputs[0]);CUT=t
def finish(g,shader,wall,times=1):
    out=g.node('ShaderNodeOutputMaterial')
    for _ in range(times if wall else 0):n=g.node('ShaderNodeGroup');n.node_tree=CUT;g.l.new(shader,n.inputs[0]);shader=n.outputs[0]
    g.l.new(shader,out.inputs['Surface'])
def new(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.node_tree.nodes.clear();return m,G(m.node_tree)
def coat(name,color,metal=0.,rough=.5,wear=.5,grime=.6,under='#8b9299',bump=.12,tone=.16,wall=False,tread=0,ribs=0,streak=.35,fabric=0,cl=0,glossy=.18):
    m,g=new(name);p=g.pos();b=g.node('ShaderNodeBsdfPrincipled');base=hexc(color);rn=g.node('ShaderNodeAttribute',attribute_name='rnd').outputs['Fac']
    big=g.noise(p,1.1,5);fine=g.noise(p,26,6,.65);dust=g.noise(g.scale(p,(7,7,.55)),2.2,5,.6)
    k=g.math('ADD',g.rng(rn,0,1,1-tone,1+tone),g.rng(big,.3,.7,-tone*.9,tone*.9));col=g.mix(1,base,k,'MULTIPLY')
    # Mix() wants a colour: a plain value is broadcast to grey
    ao=g.node('ShaderNodeAmbientOcclusion',samples=5);ao.inputs['Distance'].default_value=.22;occ=g.rng(ao.outputs['AO'],.25,.95,1,0)
    dirt=g.math('MULTIPLY',g.math('ADD',occ,g.math('MULTIPLY',g.rng(dust,.52,.78),streak)),grime,clamp=True);dirt=g.math('MULTIPLY',dirt,g.rng(fine,.3,.62,.55,1),clamp=True)
    rg=g.math('ADD',g.rng(fine,.25,.75,rough-.09,rough+.09),g.rng(g.noise(p,3.3,3,.7,1.2),.42,.7,-glossy,glossy*.6),clamp=True);met=metal;hgt=fine
    if wear:
        bv=g.node('ShaderNodeBevel',samples=4);bv.inputs['Radius'].default_value=.016;dt=g.node('ShaderNodeVectorMath',operation='DOT_PRODUCT');g.l.new(bv.outputs[0],dt.inputs[0]);g.l.new(g.node('ShaderNodeNewGeometry').outputs['Normal'],dt.inputs[1])
        e=g.rng(dt.outputs['Value'],.997,.90);chip=g.rng(g.noise(p,15,7,.72),.62-.17*wear,.70-.12*wear);w=g.math('MULTIPLY',e,chip,clamp=True)
        spots=g.rng(g.noise(p,9,8,.8),.735-.03*wear,.77-.03*wear);w=g.math('MAXIMUM',w,g.math('MULTIPLY',spots,.30*wear))
        col=g.mix(w,col,hexc(under));met=g.rng(w,0,1,metal,.95);rg=g.math('ADD',rg,g.math('MULTIPLY',w,-.12))
    col=g.mix(dirt,col,hexc('#0c0a09'));rg=g.math('ADD',rg,g.math('MULTIPLY',dirt,.28),clamp=True)
    if tread:
        wv=g.node('ShaderNodeTexWave',wave_type='BANDS',bands_direction='DIAGONAL');g.l.new(p,wv.inputs[0]);wv.inputs['Scale'].default_value=9;hgt=g.math('ADD',g.math('MULTIPLY',g.rng(wv.outputs[1],.55,.8),tread),fine)
    if ribs:
        wv=g.node('ShaderNodeTexWave',wave_type='BANDS',bands_direction='X');g.l.new(p,wv.inputs[0]);wv.inputs['Scale'].default_value=ribs;hgt=g.math('ADD',g.math('MULTIPLY',g.rng(wv.outputs[1],.35,.75),2.2),fine)
    if fabric:
        a=g.node('ShaderNodeTexWave',bands_direction='X');c=g.node('ShaderNodeTexWave',bands_direction='Y');[(g.l.new(p,w_.inputs[0]),setattr(w_.inputs['Scale'],'default_value',fabric)) for w_ in(a,c)];hgt=g.math('ADD',g.math('MULTIPLY',g.math('ADD',a.outputs[1],c.outputs[1]),.35),g.math('MULTIPLY',g.noise(p,5,3),2.4));b.inputs['Sheen Weight'].default_value=.35
    bp=g.node('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.01;g.l.new(hgt,bp.inputs['Height']);g.l.new(bp.outputs[0],b.inputs['Normal'])
    g.set(b.inputs['Base Color'],col);g.set(b.inputs['Metallic'],met);g.set(b.inputs['Roughness'],rg);b.inputs['Coat Weight'].default_value=cl;b.inputs['Coat Roughness'].default_value=.12;finish(g,b.outputs[0],wall);return m
def emit(name,color,power,wall=False):
    m,g=new(name);e=g.node('ShaderNodeEmission');e.inputs[0].default_value=hexc(color);e.inputs[1].default_value=power;finish(g,e.outputs[0],wall,4);return m   # bright lamps need a firmer fade
def screen(name,file,power=3.2,wall=False):
    m,g=new(name);t=g.node('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(TEX,file),check_existing=True);t.interpolation='Cubic';b=g.node('ShaderNodeBsdfPrincipled');b.inputs['Base Color'].default_value=(.004,.006,.008,1);b.inputs['Roughness'].default_value=.16;g.l.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=power;finish(g,b.outputs[0],wall);return m
def decal(name,file,wall=False,worn=.5):
    m,g=new(name);t=g.node('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(TEX,file),check_existing=True);b=g.node('ShaderNodeBsdfPrincipled');b.inputs['Roughness'].default_value=.6;g.l.new(t.outputs[0],b.inputs['Base Color']);a=g.math('MULTIPLY',t.outputs[1],g.rng(g.noise(g.pos(),13,7,.75),.36,.47,1-worn,.9));g.l.new(a,b.inputs['Alpha']);finish(g,b.outputs[0],wall);return m
def photo(name,file):
    m,g=new(name);t=g.node('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(TEX,file),check_existing=True);b=g.node('ShaderNodeBsdfPrincipled');b.inputs['Roughness'].default_value=.45;g.l.new(t.outputs[0],b.inputs['Base Color']);finish(g,b.outputs[0],False);return m
def glass(name,color,rough=.04,alpha=.22,wall=False,metal=0):
    m,g=new(name);b=g.node('ShaderNodeBsdfPrincipled');b.inputs['Base Color'].default_value=hexc(color);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    fr=g.node('ShaderNodeLayerWeight');fr.inputs[0].default_value=.35;g.l.new(g.rng(fr.outputs['Facing'],0,1,alpha,min(1,alpha+.6)),b.inputs['Alpha']);finish(g,b.outputs[0],wall);return m
def viewport(name,wall):   # bridge windows: the picture outside, drawn square to the game camera so it runs on from pane to pane
    m,g=new(name);p=g.pos();dot=lambda v:(lambda n:(g.l.new(p,n.inputs[0]),setattr(n.inputs[1],'default_value',v),n.outputs['Value'])[2])(g.node('ShaderNodeVectorMath',operation='DOT_PRODUCT'));s=math.sin(EL)*.70711
    cb=g.node('ShaderNodeCombineXYZ');g.l.new(g.rng(dot((.70711,.70711,0)),-12.4,-7.2),cb.inputs[0]);g.l.new(g.rng(dot((-s,s,math.cos(EL))),5.6,9.8),cb.inputs[1])
    t=g.node('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.join(TEX,'view.png'),check_existing=True);g.l.new(cb.outputs[0],t.inputs[0])
    b=g.node('ShaderNodeBsdfPrincipled');b.inputs['Base Color'].default_value=(.004,.010,.016,1);b.inputs['Roughness'].default_value=.05;g.l.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=1.7;finish(g,b.outputs[0],wall);return m
# name: (colour, metal, rough, wear, grime, extra)
PAINT={
 'slate':('#39434c',.25,.40,.7,.55,dict(tone=.2)),'inkpad':('#1a2026',.3,.42,.4,.4,{}),
 'hull':('#c0c4c6',.05,.46,.95,.62,dict(under='#c4a27c',tone=.13)),'wall':('#7b868e',.08,.44,.8,.72,dict(tone=.2)),'wall2':('#4b555e',.12,.42,.8,.7,dict(tone=.2)),
 'dark':('#20272e',.35,.38,.55,.5,dict(tone=.2)),'navy':('#0e1620',.25,.32,.5,.45,dict(tone=.15)),'floor':('#4a535c',.45,.30,.55,.8,dict(tone=.3,glossy=.22,bump=.09)),'floor2':('#3a434b',.5,.34,.6,.8,dict(tone=.25,tread=2.6,bump=.4)),
 'deckblue':('#2a4056',.6,.24,.5,.65,dict(tone=.28,glossy=.2)),'grate':('#4a5258',.85,.36,.7,.7,{}),'bolt':('#8f9498',.95,.32,.3,.6,{}),'trim':('#9fa6ab',.55,.34,.8,.55,dict(under='#d9d6cf')),
 'steel':('#5d676f',.72,.36,.7,.65,{}),'panel':('#6f7980',.35,.42,.8,.65,{}),'black':('#0b0e11',.25,.42,.35,.35,{}),'red':('#8a1f16',.1,.40,.85,.6,{}),'olive':('#4a5338',.1,.52,.9,.65,{}),'cream':('#b3ac97',.03,.42,.35,.55,dict(tone=.08)),
 'copper':('#a8582a',.92,.30,.35,.6,dict(under='#e2a878')),'yellow':('#c8890f',.05,.42,.9,.6,{}),'orange':('#c2540f',.05,.42,.8,.6,{}),'brushed':('#a9b2b8',.95,.24,.3,.4,{}),'gun':('#2b3036',.85,.30,.8,.5,dict(under='#aeb4b9')),
 'reactor':('#3e454c',.92,.24,.7,.55,dict(under='#c9cfd4',tone=.1,glossy=.14)),'chrome':('#c6ccd0',1,.12,.0,.3,{}),
 'rubber':('#0c0d0f',0,.75,0,.3,{}),'tyre':('#0e0f10',0,.82,0,.5,dict(bump=.3)),'seat':('#23323f',0,.62,0,.45,dict(fabric=90,bump=.25)),'leather':('#9a3a16',0,.36,0,.5,dict(tone=.1,bump=.3,glossy=.12,cl=.12)),'leatherD':('#5d2210',0,.45,0,.55,{}),
 'welt':('#c56a3a',0,.5,0,.3,{}),'blanket':('#3f6a63',0,.95,0,.35,dict(fabric=70,bump=.6)),'blanket2':('#6b3b34',0,.95,0,.35,dict(fabric=70,bump=.6)),'mattress':('#b9b7ac',0,.92,0,.4,dict(fabric=60,bump=.5)),'pillow':('#d8d3c6',0,.9,0,.25,dict(fabric=80,bump=.4)),
 'ceramic':('#dfe3e1',0,.13,0,.35,dict(tone=.03,cl=.5,glossy=.05)),'tile':('#7f9ea2',.0,.17,0,.55,dict(tone=.14,cl=.3,glossy=.08)),'counter':('#c9c2b2',0,.2,.25,.4,dict(tone=.05,cl=.4,under='#7a7468')),'wood':('#7a4a26',0,.45,.4,.4,dict(under='#c99a63')),
 'mat':('#1d4f63',0,.7,0,.3,{}),'paper':('#dcd6c6',0,.8,0,.2,{}),'leaf':('#2f6b2a',0,.5,0,.2,{}),'tank':('#8c989e',.8,.26,.6,.55,dict(under='#d6dadd')),'card':('#8d6b45',0,.85,.2,.5,{}),'towel':('#c86a3c',0,.95,0,.2,dict(fabric=70,bump=.6)),'white':('#d5d8d8',.02,.4,.6,.5,{}),
}
EMIT={'cyan':('#38c8ff',6),'cyanSoft':('#4fcfff',4),'amber':('#ff9e38',7),'warm':('#ffac58',8),'white':('#dcefff',9),'redGlow':('#ff1e08',9),'coreHot':('#ff4a14',13),'green':('#5dff9a',6),'blueUnder':('#1c9cff',6),'amberUnder':('#ff8a28',22),'led':('#ffcf7a',8),'thrust':('#7fc6ff',22)}
ALIAS={'glow_white':'white'}
_c={}
def get(name,group=''):
    wall=group not in('甲板','船殼外側','標示');k=(name,wall)
    if k in _c:return _c[k]
    n=name+('_cut' if wall else '')
    if name.startswith('L_'):e=EMIT[name[2:]];m=emit(n,*e,wall)
    elif name.startswith('scr_'):m=screen(n,name+'.png',{'scr_HOLO':6,'scr_CARGO':4,'scr_WALL':2.8}.get(name,3.6),wall)
    elif name.startswith('dec_'):m=decal(n,name+'.png',wall)
    elif name.startswith('photo_'):m=photo(n,name+'.png')
    elif name=='viewport':m=viewport(n,wall)
    elif name=='window':m=glass(n,'#0a1c28',.05,.72,wall)
    elif name=='shower':m=glass(n,'#8fd3de',.05,.10,wall)
    elif name=='mirror':m=glass(n,'#c4d4da',.04,1,wall,1)
    elif name=='liquid':m=glass(n,'#38c7e8',.03,.5,wall)
    else:c,me,ro,we,gr,ex=PAINT[name];m=coat(n,c,me,ro,we,gr,wall=wall,**ex)
    _c[k]=m;return m

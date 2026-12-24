"""Packed UV paintings for Echo. U is the curved cross-section, V follows the stalk."""
import bpy, numpy as np
from pathlib import Path

def painted_maps(folder):
    rng=np.random.default_rng(7126)
    def field(h,w):
        a=rng.normal(size=(h,w)).astype('f')
        def axis(m,n):
            t=np.linspace(0,m-1.0001,n,dtype='f')
            i=t.astype(int); f=t-i
            return i,(f*f*(3-2*f)).astype('f')
        i,k=axis(h,H);j,l=axis(w,W)
        b=a[:,j]*(1-l)+a[:,j+1]*l
        return b[i,:]*(1-k[:,None])+b[i+1,:]*k[:,None]
    def put(label,values):
        file=folder/(label+'.png')
        if file.exists():
            im=bpy.data.images.load(str(file))
        else:
            im=bpy.data.images.new(label,width=W,height=H,alpha=False)
            im.colorspace_settings.name='Non-Color'
            arr=np.ones((H,W,4),'f')
            for i in range(3): arr[:,:,i]=np.clip(values[i],0,1)
            im.pixels.foreach_set(arr.ravel()); im.filepath_raw=str(file)
            im.file_format='PNG';im.save()
        im.colorspace_settings.name='Non-Color' if 'Relief' in label else 'sRGB'
        im.pack()
        return im
    result={}
    for kind in ('Silk','Aureole','Stem'):
        H,W=(1536,1024) if kind=='Aureole' else (1024,768)
        if (folder/(kind+'.png')).exists() and (folder/(kind+'Relief.png')).exists():
            result[kind]=(put(kind,None),put(kind+'Relief',None))
            continue
        x,t=np.meshgrid(np.linspace(-1,1,W,dtype='f'),np.linspace(0,1,H,dtype='f'))
        edge=abs(x)
        def ramp(y,a,b):
            v=np.clip((y-a)/(b-a),0,1)
            return v*v*(3-2*v)
        def bell(v): return np.exp(-v*v)
        lobes=field(15,9)
        grain=field(200,123)
        fibres=field(59,340)
        silk=field(26,103)
        broad=field(7,4)
        speck=rng.normal(size=t.shape).astype('f')
        shift=.008*lobes+.003*silk+.0025*grain
        # Irregular vaulted cells and tapered barbs.
        f=x+.036*np.sin(9*t+3*x)+shift
        A=14*t-3.1*f+.097*lobes
        B=15*t+3.7*f+.095*broad
        net=bell(np.sin(np.pi*A)/.135)+bell(np.sin(np.pi*B)/.13)
        stipple=ramp(field(150,92)+.36*grain,1.08,2.17)
        bract=np.zeros_like(t)
        glint=bract.copy(); thread=bract.copy()
        fan=kind=='Aureole'
        for j,u in enumerate(np.linspace(-.90,.90,11 if fan else 7)):
            axis=u*(1.0+.055*np.sin(5*t-1))+ .064*np.sin(10*t+u*2)+.013*np.cos(j+9*t)
            a=x-axis
            if not fan:a+=shift*.6
            width=(.0036 if fan else .0082)*(.65+.7*np.sin(t*3.14))
            thread+=bell(a/width)+.19*bell(a/(width*3.6))
            bract+=.22*bell(a/.042)
            if fan:
                for b in range(3):
                    pos=rng.uniform(.25,.80)
                    w=rng.uniform(.010,.024) if b!=1 else .028
                    dist=(a/w)**2+((t-pos)*5.4/w)**2
                    glint+=np.exp(-dist)*.93+np.exp(-dist*.15)*.13+np.exp(-dist*.022)*.027
        border=bell((edge-.982)/.012)
        shade=.27*ramp(t,.05,.65)+.48*ramp(t,.42,.99)+.17*edge+.07*broad+.04*lobes
        shade=np.clip(shade+.085,0,1)
        cool=np.array([105,116,124] if kind!='Stem' else [163,142,119])
        warm=np.array([253,227,191])
        fleck=grain*5.9+fibres*5.8+silk*7.5+lobes*9.+speck*4.+net*11.5
        specks=stipple*(.3+.7*ramp(t,.1,.8))
        fade=ramp(t,.025,.25)*ramp(t,.96,.75)
        rim=ramp(edge,.87,1)
        if fan:
            light=fade*(.28*thread+glint*1.54+.017*bract)+.12*border
        else:
            light=.008*thread*fade
        lift=(.52*thread+.075*bract)*fade+.24*rim+.22*border
        if not fan: lift+=.16*bell(x/.025)
        rgb=[]
        for j in range(3):
            c=cool[j]*(1-shade)+warm[j]*shade+fleck
            c+=specks*[-42,-65,-74][j]
            c+=lift*([117,86,45][j] if not fan else [120,85,21][j])
            rgb.append(c/255)
        relief=.45+.13*thread+.085*border+.046*net+.03*grain+.035*silk+.018*speck+.045*fibres-.045*stipple
        result[kind]=(put(kind,rgb),put(kind+'Relief',[relief,light,.55+.035*grain+.045*silk]))
    return result

def material(name,tint,rough=.45,metal=0,paint=None,lum=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree; nodes=tree.nodes
    bs=nodes.get('Principled BSDF')
    def new(key,x,y):
        n=nodes.new('ShaderNode'+key); n.location=(x,y)
        return n
    def link(a,b):tree.links.new(a,b)
    def setval(k,val):bs.inputs[k].default_value=val
    m.diffuse_color=(*tint,1)
    setval('Base Color',(*tint,1));setval('Roughness',rough)
    setval('Metallic',metal)
    if paint:
        rgb=new('TexImage',-990,450);rgb.image=paint[0]
        mask=new('TexImage',-990,60);mask.image=paint[1]
        for im in (rgb,mask):im.extension='EXTEND'
        mix=new('MixRGB',-535,445);mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1.;mix.inputs[2].default_value=(*tint,1)
        link(rgb.outputs[0],mix.inputs[1]);link(mix.outputs[0],bs.inputs['Base Color'])
        split=new('SeparateColor',-645,30);link(mask.outputs[0],split.inputs[0])
        height=new('Bump',-245,15)
        height.inputs['Strength'].default_value=.30
        height.inputs['Distance'].default_value=.0018
        link(split.outputs[0],height.inputs['Height']);link(height.outputs[0],bs.inputs['Normal'])
        setval('Sheen Weight',.10);setval('Sheen Roughness',.42)
        setval('Subsurface Weight',.02)
        setval('Subsurface Scale',.004)
        if lum:
            strength=new('Math',-430,-235);strength.operation='MULTIPLY'
            strength.inputs[1].default_value=lum
            link(split.outputs[1],strength.inputs[0])
            hot=new('Math',-205,-347);hot.operation='POWER';hot.inputs[1].default_value=1.7
            link(strength.outputs[0],hot.inputs[0]);link(hot.outputs[0],bs.inputs['Emission Strength'])
            setval('Emission Color',(1,.43,.068,1))
        if lum>1:
            setval('Transmission Weight',.093)
            setval('Coat Weight',.105)
    if name.startswith('Onyx'):
        setval('Coat Weight',.60);setval('Coat Roughness',.078);setval('IOR',1.56)
    return m

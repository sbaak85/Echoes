# Turns plan.py's heights into the walking grid (walk.png: red = height, green = can be walked on). python walk.py <plan.npy> <assetsdir>
import sys,json
import numpy as np
from PIL import Image
sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from rooms import ROOMS
h=np.load(sys.argv[1]);C=.08;X0,X1,Z0,Z1=-14.4,14.16,-4.96,4.96;nx,nz=round((X1-X0)/C),round((Z1-Z0)/C)
p=h[round((Z0+6)*50):,round((X0+15)*50):][:nz*4,:nx*4].reshape(nz,4,nx,4).max((1,3));x=X0+(np.arange(nx)+.5)*C;z=Z0+(np.arange(nz)+.5)*C;X,Z=np.meshgrid(x,z)
box=lambda a,b,c,d:(X>a)&(X<b)&(Z>c)&(Z<d)
p[(p<-.03)&(X>-4.4)]=.02                     # between the bars of the corridor grating
ok=(p>-.03)&(p<.075)&(X>-10.4)               # decks and door sills
ok|=box(-4.1,-.95,1.3,4.8)&(p<.13)&(p>.05)    # washroom tiles
ok|=box(1.9,6.,-4.6,-1.6)&(p<.34)&(p>.0)      # the engine's plinth can be stepped on
ok|=(X<-9.3)&(X>-10.45)&(abs(Z)<.95)&(p<-.05) # steps down to the bridge well
ok|=(X<-10.2)&(p<-.42)&(p>-.5)                       # the well
floor=np.where((X<-10.3)|((X<-9.4)&(abs(Z)<.95)),-.455,.02)
far=~ok&(p>floor+.35);grow=far.copy()                # keep shoulders off tall things; the engine room is too tight for that
for dz in(-1,0,1):
    for dx in(-1,0,1):grow|=np.roll(np.roll(far,dz,0),dx,1)
ok&=~(grow&~box(.8,7.3,-4.7,-1.1))
ok&=X<13.15                                  # the hull would hide his legs further aft
# gaps narrower than a person are no way through
q=lambda a,f:f.reduce([np.roll(np.roll(a,-dz,0),-dx,1) for dz in range(4) for dx in range(4)])
r=lambda a,f:f.reduce([np.roll(np.roll(a,dz,0),dx,1) for dz in range(4) for dx in range(4)])
ok&=r(q(ok,np.logical_and),np.logical_or)
# keep only what can be reached from the corridor
seen=np.zeros_like(ok);todo=[(int((0-Z0)/C),int((1-X0)/C))]
while todo:
    j,i=todo.pop()
    if seen[j,i]:continue
    seen[j,i]=True
    for a,b in((j+1,i),(j-1,i),(j,i+1),(j,i-1)):
        if 0<=a<nz and 0<=b<nx and ok[a,b] and not seen[a,b] and abs(p[a,b]-p[j,i])<=.33:todo.append((a,b))
ok&=seen
v=np.where(ok,p,floor)
im=np.clip(np.round((v+1)*100),0,255).astype(np.uint8);im=np.stack([im,ok*np.uint8(255),im*0],-1);Image.fromarray(im).save(sys.argv[2]+'/walk.png');json.dump(dict(x=X0,z=Z0,cell=C,nx=nx,nz=nz),open(sys.argv[2]+'/walk.json','w'))
np.savez(sys.argv[1].replace('plan.npy','walk.npz'),ok=ok,v=v,x=x,z=z)
# where the light is measured: free spots about 1.1 m apart in each room
def free(a,b,r=.2):
    m=(X-a)**2+(Z-b)**2<r*r;return ok[m].all()
pts={}
for n,r in ROOMS.items():
    a,b,c,d=r['area'];l=[]
    for u in np.arange(a+.3,b,.3):
        for w in np.arange(c+.3,d,.3):
            if free(u,w) and all((u-q[0])**2+(w-q[2])**2>1.1**2 for q in l):l.append([round(float(u),2),round(float(v[np.argmin(abs(z-w)),np.argmin(abs(x-u))])+1.05,2),round(float(w),2)])
    pts[n]=l
json.dump(pts,open(sys.argv[1].replace('plan.npy','probes.json'),'w'));print({n:len(l) for n,l in pts.items()},sum(map(len,pts.values())))

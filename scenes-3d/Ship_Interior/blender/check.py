# Is a standing figure visible everywhere he can walk? python check.py <bakedir> <picture.png>
# green: free, yellow: legs hidden, red: chest or head hidden by something left in the room's picture
import sys,json,math
import numpy as np
from PIL import Image
b=sys.argv[1];d=np.load(b+'/walk.npz');ok,v,x,z=d['ok'],d['v'],d['x'],d['z'];V=json.load(open(b+'/view.json'));e=math.radians(40);c,s,q=math.cos(e),math.sin(e),math.sqrt(.5);t=V['target']
def room(a,w):
    if a<-8.33:return 'bridge'
    if a<-3.98:return 'command'
    if w<-.97:return 'galley' if a<.8 else 'core' if a<7.3 else 'shop'
    if w>1.53:return 'bath' if a<-.85 else 'quarters' if a<3.4 else 'cargo'
    return 'hall' if a<5.95 else 'aft'
D={};im=np.zeros((*ok.shape,3),np.uint8);bad={}
for j,i in zip(*np.nonzero(ok)):
    a,w,n=x[i],z[j],room(x[i],z[j])
    if n not in D:D[n]=np.load(f'{b}/depth_{n}.npy',mmap_mode='r')
    H,W=D[n].shape;hid=[]
    for h in(.25,.5,.8,1.1,1.4,1.7):
        for o in(-.12,.12):
            X,Y,Z=a+o*q-t[0],v[j,i]+h-t[1],w-o*q-t[2];px=int(((X-Z)*q/V['width']+.5)*W);py=int((.5-(Y*c-(X+Z)*q*s)/V['height'])*H);near=V['back']-D[n][py,px];hid.append(near>(X+Z)*q*c+Y*s+.22)
    k=2 if sum(hid[6:])>=2 else 1 if sum(hid)>=2 else 0;im[j,i]=((0,150,60),(210,190,0),(230,30,30))[k]
    if k==2:bad.setdefault(n,[]).append((round(float(a),2),round(float(w),2)))
Image.fromarray(im).resize((ok.shape[1]*4,ok.shape[0]*4),0).save(sys.argv[2])
for n,l in bad.items():l=np.array(l);print(n,len(l),'x',l[:,0].min(),l[:,0].max(),'z',l[:,1].min(),l[:,1].max())
print('cells',int(ok.sum()),'hidden',sum(map(len,bad.values())))

# Turns the bake.py output into the page's pictures. python pack.py <bakedir> <assetsdir>
import sys,json,math,os
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
Image.MAX_IMAGE_PIXELS=None;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from rooms import ROOMS
b,o=sys.argv[1:3];os.makedirs(o,exist_ok=True);J=lambda f:json.load(open(f'{b}/{f}.json',encoding='utf8'));v=J('view');win=J('windows');LO,HI=-16.,16.
def depth(n,box,step=3500):   # metres towards the viewer from the picture's middle, 16 bit in two channels
    z=np.clip((v['back']-np.load(f'{b}/depth_{n}.npy',mmap_mode='r')[box[1]:box[3],box[0]:box[2]].astype(np.float32)-LO)/(HI-LO),0,1);z=(np.round(z*step)*(65535//step)).astype(np.uint16)
    Image.fromarray(np.stack([z>>8,z&255,z*0],-1).astype(np.uint8)).save(f'{o}/depth-{n}.webp',lossless=True,quality=60,method=3)
F=Image.open(b+'/full.png').convert('RGB');w,h=F.size;rects={}
def job(n):
    if n=='full':F.save(o+'/ship.webp',quality=90,method=5);depth(n,(0,0,w,h));return
    a=win[n];m=3;box=(int(a[0]*w)+m,int((1-a[3])*h)+m,int(a[1]*w)-m,int((1-a[2])*h)-m)   # whole pixels, inside the rendered part
    im=Image.open(f'{b}/{n}.png').convert('RGB');assert im.size==(w,h);im.crop(box).save(f'{o}/room-{n}.webp',quality=90,method=5);depth(n,box);rects[n]=[box[0]/w,1-box[3]/h,box[2]/w,1-box[1]/h]   # left, bottom, right, top
with ThreadPoolExecutor(6) as p:list(p.map(job,['full',*ROOMS]))
Image.open(b+'/tone.png').convert('RGB').save(o+'/tone.png');step=3500
json.dump(dict(width=v['width'],height=v['height'],target=v['target'],depth=[LO,HI,step*(65535//step)/65535],rooms={n:dict(name=r['name'],rect=rects[n]) for n,r in ROOMS.items()},probe=J('probe'),lamps=J('lamps')),open(o+'/view.json','w',encoding='utf8'),ensure_ascii=False)
print(round(sum(os.path.getsize(o+'/'+f) for f in os.listdir(o))/1e6,1),'MB',{f:round(os.path.getsize(o+'/'+f)/1e6,2) for f in sorted(os.listdir(o))})

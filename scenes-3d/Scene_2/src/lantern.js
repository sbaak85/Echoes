const lantern=group('05 • Beacon and ropes')
function place(parent,g,m,x,y,z,name='Metalwork'){
 const o=mesh(g,m,parent,name);o.position.set(x,y,z);return o
}
function cable(parent,m,points,rad,n=23,sides=7){
 const curve=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
 return mesh(new T.TubeGeometry(curve,n,rad,sides,false),m,parent,'Filament')
}
const darkBrass=std(0x765034,{metalness:.64,roughness:.37}),patina=std(0x343031,{metalness:.63,roughness:.51}),gilt=std(0xe6a046,{metalness:.52,roughness:.31})
const wick=flat(0xfff3ae)
const lx=.221,lz=3.24
function turned(r0,r1,h,y,m,N=8){
 return place(lantern,new T.CylinderGeometry(r1,r0,h,N),m,lx,y,lz,'Lantern')
}
for(let [a,b,h,y,mat] of [[.211,.207,.125,.061,patina],[.188,.135,.12,.152,darkBrass],[.141,.162,.049,.22,gilt],[.16,.113,.092,.29,patina],[.113,.129,.405,.531,wick],[.16,.16,.034,.743,gilt],[.189,.041,.15,.831,darkBrass],[.037,.037,.092,.944,gilt],[.046,.002,.093,1.103,gilt]])turned(a,b,h,y,mat)
for(let j=0;j<6;j++){
 const a=j*tau/6
 place(lantern,new T.CylinderGeometry(.011,.008,.44,6),patina,lx+.129*cos(a),.525,lz+.129*sin(a))
}
place(lantern,new T.TorusGeometry(.052,.009,8,22),gilt,lx,1.022,lz).rotation.y=pi*.25
const light=lamp(lantern,lx,.555,lz,0xffab3c,10.9,4.76)
const aureole=glow(lx+.119,.522,lz+.119,2.44,0xff981f,.61)
glow(lx+.13,.54,lz+.13,.77,0xffda58,.84)
onFrame.push(t=>{
 light.intensity=11.4+sin(4*t)*.48+.18*cos(10*t)
 aureole.material.opacity=.57+.044*sin(4*t)
})
for(let [x,z] of [[-1.32,6.89],[1.18,6.78],[1.18,8.48]])for(const h of [-.26,-.49])cable(lantern,darkBrass,[[x,h,z],[x,h-.14,z+.82],[x,h,z+1.7]],.013)

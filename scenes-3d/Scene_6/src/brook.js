const drift=[]
function channel(x,z,w,d,y,turn,impact=false){
 const g=grid(68,74,(a,b)=>{
  let v=d*b,u=(a-.5)*w
  return [x+(turn?u:v),y+.013*(1-b),z+(turn?v:u),u,v]
 })
 water(g,`pos.y+=.017*(n(vec2(flow.x*6.,flow.y*3.-t*2.))-.5)+.006*sin(12.*flow.y-6.*t+flow.x*4.);`,`
 float end=${d.toFixed(3)},width=${(w*.5).toFixed(3)};
 vec2 q=flow;
 float dst=length(vec2(q.x,q.y-.56));
 float bank=width-abs(q.x);
 float hit=${impact?'exp(-1.48*dst)':'0.'};
 float crest=exp(-5.*abs(q.y-end));
 vec2 p=vec2(q.x,q.y-t*.84);
 float h=fbn(p*vec2(2.1,3.8)+vec2(.24,t*.47));
 float l=fbn(p*vec2(4.8,5.7)+vec2(h*2.,-t*.35));
 float rim=exp(-11.*bank);
 float foam=.27*rim+.71*crest+1.72*hit;
 float lines=1.-smoothstep(.002,.023+.04*foam,min(abs(h-.41+.095*l),abs(l-.52+.12*h)));
 float ripple=1.-smoothstep(.028,.32,abs(sin(21.*dst+5.1*h-5.*t)));
 vec3 col=mix(vec3(.001,.016,.069),vec3(.001,.163,.345),smoothstep(.24,.74,h*.74+l*.26));
 col+=vec3(.0,.14,.24)*lines*.49+vec3(.041,.32,.51)*smoothstep(.52,.81,l+.21*foam);
 col+=vec3(.245,.71,.99)*(lines*.71+.37*ripple+.23)*foam;
 col+=vec3(.52,.89,1.)*smoothstep(.59,.86,l+.42*foam)*(.29+.78*lines);
 col=mix(col,vec3(.001,.043,.191),smoothstep(2.,6.2,-pos.y)*.53);
 gl_FragColor=vec4(col,1.);
 `,false,impact?'Plunge pool':'Spring')
}
for(const [x,z,y,w,turn,d] of [[-13.02,-3.36,.092,.96,false,4.71],[-.54,4.88,.057,.855,true,1.26]]){
 const H=3.74+y,dx=turn?0:1,dz=turn?1:0
 channel(x-dx*d,z-dz*d,w,d+.046,y,turn)
 cascade(x-.034*dx,y+.004,z-.034*dz,w,H+.089,.566,turn)
 const u=x+dx*.552,v=z+dz*.552
 channel(x-.081*dx,z-.081*dz,turn?5.61:4.11,turn?5.99:3.18,-3.74,turn,true)
 cascade(x+(turn?0:3.064),-3.738,z+(turn?5.89:0),turn?5.61:4.11,6.27,.47,turn)
 spray(u,-3.728,v,w,635,1.1,turn)
 glow(u,-3.57,v,2.47,0x2ca6ff,.63)
 glow(x,y+.06,z,.95,0x51ceff,.33,.67)
 lamp(river,u,-3.43,v,0x14baff,4.45,3.02)
 lamp(river,x+.2,y+.24,z+.2,0x169cff,1.19,1.87)
 for(let j=0;j<17;j++){
  let X=u+r(-.53,.53),Z=v+r(-.49,.49),Y=r(-3.8,-3.27)
  drift.push([glow(X,Y,Z,r(.5,1.61),0x3c9dfa,.19,.91),X,Y,Z,r(0,9)])
 }
}
for(let j=0;j<64;j++){
 let x=r(-17,16),z=r(-15,15),y=r(-7.75,-3.2)
 if(inside(x,z))continue
 drift.push([glow(x,y,z,r(2.8,7.31),0x0b68db,.27,.75),x,y,z,r(0,7)])
}
const pointScale=[particles(sprays),particles(Array.from({length:115},()=>[r(3,12),r(.19,1.62),r(.35,8.6),0,0,0,r(),r(.09,.32),r(.011,.046)]),true)]

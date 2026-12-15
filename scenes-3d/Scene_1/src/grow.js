for(let [x,y,z,s,k] of foliage){
 const count=k===2?6:k===3?16:12,a=r(0,tau)
 for(let j=0;j<count;j++){
  let q=j/count,theta=a+2.39996*j,t=k
  if(k===0&&j%3===0)t=2
  if(k===3&&j%5===0)t=0
  let l=s*(1-q*.35)*r(.71,1.12)
  blade(t,x,y-.025*s,z,l,l*r(.36,.62),theta,.58+q*1.1,r(1.36,2.15),r(-.82,.82),k===1?1.22:k===2?1.47:k===3?1.15:1.47)
 }
 if(k===3)bloom(x,y,z,s)
}
for(let [x,y,z,s,dir] of trails){
 let pts=[],n=1+floor(s/.14),ph=r(0,tau)
 for(let i=0;i<=n;i++){
  let t=i/n,d=.088+.066*sin(t*pi),a=.054*sin(t*6+ph)
  let p=[x+(dir?a:d),y-s*t,z+(dir?d:a)]
  pts.push(p)
  if(i<n)blade(2,...p,r(.17,.31)*(1-.5*t),r(.11,.175)*(1-.47*t),dir?pi*.5+(-1)**i*1.18:(-1)**i*1.04,r(-.51,.52),1.4,r(-.5,.5),r(2.36,4.38),2)
 }
 cord(pts,.012,new C(0x587828))
}
for(let g of [...leaves,stems])g.flush(true,true)


function plantScene(){
 // leaves[4..5]: dried fern and dried ivy, drawn by the same blade().
 for(const [i,hue,name] of [[1,[.93,.76,.53],'Dry fern'],[2,[.8,.6,.49],'Dry ivy']])
  leaves.push(new Batch(commonShader(std(0xffffff,{map:withered(leafMaps[i],hue),vertexColors:true,alphaTest:.47,side:T.DoubleSide,roughness:.8})),jungle,name))
 seed=44127
 const plants=foliage,vines=trails,taken=(x,z)=>hypot(x-crash.x,z-crash.z)<crash.R*.8
 for(const c of cells){
  if(c.stair||c.bed||c.block&&r()<.6||taken(c.x,c.z)||c.k===0&&c.z<shoreline(c.x)+2)continue
  // Growth keeps to the edges and corners; the walk itself stays open.
  const L=c.k?life(c.t):1,edge=c.rim<=1?1:c.rim<=2?.7:c.k?.12:.42
  if(c.mid>.32)continue
  if(r()<(.022+.4*L*L)*edge){
   const dry=L<.7&&r()>L*1.4,s=r(.34,.92)*(.55+.6*L)
   plants.push([c.x+r(-.12,.12),c.h+.03,c.z+r(-.12,.12),s*(dry?1.05:1),dry?pick([4,4,5]):pick([0,1,1,2])])
  }
  if(r()<(.03+.42*L)*edge){plants.push([c.x+r(-.2,.2),c.h+.03,c.z+r(-.2,.2),r(.12,.3),L<.42&&r()<.75?pick([4,5]):2]);if(L>.4&&r()<.5)patch(c.x,c.h+.03,c.z,r(.08,.2))}
 }
 // Blue lilies light the green stretch and stop where it dries out.
 for(const [x,z,s] of [[-7.7,-14.6,.95],[9.6,-11.2,.9],[-7.5,-10.9,.7],[5.1,-2.6,.62],[-8,-7.9,.6],[-16.6,-7.4,.52]])plants.push([x,nearest(x,z).h+.03,z,s,3])
 // Palms lean over the water from the bank.
 const bark=new Batch(hazy(std(0xffffff,{map:soilMap,vertexColors:true}),{wood:true}),jungle,'Palm trunks')
 for(const [px,dz,h,bx,bz,s] of [[-7.4,1.9,3.6,-.5,-.6,1.02],[-6,3.6,2.8,.4,-.2,.86],[-7.9,6,3.1,-.4,.2,.94],[9.4,1.9,3.4,.5,-.6,1],[10.3,4.3,2.7,.3,.3,.84],[-4.6,1.5,2.3,.5,-.5,.74],[7.1,9.8,2.5,.3,.2,.8],[-10.4,3.6,3,-.3,.2,.92]]){
  const {x,z,h:y}=nearest(px,shoreline(px)+dz,c=>c.rim>1&&!c.block&&c.k===0)
  const n=9,rows=Math.ceil(h/.08),phase=r(0,6),base=new C(0xa07a56)
  for(let i=0;i<=rows;i++){
   const t=i/rows,rad=s*(i%2?.137:.12)*(1.05+.44*exp(-t*18)-.39*t)
   for(let k=0;k<=n;k++){
    const a=tau*k/n,v=bark.v([x+bx*pow(t,1.42)+rad*cos(a),y-.12+t*h,z+bz*pow(t,1.5)+rad*sin(a)],[k/n,t*3],base.clone().multiplyScalar((i%2?1.35:.75)*(.85+.25*sin(a*3+phase))))
    if(i&&k)bark.quad(v-n-2,v-1,v,v-n-1)
   }
  }
  for(let j=0;j<17;j++){const q=j/17,a=j*2.4+phase,l=s*(1.9-.85*q)*r(.85,1.12);blade(1,x+bx,y+h-.14,z+bz,l,l*r(.31,.46),a,.7+1.14*q,2.7-q*.66,r(-.39,.39),1.4+q*.8,.89)}
  plants.push([x,y,z,.62,0])
 }
 bark.flush()
 populateBank(plants,vines)
 for(const b of [...leaves,stems])b.flush(true,true)
}

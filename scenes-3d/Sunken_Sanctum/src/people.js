// 1.8 m scale figures on every walkway level. Toggle with H (hidden by default; ?people shows them).
{
 const mat=new T.MeshStandardMaterial({color:0xf2ead6,roughness:.6,emissive:0x3a3428,emissiveIntensity:.4})
 const body=new T.CapsuleGeometry(.24,1.05,4,10),head=new T.SphereGeometry(.15,14,10)
 for(const [x,y,z,label] of [
  [-17.6,-8,L2,'入口隧道口'],[-18.1,-6.8,L2,''],[-4,-9.9,L2,'高空飛橋'],[8,-14,L2,'升降塔連橋'],[-1,-18,L2,'北迴廊'],
  [2.2,5.4,L1,'基台'],[-7.3,.3,L1,'西拱渠橋'],[.3,-12,L1,'北拱渠橋'],[8.8,-2.5,L1,'東斷橋'],[-17.3,9,L1,'L1 平台'],
  [7.4*cos(1.3),7.4*sin(1.3),.6+.3*((1.3-30*pi/180)/(450*pi/180)*38),'螺旋梯'],
  [-4.6,8.4,.6,'塢台'],[15.5,-18.5,.8,'瀑後平台'],[10.3,-10,.6,'升降籠'],[-17,-15,L3,'觀星台'],[-18.6,-18.2,.6,'L0 登岸']
 ]){
  const g=new T.Group();g.name='Figure • '+(label||'pair')
  const b=new T.Mesh(body,mat);b.position.y=.24+.525;const h=new T.Mesh(head,mat);h.position.y=1.65
  b.castShadow=h.castShadow=true;g.add(b,h);g.position.copy(W(x,y,z));G.people.add(g)
 }
 G.people.visible=/people/.test(location.search)
}

// 1.8 m scale figures along the route. Toggle with H (?people shows them at start).
{
 const mat=new T.MeshStandardMaterial({color:0xf2ead6,roughness:.6,emissive:0x3a3428,emissiveIntensity:.4})
 const body=new T.CapsuleGeometry(.24,1.05,4,10),head=new T.SphereGeometry(.15,14,10)
 const ledge=y=>wallX(y,-1,ledgeZ(y)-.3)-1.2
 const spots=[
  [LADDER.x+.9,LADDER.yTop-2,'斷崖頂'],[LADDER.x+.2,LADDER.yBot+.8,'繩梯下'],
  [cx(-4)+.5,-4,'谷底'],[ledge(-1),-1,'西岩棚'],[cx(ARCH_Y)+.8,ARCH_Y+.4,'石拱下'],
  [cx(16)+.3,16,'隘口前'],[cx(22),22.5,'隘口'],[12,-4,'東崖頂'],
 ]
 for(const [x,y,label] of spots){
  const g=new T.Group();g.name='Figure • '+label
  const b=new T.Mesh(body,mat);b.position.y=.24+.525;const h=new T.Mesh(head,mat);h.position.y=1.65
  b.castShadow=h.castShadow=true;g.add(b,h);g.position.copy(W(x,y,H(x,y)));G.people.add(g)
 }
 G.people.visible=/people/.test(location.search)
}

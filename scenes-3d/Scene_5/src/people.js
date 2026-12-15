// 1.8 m scale figures along the route. Toggle with H (?people shows them at start).
{
 const mat=new T.MeshStandardMaterial({color:0xf2ead6,roughness:.6,emissive:0x3a3428,emissiveIntensity:.4})
 const body=new T.CapsuleGeometry(.24,1.05,4,10),head=new T.SphereGeometry(.15,14,10)
 const at=(s,u)=>{const [x,y]=ledgePoint(s,u);return [x,y]}
 const spots=[
  [...at(0,.2),'南缺口'],[...at(.25,0),'岩道'],[...at(PATH.gapS-.03,0),'崩落段前'],[...at(.78,0),'岩道下段'],
  [...at(1,0),'坑底'],[NEST.pos[0]-cos(NEST.a)*1.6,NEST.pos[1]-sin(NEST.a)*1.6,'巢穴口'],[0,18,'坑外平原'],
 ]
 for(const [x,y,label] of spots){
  const g=new T.Group();g.name='Figure • '+label
  const b=new T.Mesh(body,mat);b.position.y=.24+.525;const h=new T.Mesh(head,mat);h.position.y=1.65
  b.castShadow=h.castShadow=true;g.add(b,h);g.position.copy(W(x,y,H(x,y)));G.people.add(g)
 }
 G.people.visible=/people/.test(location.search)
}

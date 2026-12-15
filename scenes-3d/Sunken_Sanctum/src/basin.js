// Basin: lake bed, the two tall rear walls (north y=-20, west x=-20), their
// niches, the rock crest above and the dark rock mass behind.
const SPLIT=33
// lake bed and the rock it sits on
box(-26,-26,-10,46,46,FLOOR+10,{side:'rock',top:'floor',k:.62})
// silt mounds and fallen masonry on the bed
for(let i=0;i<46;i++){
 const x=r(-18,18),y=r(-18,18);if(hypot(x,y)<9.5)continue
 block(x,y,FLOOR-.2,r(.6,1.6),r(.5,1.2),r(.35,.9),{rot:r(0,tau),k:.7,jit:.2})
}
for(const [x,y,w,d] of [[-15,6,3,2],[12,-6,2.5,3],[13,10,3,2.2],[-12,-15.5,2,2],[4,15,2.6,1.8],[-6,-14,2,1.6]])
 block(x,y,FLOOR,w,d,r(3.2,4.4),{k:.72,jit:.12,rot:r(-.2,.2)})
for(const [x,y,a] of [[-4,14,.4],[15,2,1.2],[-16,-4,2.1],[6,-15,.2]]){
 const g=new T.CylinderGeometry(.5,.5,r(2.4,3.6),28);put(g,new T.Matrix4().makeRotationZ(pi/2).premultiply(new T.Matrix4().makeRotationY(a)).premultiply(new T.Matrix4().makeTranslation(x,FLOOR+.5,y)),{uv:'keep',us:3.1,vs:3,tint:stoneTone(.7)})
}

// ---- north wall (runs along x, y in [-23,-20])
const nHoles=[[16.9,19.3,2.2,.8],[-1.6,1.6,14.8,12],[-1.9,1.9,25,24]]
for(const [x,z,k] of [[-17,29,1],[7.6,28,1],[10,29.8,.9],[12.4,28,1],[14.6,30.2,.8],[-9.6,29,.9],[-17.6,26,.8]])nHoles.push([x-.6*k,x+.6*k,z+.6*k,z])
archWall({axis:'x',a:-23,b:20,w0:-23,w1:-20,z0:-10,z1:SPLIT,arches:nHoles,o:{k:.92}})
const nTop=[]
for(const [x,z,k] of [[-16,38,.8],[9,35.5,.8],[12,38,.7],[-2,39,.7],[2.4,40,.7],[-9,40,.7],[-13,35.5,.7],[15,36,.7]])nTop.push([x-.6*k,x+.6*k,z+.6*k,z])
archWall({axis:'x',a:-23,b:20,w0:-23,w1:-20,z0:SPLIT,z1:H,arches:nTop,o:{side:'rock',top:'moss',k:.8}})
// ---- west wall (runs along y, x in [-23,-20])
const wHoles=[[-9.4,-6.6,25.9,24]]
for(let y=-16.6;y<2;y+=2.4){if(abs(y+8)<2.6)continue;wHoles.push([y-.72,y+.72,25.5,24.3])}
for(const [y,z,k] of [[8,28,1],[11,30.2,1],[14,28,.9],[17,30,.8],[-15,31.2,.8],[-4,31.5,.7]])wHoles.push([y-.6*k,y+.6*k,z+.6*k,z])
archWall({axis:'y',a:-20,b:20,w0:-23,w1:-20,z0:-10,z1:SPLIT,arches:wHoles,o:{k:.9}})
const wTop=[]
for(const [y,z,k] of [[7.5,34.5,.8],[12.5,36.5,.7],[0,35,.7],[-16,38,.7],[4,39,.7],[16,35,.8]])wTop.push([y-.6*k,y+.6*k,z+.6*k,z])
archWall({axis:'y',a:-20,b:20,w0:-23,w1:-20,z0:SPLIT,z1:H,arches:wTop,o:{side:'rock',top:'moss',k:.8}})
// dark rock mass behind the walls closes every opening
box(-27,-27,-10,47,4,H+1.5,{side:'rock',top:'moss',k:.45})
box(-27,-23,-10,4,43,H+1.5,{side:'rock',top:'moss',k:.45})
// recess floors so openings read as deep chambers
box(-23,-23,-10,3,3,H,{side:'rock',k:.6})
// coursing bands: slim projecting string courses along both walls
for(const z of [L1-.6,L2-1.4,SPLIT-.4]){
 box(-20,-20,z,40,.28,.32,{k:1.06,top:'floor'})
 box(-20,-20,z,.28,40,.32,{k:1.06,top:'floor'})
}
// relief frieze band under the high gallery
frieze(0,-19.95,L2-2.3,40,1.1)
frieze(-19.95,0,L2-2.3,40,1.1,pi/2)
// rock crest and overhangs along the top
for(let x=-25;x<21;x+=r(1.8,3)){rock(x,-21.5+r(-1,1),H+r(.3,1.6),r(1.4,2.6));if(r()<.35)rock(x+r(-1,1),-19.6,H-r(.5,2.5),r(.8,1.5))}
for(let y=-22;y<21;y+=r(1.8,3)){rock(-21.5+r(-1,1),y,H+r(.3,1.6),r(1.4,2.6));if(r()<.35)rock(-19.6,y+r(-1,1),H-r(.5,2.5),r(.8,1.5))}
for(let i=0;i<22;i++)rock(r(-26,20),r(-26,-22.5),H+1.5+r(0,1.5),r(1.6,3.2),{flat:true})
for(let i=0;i<22;i++)rock(r(-26,-22.5),r(-22,20),H+1.5+r(0,1.5),r(1.6,3.2),{flat:true})
// rubble where the walls meet the water
for(let i=0;i<34;i++){const t=r();const [x,y]=t<.5?[r(-19,19),-19.4+r(0,.8)]:[-19.4+r(0,.8),r(-19,19)];rock(x,y,r(-.5,.1),r(.3,.75),{k:.75})}

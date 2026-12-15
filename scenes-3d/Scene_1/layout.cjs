// Scene_1 rebuild: per-cell height map from the redesign sheet (design/Scene_1-重建設計圖.html).
// Coordinates in the same world units as Moondew Meadow. One cell spans [x,x+1) x [z,z+1).
const cells=new Map(),key=(x,z)=>x+','+z
const set=(x,z,y,kind)=>cells.set(key(x,z),[x,z,y,kind])
const fill=(x0,x1,z0,z1,y,kind)=>{for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)set(x,z,y,kind)}
const H='heart',L='lawn',B='bank',W='watch',D='drift',G='gate'
// Tree terrace: root knoll 3.2 / 2.4, main 1.5, outer ledges 0.6 / -0.3 / -0.9
fill(-12,-5,-2,7,1.5,H);fill(-4,-4,-1,7,1.5,H)
fill(-13,-13,0,5,.6,H);set(-13,3,-.3,H);set(-14,2,-.9,H);set(-14,3,-.3,H);set(-13,-1,-.3,H)
fill(-11,-7,-3,-3,.6,H);set(-8,-3,-.3,H);set(-10,-4,-.9,H);set(-9,-4,-.3,H)
fill(-12,-9,8,8,.6,H);set(-11,8,-.3,H);set(-10,9,-.9,H);set(-12,9,-.9,H)
set(-12,-2,.6,H);set(-12,7,.6,H);set(-13,6,-.3,H)
fill(-5,-4,6,8,1.0,H)
fill(-11,-6,-1,5,2.4,H);set(-11,-1,1.5,H);set(-6,-1,1.5,H);set(-11,5,1.5,H);set(-6,5,1.5,H);set(-12,2,2.4,H);set(-8,6,2.4,H)
fill(-10,-7,0,4,3.2,H);set(-10,0,2.4,H);set(-7,4,2.4,H);set(-6,2,2.4,H)
// Lookout mesa: rear 4.6, main 3.45, side shelves 2.6 / 1.8
fill(-7,-2,-10,-6,3.45,W);fill(-7,-5,-10,-9,4.6,W);set(-6,-11,4.6,W);set(-5,-11,3.45,W)
set(-2,-10,2.6,W);set(-8,-9,2.6,W);set(-8,-8,2.6,W);set(-8,-7,1.8,W);set(-7,-6,2.6,W)
set(-1,-8,2.6,W);set(-1,-7,1.8,W);set(-6,-5,1.8,W);set(-7,-5,1.0,W);set(-2,-6,2.6,W);set(-9,-8,1.8,W)
// Lawn: main 0, north mound 0.8 / 1.6, basalt crag 2.4, sunken edges -0.9
fill(-3,2,-3,1,0,L);fill(-1,1,-4,-4,0,L);fill(-3,2,2,4,0,L);set(3,3,0,L);set(3,4,0,L)
fill(0,2,-3,-2,.8,L);set(1,-3,1.6,L);set(2,-3,1.6,L);set(2,-4,2.4,L);set(2,-1,.8,L);set(1,-4,.8,L)
set(-2,4,-.9,L);set(-3,4,-.9,L);set(-1,-5,-.9,L);set(0,-5,-.9,L);set(3,-2,-.9,L);set(3,-1,-.9,L);set(4,3,-.9,L);set(-2,-4,-.9,L)
// Pool bank -1.8 (basin x -2..0, z 6..9 is cut out by pool.js), rock step under the new fall
fill(-3,3,5,10,-1.8,B);fill(-2,1,11,11,-1.8,B);fill(-3,-3,6,9,-.25,B)
set(-2,12,-2.8,B);set(-1,12,-2.8,B);set(0,12,-2.8,B);set(4,9,-2.8,B);set(4,10,-2.8,B);set(-4,10,-2.8,B);set(3,11,-2.8,B);set(2,11,-2.8,B);set(-1,13,-3.6,B)
// Floating island: crag 4.0, crown 2.9, main 1.92, lip 0.9 / 0.2
fill(4,9,-9,-6,1.92,D);fill(5,8,-10,-10,1.92,D);fill(6,8,-5,-5,1.92,D);fill(10,10,-8,-7,1.92,D)
fill(7,9,-10,-8,2.9,D);set(8,-10,4.0,D);set(9,-9,4.0,D);set(9,-10,3.4,D);set(8,-11,2.9,D)
set(4,-5,.9,D);set(5,-5,.9,D);set(10,-6,.9,D);set(6,-4,.9,D);set(7,-4,.2,D);set(3,-7,.9,D);set(11,-7,.2,D);set(4,-6,.9,D)
cells.delete(key(4,-9))
// Bridge landing: main 0, hillock 0.8 / 1.7, crag 2.6, front ledge -0.9, track out of frame
fill(13,16,-4,3,0,G);set(12,3,0,G);fill(14,18,-5,-2,0,G);fill(15,16,4,4,0,G);fill(19,21,-3,-2,0,G)
fill(17,18,-5,-4,.8,G);set(18,-5,1.7,G);set(17,-6,1.7,G);set(16,-6,.8,G);set(18,-6,2.6,G);set(19,-5,1.7,G)
set(13,4,-.9,G);set(14,4,-.9,G);set(12,4,-.9,G);set(16,5,-.9,G);set(17,3,-.9,G);set(17,-1,-.9,G);set(12,-2,-.9,G);set(17,0,-.9,G);set(13,-5,-.9,G)

module.exports={
 pitch:.94,
 cells:[...cells.values()],
 // Foot of stair, direction up, run, width, foot level, rise, number of treads (unchanged from Codex)
 stairs:[[-1,2,-1,0,2,2,0,1.5,8],[-4,-1,0,-1,4,2,1.5,1.95,12],[2,8,0,-1,3,2,-1.8,1.8,10]],
 trails:[[-6,2.9,-4,2.9,.66,.74],[-4,3,-4,-1,.7,.93],[-4,-5,-4,-7,1,1.2],[-3,2,0,2,.96,1.34],[0,1.6,3,1.6,1.3,.9],[1.9,1.6,1.9,5,.81,.96],[2,8,2,9.7,.76,.58],[2,9.6,.7,9.6,.48,.42],[13,1.5,15.5,1.5,.9,1.15],[15.5,1.5,15.5,-3,1.12,1.06],[15.5,-3,19,-3,1.16,1.06],[15.5,-3,21.5,-3,1.16,1.06]],
 walls:[],towers:[]
}

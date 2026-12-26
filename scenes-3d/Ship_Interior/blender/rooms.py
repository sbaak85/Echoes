# The rooms of the walkable version, shared by bake.py, walk.py and pack.py. Plan numbers: x, z in metres.
# area: where the player can be (x0,x1,z0,z1)   floor: its height   cut: what stands between the viewer and the room (x0,x1,z0,z1), removed in the room's own picture
F=99.
ROOMS=dict(
 bridge =dict(name='駕駛艙',area=(-13.2,-8.3,-3.2,3.2),floor=-.455,cut=[(-8.95,-7.5,-F,F),(-F,-8.3,2.08,F)]),
 command=dict(name='戰情室',area=(-8.6,-3.98,-4.6,4.7),floor=.02,cut=[(-4.55,-3.2,-F,F),(-3.25,-1.6,.9,2.8),(-8.65,-4.2,4.55,F)]),
 hall   =dict(name='走廊',area=(-4.3,5.7,-1.0,1.55),floor=.02,cut=[(-F,F,.935,F),(5.66,F,-.97,F)]),
 aft    =dict(name='後段走廊',area=(5.9,13.8,-1.0,1.55),floor=.02,cut=[(5.6,F,.935,F),(13.6,F,-.97,F)]),
 galley =dict(name='廚房',area=(-4.1,.7,-4.6,-.95),floor=.02,cut=[(-4.6,2.05,-1.53,1.),(.5,2.05,-F,1.),(-.35,.55,-2.5,1.)]),
 core   =dict(name='曲速引擎室',area=(.9,7.2,-4.6,-.95),floor=.02,cut=[(.5,8.95,-1.53,1.),(6.98,8.95,-F,1.)]),
 shop   =dict(name='工作間',area=(7.4,13.9,-4.6,-.95),floor=.02,cut=[(7.,F,-1.53,1.),(13.6,F,-F,1.),(10.3,13.1,-3.2,-1.5)]),
 bath   =dict(name='盥洗室',area=(-4.1,-.9,1.5,4.8),floor=.11,cut=[(-1.13,.5,1.53,F),(-4.2,-2.5,3.0,F)]),
 quarters=dict(name='臥艙',area=(-.7,3.3,1.5,4.8),floor=.02,cut=[(1.84,3.72,1.53,F),(-.6,3.72,4.12,F)]),
 cargo  =dict(name='貨艙',area=(3.5,13.9,1.5,4.8),floor=.02,cut=[(3.3,F,3.8,F),(10.5,F,2.6,F),(11.87,F,1.56,F),(6.05,9.2,1.56,2.8)]))

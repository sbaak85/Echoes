// World-space cross sections projected back from the marked overhead view.
// x, back (towards the wall), front (grass side). Final pair feeds the falls.
const pondX=6.58,pondZ=3.79,pondY=-2.154,pondW=2.32,pondD=1.59
const bank=[
 [4.36,2.81,3.03],[4.45,2.64,3.28],[4.72,2.51,3.71],[4.8,2.54,4.16],
 [4.96,2.49,4.56],[5.36,2.58,4.87],[5.81,2.53,5.01],[6.17,2.41,5.14],
 [6.53,2.29,5.18],[6.94,2.28,4.93],[7.52,2.35,5.02],[7.91,2.86,4.92],
 [8.21,2.92,4.87],[8.54,2.87,4.54],[8.9,3.04,4.46]
]
const [lipX,outFar,outNear]=bank.at(-1)
// Each gap starts and ends on the pool's existing 32-segment edge.
const shoreSegments=32
// A broad central spill with two smaller unequal fans at the margins.
const rills=[[3,8,.68],[11,21,.89],[26,30,.56]].map(([first,last,reach])=>({
 first,last,reach,
 start:T.MathUtils.lerp(outFar,outNear,first/shoreSegments),
 end:T.MathUtils.lerp(outFar,outNear,last/shoreSegments)
}))
function banks(x){
 let j=1
 while(j<bank.length-1&&x>bank[j][0])j++
 const a=bank[j-1],b=bank[j],t=clamp((x-a[0])/(b[0]-a[0]))
 const grain=.044*sin(t*pi)*sin(x*19.7)
 return [a[1]+(b[1]-a[1])*t+grain,a[2]+(b[2]-a[2])*t-grain]
}
function inPool(x,z,pad=0){
 if(x<bank[0][0]-pad||x>lipX+pad)return false
 const [a,b]=banks(x)
 return z>a-pad&&z<b+pad
}
function shallow(u,v){
 const x=pondX+u*pondW,z=pondZ+v*pondD,[a,b]=banks(x)
 return 1-clamp(min(z-a,b-z,x-bank[0][0],1.22-.36*abs(u))*.87)
}

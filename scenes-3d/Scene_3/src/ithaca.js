const ship=prop('Ithaca','伊薩卡號',-1.58,-6.24)
const paint=[0xf1e8de,0xfffaf1,0xdadce3,0xe0e3ec,0xcbd1d9,0xe8dfd3].map(c=>hullMat(c,.49,.36,{side:T.DoubleSide}))
const glass=std(0x07122a,{roughness:.18,metalness:.25,envMapIntensity:.13,side:T.DoubleSide,transparent:true,opacity:.70,depthWrite:false})
glass.forceSinglePass=true
// Soft reflected clouds slide over the glazing as the camera changes.
glass.customProgramCacheKey=()=>'windshield'
glass.onBeforeCompile=s=>{
 s.uniforms.veil={value:scene.background}
 s.vertexShader='varying vec3 windLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwindLocal=position;')
 s.fragmentShader='uniform sampler2D veil;varying vec3 windLocal;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 ray=reflect(vec3(0.,0.,-1.),normal);
 vec2 R=ray.xy*.28+windLocal.xy*.34+vec2(.43,.21);
 float k=texture2D(veil,R).g;
 float sky=smoothstep(-.19,.92,windLocal.y);
 float slash=windLocal.x*.82-windLocal.y*.44+ray.y*.18;
 float streak=.84*exp(-24.*abs(slash+.021))+.28*exp(-83.*abs(slash-.053));
 float glint=pow(1.-abs(normal.z),3.);
 vec3 glaze=mix(vec3(.003,.005,.008),vec3(.006,.022,.054)+k*vec3(.17,.38,.61),sky);
 outgoingLight=glaze+min(vec3(.008,.009,.011),outgoingLight*.08)+streak*vec3(.88,.91,1.)*sky+.14*glint;
 diffuseColor.a=clamp(.51+.28*sky+.35*glint+streak,.51,.93);
 #include <opaque_fragment>`)
}
for(let m of paint){
 m.customProgramCacheKey=()=>'vitrified'
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 shellPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshellPos=position;')
  s.fragmentShader='varying vec3 shellPos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 p=shellPos;
   vec3 tin=texture2D(map,vMapUv*1.39).rgb;
   float d=distance(vec2(atan(p.x,p.y)*1.58,p.z),vec2(.626,-.93));
   float smoke=(1.-smoothstep(.22,1.22,d+tin.g*.43))*smoothstep(.32,1.08,p.y);
   smoke+=.82*(1.-smoothstep(.11,.6,abs(p.z+.13+.094*p.x)+.29*tin.g))*smoothstep(.77,1.21,p.x);
   smoke+=.64*(1.-smoothstep(.04,.52,abs(p.z+1.28)+.2*tin.g))*smoothstep(.46,1.14,p.y);
   vec2 seam=abs(fract(vec2(atan(p.x,p.y)*2.54648,p.z*1.253+.31))-.5);
   float wear=smoothstep(.451,.50,seam.x)*(.38+.62*smoothstep(.72,.89,tin.r));
   float foot=1.-smoothstep(-1.03,.61,p.y);
   float aft=1.-smoothstep(-3.73,.07,p.z);
   outgoingLight*=mix(vec3(1.58,1.42,1.34),vec3(.23,.37,.65),clamp(.81*foot+.87*aft,0.,1.));
   outgoingLight*=1.-.29*wear;
   outgoingLight*=mix(vec3(1.),vec3(.22,.155,.129),clamp(smoke,0.,1.));
   outgoingLight+=.035*vec3(.38,.61,1.)*smoothstep(.45,1.19,p.x);
   #include <opaque_fragment>`)
 }
}
const trim=hullMat(0xc7b099,.4,.67,{side:T.DoubleSide})
const burnt=hullMat(0x433e3a,.73,.49,{side:T.DoubleSide})
const centerY=1.136
{
 const g=group('E7 • Pressure hull',ship,0,centerY,0)
 // Longitudinal ribs stay underneath the segmented pressure shell.
 function zone(m,rad,theta,z,w,h,d,angle=0){
  let o=box(g,m,sin(theta)*rad,cos(theta)*rad,z,w,h,d)
  o.rotation.z=-theta+angle;return o
 }
 function shell(m,z0,z1,r0,r1,a0=-pi,a1=pi,cols=36,rows=1,name='Outer shell'){
  let p=[],uv=[],idx=[]
  for(let j=0;j<=rows;j++){
   const z=z0+(z1-z0)*j/rows,rad=r0+(r1-r0)*j/rows
   for(let i=0;i<=cols;i++){
    let a=a0+(a1-a0)*i/cols,k=j*(cols+1)+i
    p.push(sin(a)*rad,cos(a)*rad,z);uv.push((a+.31)*.62,z*.42)
    if(j&&i)idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
   }
  }
  return skin(g,m,p,uv,idx,name)
 }
 function shellBand(z,rad,w,m){
  cyl(g,m,0,0,z,rad,w,'z',48)
  for(let s of [-1,1])hoop(g,edgeMetal,0,0,z+w*s*.47,rad,.011)
 }
 // Split the pressure core and ribs at the access bay so the opening
 // actually reaches the deck. The rest of the cylinder is unchanged.
 const bayZ=1.375, bayR=1.265
 for(const [z0,z1] of [[-4.125,.61],[2.14,3.235]])
  cyl(g,black,0,0,(z0+z1)/2,1.112,z1-z0,'z',48)
 shell(charcoal,.61,2.14,1.112,1.112,pi*.75,pi*2.25,48)
 for(let i=0;i<22;i++){
  const a=tau*i/22
  const spans=a>.74&&a<2.41?[[-3.955,.61],[2.14,2.835]]:[[-3.955,2.835]]
  for(const [u,v] of spans)zone(i%3?iron:brass,1.122,a,(u+v)/2,.089,.065,v-u)
 }
 for(let j=0;j<21;j++){
  const z=j*.342-3.93
  if(z<.56||z>2.19)hoop(g,j%4?iron:brass,0,0,z,1.134,.041)
 }
 const rings=[[-4.1,-3.31,1.197],[-3.295,-2.44,1.232],[-2.1,-1.26,1.292],[-1.249,-.51,1.295],[-.498,.29,1.289],[.61,1.36,1.267],[1.37,2.14,1.264],[2.15,2.969,1.259]]
 for(let [row,[z0,z1,radius]] of rings.entries()){
  for(let j=-8;j<8;j++){
   let a=j*pi/8,b=a+pi/8
   const hatch=(row===5||row===6)&&j>=2&&j<=5,scar=(row===3||row===4)&&(j===1||j===0&&row===3)
   if(hatch)continue
   if(scar){
    for(let i=0;i<4;i++)zone(i===2?brass:iron,1.179,a+.053+i*.091,(z0+z1)/2,.049,.087,z1-z0)
    for(let i=0;i<2;i++)zone(i?edgeMetal:burnt,1.23,a+.196,z0+.2+i*.36,.467,.04,.038)
    continue
   }
   let mat=row<=1?paint[pick([2,3,4])]:pick(paint)
   let rad=radius+r(-.003,.005)
   shell(mat,z0,z1,rad,rad,a+.003,b-.003,4)
   if(abs(j)>4)continue
   for(let side of [1,-1]){
    let ang=side===1?b-.037:a+.037
    for(let s of [z0+.063,z1-.057]){
     zone(iron,rad+.003,ang,s,.025,.009,.023)
    }
   }
   if(r()<.43){
    let theta=a+.108
    zone(charcoal,rad+.004,theta,z1-.171,.091,.014,.18)
    zone(edgeMetal,rad+.012,theta,z1-.177,.066,.008,.151)
   }
   if(r()<.51){
    let angle=b-.124
    zone(r()<.7?rust:iron,rad+.005,angle,z0+.09,.104,.01,.025)
    for(let i=0;i<3;i++)zone(iron,rad+.005,angle+i*.042,z0+.132,.031,.009,.011)
   }
  }
 }
 for(let [z,k,w] of [[-4.09,1.24,.13],[-2.36,1.204,.126],[-2.16,1.32,.094],[.328,1.32,.07],[.54,1.276,.057],[2.99,1.276,.065]]){
  shellBand(z,k,w,k>1.26?paint[2]:iron)
  for(let i=0;i<22;i++)zone(i%6===1?gold:charcoal,k+.004,i*tau/22,z,.074,.018,.039)
 }
 for(let i=0;i<23;i++)zone(i%5===0?brass:iron,1.215,tau*i/23,.427,.081,.085,.152)
 for(let z of [-.9,2.47]){
  box(g,iron,0,1.304,z,.49,.096,.32,.026)
  box(g,paint[3],0,1.367,z,.433,.064,.269,.02)
  box(g,black,0,1.39,z+.128,.16,.04,.025)
 }
 for(let side of [-1,1]){
  tube(g,edgeMetal,[[side*.55,1.05,.85],[side*.55,1.22,1.09],[side*.55,1.22,1.84],[side*.55,1.073,2.32]],.016)
  for(let i=0;i<5;i++)zone(iron,1.244,side*1.252,-3.69+i*.084,.33,.044,.051)
 }
 // Hexagonal cockpit with independent inset glass and steel mullions
 const cockpit=group('Forward canopy',g)
 const sections=[
  [3.008,1.266,1.24,0,.77],[3.24,1.206,1.158,-.026,.72],
  [3.79,1.061,.884,-.106,.61],[4.428,.737,.491,-.193,.46],[4.501,.689,.457,-.206,.46]]
 const signed=(x,k)=>Math.sign(x)*pow(abs(x),k)
 function pt(v,i){
  let [z,w,h,y,k]=sections[v],a=i*tau/12
  return [w*signed(sin(a),k),y+h*signed(cos(a),k),z]
 }
 for(let row=0;row<4;row++)for(let j=-6;j<6;j++){
  const A=pt(row,j),B=pt(row,j+1),D=pt(row+1,j),E=pt(row+1,j+1)
  const m=row===0||row===3?paint[4]:j>=-3&&j<3?glass:j===3||j===-4?iron:charcoal
  const pane=skin(cockpit,m,[...A,...D,...E,...B],[0,1,0,0,1,0,1,1],[0,1,2,0,2,3],'Flight deck')
  if(m===glass)pane.castShadow=false
  rod(cockpit,row===3?trim:edgeMetal,A,B,.023)
  rod(cockpit,j===0?trim:iron,A,D,j%2?.017:.028)
  if(row===3)rod(cockpit,edgeMetal,D,E,.019)
 }
 for(let j=0;j<12;j++){
  skin(cockpit,iron,[0,-.208,4.505,...pt(4,j+1),...pt(4,j)],[.5,.5,0,0,1,0],[0,1,2],'Nose cap')
 }
 // The seats, instrument combing and wiring are seen through the canopy at grazing angles.
 box(cockpit,black,0,-.21,3.769,1.58,.168,1.052,.055)
 const pilotLamp=flat(0xe88b36),dial=flat(0x5ac2df)
 for(let side of [-1,1]){
  const x=.353*side
  box(cockpit,charcoal,x,.136,3.466,.399,.51,.116,.052).rotation.x=-.137
  box(cockpit,iron,x,.408,3.407,.241,.163,.133,.038)
  box(cockpit,burnt,x,.018,3.638,.335,.106,.285,.035)
  for(let s of [-1,1])rod(cockpit,brass,[x+.114*s,.32,3.55],[x+.138*s,.06,3.63],.015)
  box(cockpit,iron,x,-.007,4.054,.631,.226,.189,.027)
  box(cockpit,black,x,.109,4.035,.589,.058,.206,.018)
  box(cockpit,dial,x,.14,4.019,.102,.006,.061)
  for(let j=0;j<5;j++)box(cockpit,j===2?dial:pilotLamp,x+.091*side+j*.034*side,.141,4.027,.011,.008,.019)
  rod(cockpit,trim,[x,-.06,3.81],[x,.132,3.879],.018)
  rod(cockpit,black,[x-.092,.126,3.882],[x+.092,.126,3.882],.021)
  for(let j=0;j<3;j++)rod(cockpit,brass,[.862*side,-.105,3.54+j*.131],[.889*side,.133,3.54+j*.131],.011)
  for(let row of [1,2])for(let j=0;j<4;j++){
   const t=.11+j*.254,a=vec(...pt(row,side*2)).lerp(vec(...pt(row+1,side*2)),t)
   ball(cockpit,trim,a.x+side*.009,a.y+.014,a.z,.011)
  }
 }
 box(g,charcoal,0,-.169,4.52,1.06,.38,.041,.02)
 for(let x of [-.37,.37])box(g,amber,x,-.11,4.55,.11,.023,.016)
 // Landing struts and hinge pins pick up reflected light from the soil.
 for(let side of [-1,1])for(let z of [2.78,-2.5]){
  box(g,iron,side*1.037,-1.004,z,.43,.119,.501,.042)
  box(g,brass,side*1.037,-.971,z,.405,.106,.478,.03)
  box(g,iron,side*1.039,-.931,z,.376,.095,.43,.043)
  cyl(g,trim,side*1.086,-.835,z,.08,.297,'x')
  for(let s of [-1,1])box(g,edgeMetal,side*1.081,-.785,z+.125*s,.195,.129,.068,.015)
 }
 // The skin, gasket and stowed plug share the same curved aperture.
 const bay=group('Ithaca • side access',g,0,0,bayZ)
 const cy=.084, halfH=.695, halfW=.486, corner=.172
 const shellX=(y,r=bayR)=>sqrt(r*r-y*y)
 const point=(y,z,r)=>[shellX(y,r),y,z]
 // Corners are in the YZ plane. Add samples on the long sides so that
 // both the opening and the open panel follow the fuselage at every height.
 function contour(offset=0,radius=bayR,outer=false){
  const h=outer?bayR/Math.SQRT2:halfH+offset,w=outer?.765:halfW+offset
  const y0=outer?0:cy,rad=outer?0:corner+offset,loop=[]
  for(let j=0;j<4;j++){
   const sy=j<2?1:-1,sz=j===0||j===3?1:-1
   const y=y0+sy*(h-rad),z=sz*(w-rad)
   for(let k=0;k<=8;k++){
    const a=(j+k/8)*pi/2
    loop.push(point(y+rad*sin(a),z+rad*cos(a),radius))
   }
   if(j%2)for(let k=1;k<22;k++)loop.push(point(y0+sy*(h-rad)*(1-k/11),sz*w,radius))
  }
  return loop
 }
 const liner=hullMat(0x384150,.56,.51,{side:T.DoubleSide})
 const rubber=hullMat(0x12161b,.82,.12,{side:T.DoubleSide})
 const alloy=hullMat(0xa9b4c0,.38,.66,{side:T.DoubleSide})
 function loft(parent,mat,a,b,label,closed=true){
  const p=[],uv=[],idx=[]
  for(let j=0;j<a.length+Number(closed);j++){
   for(const v of [a[j%a.length],b[j%b.length]]){
    p.push(...v);uv.push((Math.atan2(v[0],v[1])+.31)*.62,(v[2]+bayZ)*.42)
   }
   const i=2*j
   if(j)idx.push(i-2,i-1,i,i,i-1,i+1)
  }
  return skin(parent,mat,p,uv,idx,label)
 }
 const opening=contour(), lip=contour(0,bayR-.035)
 loft(bay,paint[1],contour(0,bayR,true),contour(.024),'Curved pressure skin')
 loft(bay,trim,contour(.024),opening,'Worn edge')
 loft(bay,rubber,opening,lip,'Pressure seal')
 loft(bay,alloy,lip,contour(-.018,1.174),'Cut edge')
 loft(bay,liner,contour(-.018,1.174),opening.map(([x,y,z])=>[.42,y,z]),'Entry lining')
 for(const [x,y,z] of contour(.057).filter((_,i)=>i%4===0))
  ball(bay,iron,x,y,z,.009)
 // A short recessed aisle, floor cleats, equipment bins and an amber courtesy light.
 box(bay,charcoal,.395,.08,0,.055,1.43,1.04)
 box(bay,black,.804,-.635,0,.816,.085,.891)
 for(let j=0;j<9;j++)box(bay,edgeMetal,.49+j*.075,-.587,0,.039,.013,.734,.004)
 for(const s of [-1,1]){
  box(bay,iron,.534,.118,s*.399,.224,1.15,.172,.036)
  for(let i=0;i<4;i++)box(bay,black,.651,-.28+i*.24,s*.399,.014,.188,.111,.005)
  box(bay,amber,.91,.28,s*.454,.023,.58,.025,.006)
  rod(bay,trim,[1.088,-.31,s*.427],[1.088,.364,s*.427],.018)
  for(const y of [-.31,.364])rod(bay,iron,[1.088,y,s*.427],[1.088,y,s*.48],.015)
 }
 box(bay,amber,.79,.725,0,.16,.026,.432,.01)
 for(let i=0;i<5;i++)box(bay,iron,.437,.142,i*.096-.192,.018,.73,.058,.005)
 lamp(bay,1.14,.035,.035,0xff902e,3.4,3.5)
 aura(bay,1.24,-.18,0,1.25,0xff8f36,.50,1.12)

 // Two offset hinge arms carry a single curved leaf clear of the hull.
 const pinX=1.298,pinZ=-.525
 const hinge=group('Swing hinges',bay,pinX,0,pinZ)
 hinge.rotation.y=2.13
 const panel=group('Open fuselage panel',hinge,-pinX,0,-pinZ)
 const cover=contour(-.012),back=contour(-.012,1.193)
 loft(panel,alloy,cover,back,'Folded panel edge')
 function curvedFace(mat,radius,offset,label){
  // Connect the left and right halves by scanlines, preserving the crown.
  const rows=contour(offset,radius).filter(p=>p[2]>0).sort((a,b)=>a[1]-b[1])
  loft(panel,mat,rows.map(([x,y,z])=>[x,y,-z]),
       rows,label,false)
 }
 curvedFace(paint[0],bayR,-.012,'Enamel skin')
 curvedFace(alloy,1.193,-.012,'Inner face')
 curvedFace(liner,1.187,-.067,'Recessed liner')
 loft(panel,rubber,contour(-.028,1.19),contour(-.052,1.187),'Door seal')
 for(const y of [-.332,.408]){
  const x=shellX(y)
  box(bay,iron,(x+pinX)/2,y,pinZ-.028,pinX-x+.046,.092,.119,.011)
  cyl(bay,brass,pinX,y,pinZ,.038,.148)
  for(const a of [-1,1])cyl(bay,edgeMetal,pinX,y+a*.058,pinZ,.042,.022)
  rod(panel,iron,[pinX,y,pinZ],[x-.055,y,-.381],.043)
 }
 // Oval observation port, recessed pull and safety release on the cabin side.
 const port=group('Observation port',panel,shellX(.382,1.184),.382,0)
 port.rotation.z=.328
 for(const [x,c,w,h] of [[0,black,.17,.214],[-.013,trim,.149,.191],[-.028,bluePlate,.119,.164],[-.04,glass,.116,.16]])
  ball(port,c,x,0,0,.026,h,w)
 for(const y of [-.36,-.24,.048]){
  const x=shellX(y,1.163)
  box(panel,iron,x,y,0,.041,.038,.729,.008).rotation.z=Math.asin(y/1.163)
 }
 box(panel,black,1.162,-.078,.086,.035,.135,.362,.016)
 cyl(panel,trim,1.129,-.078,.18,.05,.043,'x')
 box(panel,rust,1.105,-.062,.072,.031,.044,.246,.013).rotation.x=.15
 for(const s of [-1,1])for(let k=0;k<5;k++){
  const y=-.391+.237*k
  cyl(panel,edgeMetal,shellX(y,1.176),y,s*.37,.012,.021,'x',8)
 }
 
 // A portable open-tread stair. Its legs rest on the ground independently
 // of the sill, but stay parented to the ship for placement and scaling.
 const ladder=group('Portable boarding steps',ship,0,0,bayZ)
 const deck=centerY+cy-halfH+.018, run=.226, rise=deck/5, start=1.463
 box(bay,iron,1.185,deck-centerY-.034,0,.239,.06,.792,.012)
 box(ladder,iron,1.319,deck-.032,0,.076,.062,.817,.009)
 for(let i=0;i<=4;i++){
  const x=start+run*i,y=deck-rise*i
  box(ladder,iron,x,y-.022,0,run-.012,.044,.878,.009)
  for(let j=0;j<5;j++)box(ladder,charcoal,x-.074+.034*j,y+.002,0,.014,.005,.786)
  box(ladder,edgeMetal,x+.094,y-.003,0,.025,.012,.869,.004)
  for(const s of [-1,1]){
   box(ladder,gold,x+.094,y+.004,s*.37,.026,.006,.091)
   cyl(ladder,trim,x,y-.04,s*.455,.019,.037,'z',8)
  }
 }
 for(const s of [-1,1]){
  const z=s*.446
  const beam=box(ladder,iron,1.92,.265,z,1.228,.075,.042,.009)
  beam.rotation.z=-Math.atan2(rise,run)
  for(const [x,y] of [[1.427,.492],[2.338,.083]]){
   box(ladder,black,x,.022,z,.173,.044,.098,.011)
   rod(ladder,edgeMetal,[x,.04,z],[x,y,z],.023)
   cyl(ladder,brass,x,.066,z,.034,.047)
   shade(ship,x,bayZ+z,.273,.157,.8)
  }
  rod(ladder,trim,[1.427,.058,z],[1.961,.252,z],.014)
  rod(ladder,iron,[1.427,.475,z],[1.911,.054,z],.016)
  rod(ladder,iron,[1.418,.055,z],[2.359,.055,z],.019)
 }
 for(const y of [.11,.417])rod(ladder,iron,[1.427,y,-.446],[1.427,y,.446],.018)
 // A removable handrail on the far stringer leaves the near side open.
 tube(ladder,trim,[[1.476,.49,-.446],[1.476,1.02,-.446],[1.524,1.08,-.446],[1.648,1.04,-.446],[2.187,.773,-.446],[2.265,.696,-.446],[2.265,.108,-.446]],.018,36)
 rod(ladder,charcoal,[1.65,1.04,-.446],[2.187,.773,-.446],.024)
 // Aft nozzle, collar, manoeuvring vanes and exposed plumbing
 cyl(g,iron,0,0,-4.396,1.05,.59,'z',40)
 for(let j=0;j<4;j++)shellBand(-4.24-j*.142,1.05-j*.029,.055,charcoal)
 cyl(g,black,0,0,-4.71,.82,.12,'z',36)
 hoop(g,brass,0,0,-4.746,.739,.053)
 for(let side of [-1,1])for(let k of [-1,1]){
  let f=group('Stabiliser',g,0,0,-3.85);f.rotation.z=side*(k<0?2.26:.84)
  box(f,iron,0,1.52,0,.206,1.41,.88,.05)
  box(f,paint[4],0,1.89,-.08,.222,.695,.872,.035)
  box(f,brass,0,2.21,-.087,.225,.048,.87)
  for(let i=0;i<3;i++)box(f,charcoal,.066,1.46,-.25+i*.16,.125,.27,.052)
  for(let s of [-1,1]){
   box(f,iron,s*.115,1.91,-.087,.009,.534,.718)
   box(f,paint[4],s*.121,1.932,-.087,.008,.47,.698)
   box(f,brass,s*.131,2.112,-.087,.009,.048,.697)
   for(let b of [-1,1]){
    box(f,edgeMetal,s*.128,1.9,-.084+b*.371,.018,.582,.023)
    for(let j=0;j<3;j++)cyl(f,charcoal,s*.132,1.737+j*.143,-.087+b*.301,.016,.014,'x',8)
   }
   box(f,brass,s*.13,1.546,.092,.028,.131,.31,.009)
  }
  cyl(f,iron,0,1.37,.021,.127,.923,'z',16)
  cyl(f,brass,0,1.37,.493,.092,.038,'z',12)
  cyl(f,black,0,1.37,.517,.066,.014,'z',12)
 }
 for(let s of [-1,1]){
  tube(g,iron,[[.31*s,1,-4.655],[.34*s,1.287,-4.1],[.34*s,1.271,-3.45],[.34*s,1.129,-3.22]],.05)
  for(let z of [-2.68,2.6]){
   rod(g,iron,[s*.691,-.55,z],[s*1.07,-1.057,z+.18],.108)
   box(g,black,s*1.04,-1.05,z+.18,.52,.176,.584,.032)
  }
 }
 // Fleet marking follows the cylinder, not a camera-facing label
 let decal=ct(384,144,(ctx,w,h)=>{
  ctx.fillStyle='#273347';ctx.textAlign='center';ctx.font='bold 90px Arial';ctx.fillText('E7',w/2,88)
  ctx.font='bold 25px monospace';ctx.fillText('I T H A C A',w/2,126)
 })
 const tag=flat(0xffffff,{map:decal,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})
 let badge=shell(tag,2.164,2.907,1.271,1.271,.464,.752,8,1,'E7 • ITHACA')
 const uv=badge.geometry.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,i<9?1:0,1-(i%9)/8)
 badge.castShadow=false
 // Fine ablative banding, riveted access panels and crushed edge on the starboard deck.
 for(let a of [-.83,.84,1.701]){
  for(let [u,v,h] of [[-2.09,.241,1.298],[2.157,2.917,1.275]]){
   zone(iron,h,a,(u+v)/2,.032,.012,v-u)
   zone(brass,h+.001,a+.033,(u+v)/2,.017,.016,v-u)
  }
 }
 for(let side of [1,-1])for(let i=0;i<9;i++){
  let x=side*(.192+i*.066)
  let z=-1.095-.12*sin(i*1.4)
  if(side===1&&i<6)zone(i%2?brass:burnt,1.325,.17+i*.077,z,.054,.072,.129).rotation.x=r(-.55,.53)
 }
 for(let i=0;i<7;i++)zone(iron,1.31,1.27,-1.97+i*.074,.242,.035,.042)
 // Sunken keel, blast-scorched plates and loose cables.
 for(let k=0;k<4;k++)shade(ship,0,-3.05+k*2.08,4.24,5.05,.74)
 shade(ship,.04,3.56,3.13,3.37,.68)
 shade(ship,2.1,1.37,2.42,1.49,.79)
 for(let z of [2.8,-2.5])for(let s of [-1,1])shade(ship,1.02*s,z,1.28,1.29,.91)
 for(let j=0;j<12;j++){
  let a=.24+j*.032,z=-1.29+j*.081
  let piece=zone(j%3?burnt:paint[4],1.3,.745+sin(j*2)*.037,z,.123,.052,.094)
  piece.rotation.x=.34*sin(j*.7);piece.rotation.z-=.33*cos(j*1.44)
 }
 for(let k=0;k<3;k++)tube(g,k===2?brass:black,[[.39+k*.091,1.125,-1.4],[.367+k*.095,1.25,-1.24],[.48+k*.05,1.115,-.85],[.49+k*.071,1.14,-.43],[.66,1.077,-.26]],.017)
 // Torn skins around the impact cavity, each curled off the intact panel.
 {
  const before=seed;seed=92516
  for(let [a,dir,z0,z1] of [[.786,-1,-1.237,.276],[0,1,-1.248,-.51],[.39,1,-.49,.26]]){
   let n=Math.round((z1-z0)*10),p=[],uv=[],idx=[]
   for(let i=0;i<=n;i++){
    let z=z0+(z1-z0)*i/n,k=r(.023,.115),h=r(-.024,.079)
    for(let [j,arc,dr] of [[0,0,0],[1,.018,.019],[2,k,h]]){
     let angle=a+dir*arc,rad=1.294+dr
     p.push(sin(angle)*rad,cos(angle)*rad,z+(j===2?r(-.092,.094):0))
     uv.push(z,.41+j*.19);const b=i*3+j
     if(i&&j)idx.push(b-4,b-1,b,b-4,b,b-3)
    }
   }
   skin(g,burnt,p,uv,idx,'Charred skin')
   for(let i=0;i<n;i++){
    let A=p.slice(9*i+6,9*i+9),B=p.slice(9*i+15,9*i+18)
    rod(g,i%3?trim:brass,A,B,.006,.003,5)
   }
  }
  seed=before
 }
 for(let j=0;j<4;j++){
  let z=-2.44+j*.125
  zone(brass,1.257,1.06,z,.086,.058,.062)
 }
 for(let k=0;k<3;k++)tube(g,k===1?brass:black,[[.76,.91,-2.74],[1.08,.93,-2.47-k*.066],[1.17,.872,-1.97-k*.069],[1.12,.693,-1.43-k*.096]],.028)
 for(let side of [-1,1]){
  let s=side
  tube(g,trim,[[s*.49,-.326,4.53],[s*.657,-.189,4.51],[s*.94,-.11,4.14],[s*1.067,-.033,3.76],[s*1.21,-.004,3.28]],.029)
  for(let j=0;j<7;j++)box(g,j===2?amber:charcoal,s*(.537+.06*j),-.28,4.436-j*.132,.037,.066,.052)
 }
 for(let j=-4;j<=4;j++)box(g,iron,j*.08,-.146,4.548,.028,.218,.021)
 for(let a of [-1.17,.18,1.18])for(let z of [-3.88,-2.79,.07,2.3]){
  zone(brass,z<-2?1.247:1.302,a,z,.018,.02,.226)
  zone(iron,z<-2?1.24:1.308,a+.071,z,.083,.035,.093)
 }

 weld(ship)
}



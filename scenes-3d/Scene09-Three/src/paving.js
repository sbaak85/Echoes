// Scene 09. Each pair is [water side, cliff side], starting at the stairs.
// Letter IDs are authoring references only. No validity tint or interaction.
const paverBounds=[3.1,5.27,-1.76,7.33,0]
const paverRows=['KI','AB','NC','DO','LE','PF','GJ','MH','ON','IL']
const carvedTiles=[]
const paverAlphabet=new Map(scriptGlyphs.glyphs.map(g=>[g.id,g.d]))
const carvePaver=(()=>{
 const N=256,span=1.23,cols=4,rows=5
 const sheet=document.createElement('canvas')
 sheet.width=cols*N;sheet.height=rows*N
 const atlas=sheet.getContext('2d')
 const tex=new T.CanvasTexture(sheet)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const material=commonShader(std(0xffffff,{map:tex,vertexColors:true,bumpMap:tex,
   bumpScale:.011,side:T.DoubleSide,roughness:.93}))
 const source=stoneMaps[0].image
 const stone=source.getContext('2d').getImageData(0,0,source.width,source.height).data
 const work=document.createElement('canvas')
 work.width=N;work.height=N
 const pen=work.getContext('2d',{willReadFrequently:true})
 const mirror=t=>floor((1-abs(abs(t)%2-1))*(source.width-1))
 let count=0
 return function(id,x,y,z,rim,sx,sz,base){
  const index=count++,col=index%cols,row=floor(index/cols)
  // The mask codes the depth of the cut. The outer bevel is shallowest.
  const path=new Path2D(paverAlphabet.get(id))
  pen.setTransform(1,0,0,1,0,0)
  pen.fillStyle='#000';pen.fillRect(0,0,N,N)
  const scale=N*.0071/span
  // Rotate a quarter turn so each glyph's top faces the lower right of the default view.
 pen.setTransform(0,-scale,scale,0,N/2,N/2)
  pen.lineCap=scriptGlyphs.lineCap;pen.lineJoin=scriptGlyphs.lineJoin
  for(const [offset,shade] of [[6,48],[4,120],[2,198],[0,255]]){
   pen.strokeStyle='rgb('+shade+','+shade+','+shade+')'
   pen.lineWidth=scriptGlyphs.strokeWidth+offset;pen.stroke(path)
  }
  const mask=pen.getImageData(0,0,N,N).data
  const tile=atlas.createImageData(N,N),depth=new Float32Array(N*N)
  // Stable erosion independent of the scene RNG. Coarse wear removes pigment
  // in patches; fine chips vary the edge of each stroke without changing its shape.
  let seed=8901+index*1773
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const noise=Float32Array.from({length:64*64},rnd)
  function grain(u,v){
   const a=floor(u),b=floor(v),i=(a&63)+64*(b&63),fx=u-a,fy=v-b
   return (noise[i]*(1-fx)+noise[i+1]*fx)*(1-fy)+(noise[i+64]*(1-fx)+noise[i+65]*fx)*fy
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const q=i+j*N,k=q*4
   const a=mirror(sx+(i/N-.5)*span*.62),b=mirror(sz+(j/N-.5)*span*.62)
   const p=4*(a+(source.height-1-b)*source.width)
   const broad=grain(i/19,j/19),fine=grain(i/4.4,j/4.4)
   const grit=rnd(),chip=(fine-.5)*.32+(grit-.5)*.19
   const raw=mask[k]/255,wear=clamp((broad-.22)*1.65+chip)
   const d=raw?clamp(raw+chip):0
   depth[q]=d*(.012+wear*.012)
   const dark=clamp(d*2.1)*(.63+.25*wear)
   const ochre=clamp((d-.72)*4.4)*(.25+.7*wear)
   const rimLight=raw>0&&raw<.28?1.17:1
   for(let c=0;c<3;c++){
    const original=stone[p+c]
    const mineral=(c===0?218:c===1?167:91)*(.7+.35*grit)
    tile.data[k+c]=original*(1-dark)*rimLight+mineral*ochre
   }
   tile.data[k+3]=255
  }
  atlas.putImageData(tile,col*N,row*N)
  // Replace the original cap with a recessed mesh, retaining its actual
  // chipped boundary, slab sides, stone UV origin and height variation.
  const position=[],uv=[],colors=[],triangles=[]
  function vertex(X,Y,Z,tone){
   position.push(X,Y,Z)
   uv.push((col+.5+(X-x)/span)/cols,1-(row+.5+(Z-z)/span)/rows)
   colors.push(base.r*tone,base.g*tone,base.b*tone)
  }
  const half=.355,n=72
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const dx=half*(2*i/n-1),dz=half*(2*j/n-1)
   const a=floor(N*(.5+dx/span)),b=floor(N*(.5+dz/span))
   const drop=depth[a+b*N]
   vertex(x+dx,y-.005-drop,z+dz,1)
   const k=j*(n+1)+i
   if(i&&j)triangles.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
  const outer=rim.map(([X,Y,Z])=>new T.Vector2(X,Z))
  const hole=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>new T.Vector2(x+a*half,z+b*half))
  const first=position.length/3
  for(const [X,Y,Z] of rim)vertex(X,Y,Z,.84)
  for(const point of hole)vertex(point.x,y-.005,point.y,1)
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(outer,[hole]))triangles.push(first+a,first+c,first+b)
  const geo=new T.BufferGeometry()
  for(const [key,arr,dim] of [['position',position,3],['color',colors,3],['uv',uv,2]])
   geo.setAttribute(key,new T.Float32BufferAttribute(arr,dim))
  geo.setIndex(triangles);geo.computeVertexNormals()
  const tileMesh=mesh(geo,material,ruins,'Inscribed paving '+index+' • '+id)
  carvedTiles.push({tile:tileMesh,id,x,y,z})
  tileMesh.userData={glyph:id,lane:floor(index/paverRows.length),row:index%paverRows.length}
 }
})()

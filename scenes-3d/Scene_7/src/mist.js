function buildMist(){
 const cv=document.createElement('canvas');cv.width=cv.height=1024
 const c=cv.getContext('2d')
 for(let n=4;n<=512;n*=2){
  const t=document.createElement('canvas');t.width=t.height=n
  const q=t.getContext('2d')
  for(let i=0;i<n*n;i++){let k=r(0,256)|0;q.fillStyle='rgb('+k+','+k+','+k+')';q.fillRect(i%n,floor(i/n),1,1)}
  c.globalAlpha=pow(4/n,.56);c.drawImage(t,0,0,1024,1024)
 }
 const mist=new T.CanvasTexture(cv);mist.wrapS=mist.wrapT=T.MirroredRepeatWrapping
 scene.traverse(o=>{
  if(!o.isMesh||o.parent===jungle)return
  o.material.onBeforeCompile=s=>{
   s.uniforms.screen={value:renderer.getDrawingBufferSize(new T.Vector2())};onFrame.push(()=>renderer.getDrawingBufferSize(s.uniforms.screen.value));s.uniforms.haze={value:mist};s.uniforms.elapsed=time
   s.vertexShader='varying vec3 pWorld;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
   s.fragmentShader='varying vec3 pWorld;uniform vec2 screen;uniform sampler2D haze;uniform float elapsed;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float cloud=texture2D(haze,(pWorld.xz-pWorld.y*normalize(cameraPosition).xz)*.044+elapsed*.003).r;
    float beam=gl_FragCoord.x/screen.x+.62*gl_FragCoord.y/screen.y;
    float rays=texture2D(haze,vec2(beam*1.7,.58+elapsed*.001)).r;
    outgoingLight*=1.06+.52*smoothstep(.39,.75,rays);
    outgoingLight+=vec3(.016,.015,.026)*smoothstep(-5.,1.,pWorld.y);
    float depth=smoothstep(54.,84.,vViewPosition.z);
    float fog=smoothstep(2.8,19.,-pWorld.y+cloud*4.-2.);
    if(pWorld.y> -2. && pWorld.y<2.3 && normal.y>.36){
     vec2 q=pWorld.xz;
     float moss=texture2D(haze,q*.145).r*.71+texture2D(haze,q*.71).r*.29;
     float wet=clamp(.41+(q.x-q.y)*.034+.075*sin(.83*q.x-.2*q.y),.0,1.);
     outgoingLight*=mix(vec3(1.),vec3(.17,.37,.11),smoothstep(.48,.73,moss+wet*.24)*(.38+.62*wet));
    }
    vec3 lilac=mix(vec3(.075,.095,.25),vec3(.74,.69,.98),cloud);
    outgoingLight=mix(outgoingLight,lilac,1.-(1.-depth)*(1.-fog));
    outgoingLight+=vec3(1.,.76,.72)*pow(smoothstep(.27,1.14,gl_FragCoord.y/screen.y-gl_FragCoord.x/screen.x),3.)*.72;
    #include <opaque_fragment>`)
  }
 })
 for(let i=0;i<5;i++){
  const m=new T.ShaderMaterial({uniforms:{t:time,noiseMap:{value:mist},layer:{value:i}},transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 st;uniform sampler2D noiseMap;uniform float t,layer;
    void main(){
     vec2 p=st*9.+layer*.31;
     float n=texture2D(noiseMap,p+t*.005).r*.72+texture2D(noiseMap,p*2.32-t*.003).r*.28;
     gl_FragColor=vec4(mix(vec3(.074,.093,.23),vec3(.91,.76,1.),smoothstep(.29,.78,n)),(.006+.38*smoothstep(.29,.75,n))*(1.-layer*.226));
     #include <colorspace_fragment>
    }`})
  const sheet=mesh(new T.PlaneGeometry(155,155),m,air,'Mist');sheet.rotation.x=-pi/2;sheet.position.y=-17+i*4
  sheet.renderOrder=i;sheet.castShadow=false
 }
}





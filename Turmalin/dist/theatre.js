'use strict';
// The shafts seen through the rifle sight and through the menu use different
// lenses. This window is in the pixel coordinates of the original painting.
// Render only the gap between the rock face and the sentry.
const TitleTheatre=(()=>{
 const artWidth=1672,artHeight=941,left=410,right=1280,width=right-left;
 const ledges=[
  [-10.9,0,6,9,5], [5.9,1,1,7,5], [-12.3,5.6,-7,8,4],
  [9.5,6.6,-5,7,4], [-2.4,-1.7,1.3,4,4]
 ].map(([x,y,z,w,d])=>({x,y,z,w,d}));
 // Trace the near cliff, armor, rifle and handrail once. The middle distance
 // remains transparent to reveal the skull, walkways and the molten river.
 const outline=[
  [480,0],[1280,0],[1280,143],[1246,178],[1241,225],[1252,252],
  [1269,251],[1280,284],[1280,318],[1248,346],[1225,373],[1209,412],
  [1210,458],[1220,474],[1205,483],[1200,471],[1177,487],[1183,498],
  [1144,520],[1133,503],[1123,505],[1117,515],[1107,501],[1095,505],
  [1076,522],[1082,544],[1075,551],[1080,565],[982,622],[977,634],
  [982,646],[912,686],[913,695],[921,700],[986,660],[1000,673],
  [1033,649],[1044,656],[1039,670],[1060,690],[1081,695],[1100,699],
  [1133,702],[1143,728],[1159,727],[1153,775],[614,941],[490,941],
  [491,867],[512,835],[506,819],[533,772],[529,750],[563,721],[559,703],
  [582,692],[599,668],[601,634],[615,609],[609,585],[614,566],[596,523],
  [590,478],[575,450],[587,409],[555,221]
 ];
 const clip='polygon('+outline.map(([x,y])=>100*(x-left)/width+'% '+100*y/artHeight+'%').join(',')+')';
 function fit(w,h){
  // Identical to background-size: cover at 55% (66% in portrait).
  const s=Math.max(w/artWidth,h/artHeight);
  return {x:(w-artWidth*s)*(w<=h?.66:.55)+left*s,y:(h-artHeight*s)/2,w:width*s,h:artHeight*s}
 }
 function lens(camera){
  // Off-axis frustum. The vanishing point belongs to the far gallery.
  // Unequal focal lengths compress the horizontal field of battle.
  const fx=740,fy=880,cx=994,cy=290,n=camera.near;
  camera.projectionMatrix.makePerspective(n*(left-cx)/fx,n*(right-cx)/fx,n*cy/fy,n*(cy-artHeight)/fy,n,camera.far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 function crane(camera,t){
  const a=t*Math.PI/12;
  camera.position.set(1.72*Math.sin(a),10+.68*Math.sin(2*a),35+1.75*Math.cos(a));
  // Counterpan around the ribs. Foreground ledges travel further than the
  // distant balconies. No part of the underlying painting is transformed.
  camera.lookAt(0,10,-23)
 }
 function air(T,scene){
  // A slow updraft through the gap. A whole number of lifetimes per cycle
  // makes the hot cinders and cold gallery dust wrap with the camera.
  const count=440,positions=new Float32Array(count*3),seeds=new Float32Array(count*3);
  let seed=719;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<count;i++){
   const k=i*3,fire=i<300;
   positions[k]=fire?-11+19*rand():-18+36*rand();
   positions[k+1]=fire?-12-rand()*6:3+rand()*12;
   positions[k+2]=fire?-8+23*rand():-19+29*rand();
   seeds[k]=rand();seeds[k+1]=fire?1+Math.floor(rand()*3):0;
   seeds[k+2]=.35+.65*rand()
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  geo.setAttribute('data',new T.BufferAttribute(seeds,3));
  const uniforms={phase:{value:0},pixels:{value:1}};
  const mat=new T.ShaderMaterial({
   uniforms,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
   vertexShader:`
    uniform float phase,pixels;
    attribute vec3 data;
    varying vec4 tint;
    void main(){
     bool hot=data.y>0.;
     float a=6.283185*(phase+data.x);
     float age=fract(data.x+phase*max(1.,data.y));
     vec3 p=position;
     p.y+=hot?age*(9.+14.*data.z):age*3.;
     p.x+=sin(2.*a)+.4*sin(5.*a+.5*p.y);
     p.z+=cos(3.*a);
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp(pixels*data.z*(hot?248.:108.)/(-mv.z),1.,16.);
     float fade=sin(age*3.141593)*(.68+.32*cos(a*13.));
     tint=vec4(hot?vec3(1.,.47,.12):vec3(.62,.85,1.),fade*(hot?.94:.5));
    }`,
   fragmentShader:`
    varying vec4 tint;
    void main(){
     vec2 v=gl_PointCoord*2.-1.;
     float d=dot(v,v);
     gl_FragColor=vec4(tint.rgb,tint.a*(.37*exp(-4.*d)+.63*exp(-23.*d)));
    }`
  });
  const drift=new T.Points(geo,mat);drift.frustumCulled=false;scene.add(drift);
  return (t,s)=>{uniforms.phase.value=t/24;uniforms.pixels.value=s}
 }
 function smoke(T,scene){
  // Rough billows built once from smooth noise. Light them from below
  // as they pass the faces of the piers, then let them thin to nothing.
  const side=128,noise=new Uint8Array(side*side*4);
  let seed=1057;
  for(let i=0;i<noise.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise[i]=seed>>>24
  }
  const grain=new T.DataTexture(noise,side,side,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.minFilter=grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
  const phase={value:0},mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{grain:{value:grain},phase},
   vertexShader:`
    uniform float phase;
    varying vec2 uv0;
    varying vec3 plume;
    void main(){
     float i=instanceMatrix[0].x;
     float age=fract(phase*(i<9.?2.:3.)+i*.381966);
     vec3 p=instanceMatrix[3].xyz;
     p.y+=age*(8.+2.*sin(i));
     p.x+=sin(6.283185*age+2.*i)*1.1;
     vec4 mv=modelViewMatrix*vec4(p,1.);
     mv.xy+=position.xy*vec2(8.7,6.)*(.65+.6*age);
     uv0=uv;
     plume=vec3(age,i*.087,sin(3.141593*age));
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform sampler2D grain;
    varying vec2 uv0;
    varying vec3 plume;
    void main(){
     vec2 q=uv0-.5;
     vec2 p=q*.058+vec2(plume.y,.02*plume.x);
     float n=.5*texture2D(grain,p).r+.32*texture2D(grain,p*2.7).r+.18*texture2D(grain,p*6.6).r;
     float d=max(0.,1.-4.*dot(q,q));
     vec3 light=mix(vec3(1.,.34,.075),vec3(.39,.28,.27),clamp(plume.x+q.y,0.,1.));
     gl_FragColor=vec4(light,d*d*plume.z*.43*smoothstep(.22,.74,n));
    }`
  });
  const drift=new T.InstancedMesh(new T.PlaneGeometry(),mat,16),matrix=new T.Matrix4();
  for(let i=0;i<drift.count;i++){
   const front=i<9;
   matrix.makeScale(i,1,1).setPosition(front?-11+1.94*i:-14+(i-9)*3.25,
    front?-10.2:-14.8,front?9+.4*Math.sin(i):-3);
   drift.setMatrixAt(i,matrix)
  }
  drift.frustumCulled=false;drift.renderOrder=-2;scene.add(drift);
  return t=>{phase.value=t/24}
 }
 function create(canvas,context){
  const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.5,120);
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setClearColor(0,0);lens(camera);
  scene.fog=new T.FogExp2(0x513e36,.009);
  scene.add(new T.HemisphereLight(0xc3e6ff,0xff6532,1.08));
  function sun(color,power,x,y,z){
   const light=new T.DirectionalLight(color,power);
   light.position.set(x,y,z);scene.add(light);return light
  }
  sun(0xd0eeff,2.45,4,10,-4);
  sun(0xd2edff,.8,-6,5,8);
  const lava=sun(0xff6a27,1.8,-2,-4,2);
  const drift=air(T,scene),mist=smoke(T,scene),gantry=TitleGantry(T,scene,ledges),duel=TitleDuel(T,scene,ledges);
  function frame(t){
   crane(camera,t);
   const a=t*Math.PI/12;
   lava.intensity=1.8+.19*Math.sin(13*a)+.11*Math.sin(25*a)+.14*Math.sin(8*a);
   drift(t,canvas.height/artHeight);mist(t);gantry(t);duel(t);
   renderer.render(scene,camera)
  }
  function resize(w,h,quality){
   const box=fit(w,h);
   Object.assign(canvas.style,{left:box.x+'px',top:box.y+'px',width:box.w+'px',height:box.h+'px',clipPath:clip});
   const scale=Math.min(1.25,devicePixelRatio*box.h/artHeight)*quality;
   renderer.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(artHeight*scale)),false)
  }
  function dispose(){
   const assets=new Set();
   scene.traverse(o=>{
    if(o.isInstancedMesh)assets.add(o);
    if(o.geometry)assets.add(o.geometry);
    if(o.material)for(const m of [].concat(o.material)){
     assets.add(m);
     for(const value of Object.values(m))if(value?.isTexture)assets.add(value);
     for(const uniform of Object.values(m.uniforms||{}))if(uniform.value?.isTexture)assets.add(uniform.value)
    }
   });
   for(const asset of assets)asset.dispose();
   renderer.dispose();if(!context.isContextLost())renderer.forceContextLoss()
  }
  return {frame,resize,dispose}
 }
 function player(art){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let stage=null,canvas=null,failed=false,previous=null,seconds=0,quality=0;
  function stop(){
   previous=null;
   if(!canvas)return;
   canvas.removeEventListener('webglcontextlost',fallback);
   canvas.remove();canvas=null;
   stage?.dispose();stage=null
  }
  function fallback(){failed=true;stop()}
  function resize(){stage?.resize(innerWidth,innerHeight,quality)}
  function show(now,settings,paused){
   if(failed)return;
   if(!settings.motion||reduced.matches){if(canvas){stop();return null}return}
   if(paused){previous=null;return}
   const elapsed=previous===null?0:now-previous;
   if(previous!==null&&elapsed<1000/30-1)return;
   previous=now;
   try{
    if(!stage){
     canvas=document.createElement('canvas');canvas.id='theatre';
     canvas.setAttribute('aria-hidden','true');
     const flags={alpha:true,antialias:true,powerPreference:'low-power'};
     const gl=canvas.getContext('webgl2',flags)||canvas.getContext('webgl',flags);
     if(!gl){fallback();return null}
     canvas.addEventListener('webglcontextlost',fallback);
     stage=create(canvas,gl);quality=settings.quality;resize();art.appendChild(canvas)
    }
    if(quality!==settings.quality){quality=settings.quality;resize()}
    seconds=(seconds+Math.min(.2,elapsed*.001))%24;
    stage.frame(seconds);return seconds
   }catch(error){fallback();console.warn('Title scene unavailable',error)}
  }
  return {show,stop,resize}
 }
 return {player,fit,lens,crane,ledges}
})();
if(typeof module!=='undefined')module.exports=TitleTheatre;

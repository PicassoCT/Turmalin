'use strict';
// Arena SSAO: a deliberately independent depth pass. Only opaque lit meshes
// participate; particles, emissive-only geometry, UI, sky and viewmodels do not.
function ArenaAO(T,renderer,enabled){
 if(!enabled||!renderer.capabilities.isWebGL2)return null;
 const depth=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true});
 depth.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const mask=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
 const depthMat=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false});
 const state={arenaAO:{value:mask.texture},arenaDepth:{value:depth.depthTexture},
  arenaSize:{value:new T.Vector2(1,1)},arenaFull:{value:new T.Vector2(1,1)},
  arenaNearFar:{value:new T.Vector2(.1,390)},arenaStrength:{value:0}};
 const uniforms={depthTex:{value:depth.depthTexture},size:state.arenaSize,
  invProjection:{value:new T.Matrix4()},projectionScale:{value:1},radius:{value:.85}};
 const pass=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 coord;uniform highp sampler2D depthTex;uniform vec2 size;
   uniform mat4 invProjection;uniform float projectionScale,radius;
   vec3 positionAt(vec2 uv){
    // Nearest-filtered depth belongs to the texel center, not the
    // requested off-center ray coordinate. Reconstruct the same ray.
    vec2 sampleUv=(clamp(floor(uv*size),vec2(0.),size-1.)+.5)/size;
    float z=texture2D(depthTex,sampleUv).r;
    vec4 p=invProjection*vec4(sampleUv*2.-1.,z*2.-1.,1.);
    return p.xyz/p.w;
   }
   void main(){
    float z=texture2D(depthTex,coord).r;
    if(z>=.999999){gl_FragColor=vec4(1.);return;}
    vec3 p=positionAt(coord);
    vec2 pixel=1./size;
    vec3 r=positionAt(coord+vec2(pixel.x,0.))-p,l=p-positionAt(coord-vec2(pixel.x,0.));
    vec3 u=positionAt(coord+vec2(0.,pixel.y))-p,d=p-positionAt(coord-vec2(0.,pixel.y));
    vec3 crossN=cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d);
    vec3 n=length(crossN)>1e-8?normalize(crossN):vec3(0.,0.,1.);
    if(dot(n,-p)<0.)n=-n;
    float reach=min(64.,radius*projectionScale/max(.15,-p.z));
    float occlusion=0.;
    for(int i=0;i<6;i++){
     float a=6.2831853*float(i)/6.;
     vec2 dir=vec2(cos(a),sin(a));
     float horizon=0.;
     for(int j=1;j<=3;j++){
      vec2 uv=coord+dir*pixel*max(1.,reach*float(j)/3.);
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
      vec3 v=positionAt(uv)-p;
      float len=length(v);
      if(len>.025&&len<radius){
       float facing=max(0.,dot(n,v)/len-.12);
       horizon=max(horizon,facing*(1.-smoothstep(radius*.5,radius,len)));
      }
     }
     occlusion+=horizon;
    }
    gl_FragColor=vec4(vec3(clamp(1.-1.4*occlusion/6.,.38,1.)),1.);
   }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass),post=new T.Scene(),postCamera=new T.Camera();
 quad.frustumCulled=false;post.add(quad);
 const all=new WeakSet(),hidden=[];
 function eligible(m){
  return m&&(m.isMeshStandardMaterial||m.isMeshPhongMaterial)&&!m.transparent&&m.depthWrite&&m.depthTest&&
   !m.alphaTest&&!m.alphaMap&&!m.wireframe&&!m.displacementMap;
 }
 function bind(m){
  if(all.has(m))return;
  all.add(m);
  const old=m.onBeforeCompile.arenaOriginal||m.onBeforeCompile;
  const oldKey=m.onBeforeCompile.arenaKey||m.customProgramCacheKey();
  function compile(s,r){
   old.call(this,s,r);
   if(!s.fragmentShader.includes('#include <aomap_fragment>'))return;
   Object.assign(s.uniforms,state);
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    uniform sampler2D arenaAO;uniform highp sampler2D arenaDepth;uniform vec2 arenaSize,arenaFull,arenaNearFar;
    uniform float arenaStrength;
    float arenaLinear(float z){
     return arenaNearFar.x*arenaNearFar.y/(arenaNearFar.y-z*(arenaNearFar.y-arenaNearFar.x));
    }
    float arenaContact(){
     if(arenaStrength<=0.)return 1.;
     vec2 p=gl_FragCoord.xy/arenaFull*arenaSize-.5;
     vec2 b=floor(p),f=fract(p);
     float z=arenaLinear(gl_FragCoord.z),sum=0.,weight=0.;
     for(int y=0;y<2;y++)for(int x=0;x<2;x++){
      vec2 k=vec2(float(x),float(y)),uv=(b+k+.5)/arenaSize;
      uv=clamp(uv,.5/arenaSize,1.-.5/arenaSize);
      float dz=abs(arenaLinear(texture2D(arenaDepth,uv).r)-z);
      vec2 w=mix(1.-f,f,k);
      float a=w.x*w.y*(1.-smoothstep(.10,.36,dz));
      sum+=a*texture2D(arenaAO,uv).r;weight+=a;
     }
     return mix(1.,sum/max(weight,.0001),arenaStrength*smoothstep(.02,.2,weight));
    }
    float arenaBakedContact(){
     if(arenaStrength<=0.)return 1.;
     vec2 uv=gl_FragCoord.xy/arenaFull;
     float dz=abs(arenaLinear(texture2D(arenaDepth,uv).r)-arenaLinear(gl_FragCoord.z));
     // The shared atlas supplies high-frequency detail. Only add the
     // broader dynamic contact when the nearest depth sample agrees.
     float confidence=1.-smoothstep(.07,.22,dz);
     return mix(1.,texture2D(arenaAO,uv).r,arenaStrength*confidence*.8);
    }`).replace('#include <aomap_fragment>',`#include <aomap_fragment>
    #ifdef USE_AOMAP
    // Avoid counting the same static crevice twice. Stronger of baked and dynamic.
    float contactAO=arenaBakedContact();
    reflectedLight.indirectDiffuse*=min(ambientOcclusion,contactAO)/max(.001,ambientOcclusion);
    #else
    reflectedLight.indirectDiffuse*=arenaContact();
    #endif`);
  }
  compile.arenaOriginal=old;compile.arenaKey=oldKey;
  m.onBeforeCompile=compile;m.customProgramCacheKey=()=>oldKey+'|arena-ssao-hybrid-v1';m.needsUpdate=true;
 }
 function prepare(scene,camera,width,height,active){
  state.arenaStrength.value=0;
  if(!active)return;
  const w=Math.max(1,Math.ceil(width*.25)),h=Math.max(1,Math.ceil(height*.25));
  if(depth.width!==w||depth.height!==h){depth.setSize(w,h);mask.setSize(w,h)}
  state.arenaSize.value.set(w,h);state.arenaFull.value.set(width,height);
  state.arenaNearFar.value.set(camera.near,camera.far);
  uniforms.invProjection.value.copy(camera.projectionMatrixInverse);
  uniforms.projectionScale.value=camera.projectionMatrix.elements[5]*h*.5;
  const previous=renderer.getRenderTarget(),override=scene.overrideMaterial,background=scene.background;
  try{
   scene.traverseVisible(o=>{
    if(!o.isMesh&&!o.isLine&&!o.isPoints&&!o.isSprite)return;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    if(o.isMesh&&mats.every(eligible)&&!o.isSkinnedMesh&&!o.morphTargetInfluences){
     for(const m of mats)bind(m);
    }else if(o.layers.test(camera.layers)){
     hidden.push([o,o.layers.mask]);o.layers.mask=0;
    }
   });
   scene.background=null;scene.overrideMaterial=depthMat;
   renderer.setRenderTarget(depth);renderer.clear();renderer.render(scene,camera);
  }finally{
   for(const [o,l] of hidden)o.layers.mask=l;hidden.length=0;
   scene.background=background;scene.overrideMaterial=override;renderer.setRenderTarget(previous);
  }
  try{
   renderer.setRenderTarget(mask);renderer.render(post,postCamera);
  }finally{renderer.setRenderTarget(previous)}
  state.arenaStrength.value=.8;
 }
 function finish(){state.arenaStrength.value=0}
 function dispose(){depth.dispose();mask.dispose();depthMat.dispose();pass.dispose();quad.geometry.dispose()}
 return {prepare,finish,dispose};
}
if(typeof module!=='undefined')module.exports=ArenaAO;

'use strict';
// A single eye above a circular seal. The incised lines are drawn once,
// then the shader scans the seal and the projected armour in world space.
function Tribunal(T,scene,lit){
 const clock={value:0},opacity={value:0},altitude={value:0},ink={value:new T.Color()};
 const figures=new T.ShaderMaterial({
  uniforms:{clock,opacity,altitude},transparent:true,depthWrite:false,
  vertexShader:`
   varying vec3 tint;
   varying float y,edge,range;
   void main(){
    mat4 m=modelMatrix*instanceMatrix;
    vec4 pos=m*vec4(position,1.);
    vec3 n=normalize(mat3(m)*(normal/vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz))));
    range=length(cameraPosition-pos.xyz);
    edge=pow(max(0.,1.-abs(dot(normalize(cameraPosition-pos.xyz),n))),2.);
    tint=instanceColor*(.53+.47*abs(n.y));
    y=pos.y;
    gl_Position=projectionMatrix*viewMatrix*pos;
   }`,
  fragmentShader:`
   varying vec3 tint;
   varying float y,edge,range;
   uniform float clock,opacity,altitude;
   void main(){
    float h=y-altitude;
    float scan=.74+.26*sin(h*42.-clock*7.)*exp(-fwidth(h)*15.);
    float pulse=pow(max(0.,cos(h*.69-clock*3.1)),38.);
    vec3 light=tint*(.81+edge*1.4+pulse*.64)+.22*edge;
    gl_FragColor=vec4(light,opacity*scan*smoothstep(.57,1.14,range));
   }`
 });
 figures.userData.capacity=512;
 const phantom=figures.clone();
 phantom.userData.capacity=96;
 phantom.uniforms.opacity.value=.49;
 phantom.uniforms.clock=clock;
 const tile=document.createElement('canvas');tile.width=tile.height=1024;
 const g=tile.getContext('2d'),tau=Math.PI*2;
 g.translate(512,512);g.strokeStyle=g.fillStyle='white';g.lineCap='round';
 function stroke(w,path){
  g.beginPath();path();g.lineWidth=w;g.stroke()
 }
 function ring(x,y,r,w){stroke(w,()=>g.arc(x,y,r,0,tau))}
 function line(x,y,a,b,w){stroke(w,()=>{g.moveTo(x,y);g.lineTo(a,b)})}
 // Fractured halo, hanging votives and the double iris of the tribunal.
 for(let s of [-1,1]){
  g.save();g.scale(s,1);
  for(let i=0;i<6;i++)stroke(i===2?3:1.2,()=>g.arc(0,0,391+i*8,-1.62,-.54+.12*i));
  for(let i=0;i<39;i++){
   const a=i*.037,r=i%6===0?468:436+11*Math.cos(3*i);
   line(399*Math.sin(a),-399*Math.cos(a),r*Math.sin(a),-r*Math.cos(a),i%3?1.4:3)
  }
  for(let i=0;i<12;i++){
   const x=184+i*21,y=-Math.sqrt(444**2-x*x),end=y+23+(i*137)%122;
   line(x,y,x,end,1.1);ring(x,end+4,3,1.3);
   if(i%3===0)line(x,end+7,x,end+44,2.7)
  }
  for(let i=0;i<9;i++){
   const x=164+i*28;
   stroke(i%2?1.4:2.6,()=>{
    g.moveTo(x,-331+i*3);g.bezierCurveTo(x+127,-303+i*13,x-108,-163+i*26,x+59,18+i*19);
    g.bezierCurveTo(x+86,110+i*23,x+139,174,x-22,304)
   })
  }
  for(let i=0;i<4;i++)stroke(3-i*.5,()=>{
   g.moveTo(0,-368-i*7);g.bezierCurveTo(84,-371-i*6,117,-307,203,-309);
   g.bezierCurveTo(114,-302,92,-245+i*6,0,-243+i*7)
  });
  g.restore()
 }
 for(let r of [33,45,53,64])ring(0,-306,r,r===45?4:1.6);
 g.beginPath();g.ellipse(0,-306,9,38,0,0,tau);g.fill();
 for(let i=0;i<6;i++)stroke(i===0?4:1.4,()=>g.ellipse(0,309,445-i*29,68-i*6,0,0,tau));
 for(let i=0;i<48;i++){
  const a=i*tau/48;
  line(445*Math.sin(a),309+68*Math.cos(a),466*Math.sin(a),309+80*Math.cos(a),2)
 }
 const map=new T.CanvasTexture(tile);
 const veil=new T.ShaderMaterial({
  uniforms:{clock,opacity,altitude,ink,map:{value:map}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec2 uv0;
   void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec2 uv0;
   uniform float clock,opacity;
   uniform vec3 ink;
   uniform sampler2D map;
   void main(){
    vec2 p=uv0-.5;
    float eye=length((p-vec2(0.,.299))*vec2(.72,1.));
    float glow=.24*exp(-eye*13.)+.1*exp(-abs(p.y+.3)*22.);
    float scan=.7+.3*cos(p.y*44.-clock*3.);
    float line=texture2D(map,uv0).a;
    gl_FragColor=vec4(ink,opacity*(glow+line*scan));
   }`
 });
 const halo=new T.Mesh(new T.PlaneGeometry(22,22),veil);
 halo.visible=false;scene.add(halo);
 const basis=new T.Matrix4(),scale=new T.Vector3(5.85,5.85,5.85);
 function show(camera,w,t){
  const v=w.verdict;
  halo.visible=false;
  if(!v)return false;
  const age=t-v.until+ArenaVerdict.windowSeconds,base=w.entry.y+.65;
  const distance=Math.hypot(camera.position.x,camera.position.z,camera.position.y-base-5);
  const alpha=Math.min(1,(distance-7)/9,age*4,(v.until+1.6-t)*2.5);
  if(alpha<=0||distance>150)return false;
  opacity.value=.67*alpha;clock.value=t;altitude.value=base;
  ink.value.set(v.result<0?0xff4928:v.result>0?0x4ff8a7:0xf9aa5b);
  const yaw=Math.atan2(camera.position.x,camera.position.z);
  halo.position.set(0,base+6.64,0);halo.rotation.y=yaw;halo.visible=true;
  basis.makeRotationY(yaw+.24).scale(scale).setPosition(0,base,0);
  return true
 }
 function project(stash,start,color,local=false){
  for(let i=start;i<stash.length;i++){
   const a=stash[i];
   a.geo=a.geo.userData.source||a.geo;
   a.color=a.material===lit?0xfff8d6:color;
   a.material=local?phantom:figures;
   if(!local)a.m.premultiply(basis)
  }
 }
 function dispose(){map.dispose();figures.dispose();phantom.dispose()}
 return {show,project,dispose,hide(){halo.visible=false}}
}

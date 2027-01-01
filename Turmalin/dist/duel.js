'use strict';
// A 24 second tableau in the title scene. All positions, including spent
// rounds and sparks, depend on the clock alone. No physics state to reset.
function TitleDuel(T,scene,ledges){
 const V=T.Vector3,rig=CombatRig(T,Sim),tau=2*Math.PI;
 const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>n*n*(3-2*n);
 const fade=(a,b,t)=>ease(clamp((t-a)/(b-a)));
 const teams=[0x28dfff,0xff4113],white=0xfff4ca,fire=0xff9426;
 const steel=0x667482,trim=0xb29a78,carbon=0x1c202a;
 function batch(geo,material,capacity){
  const m=new T.InstancedMesh(geo,material,capacity);
  m.frustumCulled=false;m.setColorAt(0,new T.Color());
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(m);return m
 }
 // Bevels catch the rim light on the helmets, greaves and shoulder guards.
 const plate=new T.CylinderGeometry(.5,.46,1,8);
 const shell=batch(plate,new T.MeshPhongMaterial({specular:0xafc6d4,shininess:29}),320);
 // Hot reflected edges from the gorge. Keep the center of each plate
 // dark, so the warm rim reads independently of either team's lights.
 shell.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',`
   #include <envmap_fragment>
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
   float bounce=clamp(.37-(normal*mat3(viewMatrix)).y,0.,1.);
   outgoingLight+=vec3(.67,.167,.035)*bounce*(.067+.87*rim);`)
 };
 const lights=batch(plate,new T.MeshBasicMaterial({fog:false}),128);
 const shadows=batch(new T.CircleGeometry(.5,12),new T.MeshBasicMaterial({transparent:true,opacity:.57,depthWrite:false}),8);
 // Screen-facing haloes and streaks share one pass. Pack world endpoints,
 // half width and intensity into each instance instead of allocating sprites.
 const glints=batch(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec2 st;varying vec3 tint;
   void main(){
    vec3 a=(viewMatrix*vec4(instanceMatrix[0].xyz,1.)).xyz;
    vec3 b=(viewMatrix*vec4(instanceMatrix[1].xyz,1.)).xyz;
    vec2 v=a.xy*b.z/a.z-b.xy;
    vec2 n=length(v)>.0001?normalize(v):vec2(1.,0.);
    st=uv*2.-1.;
    vec3 p=mix(b,a,uv.x);
    p.xy+=mat2(n,vec2(-n.y,n.x))*st*instanceMatrix[2].x;
    tint=instanceColor*instanceMatrix[2].y;
    gl_Position=projectionMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 st;varying vec3 tint;
   void main(){
    float r=dot(st,st);
    float energy=max(tint.r,max(tint.g,tint.b));
    float opacity=min(1.,energy*(.67*exp(-5.*r)+exp(-31.*r)));
    gl_FragColor=vec4(1.5*tint/max(.001,energy),opacity);
   }`
 }),300);
 const matrix=new T.Matrix4(),size=new V(),up=new V(0,1,0),axis=new V(),center=new V(),rot=new T.Quaternion(),color=new T.Color();
 const flat=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2);
 function put(m,c){
  m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,color.setHex(c))
 }
 function solid(at,w,h,d,c,q,m=shell){
  matrix.compose(at,q,size.set(w,h,d));put(m,c)
 }
 function link(a,b,width,c,m=shell){
  axis.subVectors(b,a);
  const length=axis.length();if(length<.0001)return;
  solid(center.lerpVectors(a,b,.5),width,length,width,c,rot.setFromUnitVectors(up,axis.normalize()),m)
 }
 function glow(a,r,c,gain,b=a){
  if(gain<.004)return;
  matrix.makeBasis(a,b,size.set(r,gain,0));put(glints,c)
 }
 // [time, deck, offset across, offset in depth, height of incoming arc]
 const routes=[
  [[0,0,2.9,.4],[1.7,0,2.9,.4],[2.5,0,.3,1.1],[3.28,0,.3,1.1],[4.05,0,3.75,-.7],
   [5.23,4,-.55,.3,2.94],[6.05,4,-.55,.3],[6.72,4,.85,.2],[7.65,4,.85,.2],[8.36,4,-1.06,-.94],
   [10.12,2,2.95,1,4.1],[11.55,2,2.95,1],[12.37,2,.48,.44],[14.6,2,.48,.44],[15.5,2,3.18,.75],
   [17.16,2,3.18,.75],[18.83,0,1.04,-.83,2.85],[19.71,0,1.04,-.83],[20.46,0,3.7,.9],[22.5,0,3.7,.9],[23.3,0,2.9,.4],[24,0,2.9,.4]],
  [[0,1,-2.23,.1],[.72,1,-2.23,.1],[1.55,1,.59,1.4],[2.96,1,.59,1.4],[3.94,1,-2.61,.2],
   [5.58,1,-2.61,.2],[6.48,1,.13,.8],[8.39,1,.13,.8],[9.3,1,-2.56,-.23],[10.85,1,-2.56,-.23],
   [11.61,1,-.55,-1.1],[13.19,3,-2.67,.51,3.45],[15.2,3,-2.67,.51],[15.95,3,-1.16,.83],
   [18.3,3,-1.16,.83],[19.17,3,-2.68,1.22],[21.45,3,-2.68,1.22],[22.9,1,-2.23,.1,2.44],[24,1,-2.23,.1]],
  [[0,2,-2.6,-.8],[3,2,-2.6,-.8],[4.2,2,-.1,-.7],[7.5,2,-.1,-.7],[8.65,2,-2.6,-.8],[24,2,-2.6,-.8]],
  [[0,3,.45,-.7],[6,3,.45,-.7],[7,3,-1.6,-.7],[10.6,3,-1.6,-.7],[11.7,3,.45,-.7],[24,3,.45,-.7]]
 ].map(route=>route.map(([time,i,x,z,arc])=>{
  const d=ledges[i];return {time,x:d.x+x,z:d.z+z,y:d.y,arc}
 }));
 const ducks=[
  [[1.18,2.04],[5.16,5.67],[10.07,10.57],[13.25,14.43],[18.8,19.55],[21.88,22.74]],
  [[.3,1.04],[2.42,3.22],[5.56,6.39],[10.05,10.88],[13.14,13.64],[18.05,18.84],[22.88,23.38]],
  [[1.59,3.84],[6.4,9.3],[11.03,15],[17,20.49],[22.47,23.84]],
  [[.86,2.4],[4.83,7.72],[9.09,11.6],[13.85,18.62],[20.3,22.39]]
 ];
 function motion(id,t){
  const path=routes[id];
  let i=1;while(i<path.length-1&&t>path[i].time)i++;
  const a=path[i-1],b=path[i],span=b.time-a.time,u=clamp((t-a.time)/span);
  const dx=b.x-a.x,dz=b.z-a.z,k=b.arc?u:ease(u);
  const air=b.arc?Math.sin(Math.PI*u):0;
  let duck=0;
  for(const [s,e] of ducks[id])duck+=fade(s,s+.19,t)*(1-fade(e-.21,e,t));
  const y=a.y+(b.y-a.y)*k+4*(b.arc||0)*u*(1-u);
  return {x:a.x+dx*k,y,z:a.z+dz*k,air,duck,v:b.arc?0:6*u*(1-u)*Math.hypot(dx,dz)/span,step:k*Math.hypot(dx,dz)*2.4}
 }
 // Alternate short Vesper bursts, long range crossfire and two grenades.
 const shots=[];
 function burst(id,at,n=3,mode='rifle'){
  for(let i=0;i<n;i++)shots.push({id,at:at+i*(id<2?.138:.25),mode,miss:i%3})
 }
 for(const t of [.1,2.52,5.66,7.37,10.66,12.35,14.4,16.42,19.68,21.1,23.19])burst(0,t);
 for(const t of [1.15,3.17,4.59,8.88,10.94,13.65,15.46,18.31,20.48,21.71])burst(1,t);
 for(const t of [.65,4.55,8.94,10.07,15.63,21.44])burst(2,t,2);
 for(const t of [2.18,6.24,8.14,12.4,19.35,22.76])burst(3,t,2);
 burst(1,6.89,1,'grenade');burst(1,16.16,1,'grenade');
 const scale=id=>id<2?1.33:1.11;
 function actor(id,t){
  const p=motion(id,t),foe=motion(id^1,t),s=scale(id);
  const dx=foe.x-p.x,dz=foe.z-p.z,yaw=Math.atan2(dx,-dz);
  let pitch=Math.atan2(foe.y-p.y+.75*(p.duck-foe.duck),Math.hypot(dx,dz)),kick=0;
  for(const shot of shots)if(shot.id===id){
   const age=t-shot.at;
   if(age>=0&&age<.2)kick+=Math.sin(Math.PI*Math.pow(age/.2,.5))*(1-age/.2);
   if(shot.mode==='grenade')pitch+=.59*fade(-.42,-.04,age)*(1-fade(.04,.34,age))
  }
  pitch+=.058*kick;
  const man={id,form:id%2,x:0,y:0,z:0,yaw,pitch,vx:p.v,vz:0,ground:true,step:p.step};
  const clock=t*11*tau/72,j=rig.pose(man,clock);
  if(p.duck||p.air){
   const low=rig.pose({...man,crouch:p.duck>0,ground:!p.air},clock);
   for(let i=0;i<j.length;i++)j[i].lerp(low[i],Math.max(p.duck,p.air))
  }
  const f=Sim.aim(yaw,pitch),dir=new V(f.x,f.y,f.z);
  const side=new V(Math.cos(yaw),0,Math.sin(yaw)),front=new V(Math.sin(yaw),0,-Math.cos(yaw));
  // Brace the lead boot and shoulder between runs. Let the live stride
  // take over on the move, and tuck both legs during a boost.
  const brace=(1-clamp(p.v/3))*(1-p.air)*(1-p.duck);
  for(let k=0;k<2;k++){
   j[13+k].addScaledVector(front,(k?-.23:.24)*brace);
   j[11+k].addScaledVector(front,(k?-.09:.14)*brace)
  }
  const base=new V(p.x,p.y,p.z);
  for(let i=0;i<j.length;i++){
   if(i<11)j[i].y-=brace*.051;
   if(i<9)j[i].addScaledVector(front,-kick*.079+(i===2?.052:0)+(i>0?.098*brace:0));
   j[i].multiplyScalar(s).add(base)
  }
  const hand=j[8],tip=hand.clone().addScaledVector(dir,.99*s).addScaledVector(up,.091*s);
  return {j,s,base,dir,front,side,tip,air:p.air,duck:p.duck,yaw}
 }
 // Bake each firing socket and endpoint at its own time. During a dash
 // the tracer stays in world space instead of sticking to the moving gun.
 shots.forEach(shot=>{
  const {id,at,miss,mode}=shot,a=actor(id,at),b=motion(id^1,at);
  const bomb=mode==='grenade';
  shot.start=a.tip;
  shot.span=bomb?1.84:Math.max(.13,Math.hypot(a.tip.x-b.x,a.tip.z-b.z)/55);
  shot.hit=bomb||(!miss&&!b.air);
  shot.end=new V(b.x+(bomb?0:id%2?.68:-.68),b.y+.035,b.z+.26);
  if(!shot.hit){
   shot.end.y=b.y+scale(id)*(miss===1?2.04:1.28);
   shot.end.z+=miss===1?.06:1.01;
   shot.end.lerp(shot.start,-.39)
  }
 });
 function fighter(id,t){
  const {j,s,base,dir,front,side,tip,air,yaw}=actor(id,t),team=teams[id%2];
  const q=new T.Quaternion().setFromAxisAngle(up,-yaw);
  const at=(v,x,y,z)=>v.clone().addScaledVector(side,x*s).addScaledVector(up,y*s).addScaledVector(front,z*s);
  const pad=(v,w,h,d,c,m)=>solid(v,w*s,h*s,d*s,c,q,m);
  const armor=id%2?0x856c60:steel;
  if(air<.055)solid(at(base,0,.019,0),.91*s,.82*s,1,0x060708,flat,shadows);
  link(j[0],j[1],.39*s,carbon);
  pad(j[0],.48,.25,.35,steel);
  pad(at(j[1],0,-.16,0),.62,.42,.45,armor);
  for(let i=0;i<3;i++)pad(at(j[1],0,-.23-i*.094,.067),.5-i*.034,.079,.36,steel);
  pad(at(j[1],0,-.18,-.265),.44,.59,.26,carbon);
  // Helmet brow, luminous faceplate and ear seals.
  pad(j[2],.36,.385,.38,armor);
  pad(at(j[2],0,.101,.03),.4,.14,.431,steel);
  pad(at(j[2],0,.012,.07),.391,.083,.391,team,lights);
  pad(at(j[2],0,-.089,.07),.32,.124,.35,carbon);
  glow(at(j[2],0,.03,.21),.49*s,team,.41);
  for(let k=0;k<2;k++){
   const sign=k*2-1,o=j[3+k];
   link(o,j[5+k],.194*s,carbon);link(j[5+k],j[7+k],.182*s,armor);
   pad(j[7+k],.133,.158,.158,carbon);
   pad(o,.34,.327,.42,armor);pad(at(o,0,.064,0),.363,.086,.447,team,lights);
   pad(at(o,0,.143,0),.354,.091,.425,trim);
   link(j[9+k],j[11+k],.218*s,armor);link(j[11+k],j[13+k],.184*s,carbon);
   pad(at(j[11+k],0,0,.067),.221,.2,.204,steel);
   pad(at(j[13+k],0,.17,0),.205,.084,.2,team,lights);
   pad(at(j[13+k],0,0,.049),.22,.184,.356,carbon);
   const vent=at(j[1],sign*.149,-.36,-.332);
   pad(at(vent,0,.16,0),.22,.57,.2,steel);pad(at(vent,0,-.12,0),.207,.101,.204,team,lights);
   if(air>0){
    const flame=at(vent,0,-.17,0),end=flame.clone().addScaledVector(up,-air*(1.56+.22*Math.sin(43*t+k)));
    glow(flame,.49,team,1.07*air,end);
    glow(flame,.15,white,air,flame.clone().lerp(end,.7));
    for(let n=0;n<5;n++){
     const a=(t*2.61+n*.2)%1;
     const spark=at(flame,.25*Math.sin(n*5)*a,-a*2.7,a*.39*Math.cos(n*7));
     glow(spark,.088,team,air*(1-a),spark.clone().addScaledVector(up,-.21))
    }
   }
  }
  // The rail runs above the hands, with a stock braced at the shoulder.
  const bore=u=>tip.clone().addScaledVector(dir,(u-1)*s);
  link(bore(-.27),bore(.61),.174*s,carbon);
  link(bore(.55),tip,.078*s,steel);link(bore(.89),tip,.131*s,carbon);
  link(at(bore(.09),0,.072,0),at(bore(.52),0,.072,0),.056*s,team,lights);
  link(at(bore(.01),0,.153,0),at(bore(.24),0,.153,0),.12*s,steel);
  pad(at(bore(.22),0,-.134,0),.145,.225,.16,carbon);
  pad(tip,.082,.077,.072,team,lights)
 }
 function impact(at,age,bomb,seed){
  const span=bomb?.93:.42,k=age/span;
  if(k>=1)return;
  const heat=(1-k)**3,r=bomb?3.05:.68;
  glow(at,r*(1+k),fire,heat*2);
  glow(at,r*.46,white,heat*2.2);
  const left=at.clone(),right=at.clone();left.x-=r;right.x+=r;
  glow(left,.164,white,1.6*heat,right);
  for(let i=0;i<(bomb?32:10);i++){
   const a=i*2.4+seed,v=(bomb?8.6:5.1)*(.41+.5*Math.sin(i*7.83)**2);
   const point=h=>new V(at.x+h*v*Math.cos(a),at.y+h*v*(.6+Math.abs(Math.sin(i*4.35)))-6*h*h,at.z+h*v*Math.sin(a));
   const tip=point(age);
   if(tip.y>=at.y){
    const tail=point(Math.max(0,age-.076));
    glow(tip,bomb?.133:.102,i%3?fire:white,1.76*(1-k),tail);
    glow(tip,.22,fire,.47*(1-k))
   }
  }
  if(bomb){
   let last;
   for(let i=0;i<=30;i++){
    const a=tau*i/30,r=4.3*Math.sqrt(k);
    const p=new V(at.x+r*Math.cos(a),at.y+.12,at.z+r*Math.sin(a));
    if(last)glow(last,.107,fire,heat,p);
    last=p
   }
  }
 }
 function round(shot,t){
  const {at,id,mode,span,start,end,hit}=shot,age=t-at;
  if(age<0||age>=span+1)return;
  const bomb=mode==='grenade',team=teams[id%2],power=id<2?1:.64;
  if(age<.15){
   const f=(1-age/.15)**2*power;
   glow(start,1.65,team,f*1.32);glow(start,.56,white,f*2.4);
   glow(start.clone().addScaledVector(up,-.76),.104,white,f,start.clone().addScaledVector(up,.76))
  }
  if(age>=span){
   if(hit)impact(end,age-span,bomb,at);
   return
  }
  function path(k){
   const p=start.clone().lerp(end,k);
   if(bomb)p.y+=4*k*(1-k)*4.85;
   return p
  }
  const k=age/span,p=path(k);
  if(bomb){
   solid(p,.242,.26,.242,steel,flat);
   glow(p,.7,fire,1.35);
   for(let i=0;i<14;i++){
    const a=k-i*.014;
    if(a>0)glow(path(a),.134,fire,(1-i/14)*.9,path(Math.max(0,a-.014)))
   }
  }else{
   const tail=path(Math.max(0,k-.34));
   glow(tail,.197,team,power,p);
   glow(tail,.061,white,power,p);
   glow(p,.29,white,1.55*power);
   glow(start,.064,team,power*.26,p)
  }
 }
 const groups=[shell,lights,shadows,glints];
 return function update(t){
  t%=24;
  for(const m of groups)m.count=0;
  for(let i=0;i<4;i++)fighter(i,t);
  for(const shot of shots)round(shot,t<shot.at?t+24:t);
  for(const m of groups){
   m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
 }
}
if(typeof module!=='undefined')module.exports=TitleDuel;

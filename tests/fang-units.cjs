'use strict';
// Isolated geometry, guard angles and shader source. No match or WebGL context.
const assert=require('node:assert/strict');
const Sim=require('../Turmalin/dist/sim.js'),T=require('../Turmalin/dist/three.min.js');
const rig=require('../Turmalin/dist/rig.js')(T,Sim);
const {fossilFinish,bladeSpray}=require('../Turmalin/dist/render.js');
{
 const flashes=[],scene=new T.Scene();
 const spray=bladeSpray(T,scene,()=>.5,'',{value:720},(...args)=>flashes.push(args));
 const hit=form=>spray.strike([0,2,0],[1,0,0],form,false,2);
 hit(0);spray.advance(.02,false);
 const m=new T.Matrix4(),ink=new T.Color();
 spray.mesh.getMatrixAt(0,m);spray.mesh.getColorAt(0,ink);
 assert(m.elements[12]>0&&ink.r>ink.g&&flashes.length>0);
 const drops=spray.mesh.count,sparks=flashes.length;
 flashes.length=0;spray.clear();hit(1);spray.advance(.02,false);
 assert(spray.mesh.count<drops&&flashes.length>sparks);
 spray.clear();hit(2);spray.advance(.02,false);spray.mesh.getColorAt(0,ink);
 assert(ink.g>ink.r);
 for(let i=0;i<50;i++)hit(i%3);
 flashes.length=0;spray.advance(.01,false);
 assert(spray.mesh.count+flashes.length<=160);
 spray.advance(.02,true);assert(!spray.mesh.visible);
 spray.advance(.65,false);assert.equal(spray.mesh.count,0)
}
const p={id:0,role:0,form:0,x:0,y:0,z:0,pitch:0,yaw:0,vx:0,vy:0,vz:0,step:0,blade:true,draw:0,strike:0};
Sim.updateBrace(p,{yaw:0,pitch:0,blade:true,block:true});
for(const [yaw,pitch,expected] of [[0,0,true],[.93,0,true],[0,-.96,false],[1.1,0,false],[Math.PI,0,false]]){
 const v=Sim.aim(yaw,pitch);
 assert.equal(Sim.facingGuard(p,v.x,v.y,v.z),expected);
}
Sim.updateBrace(p,{blade:true,block:true,draw:true});
assert(!Sim.facingGuard(p,0,0,-1));
{
 const wielder={...p,team:0,cut:2,hitSet:new Set()};
 const front={...p,team:0,id:1,z:-.81},guard={...p,team:1,id:2,z:-1.55,yaw:Math.PI,brace:6};
 const behind={...p,team:1,id:3,z:-2.33};
 const contacts=[],hand={x:0,y:1.26,z:-.55},v={x:0,y:0,z:-1};
 const trace=targets=>Sim.bladeContacts(wielder,targets,-1,hand,v,1.67,contacts);
 for(const targets of [[behind,guard,front],[front,behind,guard],[guard,behind,front]]){
 assert(Math.abs(trace(targets)-.55)<1e-8);
 assert.deepEqual(contacts.map(c=>c.q.id),[1])
 }
 guard.yaw=0;
 assert.equal(trace([wielder,front,guard,behind]),1.67);
 assert.deepEqual(contacts.map(c=>c.q.id),[1,2,3]);
 wielder.cut=1;
 trace([wielder,front,guard,behind]);
 assert.deepEqual(contacts.map(c=>c.q.id),[2,3])
}
for(const pitch of [-1.52,-.4,0,.7,1.52])for(const draw of [0,6,23,24]){
 const q={...p,pitch,draw,cut:draw===24?2:1,strikeYaw:0,strikePitch:pitch};
 const pose=Sim.bladePose(q);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 let length=0,turn=0,prev;
 for(let t=1;t<=Sim.bladeDuration(q.cut);t++){
 const {a,b,active}=Sim.bladePose(q,t);
 assert(Math.abs(dist(a,b)-1.67)<1e-8);
 if(t===1){assert(dist(a,pose.a)<1e-8);assert(dist(b,pose.b)<1e-8)}
 if(t===Sim.bladeDuration(q.cut)){
 const rest=Sim.bladePose({...q,draw:0});
 assert(dist(a,rest.a)<1e-8&&dist(b,rest.b)<1e-8)
 }
 length+=Sim.fangMotion(q,t).stride;
 if(active&&q.cut===2){
 const yaw=Math.atan2(b.x-a.x,a.z-b.z);
 if(prev!==undefined)turn+=Math.atan2(Math.sin(yaw-prev),Math.cos(yaw-prev));
 prev=yaw
 }
 }
 assert(Math.abs(turn-(q.cut===2?2*Math.PI:0))<1e-8);
 assert(Math.abs(length-(q.cut===1?Sim.S:0))<1e-8)
}
for(const form of [0,1,2])for(const [y,bone] of [[1.14,1],[1.55,2],[.62,11]]){
 const edge=[-3,[0,y,.8],[0,y,0],[0,y,-.8],[1,0,0]];
 const event=['kill',1,0,false,[0,0,0,0,0,0,false,0,0,0,form,0,[4,1,0],false],0,edge];
 const d=rig.death({...p,blade:false},event,0);
 const {group,cuts}=d.split;
 assert(cuts[bone]);
 assert.equal(group.length,d.j.length);
 for(const {a,b} of d.links)assert.equal(group[a],group[b]);
 for(const {left,right} of Object.values(cuts)){
 assert.notEqual(group[left],group[right]);
 assert(d.j[left].distanceTo(d.j[right])<1e-8);
 assert(d.prev[left].distanceTo(d.prev[right])>.0001)
 }
 event[6]=null;
 assert.equal(rig.death(p,event,0).split,null);
}
for(const type of ['standard','phong'])for(const normals of [true,false]){
 const material=fossilFinish({isMeshStandardMaterial:type==='standard'},null,normals);
 const shader={...T.ShaderLib[type],uniforms:{}};
 material.onBeforeCompile(shader);
 assert(shader.vertexShader.includes('vFossil='));
 assert(shader.fragmentShader.includes('diffuseColor.rgb*=mix(boneTone'));
 assert(shader.fragmentShader.includes('mix(baseBone,diffuseColor.rgb,relief)'));
 assert.equal(shader.fragmentShader.includes('vec3 slope='),normals);
 assert.equal(shader.fragmentShader.includes('roughnessFactor=mix(.94'),type==='standard')
}
console.log('Guard angles and order, friendly contact, blade length, release continuity, lunge distance, turn, cut constraints and shader variants passed');
{
 const v={kneelAt:11,facing:Math.PI*.57};
 for(const form of [0,1,2]){
  const p={id:1,form,x:3,y:8,z:5,pitch:-.2,yaw:-.23,vx:0,vz:0,ground:true,step:2,role:0};
  const kneel=rig.kowtow(p,v,12),bow=rig.kowtow(p,v,14),floor=p.y;
  for(let f=0;f<=180;f++){
   const {j}=rig.kowtow(p,v,11+f/60);
   assert(j.every(a=>Number.isFinite(a.x+a.y+a.z)&&a.y>=floor),'finite, above floor');
   for(let i=0;i<2;i++){
    assert(j[9+i].distanceTo(j[11+i])<.44);
    assert(j[11+i].distanceTo(j[13+i])<.44)
   }
  }
  for(const k of [11,12])assert(kneel.j[k].y<floor+.15);
  for(const k of [7,8])assert(bow.j[k].y<floor+.09);
  assert(kneel.j[2].y>floor+1.1);if(form===2)assert(bow.j[1].y>floor+.45&&bow.j[1].y<floor+.55,'bell clears the deck');
  else assert(bow.j[2].y<floor+.24,'helmet near the ground');
  const target=bow.j[2].clone().sub(bow.j[0]);
  assert(target.dot(bow.ahead)>.62,'bow toward the duelist');
  if(form===2)assert.equal(bow.j.length,43);
  const d=rig.release(bow,14);
  assert(d.j.every((a,i)=>a.distanceTo(bow.j[i])<.001),'no discontinuity at exile');
  const saved=rig.topple(bow,.79,true);
  assert(saved.j[0].y<floor+.2&&saved.j[1].y<floor+.2);
  const champ={...p,yaw:0,x:0,z:0};
  const kneeling=rig.kowtow({...champ,z:-1.63},{facing:Math.PI,kneelAt:0},.96);
  for(const t of [-.54,-.3,0,.2,.29]){
   const stroke=rig.sentence(champ,t);
   assert(Math.abs(stroke.a.distanceTo(stroke.b)-1.67)<1e-5);
   assert(stroke.j.every(q=>Number.isFinite(q.x+q.y+q.z)));
   if(t===0){
    const near=new T.Line3(stroke.a,stroke.b).closestPointToPoint(kneeling.j[1],true,new T.Vector3());
    assert(near.distanceTo(kneeling.j[1])<.13)
   }
  }
  assert.equal(p.yaw,-.23,'cosmetic pose leaves the player untouched')
 }
 console.log('Pass: three forms kneel, fold and release from the same joints')
}

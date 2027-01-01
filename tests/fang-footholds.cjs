'use strict';
const assert=require('node:assert/strict');
const S=require('../Turmalin/dist/sim.js'),Net=require('../Turmalin/dist/net.js');
const T=require('../Turmalin/dist/three.min.js'),{bladeSpray}=require('../Turmalin/dist/render.js');
function room(level=0,role=0){
 const w=new S.World(2);w.players.forEach(p=>p.bot=false);
 const [p,q]=w.players;w.room(.5,.5,level,0);
 Object.assign(p,{role,x:6.4,y:level*8+.375,z:3,lift:-1,ground:true,yaw:0,pitch:0,blade:true,shield:0});
 return {w,p,q}
}
function stab(w,p,draw=0){
 for(let i=0;i<draw;i++)w.step({[p.id]:{yaw:0,pitch:0,blade:true,draw:true}});
 for(let i=0;i<34;i++){
 w.step({[p.id]:{yaw:0,pitch:0,blade:true,cut:i===0?1:0}});
 if(w.fangs.length)break
 }
}
function land(w,q,f){
 Object.assign(q,{x:f.a.x,y:f.a.y+.55,z:f.a.z-.6,vx:0,vz:0,vy:-5,lift:-1,ground:false,dash:8,flight:100,compact:1,safeFall:1,jet:2,shield:0});
 for(let i=0;i<24&&q.fangFoot<0;i++)w.step();
 assert(q.ground);assert.equal(q.fangFoot,f.owner);assert.equal(q.jet,S.huntTicks)
}
{
 const {w,p,q}=room();stab(w,p);assert.equal(w.fangs.length,1);
 const f=w.fangs[0];assert.equal(f.owner,p.id);assert.equal(p.strike,0);
 assert(Math.abs(Math.hypot(f.a.x-f.b.x,f.a.y-f.b.y,f.a.z-f.b.z)-1.67)<1e-8);
 assert(w.events.some(e=>e[0]==='fangLodge'));
 w.step({0:{yaw:0,pitch:0,blade:true,block:true,draw:true}});assert.equal(p.brace,0);assert.equal(p.draw,0);
 land(w,q,f);
 for(let i=0;i<90;i++)w.step({1:{yaw:Math.PI/2,pitch:1.2,wind:true}});
 assert(q.ground&&q.fangFoot===0);
 w.step({1:{yaw:Math.PI/2,pitch:1.2,launch:true}});
 assert(q.dash>0&&q.vy>0&&!q.ground&&q.fangFoot<0&&q.jet===0);
 // A late join sees the same fixed pose. Prediction can recall immediately.
 const state=Net.unpack(Net.pack(w,true).buffer);
 const client=new S.World(2);client.syncRooms(state.cells);client.fangs=state.fangs;
 Object.assign(client.players[0],state.players[0]);Object.assign(client.players[1],state.players[1]);
 assert.equal(state.fangs.length,1);assert.equal(state.fangs[0].owner,0);
 assert(Math.abs(state.fangs[0].a.y-f.a.y)<.001);
 client.predict(client.players[0],{yaw:0,pitch:0,blade:true,cut:1});
 assert.equal(client.fangs.length,0);assert.equal(client.players[0].strike,0);
 // Recall removes the platform and immediately drops a player standing there.
 land(w,q,f);w.step({0:{yaw:0,pitch:0,blade:true,cut:1}});
 assert.equal(w.fangs.length,0);assert(!q.ground&&q.fangFoot<0);
 assert.equal(p.strike,0);assert(w.events.some(e=>e[0]==='fangRelease'));
}
for(const role of [1,2]){const {w,p}=room(0,role);stab(w,p);assert.equal(w.fangs.length,0)}
{const {w,p}=room();stab(w,p,S.fangTicks);assert.equal(w.fangs.length,0,'sweeps do not lodge')}
{
 const {w,p,q}=room();stab(w,p);const f=w.fangs[0];land(w,q,f);
 const wall=w.fangWalls.get(f.key);wall.off=true;w.syncFangs();
 assert.equal(w.fangs.length,0);assert(!q.ground);
}
{
 const {w,p}=room(1);stab(w,p);const f=w.fangs[0],y=f.a.y,id=w.cells[0][6];
 const cells=w.cells.map(c=>c.slice());cells[0][2]=0;w.rebuild(cells);
 assert.equal(w.fangs[0].a.y,y-8);assert(w.cellById.has(id));
 w.rebuild([]);assert.equal(w.fangs.length,0);
}
{
 const {w,p}=room();stab(w,p);w.hurt(p,p,200);
 assert.equal(w.fangs.length,0,'death clears the blade');
}
{
 const {w,p}=room();Object.assign(p,{x:4.7,y:8,z:4.3,shield:0,form:0});
 w.crush(p);let e=w.events.find(e=>e[0]==='crushDrip');assert(e&&p.dead);
 assert.equal(e[1],w.cells[0][6]);assert(Math.abs(e[2]-4)<S.Room.cross.A&&Math.abs(e[3]-4)<S.Room.cross.A);
 const state=Net.unpack(Net.pack(w,true).buffer);
 assert.deepEqual(state.events.find(e=>e[0]==='crushDrip').slice(0,2),e.slice(0,2));
}
{
 const w=new S.World(1),p=w.players[0];p.shield=0;w.crush(p);
 assert(!w.events.some(e=>e[0]==='crushDrip'),'no drips in an empty shaft');
}
{
 const spray=bladeSpray(T,new T.Scene(),()=>.5,'',{value:720},()=>assert.fail('drips do not create sparks'));
 spray.drip([0,8,0],0,1);spray.advance(.25,false);
 assert.equal(spray.mesh.count,1);const m=new T.Matrix4(),ink=new T.Color();
 spray.mesh.getMatrixAt(0,m);spray.mesh.getColorAt(0,ink);
 assert(m.elements[13]<8&&m.elements[13]>1&&ink.r>ink.g);
 spray.advance(.75,false);assert.equal(spray.mesh.count,0);
}
console.log('Pass: Fang lodging, sweep/Lance/Reflux exclusions, cross-team footing, full Huntjump, snapshot/predicted recall, hatch and collapse cleanup, lethal crush hatch drips and bounded particles');

'use strict';
const assert=require('node:assert/strict');
const S=require('../Turmalin/dist/sim.js'),Net=require('../Turmalin/dist/net.js');
function arena(n=3){
 const w=new S.World(n);
 for(const p of w.players)Object.assign(p,{bot:false,shield:0,lift:-1,ground:true,yaw:0,pitch:0});
 return w
}
function place(p,x,y,z,yaw=0){Object.assign(p,{x,y,z,yaw,shield:0,lift:-1,ground:true,pitch:0,vx:0,vy:0,vz:0})}
function seal(w,cell,i,closed){
 const face=S.Room.cross.faces[i],pt=[8*cell[0],8*cell[2]+4,8*cell[1]];
 pt[face.n]+=face.s*4;
 const gate=w.gates.get(pt.join(','));gate.sealed=closed;w.setGate(gate);w.revision++
}
function rig(w,p,ticks=120){
 w.rigBomb(p,{rig:true,prime:true});
 for(let i=1;i<ticks;i++)w.rigBomb(p,{prime:true});
 w.rigBomb(p,{arm:true});w.stepBombs();return w.bombs[0]
}
function core(){
 const w=arena(5),p=w.players[0];
 w.room(.5,.5,10,0,0,1,7);place(p,6,80.375,6);p.role=1;
 return w
}
{
 const w=core(),p=w.players[0],cell=w.cells[0];
 p.role=0;assert.equal(rig(w,p,1),undefined);
 p.role=1;w.room(-.5,.5,10,0,0,2,8);p.x=-6;assert.equal(rig(w,p,1),undefined);
 p.x=6;p.res=0;assert.equal(rig(w,p,1),undefined);p.res=60;
 w.rigBomb(p,{rig:true,prime:true});w.rigBomb(p,{prime:true,repeated:true});
 assert.equal(p.rigTicks,1);
 const armed=Net.unpack(Net.pack(w,true).buffer).players[0];assert.equal(armed.rigId,7);
 const b=rig(w,p);assert.equal(p.res,0);assert.equal(b.range,6);
 for(let i=0;i<6;i++)assert(b.jets[i*9+4]>=4);
 for(const dx of [-8,0,8])for(const dz of [-8,0,8])assert(S.inFire(b,{x:4+dx,y:112,z:4+dz}));
 assert(!S.inFire(b,{x:20,z:4,y:112}));assert(!S.inFire(b,{x:4,y:144,z:4}));
 seal(w,cell,3,true);w.stepBombs();assert(!S.inFire(b,{x:4,z:4,y:96}));
 for(let i of [1,2])seal(w,cell,i,true);
 w.stepBombs();assert.equal(b.open,3);assert.equal(b.range,12);
 for(let i=0;i<6;i++)seal(w,cell,i,i!==3);
 w.stepBombs();assert.equal(b.range,36);assert(S.inFire(b,{x:4,z:4,y:252}));
 w.room(.5,.5,12,0,0,3,9);seal(w,w.cells.at(-1),3,true);w.stepBombs();
 assert(!S.inFire(b,{x:4,y:112,z:4}));assert(S.inFire(b,{x:12,y:112,z:4}));
 const peers=Net.unpack(Net.pack(w,true).buffer);assert.deepEqual(peers.bombs[0].jets,b.jets);
 const [owner,near,friend,far,safe]=w.players;
 place(near,4,94,4);place(friend,4,94,4);place(far,12,220,4);place(safe,28,140,4);
 w.t=b.end;w.stepBombs();
 assert(owner.dead&&near.dead);assert.equal(friend.hp,100);assert(far.hp<100&&far.hp>0);
 assert.equal(safe.hp,100);assert.equal(w.cells.length,3);
 console.log('Six 3×3 arms, charge, ammo, distance, routing, friendly immunity, self-damage, snapshots passed')
}
for(const before of [true,false]){
 const w=core(),p=w.players[0],cell=w.cells[0];
 w.room(.5,.5,11,0,0,1,8);w.room(1.5,.5,11,0,0,1,9);
 if(before)for(let i=0;i<6;i++)seal(w,cell,i,true);
 const b=rig(w,p,30);
 if(!before)for(let i=0;i<6;i++)seal(w,cell,i,true);
 place(p,-22,64,-22);place(w.players[1],6,88.375,6);
 for(let tick=1;tick<=S.crucible.fuse;tick++){w.t=tick*S.dt;w.stepBombs()}
 assert.equal(w.bombs.length,0);assert.equal(w.cores.size,0);
 assert.deepEqual(w.cells.map(c=>[c[6],c[2]]),[[8,10],[9,11]]);
 assert.equal(w.players[1].y,80.375);assert.equal(w.players[1].hp,100);
 assert.deepEqual(w.score,[0,0]);assert(w.events.filter(e=>e[0]==='toll').length>=6)
}
console.log('Sealing before or after arming removes exactly one core with no payout and carries riders down');
function gallery(){
 const w=arena(2),[p,q]=w.players;p.role=2;q.role=0;
 place(p,43,16,6);place(q,43,16,-3,Math.PI);return w
}
function rocket(heavy=false){
 return {type:5,owner:1,team:1,x:43,y:17,z:4.15,life:5,uid:31,heavy,vx:0,vy:0,vz:20,chargeTicks:600}
}
{
 const w=gallery(),[p,q]=w.players;
 w.toggleWard(p);const m=w.wards[0];assert(m.carried);w.toggleWard(p);assert(!m.carried);
 w.fire(q,{ads:true});assert.equal(m.hp,272);assert.equal(p.hp,100);
 const r=rocket();w.stepRound(r);assert(r.spent);assert.equal(m.hp,87);assert.equal(p.hp,100);
 w.toggleWard(p);assert(m.carried);assert.equal(m.hp,87);
 w.railShot(q,{});assert.equal(w.wards.length,0);assert.equal(p.stats.absorbed,300);assert(p.wardCD>0);
 w.toggleWard(p);assert.equal(w.wards.length,0)
}
{
 const w=gallery(),[p,q]=w.players;
 w.toggleWard(p,true);const m=w.wards[0];assert(m.mirror);w.toggleWard(p,true);assert.equal(w.wards.length,1);
 const o={x:42,y:17,z:3},v={x:.6,y:0,z:.8},hit=w.wardHit(o,v,6,0),out=w.reflect(hit,v);
 assert(Math.abs(out.v.x-.6)<1e-6&&Math.abs(out.v.z+.8)<1e-6);
 w.fire(q,{ads:true});assert(q.hp<100&&p.hp===100);
 const r=rocket();w.stepRound(r);assert(r.vz<0&&!r.spent);assert.equal(r.owner,0);
 w.railShot(q,{});assert(q.dead);assert.equal(p.hp,100);assert(w.events.some(e=>e[0]==='railEcho'));
 assert.equal(m.hp,300);w.stepRound(rocket(true));assert(!w.wards.length)
}
{
 const w=gallery(),[p,q]=w.players;
 w.toggleWard(p,true);place(q,43,16,3,Math.PI);
 for(let i=0;i<50;i++)w.step({1:{yaw:Math.PI,pitch:0,blade:true,cut:i===0?1:0}});
 assert(!w.wards.length,'melee must shatter a mirror')
}
console.log('Aegis, rail return, specular angle, explosive and melee counters passed');
{
 const w=gallery(),[p,q]=w.players;
 p.blade=true;p.brace=3;
 for(let i=0;i<8;i++){q.cd=0;w.fire(q,{ads:true})}
 assert.equal(p.pellets,8);assert.equal(p.hp,100);
 q.cd=0;w.fire(q,{ads:true});assert(p.hp<100);
 w.trigger(p,{blade:true,cut:1});assert(!p.strike&&!p.pellets);assert(q.hp<100);
 p.cd=0;
 const r=rocket();r.z=5.39;r.life=.72;w.stepRound(r);
 assert(p.held&&p.held.life<.72);const left=p.held.life;
 assert(Net.unpack(Net.pack(w,false).buffer).players[0].held);
 w.trigger(p,{blade:true,cut:1});assert(!p.held);assert.equal(w.rounds[0].life,left);assert(w.rounds[0].vz<0)
}
{
 const w=gallery(),[p]=w.players;
 p.held=rocket();p.held.life=.01;w.step();assert(p.dead&&!p.held);
}
console.log('Reflux capacity, spread, unmodified timer, network and lethal expiry passed');
{
 const w=gallery(),[p,q]=w.players;
 w.toggleWard(p,true);place(q,43,16,.5,Math.PI);
 const walk=()=>({yaw:Math.PI,pitch:0,z:1,x:0,run:true});
 for(let i=0;i<60;i++)w.step({1:walk()});
 assert(q.z<4.2&&q.z>3.5,'planted mirror must stop a runner');
 for(let i=0;i<152;i++){
 const u=walk();w.vaultWard(q,u);w.step({1:u})
 }
 assert(q.z>5,'bot must clear a planted shield on a gallery');assert(q.stats.jumps>0)
}
console.log('Planted shield collision and bot vault passed')
{
 // Exercise the host's actual input sanitization, held-key extrapolation,
 // different class meanings of slot 6, and the sparse fields on the wire.
 const host=new Net.Host(2),w=host.w;
 const a=host.join('a',{role:1}),b=host.join('b',{role:2});
 const p=w.players[a],q=w.players[b];
 w.room(.5,.5,2,0,0,4,7);place(p,6,16.375,6);place(q,43,16,6);
 const input=(key,seq,extra)=>host.input(key,[{seq,yaw:0,pitch:0,...extra}]);
 input('a',1,{prime:true,rig:true});input('b',1,{rig:true});
 let last;const step=()=>host.step((id,ack,frame)=>{last=Net.unpack(frame.buffer)});
 step();step();step();
 assert.equal(last.players[a].rigTicks,1);assert(last.wards[0].carried);
 input('b',2,{rig:true});input('a',2,{arm:true,rigTicks:999});
 step();step();step();
 assert(last.bombs[0].power<.01);assert(!last.wards[0].carried);
 place(q,43,16,-7);input('b',3,{mirror:true});step();step();step();
 assert(last.wards.some(m=>m.mirror));
 host.leave('a');assert(!w.bombs.length);
 console.log('Host: authoritative charging, release, input loss, shield placement, snapshots and disconnect passed')
}
for(const mirror of [false,true]){
 const w=core(),[owner,covered,medic,exposed,front]=w.players;
 const b=rig(w,owner);place(owner,30,16,-24);
 place(covered,15,82,4);place(exposed,15,82,12);place(front,11,82,4);front.team=1;
 const screen={owner:medic.id,team:1,x:13,y:80,z:4,yaw:-Math.PI/2,mirror,hp:300};
 const backup={...screen,x:24,hp:300};
 w.wards=[backup,screen];
 w.stepBombs();
 assert(!S.inFire(b,covered));assert(S.inFire(b,exposed)&&S.inFire(b,front));assert.equal(screen.hp,300);
 screen.yaw=0;w.stepBombs();assert(S.inFire(b,covered),'edge-on shields leave a lane open');
 screen.yaw=-Math.PI/2;w.t=b.end;w.stepBombs();
 assert.equal(covered.hp,100);assert(exposed.dead&&front.dead);
 assert.equal(backup.hp,300,'only the first screen takes the blast');
 assert.equal(screen.hp,mirror?300:300-Math.ceil(230/(1+Math.hypot(9,4-S.aegis.height/2)/23)));
 assert.equal(b.jets[13],.625);assert.equal(b.jets[14],4);
 if(mirror)assert(w.events.some(e=>e[0]==='ripple'))
}
console.log('Crucible stops at first facing shield, leaves adjacent lanes live and drains Aegis once')

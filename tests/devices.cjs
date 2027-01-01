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
 const b=rig(w,p);assert.equal(p.res,0);assert.equal(b.range,3);
 assert.deepEqual(b.jets,[3,3,3,3,3,3]);
 for(const {dir} of S.Room.cross.faces){
 const [x,y,z]=dir;
 for(const n of [1,2,3,4])assert.equal(S.inFire(b,{x:4+x*8*n,y:83+y*8*n,z:4+z*8*n}),n<=3)
 }
 for(const dx of [-8,0,8])for(const dz of [-8,0,8]){
 assert.equal(S.inFire(b,{x:4+dx,y:96,z:4+dz}),!dx&&!dz)
 }
 assert(!S.inFire(b,{x:12,y:83,z:12}));
 for(const i of [0,1,4,5,2]){
 seal(w,cell,i,true);w.stepBombs();
 assert.equal(b.range,[0,10,5,3,3,3,3][b.open]);
 assert.equal(b.jets[i],0);assert.equal(b.jets[3],b.range)
 }
 assert(S.inFire(b,{x:4,z:4,y:163}));assert(!S.inFire(b,{x:4,z:4,y:171}));
 w.room(.5,.5,12,0,0,3,9);seal(w,w.cells.at(-1),3,true);w.stepBombs();
 assert(!S.inFire(b,{x:4,y:112,z:4}));assert(!S.inFire(b,{x:12,y:112,z:4}));
 seal(w,w.cells.at(-1),3,false);w.stepBombs();
 const peers=Net.unpack(Net.pack(w,true).buffer);assert.deepEqual(peers.bombs[0].jets,b.jets);
 const [owner,near,friend,far,safe]=w.players;
 place(near,4,94,4);place(friend,4,94,4);place(far,4,162,4);place(safe,12,96,4);
 w.t=b.end;w.stepBombs();
 assert(owner.dead&&near.dead);assert.equal(friend.hp,100);assert(far.hp<100&&far.hp>0);
 assert.equal(safe.hp,100);assert.equal(w.cells.length,3);
 console.log('Single-room rays, 10/5/3 reach, charge, ammo, distance, routing, friendly immunity, self-damage, snapshots passed')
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
for(const crouch of [false,true]){
 const w=gallery(),[p,q]=w.players;
 p.crouch=crouch;w.toggleWard(p);
 w.step({0:{yaw:0,pitch:0,crouch},1:{yaw:Math.PI,pitch:0,fire:true,ads:true}});
 assert.equal(p.hp,100);assert.equal(w.wards[0].hp,272);
 assert(Math.abs(p.kz-S.gunForce(q,true)*(crouch?.72:1))<.01);
 const snap=Net.unpack(Net.pack(w,true).buffer).players[0];
 assert(Math.abs(snap.vz-p.vz)<.01&&Math.abs(snap.kz-p.kz)<.01)
}
{
 const w=gallery(),[p,q]=w.players;
 w.toggleWard(p);w.railShot(q,{});
 assert.equal(p.hp,100);assert.equal(p.kz,13);
 assert.equal(w.wards[0].hp,150)
}
for(const mirror of [false,true]){
 const w=arena(),[owner,shooter,leaning]=w.players;
 place(owner,43,16,6);owner.role=2;
 place(shooter,43,16,-3,Math.PI);shooter.role=0;
 w.toggleWard(owner,mirror);if(!mirror)w.toggleWard(owner);
 const m=w.wards[0];place(leaning,m.x,16,m.z+.4);
 w.fire(shooter,{ads:true});
 assert.equal(leaning.hp,100);assert.equal(owner.kz,0,'a distant owner feels no shove');
 assert(Math.abs(leaning.kz-S.gunForce(shooter,true)*(mirror?2:1))<.01);
 assert.equal(m.hp,mirror?300:272)
}
for(const heavy of [false,true]){
 const w=arena(),[p,q,friend]=w.players;
 p.role=2;place(p,43,16,6);place(q,43,16,-22);place(friend,43,16,7);
 w.toggleWard(p);w.stepRound(rocket(heavy));
 assert.equal(p.hp,100);assert.equal(friend.hp,100);assert.equal(friend.vz,0);
 assert.equal(p.kz,14);assert.equal(p.vz,heavy?22:14); // Shared blast speed limit
 assert.equal(p.ground,!heavy);assert.equal(w.wards.length,heavy?0:1)
}
console.log('Shield impulse, crouching, network momentum, planted contact, reflection and rocket throws passed');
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
 assert(!S.inFire(b,covered));assert(!S.inFire(b,exposed)&&S.inFire(b,front));assert.equal(screen.hp,300);
 screen.yaw=0;w.stepBombs();assert(S.inFire(b,covered),'edge-on shields leave a lane open');
 screen.yaw=-Math.PI/2;w.t=b.end;w.stepBombs();
 assert.equal(covered.hp,100);assert(exposed.hp===100&&front.dead);
 assert.equal(backup.hp,300,'only the first screen takes the blast');
 assert.equal(screen.hp,mirror?300:300-Math.ceil(230/(1+Math.hypot(9,4-S.aegis.height/2)/23)));
 assert.equal(b.jets[1],.625);assert.equal(b.jets[5],3);
 if(mirror)assert(w.events.some(e=>e[0]==='ripple'))
}
console.log('Crucible stops at first facing shield, spares adjacent lanes and drains Aegis once')
{
 const w=core(),p=w.players[0];
 for(const i of [0,1,2,4,5])seal(w,w.cells[0],i,true);
 const b=rig(w,p,60);
 assert.equal(b.range,10,'half charge into one vent');
 seal(w,w.cells[0],1,false);w.stepBombs();
 assert.equal(b.range,5,'two open vents share the reach at any charge');
 seal(w,w.cells[0],1,true);w.stepBombs();assert.equal(b.range,10)
}
{
 const hp=[1,60,120].map(ticks=>{
 const w=core(),[owner,target]=w.players;
 for(const i of [0,1,2,4,5])seal(w,w.cells[0],i,true);
 const b=rig(w,owner,ticks);
 place(target,4,163,4);place(owner,30,16,-24);
 w.t=b.end;w.stepBombs();
 assert.equal(b.jets[3],10);
 return target.hp
 });
 assert(hp[0]<100&&hp[0]>hp[1]&&hp[1]>hp[2],'more charge deals more damage in the tenth cube')
}
{
 const w=gallery(),[p,q]=w.players;
 w.toggleWard(p);const m=w.wards[0];
 for(const pitch of [0,.38,1.52,-.72,-1.52]){
 for(const yaw of [0,1.2,2.1,-.8]){
 p.yaw=yaw;p.pitch=pitch;S.carryWard(m,p);
 const {normal:n,right,up}=S.wardBasis(m),v={x:-n.x,y:-n.y,z:-n.z};
 const eye=(u,h)=>({x:m.x+right.x*u+up.x*h+4*n.x,y:m.y+S.aegis.height/2+up.y*h+4*n.y,z:m.z+right.z*u+up.z*h+4*n.z});
 assert(Math.abs(w.wardHit(eye(2.39,1.27),v,6,q.team).t-4)<1e-6);
 assert(!w.wardHit(eye(2.41,0),v,6,q.team));assert(!w.wardHit(eye(0,-1.28),v,6,q.team));
 assert(!w.wardHit(eye(0,0),v,6,p.team))
 }}
 p.yaw=0;p.pitch=1.52;S.carryWard(m,p);
 const down={x:0,y:-1,z:0};
 assert(w.wardHit({x:p.x,y:25,z:p.z},down,10,q.team));
 assert(!w.wardHit({x:p.x,y:17,z:0},{x:0,y:0,z:1},8,q.team));
 assert.equal(Net.unpack(Net.pack(w,true).buffer).wards[0].pitch,1.52);
 p.ground=false;w.toggleWard(p);assert(m.carried&&m.pitch===1.52);
 p.ground=true;w.toggleWard(p);assert(!m.carried&&!m.pitch);
 assert(!w.wardHit({x:p.x,y:25,z:p.z},down,10,q.team));
 w.toggleWard(p);const spear={x:p.x,y:20,z:p.z,wait:0,owner:q.id,team:q.team};
 for(let i=0;i<4&&spear.wait>=0;i++)w.stepSpear(spear);
 assert.equal(p.hp,100);assert.equal(m.hp,100);assert(spear.wait<0);assert(p.vy<0)
}
{
 const w=arena(2),[p]=w.players;
 place(p,4,10,4);p.role=2;w.toggleWard(p);
 w.spears.push({serial:8,id:p.id,x:4,y:10,z:4,wait:.01,miss:false});
 w.step({0:{yaw:0,pitch:1.52}});
 assert.equal(p.hp,100);assert.equal(w.wards[0].hp,100);
 assert(!w.spears.length&&!w.events.some(e=>e[0]==='impale'))
}
{
 const w=core(),[owner,medic]=w.players;medic.role=2;
 place(medic,4,65,4);medic.pitch=1.52;w.toggleWard(medic);
 const b=rig(w,owner);assert(!S.inFire(b,medic));assert(b.jets[2]<2);
 medic.pitch=0;S.carryWard(w.wards[0],medic);w.stepBombs();assert(S.inFire(b,medic));
 medic.pitch=1.52;S.carryWard(w.wards[0],medic);w.t=b.end;w.stepBombs();
 assert(medic.vy<0,'overhead Aegis transmits vertical fire pressure');
 assert.equal(medic.hp,100);assert(medic.stats.absorbed>0)
}
console.log('Partial charge, tilted corners, overhead fire, exposed front, placement, return, spear and vertical Crucible protection passed')

function sever(n=4,{ticks=120,brace=false,team=0,z=.5,rival=false}={}){
 const w=arena(),p=w.players[0];
 w.room(.5,z,3,team,0,1,7);place(p,6,24.375,z*8+2);p.role=1;p.team=team;
 for(let h=0;h<n;h++)w.room(.5,z,4+h,h%2,0,(h+2)%7,8+h);
 if(brace)w.room(1.5,z,5,0,0,0,31);
 const b=rig(w,p,ticks);
 for(let i=0;i<6;i++)seal(w,w.cells[0],i,true);
 if(rival){
  w.room(-2.5,-2.5,4,1,0,1,32);
  assert.equal(w.entry.y,(n+4)*8);
  assert(w.enter(w.players[2]))
 }
 place(p,-22,64,-22);w.t=b.end;w.stepBombs();
 return w
}
function land(w){
 for(let f=0;f<600&&!w.tower.locked;f++)w.stepTower();
 assert(w.tower.locked);
 const poses=w.tower.poses;
 w.landTower();
 assert(!w.tower);
 for(const a of poses){
  const c=w.cells.find(r=>r[6]===a.serial);
  assert(c);assert.equal(c[5],a.shape);
  assert(Math.hypot(a.x-8*c[0],a.z-8*c[1],a.y-8*c[2])<1e-5)
 }
}
for(const opt of [{ticks:119},{brace:true}]){
 const w=sever(3,opt);assert(!w.tower);assert.equal(w.cells[0][2],3)
}
assert(!sever(0).tower);assert(!sever(7).tower);
for(const team of [0,1]){
 const w=sever(4,{team}),c=w.tower;
 assert.equal(c.plan.dz,team?1:-1);assert.equal(w.cells.length,0);
 assert.equal(w.stone(c.uid),c);assert(w.airborne.includes(c));
 assert(w.events.some(e=>e[0]==='timber'));
 w.stepTower({tilt:true});assert(!c.plan.upright);
 assert.deepEqual(Net.unpack(Net.pack(w,true).buffer).tower.plan,c.plan);
 for(let t=0;t<45;t++)w.stepTower();
 assert(c.freed&&c.angle>0);
 const old=c.heading;w.stepTower({rot:1});
 assert(Math.abs(c.heading-old)<.1);
 land(w);
 assert(w.cells.every(a=>a[2]===0&&a[1]!==.5));
 assert.equal(w.cells[0][7],1<<S.Room.cross.faces.find(f=>f.dir[0]===team*2-1).i);
 assert.deepEqual(w.score,[0,0])
}
{
 const w=sever(),c=w.tower;
 w.enter(w.players[1]);
 w.tick=Math.round(w.t/S.dt);
 const input={yaw:0,pitch:0};
 for(let i=0;i<45;i++)w.step({0:{...input,dx:1},1:input});
 assert.equal(c.plan.x,.5);
 w.step({1:{...input,tilt:true}});assert(c.plan.upright&&c.angle>0);
 w.step({1:{...input,dz:1}});assert.equal(c.plan.z,-.5);
 w.step({1:{...input,dx:1,drop:true}});
 assert(c.angle>0);assert.equal(c.plan.x,1.5);
 for(let i=0;i<420&&w.tower;i++)w.step({1:input});
 assert(!w.tower);assert(w.cells.every(a=>a[0]===1.5&&a[1]===-.5));
 assert.deepEqual(w.cells.map(a=>a[2]),[0,1,2,3])
}
{
 const w=sever(6);assert(w.tower);land(w);
 assert.equal(w.cells.length,6);assert(w.cells.every(a=>a[0]!==.5||a[1]!==.5))
}
console.log('Severed towers, limited steering, mask rotation, original footprint lock and pose handoff passed');
for(const cast of [false,true])for(const [role,pitch,blade,parry] of [
 [0,1.28,true,true],[3,1.1,true,true],[0,.9,true,false],[0,1.5,false,false],[1,1.2,true,false]
]){
 const w=arena(2),[q,p]=w.players;
 place(q,12,16,12);place(p,-35,12,-35);q.role=role;q.blade=blade;q.pitch=pitch;
 const s=cast?{x:12,y:18.3,z:12,owner:1,team:p.team,wait:0}:{x:12,y:16,z:12,wait:.001};
 s.serial=14;w.spears.push(s);
 w.step({0:{yaw:0,pitch,blade}});
 assert.equal(!!s.parried,parry);assert.equal(q.hp>0,parry);
 if(parry){
  assert(w.events.some(e=>e[0]==='deflect'));
  assert(!w.events.some(e=>e[0]==='impale'));
  const y=s.y;w.step({0:{yaw:0,pitch,blade:false}});assert(s.y>y);
  for(let i=0;i<70;i++)w.step({});
  assert(!w.spears.includes(s))
 }
}
console.log('Skyspear deflection, thrown and natural, tested with Fang drawn, no block input');
{
 const w=sever(4,{rival:true}),[trapper,rival,keeper]=w.players,c=w.tower;
 keeper.team=trapper.team=0;rival.team=1;
 assert.equal(w.control,keeper.id);
 assert.deepEqual([w.entry.x,w.entry.y,w.entry.z],[-22.5,40,-22.5]);
 assert(!w.enter(trapper));
 const u={yaw:0,pitch:0};
 w.tick=Math.round(w.t/S.dt);
 for(let i=0;i<34;i++)w.step();
 place(rival,w.entry.x,w.entry.y,w.entry.z);rival.lock=0;
 const time=c.time;
 w.step({1:{...u,use:true}});
 assert.equal(w.control,rival.id);assert(c.time>time);assert.equal(c.limit,2.6);
 w.step({1:{...u,tilt:true,dx:1},2:{...u,dx:-1}});
 assert(c.plan.upright);assert.equal(c.plan.x,1.5);
 w.step({1:{...u,drop:true}});
 const before=w.cursor.fall;
 w.step({1:{...u,dx:-1}});
 assert(w.tower&&w.cursor.fall<before);
 console.log('Highest surviving roof, same-team protection, mid-tip capture and remaining control window passed')
}
{
 const w=sever(3),c=w.tower,p=w.players[0];
 w.piece=2;assert(w.enter(p));
 Object.assign(w.cursor,{x:c.plan.x,z:c.plan.z,centered:false});
 assert(!w.landing().valid);
 Object.assign(w.cursor,{x:2.5,z:2.5,xw:20,zw:20,hard:true,owner:p.id});
 w.dispatch(p);
 const drop=w.drops[0],from=drop.base;
 w.tick=Math.round(w.t/S.dt);w.step();
 assert(drop.base<from);
 assert.equal(w.towerPlan(c,2.5,2.5,1,0,true),null);
 console.log('Concurrent flights keep falling and reserve their own columns')
}
{
 const w=sever(3),c=w.tower;
 let serial=100;
 for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++){
  if(c.plan.pts.some(([x,z])=>x===i&&z===j))continue;
  w.room(i,j,0,1,0,1,++serial)
 }
 for(let tick=0;tick<600&&!c.locked;tick++)w.stepTower();
 assert(c.locked);w.landTower();
 assert.equal(w.cells.length,0);
 assert.deepEqual(w.score,[2000,0]);assert.equal(w.players[0].stats.layers,1);
 assert.equal(w.players[0].stats.cost,0);
 console.log('Settling a severed tower pays a completed layer once without a new placement fee')
}

'use strict';
const assert=require('assert'),{World,box,ray,overlap}=require('../Turmalin/dist/sim.js'),Net=require('../Turmalin/dist/net.js');
function resolve(w,p){
 w.command(p,{drop:true});assert(w.cursor.hard);
 for(let i=0;i<660&&!w.cursor.locked;i++)w.command(p,{});
 assert(w.cursor.locked);w.settle()
}
function empty(n=1){let w=new World(n);for(let p of w.players)p.bot=false;w.items=[];return w}
function tick(w,n,inputs={}){for(let i=0;i<n;i++)w.step(inputs)}
function place(p,x,z,y=0){Object.assign(p,{x,z,y,ground:true,lift:-1,vx:0,vy:0,vz:0,shield:0})}
// Fresh matches stay empty through rain ticks. An idle client receives the same board.
{
 let server=new Net.Host(2,1);server.join(0,{name:'Keeper'});server.join(1,{name:'Watcher'});
 let arena=server.w,player=arena.players[0],client=empty(2),snapshot;
 function step(input={}){
 server.input(0,[{yaw:0,pitch:0,seq:arena.tick||0,...input}]);
 server.step((id,ack,frame)=>{if(id===1){
 snapshot=Net.unpack(frame.buffer);if(snapshot.cells)client.syncRooms(snapshot.cells)
 }})
 }
 for(let t=0;t<810;t++)step();
 assert(!arena.cursor&&!arena.piece&&!arena.cells.length&&!arena.items.length);
 assert(!client.cells.length&&!snapshot.cursor&&snapshot.control===-1);
 assert(!arena.boxes.some(b=>['roof','floor','deck','cover'].includes(b.k)));
 assert.equal(arena.blockRay({x:0,y:8,z:0},{x:0,y:-1,z:0},11),11);
 place(player,arena.entry.x,arena.entry.z,arena.entry.y);step({use:true});step();step();
 assert.equal(snapshot.control,0);assert(snapshot.cursor&&snapshot.cursor.shape===0);assert.equal(arena.cells.length,0);
 assert(arena.landing().valid);step({dx:1});step({drop:true});
 for(let t=0;t<550&&!arena.cells.length;t++)step();
 assert.equal(arena.cells.length,3);assert(arena.cells.every(c=>c[3]===0&&c[5]===0));
 assert.deepEqual(client.cells,arena.cells);
 for(let [i,j] of client.cells)assert(client.near({x:i*8,z:j*8}).some(b=>b.k==='floor'&&Math.abs(b.x-i*8)<4&&Math.abs(b.z-j*8)<4));
 arena.rain();assert(arena.items.length>0);
 console.log('Empty kickoff, idle snapshots, first capture, player placement, matching client and supply rain passed')
}
for(let team of [0,1]){
 let arena=new World(2),pl=arena.players[team],s=team?-1:1;
 for(let p of arena.players)p.bot=false;
 function move(x,z,near=0.28){
 for(let i=0;i<190;i++){
 let dx=x-pl.x,dz=z-pl.z,n=Math.hypot(dx,dz);if(n<near)break;
 arena.step({[team]:{yaw:Math.atan2(dx,-dz),pitch:0,z:1,run:n>1.3}})
 }
 assert(pl.ground&&pl.deaths===0&&Math.hypot(pl.x-x,pl.z-z)<near)
 }
 move(0,s*40.92);move(-9,s*40.92);move(-19,s*42.55);move(-42.45,s*42.55);move(-42.45,s*34);move(-44.1,s*33);move(-44.1,s*27.4);move(-42.45,s*22);move(-44.1,s*19);move(-44.1,s*10);move(-42.45,s*7);move(-42.45,arena.entry.z);
 for(let t=0;t<115&&arena.control<0;t++){
 let dx=arena.entry.x-pl.x,dz=arena.entry.z-pl.z;
 arena.step({[team]:{yaw:Math.atan2(dx,-dz),pitch:0,z:1,run:false,wind:t>=5&&t<10,launch:t===10}})
 }
 assert.equal(arena.control,team);assert.equal(arena.cells.length,0);
 if(arena.control>=0){
 arena.step({[team]:{exit:true,yaw:0,pitch:0}});
 for(let t=0;t<70;t++)arena.step({[team]:{yaw:Math.PI/2,pitch:0,z:1}})
 assert(pl.ground&&pl.x>40&&pl.hp===100&&pl.deaths===0)
 }
}
console.log('Both teams can run to the flag, jump onto DropIn and return from DropOut over lava');
let w=empty(2),[a,b]=w.players;
place(a,w.entry.x,w.entry.z,w.entry.y);w.step({0:{jump:true,yaw:0,pitch:0}});assert.equal(w.control,0);
place(b,w.entry.x,w.entry.z,w.entry.y);w.step({1:{use:true,yaw:0,pitch:0}});assert.equal(w.control,1);assert.equal(a.x,36);assert(a.y<0&&a.vy>12);assert.equal(w.outlet.y,-1.5);
let c=w.cells.length;w.cursor={x:1.5,z:1.5,shape:2,r:0,fall:5};w.items.push({x:12,y:0,z:12,life:30,kind:2,down:false});
resolve(w,b);assert.equal(w.cells.length,c+1);assert.equal(w.items[0].y,0);
w.cursor={x:1.5,z:1.5,shape:2,r:0,fall:5};resolve(w,b);assert.equal(w.height(1.5,1.5),2);
place(a,12,12);w.step();assert.equal(a.boost,12);
w.cursor={x:-4.5,z:-.5,shape:2,r:0,fall:5};assert(w.landing().valid);w.exit();
for(let [x,z,l] of w.cells)for(let axis of ['x','y','z'])for(let dir of [-1,1]){
 let v={x:0,y:0,z:0};v[axis]=dir;
 assert.equal(w.blockRay({x:x*8,z:z*8,y:l*8+4},v,4.2),4.2,'center aperture blocked')
}
let field=empty(),builder=field.players[0];field.enter(builder);
for(let y=0;y<32;y+=2){
 field.cursor={x:4.5,z:.5,shape:1,r:0,tilt:1,fall:5};assert(field.landing().valid);resolve(field,builder)
}
assert.equal(field.outlet.y,.375);assert.equal(field.entry.y,256);field.cursor={x:4.5,z:.5,shape:2,r:0,fall:5};assert(!field.landing().valid);field.exit();assert.equal(builder.y,.375);
tick(field,10);assert(builder.ground&&!builder.dead&&builder.y===.375);
for(let x of [-4.5,4.5])for(let z of [-4.5,4.5]){field.cursor={x,z,shape:2,r:0,fall:5};assert(field.landing().valid)}
console.log('10 × 10 × 32 reach, vertical rotation and safe return passed');
console.log('Flag takeover, clear aisles, protected paths, stacked rooms and buried loot passed');
w=empty();w.room(.5,1.5,0,0,0,2);w.room(3.5,1.5,0,0,0,2);a=w.players[0];place(a,6.3,12,8);tick(w,341);assert(a.warned&&!a.dead);tick(w,301);assert(a.dead>0);
w=empty();w.room(1.5,2.5,0,0,0,2);a=w.players[0];place(a,14.3,20,.375);tick(w,720);assert(!a.warned&&!a.dead);
w=empty(2);[a,b]=w.players;place(a,0,42);place(b,0,-42);w.trap(a);assert.equal(a.mag+a.res,30);tick(w,80);place(b,0,42);w.step();assert(b.dead);
a.lift=0;a.z=50;a.y=w.lifts[0].y;w.step();assert.equal(a.mag+a.res,90);
assert.equal(ray({x:0,y:0,z:0},{x:0,y:0,z:1},box(0,1,6,2,2,2),100),5);
for(let role of [0,1,2]){
 w=empty(2);[a,b]=w.players;place(a,0,42);a.role=role;a.hp=40;w.step({0:{skill:true,yaw:0,pitch:0}});
 assert([a.guard===4,a.scan===8,a.hp>=90][role]);if(role===1){w.trap(a);assert.equal(a.mag+a.res,40)}
}
console.log('Silent first miss, lethal repeat, roof protection, mines, ammo and abilities passed');
w=empty();a=w.players[0];let go={0:{yaw:0,pitch:0,z:1,run:true}};tick(w,54,go);assert(a.z<44&&a.z>40&&a.y===0);
// Aiming is sampled on release. Check neighboring times, saturation and different pitches.
const Sim=require('../Turmalin/dist/sim.js');
{
 const arena=empty(),p=arena.players[0],client=empty();
 arena.room(-2.5,-1.5,2,0);
 assert.equal(arena.outlet.y,16+Sim.Room.cross.T);
 arena.room(1.5,3.5,0,1);
 const first=arena.outlet;
 arena.room(1.5,3.5,1,1);
 arena.room(4.5,.5,0,0);
 assert.deepEqual(arena.outlet,first);
 assert(Math.abs(first.x-12)<3&&Math.abs(first.z-28)<3);
 client.syncRooms(Net.unpack(Net.pack(arena,true).buffer).cells);
 assert.deepEqual(client.outlet,first);
 arena.control=0;arena.exit();tick(arena,30);
 assert(p.ground&&!p.dead&&p.y===first.y&&p.x===first.x&&p.z===first.z);
 tick(arena,34,{0:{yaw:arena.exitYaw,pitch:0,z:1}});
 assert(p.ground&&!p.dead&&p.y===first.y&&p.x>first.x+2,'forward path avoids the floor hatch');
 arena.rebuild(arena.cells.slice(-1));assert(arena.outlet.x>32);
 arena.rebuild([]);assert.equal(arena.outlet.y,-1.5);
 console.log('DropOut tracks a solid floor inside the lowest room, through rebuilds and snapshots')
}
{
 // Cross an ascending service/express deck between two ticks, including
 // when the deck is moving faster than the jumper's upward velocity.
 for(const [id,tick0,vy] of [[6,252,-18],[6,252,9],[2,191,0],[6,1602,-50],[6,164, -20]]){
 const m=empty(),p=m.players[0],b=m.lifts[id];
 m.tick=tick0;m.t=tick0*Sim.dt;m.updateLifts();
 const dy=Sim.elevator(m.t+Sim.dt,id)-b.y;
 const start=(dy-vy*Sim.dt)*.65;
 assert(start>0);
 place(p,b.x,b.z,b.y+start);
 Object.assign(p,{ground:false,compact:1,safeFall:1,dash:8,flight:8,vy});
 const client=empty(),q=client.players[0];
 client.t=m.t;client.updateLifts(m.baseY);Object.assign(q,p);
 tick(m,1);
 client.predict(q,{yaw:0,pitch:0});
 assert.equal(q.lift,id);assert(Math.abs(q.y-p.y)<.00001);
 assert.equal(p.lift,id,'moving deck missed a crossing at '+tick0);
 assert(p.ground&&!p.compact&&!p.dash&&p.y===b.y&&p.hp===100);
 tick(m,4);assert(p.lift===id&&p.y===b.y);
 }
 for(const id of [0,2,6]){
 const m=empty(),p=m.players[0],b=m.lifts[id];
 place(p,b.x,b.z,b.y+2);
 Object.assign(p,{ground:false,charge:90});
 m.step({0:{launch:true,yaw:0,pitch:-1.52}});
 tick(m,9);assert.equal(p.lift,id);assert(!p.dead&&p.ground&&p.hp===100);
 m.step({0:{jump:true,yaw:0,pitch:0}});
 assert(!p.ground&&p.y>b.y,'ordinary takeoff is free');
 place(p,b.x,b.z,b.y-.1);Object.assign(p,{ground:false,vy:16});
 tick(m,1);assert(!p.ground&&p.lift===-1,'no capture from below')
 }
 // A rider takes off during the fastest part of an express ascent.
 const m=empty(),p=m.players[0],b=m.lifts[6];
 m.tick=252;m.t=m.tick*Sim.dt;m.updateLifts();
 place(p,b.x,b.z,b.y);p.lift=6;p.charge=90;
 m.step({0:{launch:true,yaw:0,pitch:1.52}});
 assert(!p.ground&&p.y>b.y);
 tick(m,2);assert(p.ground&&p.lift===6&&p.y===b.y);
 console.log('Huntjump, takeoff, rising and descending lift crossings passed')
}
{
 for(const wall of [true,false]){
 const m=empty(),p=m.players[0],client=empty(),q=client.players[0];
 for(const a of [m,client]){
 a.add(box(0,20,0,32,1,32));
 if(wall)a.add(box(0,24,-3.6,6,4,.375));
 place(a.players[0],0,0,20)
 }
 for(let i=0;i<36;i++){
 const u={blade:true,cut:i?0:1,pitch:0,yaw:i?1:0};
 m.step({0:u});client.predict(q,u);
 assert(Math.abs(q.z-p.z)<.00001);
 if(wall)assert(p.z>=-3.6+.375/2+.36-.001)
 }
 assert(Math.abs(p.x)<.001&&Math.abs(p.z+(wall?3.6-.375/2-.36:Sim.S))<.001);
 }
 console.log('Fang travels one cube on the release bearing and respects thin panels in prediction and play')
}
function reopen(arena,p,gate){
 const held={yaw:p.yaw,pitch:p.pitch,unseal:true};
 arena.step({[p.id]:{...held,hatch:true}});
 tick(arena,Sim.unsealTicks-2,{[p.id]:held});
 assert(gate.sealed&&p.unseal===Sim.unsealTicks-1&&p.ground);
 arena.step({[p.id]:held});
 assert(!gate.sealed&&!p.unseal&&!p.unsealKey)
}
{
 // A defender stays a combatant, even when landing on the pad and pressing E.
 const arena=empty(3),[keeper,rival,ally]=arena.players;
 arena.enter(keeper);let piece=arena.cursor,deadline=arena.end;
 assert.strictEqual(arena.enter(ally),false);
 place(ally,arena.entry.x,arena.entry.z,arena.entry.y);ally.lift=arena.flagLift;
 arena.step({2:{yaw:0,pitch:0,use:true,fire:true}});
 assert.equal(arena.control,0);assert.strictEqual(arena.cursor,piece);
 assert.equal(ally.mag,29);assert.equal(arena.end,deadline);
 assert(!arena.events.some(e=>e[0]==='out'));
 place(ally,0,49);
 place(rival,arena.entry.x,arena.entry.z,arena.entry.y);
 arena.step({1:{yaw:0,pitch:0,use:true}});
 assert.equal(arena.control,1);assert.strictEqual(arena.cursor,piece);
 assert(keeper.lock>0);
 console.log('Friendly DropIn defense, uninterrupted weapon fire and enemy takeover passed')
}
{
 const arena=empty(5),[keeper,one,friend,two,other]=arena.players;
 arena.room(1.5,2.5,0,1,0,1);arena.room(-3.5,-4.5,0,1,0,1);
 arena.enter(keeper);arena.cursor={x:1.5,z:2.5,shape:2,r:0,tilt:0};arena.spawnFormation();
 place(one,14.4,20,8);place(two,9.6,20,8);place(friend,12,22.4,8);
 arena.step({0:{drop:true,yaw:0,pitch:0}});
 for(let j=0;j<480&&arena.cells.length===2;j++)arena.step();
 assert(one.dead&&two.dead&&friend.dead);
 assert.equal(keeper.spearCount,2);assert.equal(keeper.kills,2);assert.equal(arena.score[0],-8);
 assert.equal(arena.events.filter(e=>e[0]==='earned').length,2);
 arena.crush(one,arena.cursor);assert.equal(keeper.spearCount,2);
 const snap=Net.unpack(Net.pack(arena,true).buffer);
 assert.equal(snap.players[0].spearCount,2);
 arena.throwSpear(keeper,[41,0]);arena.throwSpear(keeper,[NaN,0]);
 assert.equal(keeper.spearCount,2);
 arena.exit(true);arena.enter(other);
 assert.equal(other.spearCount,0);arena.throwSpear(keeper,[0,0]);
 assert(!arena.spears.some(s=>s.owner!==undefined));
 console.log('Two enemy crushes grant exactly two personal spears. Friendly, duplicate and invalid casts ignored')
}
{
 const host=new Net.Host(4,1),arena=host.w;
 for(let i=0;i<4;i++)host.join(i,{});
 let [keeper,victim,ally,covered]=arena.players;
 arena.room(2.5,2.5,0,0,0,1);arena.room(-2.5,2.5,0,0,0,1);
 arena.enter(keeper);keeper.spearCount=2;
 place(victim,22,22,8);place(ally,22,22,8);place(covered,-22,22,.375);
 let frame,seq=0,contacts=[];
 function step(point){
 host.input(0,[{yaw:0,pitch:0,seq:seq++,spear:point}]);
 host.step((id,ack,buf)=>{if(!id){
 frame=Net.unpack(buf.buffer);
 contacts.push(...frame.events.filter(e=>e[0]==='bang'&&e[4]==='spear'))
 }})
 }
 step([41,2]);step([null,2]);step(['1',2]);assert.equal(keeper.spearCount,2);
 step([22,22]);step();step();
 assert.equal(frame.players[0].spearCount,1);assert.equal(frame.spears.length,1);
 assert(!victim.dead&&frame.spears[0].y>10);
 step([-22,22]);step([0,0]);
 for(let i=0;i<180;i++)step();
 assert(victim.dead&&!ally.dead&&!covered.dead);assert.equal(keeper.spearCount,0);
 assert.equal(keeper.kills,1);assert.equal(arena.score[0],1);
 assert.equal(arena.spears.length,2);
 assert(arena.spears.every(s=>s.stuck));
 assert.equal(frame.spears[0].victim,victim.id);
 assert.equal(frame.spears[1].victim,undefined);
 assert.equal(arena.spears[1].y,8);
 assert.deepStrictEqual(contacts.map(e=>[e[5],e[6]]),arena.spears.map((s,i)=>[s.serial,i===1]));
 console.log('Network spear casts, flight time, solid roof interception, friendly immunity and kill credit passed')
}
for(let held of [0,1,5,9,10]){
 let arena=empty(),p=arena.players[0];place(p,0,42);
 tick(arena,held,{0:{yaw:0,pitch:0,wind:true}});
 assert.equal(Sim.launchPlan(p).power,0);
 arena.step({0:{yaw:0,pitch:0,launch:true}});
 assert(!p.ground&&p.vy>9&&!p.dash&&p.jet===Sim.huntTicks&&!p.safeFall);
 assert.equal(p.z,42)
}
console.log('Tap jumps have no charge, recoil or energy cost')
for(let hold of [11,12,45,49,50,51,60,88,89,90,91,120,180]){
 for(let pitch of [0,.38,-.31]){
 w=empty();a=w.players[0];place(a,0,39.75);
 tick(w,hold,{0:{yaw:-.4,pitch:.1,wind:true}});
 assert.equal(a.z,39.75);assert.equal(a.y,0);
 let yaw=.08,range=Math.min((hold-10)/80,1)*23.6,dir=Sim.aim(yaw,pitch);
 let plan=Sim.launchPlan(a);
 w.step({0:{yaw,pitch,launch:true}});
 assert.equal(a.charge,0);assert(a.safeFall);assert(a.jet<480);
 tick(w,plan.ticks-1);
 if(pitch<0&&a.y<=Sim.lavaY+.05){assert(a.dead);continue}
 assert(Math.hypot(a.x-range*dir.x,a.y-range*dir.y,a.z-39.75-range*dir.z)<.001,'charge distance')
 }}
{
 let host=new Net.Host(2,1);host.join(0,{});host.join(1,{});let p=host.w.players[0];place(p,0,40.45);
 let frame;
 for(let seq=0;seq<90;seq++){
 host.input(0,[{seq,yaw:0,pitch:0,wind:true}]);
 host.step((id,ack,data)=>frame=Net.unpack(data.buffer))
 }
 assert.equal(frame.players[0].charge,90);
 host.input(0,[{seq:90,yaw:0,pitch:0,launch:true}]);host.step(()=>{});
 assert.equal(p.jet,0);assert(p.safeFall&&p.vz<-16);
}
console.log('Variable Huntjump range, angle, time cap and server charge passed');
w=empty();a=w.players[0];w.room(.5,.5,0,0,0,2);w.room(.5,.5,1,0,0,2);tick(w,480);assert(Math.abs(a.y-8)<.01&&a.lift===0);
console.log('Movement, lift and boost passed');
for(const mode of ['hatch','crush','ride']){
 let m=empty(2),[keeper,p]=m.players;
 m.room(1.5,2.5,0,0,0,1);m.room(-3.5,-4.5,0,0,0,1);m.enter(keeper);m.cursor={x:1.5,z:2.5,shape:2,r:0,tilt:0,fall:10};m.spawnFormation();
 let start=m.cursor.poses[0];
 assert.equal(m.blockRay({x:start.x+2.25,y:start.y+1,z:start.z},{x:0,y:-1,z:0},20),.625);
 assert.equal(m.blockRay({x:start.x,y:start.y+1,z:start.z},{x:0,y:-1,z:0},20),20);
 place(p,start.x+(mode==='hatch'?0:2.25),start.z,mode==='crush'?8:start.y+(mode==='hatch'?10:.45));p.ground=false;
 if(mode==='hatch'){
 p.vx=2.2;
 for(let j=0;j<90&&p.y>m.cursor.base+6.6;j++)m.step();
 assert(p.y<m.cursor.base+6.6&&!p.dead,'cleared roof via center');
 tick(m,17,{1:{yaw:Math.PI/2,pitch:0,z:1}});tick(m,22);
 }else tick(m,50);
 if(mode==='ride'){
 assert(p.ride);m.step({0:{rot:1}});assert(m.cursor.theta>0&&m.cursor.theta<.11);
 tick(m,71);assert(Math.abs(m.cursor.theta-Math.PI/4)<.001);tick(m,72);assert.equal(m.cursor.theta,Math.PI/2)
 }
 m.step({0:{drop:true}});tick(m,430);
 if(mode==='crush')assert(m.events.some(e=>e[0]==='crush'&&e[1]===1));
 else assert(!p.dead&&Math.abs(p.y-8.375)<.01&&p.ground)
}
console.log('Spawn collision, smooth turns, roof entry, riding and crush passed');

assert.equal(Sim.H,Sim.S);assert.equal(Sim.S,8);assert(Math.abs(-.45-Sim.lavaY-2.35)<.001);
w=empty();a=w.players[0];place(a,43.8,0,Sim.rimY);
tick(w,45,{0:{yaw:0,pitch:0,z:1}});
assert(a.ground&&a.z<-4&&a.y===Sim.rimY&&a.hp===100);
console.log('Standing run along the rim above lava passed');
for(let cut of ['stab','swing','parry']){
 w=empty(2);[a,b]=w.players;place(a,0,44);place(b,0,42);a.jet=0;
 if(cut==='swing'){place(b,1.76,42.6);tick(w,24,{0:{yaw:0,pitch:0,blade:true,draw:true}})}
 w.step({0:{yaw:0,pitch:0,blade:true,cut:cut==='swing'?2:1,sxCut:cut==='swing'?1:0},1:{yaw:Math.PI,pitch:0,blade:true,cut:cut==='parry'?1:0}});
 tick(w,8);assert.equal(b.hp,100);tick(w,42);
 if(cut==='swing'){assert(b.dead);assert(a.z<43.2&&a.z>43)}
 if(cut==='stab')assert(b.dead&&a.jet===480);
 if(cut==='parry')assert(w.events.some(e=>e[0]==='clang')&&a.hp===100&&b.hp===100)
 const wounds=Net.unpack(Net.pack(w,true).buffer).events.filter(e=>e[0]==='slash');
 assert.equal(wounds.length,cut==='parry'?0:1);
 for(const e of wounds){
 assert.equal(e[4],b.form);assert(Math.abs(Math.hypot(...e[5])-1)<.002);
 assert.equal(e[7],cut==='swing'?2:1)
 }
}
console.log('Greatsword wind-up, pull, stab, swing, clash and kill recharge passed');
{
 const block={yaw:Math.PI,pitch:0,blade:true,block:true},fire={yaw:0,pitch:0,fire:true};
 for(const shooter of [0,1]){
 const m=empty(2),s=m.players[shooter],q=m.players[1-shooter];
 m.add(box(0,20,0,35,1,35));place(s,0,4,20);place(q,0,-4,20);
 m.step({[s.id]:{...fire,spiral:!!shooter},[q.id]:block});
 assert.equal(q.hp,100);assert.equal(s.stats.hits,0);assert.equal(s.mag,29);
 assert(m.events.some(e=>e[0]==='deflect'&&e[1]===q.id));
 const snapshot=Net.unpack(Net.pack(m,true).buffer);
 assert.equal(snapshot.players[q.id].brace,1);
 s.cd=0;
 m.step({[s.id]:fire,[q.id]:{...block,yaw:0}});
 assert(q.hp<100,'A shot from behind gets through');
 }
 const m=empty(2),[s,q]=m.players;
 m.add(box(0,20,0,35,1,35));place(s,0,4,20);place(q,0,-4,20);
 s.role=3;s.rail=Sim.railTicks-1;m.step({0:fire,1:block});assert(q.dead);
 console.log('First-tick Fang guard, both slot orders, Spiral, snapshots, rear shots and rail penetration passed')
}
{
 const m=empty(4),[s,later,early,blocker]=m.players;
 m.add(box(0,20,0,35,1,35));place(s,0,0,20);
 place(early,-1.34,-1.15,20);place(blocker,0,-1.77,20);place(later,1.56,-.92,20);
 s.jet=0;s.mag=4;s.res=0;blocker.role=0;
 const blade={yaw:0,pitch:0,blade:true},guard={...blade,yaw:Math.PI,block:true};
 tick(m,Sim.fangTicks,{0:{...blade,draw:true},3:guard});
 m.step({0:{...blade,cut:1},3:guard});
 tick(m,42,{0:blade,3:guard});
 assert(early.dead&&blocker.hp===100&&later.hp===100&&s.strike===0);
 assert(m.events.some(e=>e[0]==='clang'));
 assert.equal(m.score[0],0);assert.equal(s.kills,0);assert.equal(s.res,0);
 assert(s.jet<100&&s.stats.fang===0&&s.stats.damage===0);
 console.log('An intervening guard stops the sweep and friendly deaths give no rewards')
}
for(let h of [16,256]){
 for(let brake of [false,true]){
 w=empty();w.room(.5,.5,0,0,0,2);w.room(3.5,1.5,0,0,0,2);a=w.players[0];place(a,6.3,4,h+8);a.jet=0;a.ground=false;
 for(let i=0;i<400&&!a.ground&&!a.dead;i++){
 let jump=brake&&a.vy<-5&&a.y-8<-a.vy*.10;
 w.step({0:{yaw:0,pitch:0,jump}})
 }
 if(brake)assert(a.hp===100&&a.ground&&a.jet<480&&w.events.some(e=>e[0]==='brake'));
 else assert(a.hp<100)
 }}
w=empty();w.room(.5,.5,0,0,0,2);w.room(3.5,1.5,0,0,0,2);a=w.players[0];place(a,6.3,4,264);a.ground=false;a.charge=90;
w.step({0:{yaw:0,pitch:-1.52,launch:true}});tick(w,370);assert(a.hp===100&&a.ground&&a.jet===370);tick(w,110);assert.equal(a.jet,480);
w=empty(2);[a,b]=w.players;w.enter(b);place(a,40.45,-2,256);tick(w,90,{0:{yaw:-Math.PI/2,pitch:0,wind:true}});
for(let i=0;i<190&&!a.ride;i++)w.step({0:{z:1,yaw:-Math.PI/2,pitch:0,launch:i===0}});
assert(a.ride&&a.hp===100);
console.log('Zero-charge landing brake, full-height fall, passive recharge and gallery-to-stone jump passed');
for(let i=0;i<7;i++){
 w=empty();a=w.players[0];w.piece=i;w.enter(a);
 assert(w.cursor.poses.every(b=>b.y+Sim.H===256));
 for(let k of ['x','z']){let pos=w.cursor.poses.map(p=>p[k]);assert.equal(Math.max(...pos)+Math.min(...pos),0)}
}
w=empty();a=w.players[0];w.enter(a);
w.cursor={x:2.5,z:-1.5,r:0,tilt:0,shape:3};w.spawnFormation();w.command(a,{tilt:true});
assert(w.cursor.tipping>0&&w.cursor.tipping<.1);for(let i=0;i<144;i++)w.command(a,{});
let line=w.cursor.poses;assert(line.every(q=>Math.abs(q.x-20)<.001));assert(Math.abs(line[1].y-line[2].y-16)<.001);
let old=w.cursor.base;w.command(a,{drop:true});assert(w.cursor.hard&&w.cursor.base<old&&w.cursor.base>old-.15);
w.command(a,{dx:1,rot:1});assert.equal(w.cursor.x,2.5);assert.equal(w.cursor.r,0);
resolve(w,a);assert.equal(w.height(2.5,-1.5),3);assert(w.cells.slice(-3).every(c=>c[5]===3));
console.log('Cubic dimensions, lava gap, centered spawns, upright straight stone, color and Fast Fall passed');
w=empty();a=w.players[0];w.enter(a);
for(let i=-4.5;i<4.5;i++){if(!w.height(i,4.5))w.room(i,4.5,0,1,0,2);if(!w.height(4.5,i))w.room(4.5,i,0,1,0,2)}
w.room(-4.5,4.5,1,0,0,5);
let mirror=empty();mirror.syncRooms(w.cells);let before=w.cells.length;
w.cursor={x:4.5,z:4.5,r:0,shape:2};resolve(w,a);mirror.syncRooms(w.cells);
assert.equal(w.score[0],-10);assert.equal(w.cells.length,before+1);
assert.equal(w.height(4.5,4.5),1);assert.equal(w.height(-4.5,4.5),2);assert.deepEqual(mirror.cells,w.cells);
for(let x=-4.5;x<4.5;x++)for(let z=-4.5;z<4.5;z++)if(x!==.5||z!==.5)w.room(x,z,0,1,0,2);
w.clearLayers(0,[[4.5,4.5,0]],0);
assert.equal(w.cells.length,100);assert.equal(w.score[0],-10); // 99 below plus one above
assert(!w.events.some(e=>e[0]==='dissolve'));
w.cursor={x:.5,z:.5,r:0,shape:2};resolve(w,a);mirror.syncRooms(w.cells);
assert.equal(w.score[0],1990);assert.equal(a.kills,0);assert.equal(w.cells.length,1);
assert.equal(w.height(-4.5,4.5),1);assert.equal(mirror.height(-4.5,4.5),1);assert.deepEqual(mirror.cells,w.cells);
assert.deepEqual(w.events.filter(e=>e[0]==='dissolve').map(e=>e[2].length),[100]);
console.log('Crossing rows and 99/100 stay intact. Full layer awards 2,000, drops the tower and syncs');
{
 const arena=empty(),p=arena.players[0];
 for(let level of [0,1,31]){
 let base=level*8;
 for(let x=-4.5;x<5;x++)for(let z=-4.5;z<5;z++)if(Math.max(Math.abs(x),Math.abs(z))===4.5)arena.room(x,z,level,0,1,1);
 for(let sign of [-1,1])for(let n of [0,2])for(let mid=-36;mid<=36;mid+=8){
 const axis=n===0?'x':'z',pos=d=>n===0?{x:(40+d)*sign,z:mid}:{z:(40+d)*sign,x:mid};
 const wall=pos(0),gate=arena.gates.get([wall.x,base+4,wall.z].join(','));
 let gap=n===0&&[12,28].includes(Math.abs(mid));
 assert(gate.gallery&&gate.goal&&gate.lower===+!gap,'door '+gate.key);
 let dir={x:n===0?-sign:0,z:n===2?-sign:0,y:0};
 assert.equal(arena.blockRay({...pos(.8),y:base+6},dir,2),2);
 assert.equal(arena.blockRay({...pos(.8),y:base+1},dir,2)===2,!gap);
 if(gap)continue;
 const outside=pos(.94);
 place(p,outside.x,outside.z,base);
 let yaw=Math.atan2(dir.x,-dir.z);
 for(let j=0;j<20;j++)arena.move(p,{yaw,pitch:0,z:1});
 assert(p.ground&&p.y===base+.375&&p[axis]*sign<39.4,'step in '+gate.key);
 for(let j=0;j<30;j++)arena.move(p,{yaw:yaw+Math.PI,pitch:0,z:1});
 assert(p.ground&&p.y===base&&p[axis]*sign>40.42,'step out '+gate.key+' '+[p.x,p.y,p.z]);
 }
 }
 const gate=arena.gates.get('40,4,4');
 assert(arena.route({x:42,z:4,y:0},{x:38,z:4}),'bot crossing');
 place(p,42,4,0);p.role=1;p.yaw=-Math.PI/2;p.pitch=.88;
 arena.toggleHatch(p);assert(gate.sealed&&!gate.lower&&!gate.goal);
 reopen(arena,p,gate);assert(gate.lower&&gate.goal);
 console.log('Gallery crossings and guarded lift gaps on every side, bots and Trapper lock passed')
}
for(let team of [0,1]){
 const arena=empty(2),bot=arena.players[team],sniper=arena.players[1-team];
 bot.bot=true;arena.enter(bot);
 let turned=false;
 for(let t=0;t<1450&&(arena.control===team||arena.drops.length);t++){
 arena.step();
 if(arena.airborne.some(c=>c.poses.some(b=>b.tip>.05||b.roll>.05)))turned=true
 }
 assert(turned&&arena.cells.length>=5&&!arena.cursor&&arena.control===-1);
 let tower=arena.cells.find(c=>Math.abs(c[0])<=1.5&&c[1]===(team?-4.5:4.5)&&c[2]>=2);
 assert(tower,'tower by own base');
 const copy=JSON.stringify(arena.cells);
 place(sniper,tower[0]*8+2,0,tower[2]*8);sniper.role=3;
 sniper.yaw=team?0:Math.PI;sniper.pitch=0;
 arena.railShot(sniper,{});
 assert(arena.events.find(e=>e[0]==='rail')[4].length===2);
 assert.equal(JSON.stringify(arena.cells),copy);
 assert(!arena.events.some(e=>e[0]==='dissolve'))
}
console.log('Both sides build upright at home, leave between drops and withstand a rail shot');

{
 let sim=require('../Turmalin/dist/sim.js'),arena=empty(2),[one,two]=arena.players;
 assert.equal(sim.spiralStats(0).rpm,240);
 assert.equal(sim.spiralStats(90).rpm,900);
 assert(Math.abs(sim.spiralStats(45).rpm-Math.sqrt(240*900))<.001);
 // Give the target a long runway so sustained impacts do not push it into lava.
 arena.add(box(0,8,34,8,.45,12));
 place(one,0,44,8);place(two,0,41,8);two.hp=3000;two.hurt=999;
 let shots=[],dmg=[];
 for(let i=0;i<135;i++){
 // Keep the entire spread on the torso as recoil increases separation.
 arena.step({0:{yaw:0,pitch:-.11,spiral:true,fire:true,ads:true}});
 for(let e of arena.events){
 if(e[0]==='shot'){shots.push(i);assert.equal(e[7],3);assert(e[12]);assert(e[5])}
 if(e[0]==='hit')dmg.push(e[3])
 }
 arena.events.length=0
 }
 assert.equal(shots[1],15);assert.equal(shots[shots.length-1]-shots[shots.length-2],4);
 assert.equal(dmg[0],10);assert.equal(dmg[dmg.length-1],22);assert.equal(dmg.length,shots.length);
 assert(dmg.every((v,i)=>!i||dmg[i-1]<=v));
 let snapshot=Net.unpack(Net.pack(arena,true).buffer);
 assert.equal(snapshot.players[0].spin,90);assert.equal(snapshot.players[0].spiral,1);
 arena.step({0:{spiral:true,fire:false}});assert.equal(one.spin,0);
 console.log('Spiral charge, cooldown, hit damage, release and snapshot passed')
}
{
 let arena=empty(2);
 arena.room(-2.5,-2.5,0,0,0,1);arena.room(-2.5,-2.5,1,0,0,1);arena.room(3.5,3.5,0,1,0,0);
 assert.deepEqual([arena.entry.x,arena.entry.y,arena.entry.z],[-22.5,16,-22.5]);
 tick(arena,160);
 for(let i of [0,1]){assert.equal(arena.lifts[i].y,8);assert.equal(arena.players[i].y,8)}
 arena.rebuild(arena.cells.slice(-1));tick(arena,125);
 assert.equal(arena.entry.x,30.5);assert.equal(arena.baseY,0);
 arena.rebuild([]);tick(arena,120);assert.equal(arena.baseY,0);
 let sim=require('../Turmalin/dist/sim.js');
 assert.equal(arena.lifts.filter(b=>b.k==='express').length,4);
 for(let i=2;i<arena.flagLift;i++){
 let heights=Array.from({length:1250},(_,t)=>sim.elevator(t*.1,i));
 assert.equal(Math.max(...heights),256);assert.equal(Math.min(...heights),sim.rimY)
 }
 console.log('Highest roof, base riders, rebuild and eight side lifts passed')
}
{
 let seed=9;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let arena=new World(10,1),teams=new Set(),raised=false,builds=0;
 for(let t=0;t<3600&&!arena.over;t++){
 arena.step();
 for(let [k,id] of arena.events){
 if(k==='in'){teams.add(arena.players[id].team);if(arena.entry.y>0)raised=true}
 if(k==='build')builds++
 }
 arena.events.length=0
 }
 assert(raised&&teams.size===2&&builds>=2);
 console.log('Both teams contest DropIn and bots reclaim raised flags')
}
{
 // Charge on the gallery. Two enemies and a friendly stand beyond a wall.
 let host=new Net.Host(4,1),arena=host.w,sim=require('../Turmalin/dist/sim.js');
 for(let i=0;i<4;i++)assert.equal(host.join(i,{name:'P'+i,role:i===0?3:0}),i);
 let [sniper,enemy,ally,rear]=arena.players;
 assert.equal(sim.gunType(sniper),4);assert.equal(sim.railRadius,16);
 for(let [i,p] of arena.players.entries()){
 place(p,0,[43,-40.5,-42,-44][i],8)
 }
 arena.add(box(0,14,0,20,6,2,'wall'));
 let snapshot,events=[];
 function cycle(pressed,extra={}){
 let input={yaw:0,pitch:-.004,seq:(arena.tick||0)+1,fire:pressed,...extra};
 host.input(0,[input]);
 host.step((id,ack,frame)=>{if(!id){snapshot=Net.unpack(frame.buffer);events.push(...snapshot.events)}})
 }
 cycle(true,{skill:true});assert.equal(sniper.scan,2);
 for(let t=0;t<58;t++)cycle(true);
 cycle(false);assert(!sniper.rail&&sniper.mag===30);
 cycle(true);cycle(false,{spiral:true});assert.equal(sniper.rail,0);assert.equal(sim.gunType(sniper),3);
 cycle(false);
 assert.equal(sim.railTicks*sim.dt,5);
 for(let t=0;t<sim.railTicks-1;t++)cycle(true);
 assert.equal(sniper.rail,sim.railTicks-1);assert.equal(snapshot.players[0].rail,sim.railTicks-3);assert.equal(snapshot.players[0].role,3);
 assert(!enemy.dead&&!rear.dead&&sniper.mag===30);assert(!events.some(e=>['rail','shot'].includes(e[0])));
 cycle(true);
 assert.equal(sniper.rail,0);assert.equal(sniper.mag,29);
 assert(enemy.dead&&rear.dead&&!ally.dead&&ally.hp===100);assert.equal(sniper.kills,2);
 let [beam]=events.filter(e=>e[0]==='rail');
 assert(beam&&beam[4].length===2&&beam[5].length===2);
 assert.equal(beam[4][0][2],1);assert.equal(beam[4][1][2],-1);
 console.log('Sniper selection, cancellation, five-second rail, wall entry/exit, two kills and friendly immunity passed')
}
{
 const arena=empty(2),[trapper,other]=arena.players,mirror=empty();
 arena.room(.5,.5,0,0,0,1);arena.room(.5,1.5,0,1,1,0);
 const door=arena.gates.get('4,4,8');
 place(trapper,4,6,.375);trapper.pitch=.77;trapper.yaw=Math.PI;
 const open=y=>arena.blockRay({x:4,y,z:6},{x:0,y:0,z:1},4)===4;
 assert(open(1)&&open(4)&&open(6));arena.toggleHatch(trapper);assert(!door.sealed);
 trapper.role=1;
 place(other,4,8,.375);arena.toggleHatch(trapper);assert(!door.sealed);
 place(other,4,10,.375);arena.toggleHatch(trapper);
 assert(door.sealed&&!open(1)&&!open(4)&&!open(6));
 mirror.syncRooms(Net.unpack(Net.pack(arena,true).buffer).cells);
 assert(mirror.gates.get('4,4,8').sealed&&mirror.cells.every(c=>c[7]));
 other.role=1;other.yaw=0;other.pitch=.77;reopen(arena,other,door);
 assert(!door.sealed&&open(4)&&open(1));mirror.syncRooms(arena.cells);
 assert(!mirror.gates.get('4,4,8').sealed);
 for(let i=0;i<4;i++)arena.room(i+.5,-1.5,0,0,0,1);
 arena.enter(other);arena.cursor={x:2.5,z:2.5,r:0,tilt:1,shape:3};arena.spawnFormation();
 assert.equal(arena.cursor.first,7);resolve(arena,other);
 assert.deepEqual(arena.cells.find(c=>c[6]===7).slice(0,3),[2.5,2.5,1]);
 assert.equal(arena.cursor.first,10);
 arena.rebuild(arena.cells.slice(1));assert.equal(arena.cells.filter(c=>c[6]%7===0).length,1);
 console.log('Trapper access, obstruction, paired seals, network round trip and stable seventh chamber passed')
}
{
 const arena=empty(),p=arena.players[0];
 arena.room(.5,.5,0,0,0,1);arena.room(.5,1.5,0,1,1,0);
 const door=arena.gates.get('4,4,8');
 const hold={yaw:Math.PI,pitch:.77,unseal:true},press={...hold,hatch:true};
 p.role=1;place(p,4,6,.375);
 assert.equal(Sim.unsealTicks*Sim.dt,1.5);
 const start=()=>arena.step({0:press});
 start();assert(door.sealed);
 tick(arena,100,{0:hold});assert(door.sealed&&!p.unseal,'holding seal must not reopen');
 start();tick(arena,30,{0:hold});assert.equal(p.unseal,31);
 arena.step({0:{...hold,unseal:false}});assert(!p.unseal&&door.sealed);
 start();arena.step({0:{...hold,yaw:0}});assert(!p.unseal&&door.sealed);
 start();arena.step({0:{...hold,jump:true}});
 assert(!p.ground&&!p.unseal&&door.sealed);
 assert.strictEqual(arena.hatchTarget(p),door,'airborne and still on target');
 start();assert(!p.unseal&&door.sealed);
 tick(arena,100,{0:hold});assert(p.ground&&!p.unseal&&door.sealed);
 start();assert(p.unseal);arena.rebuild(arena.cells);
 assert(!p.unseal&&arena.gates.get(door.key).sealed,'replacement hatch resets the timer');
 reopen(arena,p,arena.gates.get(door.key));
 tick(arena,42,{0:hold});assert(!arena.gates.get(door.key).sealed,'no automatic reseal');
 console.log('Trapper must keep footing, aim and a continuous hold to unseal')
}
{
 const host=new Net.Host(2),arena=host.w,mirror=empty();
 host.join(0,{role:1});host.join(1,{role:1});
 const [a,b]=arena.players;
 arena.room(.5,.5,0,0,0,1);arena.room(.5,1.5,0,1,1,0);
 const door=arena.gates.get('4,4,8');
 place(a,4,6,.375);place(b,4,10,.375);
 let snapshot,seq=0;
 function step(press=false,send=true){
 if(send)for(let id=0;id<2;id++)host.input(id,[{seq:seq++,yaw:id?0:Math.PI,pitch:.77,hatch:press,unseal:true}]);
 host.step((id,ack,frame)=>{if(!id){
 snapshot=Net.unpack(frame.buffer);
 if(snapshot.cells)mirror.syncRooms(snapshot.cells)
 }})
 }
 a.yaw=Math.PI;a.pitch=.77;arena.toggleHatch(a);
 for(let i=0;i<36;i++)step(i===0);
 assert.equal(snapshot.players[0].unseal,36);
 assert.equal(snapshot.players[0].unsealKey,door.key);
 const local=mirror.players[0];Object.assign(local,snapshot.players[0]);
 for(let i=36;i<Sim.unsealTicks;i++)mirror.predict(local,{yaw:Math.PI,pitch:.77,unseal:true});
 assert.equal(local.unseal,Sim.unsealTicks);
 assert(mirror.gates.get(door.key).sealed,'prediction cannot open a hatch');
 for(let i=36;i<Sim.unsealTicks-1;i++)step();
 for(let i=0;i<3;i++)step(false,false);
 assert.equal(a.unseal,Sim.unsealTicks-1,'missing input must not finish the hold');
 assert(door.sealed&&a.unseal===b.unseal);
 step();
 assert(!door.sealed&&!a.unseal&&!b.unseal);
 assert(!mirror.gates.get(door.key).sealed);
 assert.equal(snapshot.events.filter(e=>e[0]==='hatch'&&!e[2]).length,1);
 console.log('Trapper progress, network jitter, simultaneous holds and authoritative opening passed')
}
{
 const arena=empty(2),[keeper,p]=arena.players;
 const {frameOf,local,globalVector,deepestContact}=Sim;
 arena.enter(keeper);
 const prepare=()=>{
 arena.cursor={x:.5,z:.5,shape:2,r:0,tilt:0};arena.spawnFormation();
 Object.assign(p,{ride:null,dead:0,hp:100,ground:false,dash:0});
 };
 let rel=f=>local(f,p.x-f.x,p.y+.36-f.y,p.z-f.z);
 // Drive against both faces throughout a continuous turn. Outside athletes free-fall past a face.
 // Reverse away after crossing seams.
 for(let outside of [false,true])for(let n=0;n<4;n++)for(let turn of [-1,1]){
 prepare();let c=arena.cursor,b=c.poses[0],sign=outside?-1:1;
 const spin=(x,z)=>{for(let k=0;k<n;k++)[x,z]=[-z,x];return [x,z]};
 let [x,z]=spin(outside?4.36:3.265,-2.36);
 place(p,b.x+x,b.z+z,b.y+(outside?6:.375));p.ground=!outside;
 if(outside)[p.vx,p.vz]=spin(-2,6);
 arena.move(p,{yaw:0,pitch:0});
 let slide=0,steps=outside?35:144;
 for(let j=0;j<steps;j++){
 arena.command(keeper,j?{}:{rot:turn});
 let f=frameOf(c.poses[0]),[u,v]=spin(j<(outside?11:116)?sign:-sign,j<(outside?11:77)?1:j<116&&!outside?-1:0);
 let dir=globalVector(f,u,0,v);
 arena.move(p,{yaw:Math.atan2(dir.x,-dir.z),pitch:0,z:1});
 let q=rel(f),[a,d]=spin(1,0);
 assert(!p.dead&&!deepestContact(p,1.82,[f]),'wall penetration');
 if(j===(outside?11:72))slide=q.z*a-q.x*d+2.36;
 if(j===steps-1){
 assert(slide>(outside?.85:2),'lost tangent '+[slide,n,turn,outside]);
 assert(sign*(q.x*a+q.z*d)<(outside?-4.6:2.72),'failed release '+[q.x*a+q.z*d,n,turn,outside]);
 }
 }
 }
 for(let axis of ['tilt','roll']){
 prepare();let c=arena.cursor,b=c.poses[0];place(p,b.x+2.9,b.z+2.9,b.y+.375);p.safeFall=1;
 for(let j=0;j<144;j++){
 arena.command(keeper,j?{}:{[axis]:true});let f=frameOf(c.poses[0]);
 arena.move(p,{yaw:0,pitch:0});
 assert(!p.dead&&!deepestContact(p,1.82,[f]),'turn penetration');
 if(j===71){
 let o={x:f.x,y:f.y,z:f.z};
 assert.equal(arena.blockRay(o,globalVector(f,0,1,0),5),5);
 let side=globalVector(f,2,0,0);
 assert(Math.abs(arena.blockRay({x:o.x+side.x,y:o.y+side.y,z:o.z+side.z},globalVector(f,0,1,0),5)-3.625)<.001)
 }
 }
 }
 prepare();let c=arena.cursor,ticks=0,base=c.base;
 while(!c.locked&&ticks<490){
 arena.command(keeper,{drop:true,rot:ticks===10?1:0});
 let t=++ticks/60;
 assert(Math.abs(c.base-Math.max(0,base-3.4*t-4.905*t*t))<.00001);
 }
 assert(ticks>402&&ticks<410&&c.r===0&&c.locked);
 console.log('Inside and outside wall slides, release, tilted ray tests and free fall passed')
}
{
 const arena=empty(2),[keeper,p]=arena.players;
 arena.room(.5,.5,0,0,0,1);arena.room(.5,.5,1,1,0,2);
 const gate=arena.gates.get('4,8,4');
 p.role=1;
 place(p,4,6,8.375);p.pitch=-.78;p.yaw=0;
 arena.toggleHatch(p);assert(gate.sealed);
 assert(arena.blockRay({x:4,y:9,z:4},{x:0,y:-1,z:0},2)<1);
 reopen(arena,p,gate);
 arena.room(1.5,.5,0,0,0,1);
 let shared=arena.gates.get('8,4,4');
 assert(shared.lower&&shared.goal);
 const landing=arena.near({x:9.6,z:4}).find(b=>b.k==='floor'&&overlap({x:9.6,z:4},b,0)&&b.y<1);
 landing.off=true;arena.setGate(shared);
 assert(!shared.lower&&shared.goal);
 assert(arena.blockRay({x:6,y:1,z:4},{x:1,y:0,z:0},4)<2);
 assert.equal(arena.blockRay({x:6,y:6,z:4},{x:1,y:0,z:0},4),4);
 console.log('Vertical center seal and lower guard over a missing landing passed')
}
{
const arena=new Sim.World(2),[keeper,p]=arena.players;
arena.enter(keeper);keeper.bot=p.bot=false;
let seed=91041;let rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
let count=0,deaths=0,stuck=0,maxdepth=0;
for(let i=0;i<80;i++){
 arena.cursor={x:.5,z:.5,shape:i%7,r:0,tilt:0};arena.spawnFormation();
 let c=arena.cursor,b=c.poses[0];
 Object.assign(p,{ride:null,dead:0,hp:100,ground:true,dash:0,vx:0,vy:0,vz:0,x:b.x+3.26*(i%2?1:-1),y:b.y+.375,z:b.z+3.26*(i%4>1?1:-1),safeFall:1});
 let input={rot:i%3===0?0:i%3===1?1:-1,roll:!!(i%2),tilt:i%4>=2},yaw=rand()*6.28;
 for(let j=0;j<192;j++){
 arena.command(keeper,j?{}:input);
 if(!(j%25))yaw=rand()*6.28;
 arena.move(p,{yaw,pitch:0,z:1,run:true,jump:j===65});
 let d=Sim.deepestContact(p,1.82,c.poses.map(Sim.frameOf));
 if(p.dead){deaths++;console.log('death',i,j,d);break}
 if(d&&d.depth>.001){stuck++;maxdepth=Math.max(maxdepth,d.depth)}
 if(p.y<0)break;
 count++;
 }
}
assert(count>14000&&!deaths&&!stuck,JSON.stringify({count,deaths,stuck,maxdepth}));
console.log('80 rotating corner trials passed across '+count+' movement steps')
}
{
 // The old edge case now has its own test. A sustained stream can push a
 // healthy opponent into open air, even before running out of ammunition.
 let arena=empty(2),[one,two]=arena.players;
 place(one,0,44,8);place(two,0,41,8);two.hp=3000;two.hurt=999;
 tick(arena,96,{0:{yaw:0,pitch:-.13,spiral:true,fire:true,ads:true}});
 assert(one.z>44.6&&two.z<39.65&&!two.ground&&two.y<8&&two.hp>0);
 console.log('Sustained Spiral knockback drives an opponent off the gallery')
}
{
 const launches=[];
 for(let role of [0,1,2,3]){
 let arena=empty(2),[shooter,target]=arena.players;
 place(shooter,0,44);place(target,0,41.5);target.hp=500;target.hurt=99;
 shooter.role=role;if(role===3)shooter.rail=Sim.railTicks-1;
 arena.step({0:{yaw:0,pitch:-.1,fire:true}});
 assert(shooter.vz>0&&target.vz<0&&target.hp<500);
 let copy=Net.unpack(Net.pack(arena,true).buffer);
 assert(Math.abs(copy.players[1].kz-target.kz)<.006);
 tick(arena,31);
 assert(shooter.z>44&&target.z<41.5);
 launches.push(shooter.z-44);
 }
 assert(launches[2]<launches[0]&&launches[0]<launches[1]&&launches[1]<launches[3]);
 console.log('Vesper, Thorn, Bloom and Railgun kick in metres',launches.map(d=>d.toFixed(3)));
 for(let brace of ['crouch','ads','guard','shield','plain']){
 let arena=empty(2),[target,shooter]=arena.players;
 place(shooter,0,44);place(target,0,41);target[brace]=1;
 arena.step({1:{yaw:0,pitch:-.08,fire:true,[brace]:true}});
 if(brace==='shield')assert.equal(target.vz,0);
 else if(brace==='guard')assert(target.vz<0&&target.vz>-2);
 else assert(target.vz<-3);
 if(brace==='ads'||brace==='crouch')assert(shooter.vz<1.4);
 else assert(shooter.vz>1.5)
 }
 const arena=empty(2),[a,b]=arena.players;
 place(a,0,42);place(b,0,-42);
 a.mag=0;arena.step({0:{yaw:0,pitch:0,fire:true}});assert(!a.kz);
 arena.spawn(a);a.role=3;arena.step({0:{yaw:0,pitch:0,fire:true}});assert(!a.kz);
 a.rail=Sim.railTicks-1;arena.step({0:{yaw:0,pitch:-1.45,fire:true}});assert(a.vy>5&&!a.ground&&a.lift===-1);
 let start=a.y;arena.step();assert(a.y>start);
 arena.spawn(a);assert(!a.kx&&!a.kz);
 // Sliding along a fixed wall absorbs only the component directed into it.
 place(a,0,43);a.role=0;
 arena.add(box(0,2,43.87,10,2,1,'wall'));
 arena.step({0:{yaw:.6,pitch:0,fire:true}});tick(arena,5);
 assert(a.x<-.03&&a.z<=43.01&&!a.kz&&a.kx<0);
 // A passenger is still carried by the hull after a kick into a moving wall.
 arena.enter(b);arena.cursor={x:.5,z:.5,shape:2,r:0,tilt:0};arena.spawnFormation();
 arena.spawn(a);let base=arena.cursor.poses[0];
 place(a,base.x+3.26,base.z+2.35,base.y+.375);
 arena.step({0:{yaw:-Math.PI/2,pitch:0,fire:true},1:{rot:1}});tick(arena,18);
 let frame=Sim.frameOf(arena.cursor.poses[0]);
 assert(!a.dead&&a.ride&&!Sim.deepestContact(a,1.82,[frame]));
 console.log('Shield, bracing, guard, dry fire, rail launch, fixed and rotating walls passed')
}
{
 // Host and local prediction must agree for held triggers, cooldown, reload and
 // the charge threshold. Replaying a shot cannot award hits or generate events.
 for(let type of [0,1,2,3,4]){
 let server=empty(),client=empty(),s=server.players[0],p=client.players[0];
 for(let q of [s,p]){
 q.role=type===4?3:type%3;q.rail=type===4?Sim.railTicks-2:0;
 place(q,0,41.5);q.mag=4
 }
 for(let i=0;i<165;i++){
 let u={yaw:0,pitch:.1,fire:true,spiral:type===3,ads:i%2===0};
 server.step({0:u});client.predict(p,u);
 for(let k of ['vz','kz','z','rail','spin','mag','res','cd','load'])assert(Math.abs(p[k]-s[k])<1e-6,[k,i,type,p[k],s[k]].join());
 }
 assert.equal(client.events.length,0)
 }
 console.log('All five predicted weapon impulses and reloads match the host')
}
let seed=455;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function bench(humans){
 let host=new Net.Host(50,1),count=0,start=Date.now(),bytes=0,frames=0;
 for(let i=0;i<humans;i++)assert.equal(host.join(i,{name:'P'+i,role:i%4,form:i%3}),i);
 if(humans===50)assert.equal(host.join(51,{}),null);
 for(let t=0;t<1800;t++){
 for(let i=0;i<humans;i++)host.input(i,[{yaw:(i%2?Math.PI:0)+.2*Math.sin(i+t*.1),pitch:-.02,z:1,fire:true,run:true,seq:t}]);
 host.step((id,ack,frame)=>{count++;if(!id){
 let state=Net.unpack(frame.buffer);assert.equal(state.players.length,50);assert.equal(ack,t);bytes+=frame.length;frames++
 }});
 for(let p of host.w.players)assert(Number.isFinite(p.x+p.y+p.z+p.yaw+p.hp));
 }
 let elapsed=Date.now()-start;console.log({humans,delivered:count,elapsedMs:elapsed,simulatedSeconds:30,scores:host.w.score,bytesPerSecondPerClient:Math.round(bytes/30)});
 if(humans===50){assert.equal(count,30000);host.leave(35);assert.equal(host.join(53,{}),35)}
 if(!humans)for(let team of [0,1])assert(host.w.players.some(p=>p.team===team&&p.kills>0))
}
bench(0);bench(50)
// Final placement must be evaluated after layer removal and before a handover.
for(let team of [0,1]){
 const m=empty(2),k=m.players[team];
 m.enter(k);m.score[team]=90;m.piece=2;
 for(let h=0;h<31;h++)m.room(.5,.5,h,team,0,2);
 m.cursor={x:.5,z:.5,r:0,shape:2};resolve(m,k);
 assert(m.over&&m.control===-1&&m.topOut===team&&m.score[team]===80);
 let final=Net.unpack(Net.pack(m,true).buffer);
 assert.equal(final.topOut,team);assert.equal(final.stats[team].cost,10);
 const other=empty();other.room(4.5,4.5,31,0,0,2);other.enter(other.players[0]);
 assert(!other.over&&other.cursor.base===248);
}
{
 const m=empty(),k=m.players[0];m.enter(k);m.piece=2;
 for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++)if(i!==.5||j!==.5)m.room(i,j,0,0,0,2);
 for(let y=1;y<32;y++)m.room(-.5,-.5,y,0,0,2);
 m.cursor={x:.5,z:.5,r:0,shape:2};resolve(m,k);
 assert.equal(m.cells.length,31);assert.equal(m.height(-.5,-.5),31);
 assert.equal(m.score[0],2000);assert.equal(k.stats.layers,1);assert(!m.over);
}
console.log('Center top-out beats score, outer towers stay legal and a saving layer clears first');
for(let team of [0,1]){
 let m=empty(2),p=m.players[team],lift=m.returns[team];
 m.room(-3.5,-3.5,6,0,0,1);m.updateLifts(48);
 place(p,7,lift.z,30);p.ground=false;tick(m,110);assert(!p.dead&&p.y===Sim.rimY);
 place(p,0,lift.z,Sim.rimY);tick(m,42);
 assert.equal(p.lift,lift.index);assert(lift.y>0);
 let snapshot=Net.unpack(Net.pack(m,true).buffer);assert(Math.abs(snapshot.returns[team]-lift.y)<.001);
 tick(m,180);assert.equal(p.lift,team);assert.equal(p.y,48);
 tick(m,200);assert.equal(lift.y,Sim.rimY)
}
console.log('Both rescue decks cushion falls and both return lifts dock, transfer and descend');
for(let sealed of [false,true]){
 let m=empty(),p=m.players[0];m.room(.5,.5,0,0,0,2);
 let gate=m.gates.get('4,8,4');gate.sealed=sealed;m.setGate(gate);
 place(p,5.6,6,.375);p.charge=90;
 m.step({0:{yaw:0,pitch:1.24,launch:true}});
 assert(p.compact&&!p.crouch);
 tick(m,50);
 if(sealed)assert(p.y<8);else assert(p.y>8);
 tick(m,130);assert(!p.compact)
}
{
 let m=empty(),p=m.players[0];m.room(.5,.5,0,0,0,1);
 place(p,4.9,6.65,.375);p.charge=90;
 m.step({0:{yaw:0,pitch:Math.atan2(4-1.955,6.65),launch:true}});
 tick(m,30);assert(p.z<0&&!p.dead,'side hatch')
}
for(let pitch of [-.65,.8,1.52]){
 let m=empty(),p=m.players[0];place(p,1,1,80);p.ground=false;p.charge=90;
 m.step({0:{pitch,yaw:0,launch:true}});tick(m,39);
 assert(Math.abs((p.y-80)*Math.cos(pitch)+(p.z-1)*Math.sin(pitch))<.0001)
}
console.log('Direct powered flight, open side and ceiling windows, seal collision and full landing capsule passed');
for(let launcher of [5,6]){
 let m=empty(3),[shooter,interceptor,friend]=m.players;
 place(shooter,0,12,22);place(interceptor,0,0,22);place(friend,10,0,22);
 m.trigger(shooter,{launcher,fire:true});assert.equal(m.rounds.length,1);let r=m.rounds[0];
 for(let i=0;i<20;i++)m.stepRound(r);
 assert(!r.spent&&r.z>2);assert.equal(shooter.mag,launcher===5?24:26);
 let snap=Net.unpack(Net.pack(m,true).buffer);assert.equal(snap.rounds[0].type,launcher);
 place(friend,1,r.z,r.y-1);interceptor.yaw=Math.PI;interceptor.pitch=Math.atan2(r.y-interceptor.y-1.58,r.z);
 m.trigger(interceptor,{fire:true,ads:true});assert(r.spent);assert.equal(interceptor.stats.intercepts,1);
 assert(friend.dead);assert.equal(interceptor.kills,1);
 m.detonate(r,interceptor);assert.equal(interceptor.stats.intercepts,1);
 m=empty(2);place(m.players[1],0,-2,0);
 m.add(box(0,4,-1,4,4,.4));m.detonate({owner:0,x:0,y:1,z:0,type:launcher});
 assert.equal(m.players[1].hp,100);
}
{
 let m=empty(2),[p,q]=m.players;place(p,0,50,0);p.pitch=-.8;
 m.trigger(p,{fire:true,launcher:6});let r=m.rounds[0];
 for(let j=0;j<10;j++)m.stepRound(r);
 assert(!r.spent&&r.vy>0);for(let j=0;j<150;j++)m.stepRound(r);
 assert(r.spent)
}
console.log('Warrior rockets, grenade bounce and fuse, interceptions, damage credit and cover passed');
{
 let m=empty(5),[p,left,friend,right,finisher]=m.players;
 place(p,0,44);place(left,-1.7,42.6);place(right,1.7,42.6);place(friend,0,42.5);
 place(finisher,6,44);
 right.guard=4;
 tick(m,24,{0:{yaw:0,pitch:0,blade:true,draw:true}});m.step({0:{blade:true,cut:1,yaw:0,pitch:0}});tick(m,42);
 assert.equal(p.stats.fang,2);assert(friend.dead&&left.dead);assert.equal(p.kills,1);assert.equal(right.hp,34);
 m.hurt(finisher,right,60);assert.equal(p.stats.assists,1);
}
console.log('Charged Fang sweeps both sides, cleaves an ally, respects armor and records assists')
{
 const m=empty(2);
 assert.equal(m.baseY,0);assert.equal(m.lifts[0].y,0);
 m.room(-4.5,-4.5,31,0,1,1);tick(m,1660);
 assert.equal(m.baseY,248);assert.equal(m.lifts[1].y,248);
 assert(m.near({x:0,z:42}).some(b=>b.y===264&&b.k==='ring'));
 console.log('Both bases stay one level below DropIn, clamped to the first gallery')
}

// A rail can pierce a line of enemies, but even a near miss stays a miss.
// The standing hit box is 78 cm wide. Test both sides of that boundary.
{
 const arena=empty(8),[shooter]=arena.players;
 const offsets=[0,.385,0,-.385,0,.395,0,-.395];
 arena.players.forEach((p,i)=>place(p,offsets[i],30-i*7,8));
 Object.assign(shooter,{role:3,yaw:0,pitch:0});
 arena.add(box(0,12,26,6,6,1,'wall'));
 arena.railShot(shooter,{});
 assert.deepStrictEqual(arena.players.filter(p=>p.dead).map(p=>p.id),[1,3]);
 assert.equal(shooter.stats.shots,1);
 assert.equal(shooter.kills,2);
 console.log('Rail penetration stays inside the 78 cm damage volume on both sides')
}

for(let team of [0,1]){
 let w=empty(2),p=w.players[team],q=w.players[1-team],s=team?-1:1,door=w.doors[team];
 place(p,0,s*50,0);place(q,0,s*44,0);p.shield=q.shield=0;
 const toward={yaw:team?0:Math.PI,pitch:0,z:1,run:true};
 tick(w,44,{[q.id]:toward});assert.equal(door.open,0);assert(Math.abs(q.z)<45.4);
 place(p,0,s*47,0);tick(w,26,{[q.id]:toward});
 assert.equal(door.open,1);assert(Math.abs(q.z)<45.4);
 assert.equal(Net.unpack(Net.pack(w,false).buffer).doors[team],1);
 q.role=3;q.yaw=toward.yaw;p.yaw=team?Math.PI:0;
 w.railShot(q,{});w.railShot(p,{});
 assert.equal(p.hp,100);assert.equal(q.hp,100);
 w.detonate({owner:q.id,team:q.team,type:5,x:0,y:1,z:44*s});
 assert.equal(p.hp,100);
 place(p,0,s*45.65,0);tick(w,90);assert.equal(door.open,1);
 place(p,0,s*50,0);tick(w,78);assert.equal(door.open,0);
 w.updateLifts(72);assert.equal(door.field.y,78.6);
 assert(w.blockRay({x:0,y:73,z:s*42},{x:0,y:0,z:s},12)<4);
}
console.log('Both spawn doors open for allies only, remain clear, close, ride and reject two-way rail fire and splash')
{
 let w=empty(4),[a,b,c,d]=w.players;
 for(let p of w.players)p.shield=0;
 a.mag=4;a.res=1;b.mag=7;b.res=13;
 w.hurt(a,b,110);
 assert.deepStrictEqual([a.mag,a.res,b.mag,b.res],[4,21,0,0]);
 let snap=Net.unpack(Net.pack(w,true).buffer);
 assert.equal(snap.players[0].res,21);assert.equal(snap.events.find(e=>e[0]==='kill')[5],20);
 w.hurt(a,b,100);assert.equal(a.res,21);
 w.hurt(a,c,120);assert.equal(a.res,21);
 w.hurt(a,d,120);assert.equal(a.res+a.mag,90);assert.equal(d.mag+d.res,25);
 w.spawn(b);b.shield=0;w.hurt(a,b,140);assert.equal(b.mag+b.res,90);assert.equal(a.res,86);
 w.hurt(a,a,200);assert.equal(a.res,86);
 console.log('Enemy ammo transfer, partial reserve, cap, duplicate, ally, self and network checks passed')
}
// Launch pose and physical constraints are independent of the client frame rate.
{
 const T=require('../Turmalin/dist/three.min.js'),rig=require('../Turmalin/dist/rig.js')(T,Sim);
 for(let form=0;form<3;form++){
 let w=empty(2),[shooter,victim]=w.players;
 place(shooter,0,44,8);place(victim,0,41,8);
 shooter.role=0;victim.hp=10;victim.form=form;
 w.step({0:{fire:true,yaw:0,pitch:-.09}});
 const event=Net.unpack(Net.pack(w,true).buffer).events.find(e=>e[0]==='kill');
 assert(event&&event[6][0]===0&&Math.abs(event[6][2][2]-41.39)<.01);
 assert.deepEqual(event[6][1],[0,9.58,44]);
 assert.deepEqual(event[6][3],[0,-.09,false,shooter.role,shooter.form]);
 let d=rig.death(victim,event,w.t);assert.equal(d.j.length,form===2?43:15);
 for(let i=0;i<36;i++)assert(rig.advance(d,w,1/60,[]));
 assert(d.j[1].z<40.95&&d.j.every(v=>Number.isFinite(v.length())));
 const max=Math.max(...d.links.filter(l=>l.k===1).map(l=>d.j[l.a].distanceTo(d.j[l.b])-l.rest));
 assert(max<.09,'joint stretch '+max);
 for(let i=0;i<30;i++)rig.advance(d,w,.1,[]);
 assert(!rig.advance(d,w,.02,[]));
 }
 console.log('Three articulated rigs, fatal shot reconstruction and constrained falls passed')
}
{
 let w=empty(3),[p,q,f]=w.players;
 w.add(box(0,20,0,35,1,35));place(p,0,7,20);place(q,0,-6,20);place(f,1,3,20);
 p.role=1;q.role=0;
 const harpoon={yaw:0,pitch:-.027,launcher:7,fire:true};
 tick(w,24,{0:harpoon});
 assert.equal(w.hooks.length,1);assert.equal(w.hooks[0].target,q.id);assert.equal(p.mag,26);assert.equal(q.hp,86);
 let net=Net.unpack(Net.pack(w,true).buffer);
 assert.equal(net.hooks[0].target,q.id);assert.equal(net.players[0].launcher,7);
 let old=q.z;
 tick(w,1,{0:harpoon,1:{yaw:Math.PI,pitch:0,fire:true,x:0,z:0}});
 tick(w,37,{0:harpoon});
 assert(q.mag<30&&q.z>old+1,'A hooked player can shoot while being reeled');
 tick(w,1,{0:{yaw:0,pitch:0,launcher:7,ads:true}});
 assert.equal(w.hooks.length,1,'Right-click cannot release a cable');
 for(let i=0;i<800;i++)assert(w.stepHook(w.hooks[0]));
 assert.equal(w.hooks[0].target,q.id);
 console.log('Trapper launch, target input, reel, snapshots and persistent line passed')
}
{
 const w=empty(2),[p,q]=w.players;
 const yank=()=>w.events.filter(e=>e[0]==='yank');
 function line(){
 place(p,0,-6,20);place(q,0,0,20);q.kx=q.kz=0;
 const h={owner:0,target:1,length:3};
 w.hooks=[h];return h
 }
 let h=line();w.stepHook(h);
 assert(!yank().length,'taut but grounded');
 q.ground=false;q.vy=7;w.stepHook(h);assert(!yank().length,'voluntary jump');
 h=line();q.ground=false;q.vy=-4;w.stepHook(h);
 assert(!yank().length,'already falling when hooked');
 h=line();p.y+=9;w.stepHook(h);
 assert(!q.ground&&q.vy>0);assert.equal(yank().length,1);
 assert.deepEqual(Net.unpack(Net.pack(w,true).buffer).events.find(e=>e[0]==='yank'),['yank',0,1,[0,21.07,0],q.form]);
 q.ground=true;q.vy=0;w.stepHook(h);assert.equal(yank().length,1,'once per cable');
 h=line();w.stepHook(h);q.ground=false;q.vy=-.4;q.z-=.1;w.stepHook(h);
 assert.equal(yank().length,2,'pulled off a ledge');
 assert(!JSON.stringify(h).includes('traction'));
 console.log('Harpoon lift, ledge drag, airborne exclusion and one networked cry per line passed')
}
{
 let w=empty(2),[p,q]=w.players;p.role=1;place(p,1,1,18);place(q,1,4,18);
 let h={owner:0,target:1,length:3};
 w.hooks=[h];p.ground=false;p.y-=7;
 assert(w.stepHook(h)&&q.vy<0&&q.vz<0);
 w.add(box(1,17,2,4,3,4));
 let vy=q.vy,vz=q.vz;
 assert(w.stepHook(h));assert.equal(q.vy,vy);assert.equal(q.vz,vz);
 place(p,-34,1,18);place(q,34,4,18);
 assert(w.stepHook(h),'Distance beyond 40 m must not snap the line');
 q.shield=4;p.role=2;
 assert(w.stepHook(h));w.control=p.id;assert(w.stepHook(h));w.control=-1;
 q.shield=0;w.hurt(p,q,101);
 assert(q.dead&&!w.stepHook(h)&&!w.hooks.length);
 w.spawn(q);assert(!w.hooks.length);
 console.log('Vertical pull, cover, long range, shields, classes, control and hooked player death passed')
}
{
 let w=empty(4),[p,q,s,t]=w.players;
 for(let a of w.players){place(a,a.id*2,0,20);a.role=1}
 w.hooks=[{owner:0,target:1,length:2},{owner:1,target:2,length:2},{owner:3,target:0,length:6}];
 w.hurt(p,q,120);
 assert.deepStrictEqual(w.hooks.map(h=>h.owner),[3],'Death immediately detaches both ends and preserves other lines');
 assert.equal(Net.unpack(Net.pack(w,true).buffer).hooks.length,1);
 w.spawn(q);w.hurt(s,t,120);
 assert(!w.hooks.length);w.spawn(t);assert(!w.hooks.length);
 w.castHook(p,{});assert.equal(w.hooks[0].target,-1);
 w.hurt(s,p,125);assert(!w.hooks.length,'A dead Trapper cannot hook a player with a bolt in flight');
 console.log('Trapper death, simultaneous links, in-flight death and no respawn reattachment passed')
}
{
 function fixture(){
 let w=empty(3),[p,q,s]=w.players;
 w.add(box(0,20,0,35,1,35));place(p,-5,0,20);place(q,5,0,20);place(s,0,2,20);
 p.role=1;p.yaw=0;q.yaw=Math.PI;s.role=3;
 w.hooks=[{owner:0,target:1,length:10}];return w
 }
 const blade={yaw:0,pitch:-.29,blade:true,cut:2,sxCut:1};
 function swing(w,id,input){
 tick(w,24,{[id]:{...input,draw:true,cut:0}});tick(w,1,{[id]:input});tick(w,42,{[id]:{...input,cut:0}})
 }
 let w=fixture();swing(w,2,blade);
 assert(!w.hooks.length&&w.events.some(e=>e[0]==='sever'&&e[3]==='blade'));
 w=fixture();w.add(box(0,23,.82,4,3,.3));swing(w,2,blade);
 assert.equal(w.hooks.length,1,'A blocked strike cannot cut through a wall');
 w=fixture();swing(w,2,{...blade,pitch:.42});assert.equal(w.hooks.length,1,'A swing above the cable misses');
 w=fixture();swing(w,1,{...blade,yaw:-Math.PI/2,pitch:-.29});
 assert.equal(w.hooks.length,0,'A hooked player can cut free');
 w=fixture();swing(w,0,{...blade,yaw:Math.PI/2,pitch:-.2});
 assert.equal(w.hooks.length,0,'Trapper can cut their own line with the slot 2 Lance');
 w=fixture();const s=w.players[2];s.yaw=0;s.pitch=-.245;s.spiral=true;w.fire(s,{});
 assert.equal(w.hooks.length,1,'Standard shots cannot sever the tether');
 s.spiral=false;s.pitch=.08;w.railShot(s,{});assert.equal(w.hooks.length,1,'A Railgun near miss must leave the rope intact');
 w.add(box(0,23,.82,4,3,.3));s.pitch=-.245;w.railShot(s,{},true);assert.equal(w.hooks.length,1);
 w.hooks[0].reel=true;w.railShot(s,{});
 assert.equal(w.hooks.length,0,'A penetrating rail hit cuts the cable behind cover');
 let sync=Net.unpack(Net.pack(w,true).buffer);
 assert(!sync.hooks.length&&sync.events.some(e=>e[0]==='sever'&&e[3]==='rail'));
 w.trigger(w.players[0],{launcher:7,fire:true});assert(!w.hooks.length,'A held reel cannot immediately re-hook');
 w.trigger(w.players[0],{launcher:7});w.trigger(w.players[0],{launcher:7,fire:true});
 assert.equal(w.hooks.length,1);
 console.log('Physical blade and Railgun cuts, near misses, cover, prediction, trigger release and sever snapshots passed')
}

{
 let w=empty(3),[p,q,f]=w.players;p.role=1;q.role=0;
 w.add(box(0,20,0,35,1,35));place(p,0,6,20);place(q,0,-6,20);place(f,1,3,20);
 p.yaw=0;q.yaw=Math.PI;q.pitch=-.05;
 w.plantSentry(q);assert(!w.sentries.length);
 w.plantSentry(p);assert.equal(w.sentries.length,1);
 w.plantSentry(p);assert.equal(p.res,15);place(p,5,6,20);
 tick(w,102);
 assert.equal(q.hp,90);assert.equal(f.hp,100);
 let net=Net.unpack(Net.pack(w,true).buffer);assert.equal(net.sentries[0].target,q.id);
 for(let i=0;i<5;i++){q.cd=0;w.fire(q,{ads:true})}
 assert(w.sentries[0].hp<=0);
 tick(w,2);assert.equal(w.sentries.length,0);
 console.log('Trapper-only sentry, ammo cost, target team, network and counterfire passed')
}
{
 let w=empty(1);w.room(2.5,2.5,0,0,0,1);
 w.spears.push({serial:820,x:20,y:8,z:20,wait:.02,miss:true},
 {serial:821,x:22,y:8,z:22,wait:.02,miss:true});
 tick(w,8);let events=Net.unpack(Net.pack(w,true).buffer).events;
 const impacts=events.filter(a=>a[0]==='bang'&&a[4]==='spear');
 assert.deepStrictEqual(impacts.map(e=>e.slice(5)),[[820,false],[821,true]]);
 const flex=require('../Turmalin/dist/render.js').skyspearMotion;
 assert.equal(flex(-.1),0);assert.equal(flex(0),0);
 assert(flex(.5)>.7);assert(flex(1.38)<flex(.84));assert.equal(flex(1.9),0);
 console.log('Skyspear twang flags distinguish an open hatch, a solid roof and a direct hit')
}
{
 // Let the arena choose its own targets. Do not start a spear below
 // the next gallery, which would bypass the overhead cover check.
 const arena=empty(3),[covered,upper,roof]=arena.players;
 arena.room(2.5,2.5,0,0,0,1);
 arena.room(-2.5,-2.5,0,1,0,2);
 place(covered,43,-1,16);place(upper,43,-1,264);place(roof,22,22,8);
 assert(arena.sheltered(covered));
 assert(!arena.sheltered(upper)&&!arena.sheltered(roof));
 tick(arena,680);
 assert(covered.ground&&covered.y===16&&covered.hp===100&&!covered.warned);
 for(const p of [upper,roof]){
  assert.equal(p.deaths,1);
  const spear=arena.spears.find(s=>s.id===p.id);
  assert(spear&&spear.victim===p.id&&spear.owner===undefined);
  assert(arena.events.some(e=>e[0]==='impale'&&e[1]===p.id&&e[3]===spear.serial))
 }
 assert.equal(arena.events.filter(e=>e[0]==='impale').length,2);
 console.log('Automatic Skyspears respect overhead gallery cover and strike exposed rooftops and the top ring')
}
{
 // The same server geometry should shield a player on every storey,
 // while leaving both the service shafts and the bypass unobstructed.
 const a=empty(),walls=a.boxes.filter(b=>b.k==='buttress');
 assert.equal(walls.length,20);
 for(const b of walls){
 const across=Math.abs(b.x)>Math.abs(b.z),d=across?'x':'z',u=across?'z':'x';
 const dir=Math.sign(b[d]),thick=across?b.w:b.d;
 assert(Math.abs(b[d])-thick/2>40&&b.y>=271.99&&b.y-b.h<=Sim.lavaY+.001);
 for(const lift of a.lifts.filter(b=>['lift','express'].includes(b.k)))
 assert(Math.abs(lift.x-b.x)>(b.w+lift.w)/2||Math.abs(lift.z-b.z)>(b.d+lift.d)/2);
 for(const h of [0,8,128,256,264]){
 const origin={x:0,z:0,[d]:dir*36,[u]:b[u],y:h+1.5};
 let v={x:0,y:0,z:0,[d]:dir};
 assert(Math.abs(a.blockRay(origin,v,8)-(Math.abs(b[d])-36-thick/2))<.001);
 const through={x:0,y:h,z:0,[d]:dir*42.91,[u]:b[u]-2.75};
 assert(a.route(through,{...through,[u]:b[u]+2.75}),'unreachable pier bypass');
 }
 }
 // Use actual movement to pass behind a pier, step out and hit the back.
 let p=a.players[0];place(p,42.45,20,8);
 for(let i=0;i<45;i++)a.move(p,{yaw:Math.PI,z:1,run:true,pitch:0});
 assert(p.ground&&p.z>26&&p.y===8);
 place(p,42.95,24,8);
 for(let i=0;i<55;i++)a.move(p,{yaw:-Math.PI/2,z:1,run:true,pitch:0});
 assert(p.ground&&p.x>41.7&&p.x<41.9&&p.y===8);
 console.log('20 continuous buttresses, hitscan cover, walking lanes, lift clearance and bot paths passed')
}
{
 // The host chooses the attack from ticks held, including when a client
 // supplied movement or the old gesture flag on a quick release.
 for(let ticks of [0,6,Sim.fangTicks-1,Sim.fangTicks,90]){
 const m=empty(),p=m.players[0];
 place(p,0,44);
 tick(m,ticks,{0:{yaw:0,pitch:0,blade:true,draw:true}});
 assert(!p.strike);
 tick(m,1,{0:{yaw:0,pitch:0,blade:true,cut:ticks<24?2:1,sxCut:-1}});
 assert.equal(p.cut,ticks<Sim.fangTicks?1:2);
 }
 let m=empty(8),[p,front,friend,left,,right,,behind]=m.players;
 for(let a of m.players)place(a,-11,0,20);
 m.add(box(0,20,0,35,1,35));place(p,0,0,20);
 place(left,-1.7,-.4,20);place(front,0,-1.69,20);place(right,1.67,-.55,20);place(behind,0,1.1,20);place(friend,-1.32,-1,20);
 let draw={blade:true,draw:true,yaw:0,pitch:0};
 tick(m,Sim.fangTicks,{0:draw});tick(m,1,{0:{blade:true,cut:1,yaw:0,pitch:0}});
 let snap=Net.unpack(Net.pack(m,true).buffer).players[0];
 assert.equal(snap.cut,2);assert.equal(snap.draw,Sim.fangTicks);
 let angle=0,prev;
 for(let i=Sim.sweepStart;i<=Sim.sweepEnd;i++){
 let {a,b,active}=Sim.bladePose(snap,i);assert(active);
 let yaw=Math.atan2(b.x-a.x,a.z-b.z);
 if(i>Sim.sweepStart)angle+=Math.atan2(Math.sin(yaw-prev),Math.cos(yaw-prev));
 prev=yaw
 }
 assert(Math.abs(angle-2*Math.PI)<1e-6);
 tick(m,50,{0:{blade:true,yaw:-.21,pitch:.1}});
 assert.equal(p.stats.fang,4);assert.equal(p.kills,4);assert.equal(m.score[0],4);
 for(let a of [front,left,right,behind,friend])assert(a.dead);
 const deaths=Net.unpack(Net.pack(m,false).buffer).events.filter(e=>e[0]==='kill');
 assert.equal(deaths.length,5);assert(deaths.every(e=>e[6][0]===-3&&e[6][5].t>0));
 let cable=empty(3),[owner,victim,attacker]=cable.players;
 cable.add(box(0,20,0,35,1,35));place(owner,-4,1,20);place(victim,4,1,20);place(attacker,0,0,20);
 owner.role=1;attacker.role=0;
 cable.hooks=[{owner:0,target:1,length:8}];
 tick(cable,24,{2:{...draw,pitch:-.28}});tick(cable,1,{2:{blade:true,yaw:0,pitch:-.28,cut:1}});
 tick(cable,42);assert(cable.events.some(e=>e[0]==='sever'&&e[3]==='blade'));
 console.log('Fang tap duration, one full revolution, four enemies, one ally and rear cable passed')
}

{
 const game=new Net.Host(2);
 game.join('a',{role:0});game.join('b',{role:2});
 const [p,q]=game.w.players,choose=role=>game.input('a',{type:'class',role,id:1});
 Object.assign(p,{mag:9,res:42,jet:80,skillCD:6,cd:.22,load:.7,hp:79,launcher:5,spin:33,guard:1});
 choose(3);
 assert.deepEqual([p.role,q.role,p.nextRole,p.mag,p.res,p.jet,p.skillCD,p.cd,p.load,p.hp,p.launcher,p.spin,p.guard],
 [3,2,-1,9,42,80,6,.22,.7,79,0,0,0]);
 place(p,0,41);choose(1);
 for(const role of [-1,8,null,1.5,'0',true,{}])choose(role);
 let wire=Net.unpack(Net.pack(game.w,false).buffer).players[0];
 assert.deepEqual([p.role,wire.role,wire.nextRole],[3,3,1]);
 choose(3);assert.equal(p.nextRole,-1);
 p.lift=1;choose(2);assert.equal(p.role,3);
 p.dead=.01;choose(0);assert.equal(p.nextRole,0);
 game.step(()=>{});assert.equal(p.role,0);assert.equal(p.nextRole,-1);
 game.w.enter(p);choose(1);assert.equal(p.role,0);assert.equal(p.nextRole,1);
 game.leave('a');assert.equal(p.nextRole,-1);
 console.log('Server class choices preserve resources, queue away from home, cancel and apply at respawn')
}
for(let team of [0,1]){
 const w=new World(2),s=team?-1:1,b=w.players[team];
 w.players[1-team].dead=30;
 for(let l=0;l<3;l++)w.room(.5,4.5*s,l,team,0,1);
 w.updateLifts(w.baseTarget);w.spawn(b);w.lifts[team].dy=0;
 let guide=false;
 for(let t=0;t<330&&w.control<0;t++){w.step();if(b.guide)guide=true}
 assert(guide&&b.stats.jumps===1&&w.control===team,'Runner must climb from its deck through the open roof');
 const m=empty(2),p=m.players[team];
 for(let i=-4.5;i<5;i++)for(let j of [-1.5,-.5,.5])m.room(i,j,0,0,0,1);
 for(let l=0;l<4;l++){
 m.room(.5,-4.5*s,l,1-team,0,1);
 if(l<3)m.room(.5,4.5*s,l,team,0,1)
 }
 m.piece=1;m.enter(p);
 const build=(arena,keeper)=>{
 Object.assign(arena.cursor,arena.builder(keeper),{centered:false,owner:keeper.id,locked:true});arena.settle()
 };
 build(m,p);
 assert(m.highest.z*s>32&&m.highest.level===5,'Overtake a four-storey opponent even with the floor already in progress');
 const arena=empty(2),bot=arena.players[team];arena.enter(bot);
 for(let i=0;i<10;i++)build(arena,bot);
 const left=arena.guardRoof(team,0),right=arena.guardRoof(team,1);
 assert(left&&right&&left.x!==right.x&&left.y<arena.entry.y&&right.y<arena.entry.y);
 for(let i=10;i<55&&!bot.stats.layers;i++)build(arena,bot);
 assert(bot.stats.layers>0&&!arena.over)
}
console.log('Both sides reclaim via roof hatches, build a lead and two defensive positions, then complete layers');
{
 const m=empty(4),[sniper,keeper,friend,guard]=m.players;
 m.room(.5,4.5,0,1,0,1);m.enter(keeper);
 place(sniper,41,20,8);place(guard,6.5,38.5,8);
 Object.assign(sniper,{role:3,rail:225,scan:1});
 assert(m.bot(sniper).fire&&sniper.brain===guard);
 const mark=sniper.railMark;
 // Move the guard behind cover. Only the last known point is available.
 sniper.scan=0;sniper.seen=0;guard.z=34;
 m.add(box(22,16,28,5,14,24,'wall'));
 assert(m.bot(sniper).fire&&sniper.brain===mark&&sniper.brain.z===38.5);
 console.log('A rail charge can finish on the last known guard position without tracking through cover')
}
{
 const rig=require('../Turmalin/dist/rig.js')(require('../Turmalin/dist/three.min.js'),Sim);
 for(let form of [0,1,2]){
 const m=empty(2),a=m.players[0];
 place(a,0,0,Sim.lavaY+.02);Object.assign(a,{form,ground:false,vx:3,vy:-22});
 m.step({});assert(a.dead);
 const event=Net.unpack(Net.pack(m,false).buffer).events.find(e=>e[0]==='kill');
 const d=rig.death(a,event,m.t);
 const advance=n=>{for(let i=0;i<n;i++){m.t+=1/60;assert(rig.advance(d,m,1/60,[]))}};
 advance(100);assert(d.burn>1&&d.j[1].y>Sim.lavaY);
 const b=d.j[1].clone();advance(200);
 assert(b.distanceTo(d.j[1])>.1&&Math.abs(d.j[1].y-Sim.lavaY)<.4);
 assert(d.j.every(v=>Number.isFinite(v.length())));
 advance(159);assert(d.j[1].y<Sim.lavaY-.4);
 for(let i=0;i<40;i++)rig.advance(d,m,1/60,[]);
 assert(!rig.advance(d,m,.03,[]));
 }
 console.log('All three death rigs float, drift, sink and expire after lava contact')
}

// A straight beam bridges two pillars. The middle remains usable by a
// fighter and a pickup, and the next stone lands above the bridge.
{
 const m=empty(2),[keeper,runner]=m.players;
 for(const i of [-.5,.5,1.5])m.room(i,.5,0,0,0,2);
 for(const i of [-.5,1.5])m.room(i,.5,1,1,0,2);
 m.piece=3;m.enter(keeper);
 Object.assign(m.cursor,{x:.5,z:.5,centered:false});
 const landing=m.landing();
 assert(landing.valid&&landing.gaps===1&&landing.y===2);
 place(runner,6.35,6.2,8);
 m.items.push({x:1.75,z:6.2,y:8,life:60,kind:2,down:false});
 m.step({0:{drop:true}});
 assert(m.drops.length===1&&m.drops[0].hard&&!m.cursor.hard);
 for(let i=0;i<600&&!keeper.stats.stones;i++)m.step();
 assert.equal(keeper.stats.stones,1);assert.equal(m.score[0],-10);
 assert(!runner.dead&&runner.ground&&runner.y===8);
 assert.deepEqual(m.cells.filter(([i,j])=>i===.5&&j===.5).map(c=>c[2]),[0,2]);
 assert(!m.gates.has('4,12,0'),'No room walls inside the gap');
 assert.equal(m.blockRay({x:6.35,y:12,z:0},{x:0,y:0,z:1},8),8);
 assert.equal(m.blockRay({x:6.35,y:12,z:4},{x:0,y:1,z:0},8),4);
 assert.equal(m.landing({shape:2,x:.5,z:.5,r:0}).y,3);
 tick(m,42,{1:{yaw:-Math.PI/2,pitch:0,z:1}});
 assert(runner.boost>0&&runner.deaths===0&&runner.x<3);
 const peer=empty(2),wire=Net.unpack(Net.pack(m,true).buffer);
 peer.syncRooms(wire.cells);
 assert.deepEqual(peer.cells,m.cells);
 assert.equal(peer.height(.5,.5),3);
 assert(!peer.gates.has('4,12,0'));
}
{
 // A tipped L leaves a one-room overhang on an empty board. The
 // placement timer must not move it to a safer landing.
 const m=empty(),b=m.players[0];m.enter(b);
 Object.assign(m.cursor,{x:1.5,z:-2.5,tilt:3,centered:false});m.spawnFormation();
 const d=m.landing();
 assert(d.valid&&d.gaps===1&&d.y===0&&d.feet.length===2);
 m.cursor.fall=Sim.dt;m.command(b,{});
 assert(m.cursor.hard&&m.cursor.x===1.5&&m.cursor.z===-2.5);
 resolve(m,b);
 assert.deepEqual(m.cells.map(c=>c.slice(0,3)),[[1.5,-2.5,0],[1.5,-2.5,1],[1.5,-1.5,1]]);
 assert.equal(m.height(1.5,-1.5),2);
 assert(!m.landing({x:4.5,z:1.5,r:0,shape:1}).valid);
 const first=empty();assert(!first.landing({x:Sim.dropIn.i,z:Sim.dropIn.j,r:0,shape:2}).valid);
}
{
 // 99 real cells plus a covered hole are not a layer. Fill the second
 // layer to expose the hole, then complete the first for a separate payout.
 const m=empty(),p=m.players[0],peer=empty();
 for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++)if(i!==.5||j!==.5)m.room(i,j,0,0,0,2);
 m.piece=3;m.enter(p);Object.assign(m.cursor,{x:.5,z:.5,centered:false});resolve(m,p);
 assert(m.score[0]===-10&&p.stats.layers===0);
 assert.equal(m.cells.filter(c=>c[2]===0).length,99);
 assert([...m.levels.values()].every(h=>h>0)&&m.levels.size===100);
 assert(!m.clearLayers(0,[[.5,.5,0]],0));
 for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++){
 if(m.height(i,j)===1&&(i!==4.5||j!==4.5))m.room(i,j,1,0,0,2)
 }
 m.room(-4.5,-4.5,2,0,0,2);
 peer.syncRooms(Net.unpack(Net.pack(m,true).buffer).cells);
 m.cursor={x:.5,z:.5,r:0,shape:2,tilt:0,roll:0};m.spawnFormation();
 const plan=m.builder(p);assert(plan.x===4.5&&plan.z===4.5);
 Object.assign(m.cursor,plan);resolve(m,p);
 assert.equal(m.height(.5,.5),0);assert.equal(m.height(-4.5,-4.5),2);
 assert.equal(p.stats.layers,1);assert.equal(m.score[0],1990);
 peer.syncRooms(Net.unpack(Net.pack(m,true).buffer).cells);
 assert.deepEqual(peer.cells,m.cells);assert.equal(peer.height(.5,.5),0);
 m.cursor={x:.5,z:.5,r:0,shape:2};resolve(m,p);
 assert.equal(p.stats.layers,2);assert.equal(m.score[0],3990);
 assert.equal(m.cells.length,1);assert.equal(m.cells[0][2],0)
}
console.log('First contact, walkable bridge, rotated overhang, covered holes, network sync and separate layer payouts passed')
{
 const m=empty(2),[one,two]=m.players;
 m.enter(one);
 m.step({0:{drop:true}});
 const first=m.drops[0];assert(first&&m.cursor!==first&&m.cursor.staged);
 m.step({0:{dx:1,drop:true}});m.step({0:{dx:-1,drop:true}});
 const fourth=m.cursor;
 m.step({0:{rot:1,dx:1,drop:true}});
 assert.equal(m.drops.length,3);assert.equal(m.cursor,fourth);
 assert.equal(fourth.r,1);assert(fourth.staged&&!fourth.hard);
 assert.equal(m.forecast().cells.length,6);assert(!m.cells.length);
 tick(m,276);
 assert.equal(m.airborne.length,3);
 const snap=Net.unpack(Net.pack(m,true).buffer);
 assert.deepEqual(snap.drops.map(c=>c.uid),[1,2,3]);assert.equal(snap.cursor.uid,4);
 for(const stone of m.airborne){
 assert(stone.fallSpeed>0&&!stone.staged);
 const b=stone.poses[0];
 assert(m.blockRay({x:b.x+2.25,y:b.y+9,z:b.z},{x:0,y:-1,z:0},2)<2)
 }
 assert(m.enter(two));assert.equal(m.control,1);
 for(let i=0;i<330&&m.drops.length===3;i++)m.step();
 assert.equal(m.drops.length,2);assert.equal(m.cells.length,3);
 m.step({1:{drop:true}});assert.equal(m.drops.length,3);
 assert.equal(m.drops[2],fourth);assert.equal(fourth.owner,1);
 m.exit();tick(m,850);
 assert.equal(m.drops.length,0);assert.equal(one.stats.stones,3);assert.equal(two.stats.stones,1);
 assert.deepEqual(m.score,[-30,-10]);assert.equal(m.cells.filter(c=>c[3]===0).length,6);
 assert.equal(m.cells.length,new Set(m.cells.map(c=>c.slice(0,3).join())).size);
 assert.equal(m.cells.length,new Set(m.cells.map(c=>c[6])).size)
}
{
 const m=empty(),p=m.players[0];m.enter(p);
 tick(m,3,{0:{drop:true}});const forecast=m.forecast().cells.map(c=>c.slice(0,3).join()).sort();
 m.exit();tick(m,900);
 assert.equal(m.cells.length,6);assert.deepEqual(m.cells.map(c=>c.slice(0,3).join()).sort(),forecast)
}
{
 const m=empty(),p=m.players[0];
 for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++)if(i!==.5||j!==.5)m.room(i,j,0,0);
 m.goal=5000;m.piece=2;m.enter(p);m.step({0:{drop:true}});assert.equal(m.forecast().cells.length,0);
 m.step({0:{drop:true}});const count=m.forecast().cells.length;assert.equal(count,3);
 m.exit();tick(m,900);assert.equal(m.cells.length,count);assert(m.cells.every(c=>c[2]===0));
 assert.equal(p.stats.layers,1);assert.equal(m.score[0],1990)
}
console.log('Three parallel drops, staging, rays, transfer, unique ids, shared landing column and mid-flight clear passed');
{
 const launcher=6;
 const m=empty(3),[p,q,f]=m.players;
 place(p,0,10,24);place(q,3,-4,24);place(f,1,1,24);
 m.add(box(0,33,0,9,12,.5));
 m.trigger(p,{launcher,sticky:true});
 const r=m.rounds[0];assert(r.sticky);assert.equal(p.mag,15);
 for(let i=0;i<36;i++)m.stepRound(r);
 assert(r.spent);assert.equal(m.mines.length,1);
 let a=m.mines[0];assert(a.n.z===1&&a.z>.25);
 const sync=Net.unpack(Net.pack(m,true).buffer).mines[0];
 assert(sync.sticky&&sync.n.z===1&&!sync.mount);
 place(q,0,-.8,24);
 for(let i=0;i<4200;i++)m.stepCharge(a);
 assert(!q.dead&&a.life&&a.arm===0,'no triggering through cover, no timeout');
 place(q,0,1.3,24);m.stepCharge(a);
 assert(!a.life&&q.dead&&!f.dead&&p.kills===1)
}
{
 const m=empty(3),[p,q]=m.players;place(p,0,10,24);place(q,-5,2,24);
 m.add(box(0,33,0,9,12,.5));m.trigger(p,{launcher:6,sticky:true});
 for(let i=0;i<36;i++)m.stepRound(m.rounds[0]);
 p.cd=0;m.trigger(p,{launcher:6,sticky:true});
 m.mines.push({x:4,y:0,z:0,owner:p.id,team:p.team,life:57},{owner:q.id,sticky:true,life:1});
 m.rounds.push({owner:p.id,team:p.team,type:5});
 m.hurt(q,p,200);
 assert(p.dead);assert.equal(m.mines.length,2);assert.equal(m.rounds.length,1);
 assert(!m.rounds[0].sticky&&m.mines[1].owner===q.id);
 assert(!m.events.some(e=>e[0]==='blast'||e[0]==='bang'))
}
{
 const m=empty(),p=m.players[0];const lift=m.lifts[2];
 place(p,lift.x,lift.z,lift.y+4);p.pitch=-Math.PI/2;
 m.trigger(p,{launcher:6,sticky:true});
 for(let i=0;i<18;i++)m.stepRound(m.rounds[0]);
 const a=m.mines[0];assert(a&&a.mount.lift===lift);
 const y=a.y;lift.y+=3;m.followCharge(a);assert(Math.abs(a.y-y-3)<.001);
 m.spawn(p);assert.equal(m.mines.length,0)
}
{
 const m=empty(2),[p,q]=m.players;m.enter(q);
 const c=m.cursor,b=c.poses[0];place(p,b.x+2.25,b.z,b.y+11);p.pitch=-Math.PI/2;
 m.trigger(p,{launcher:6,sticky:true});
 for(let i=0;i<16;i++)m.stepRound(m.rounds[0]);
 const a=m.mines[0];assert(a&&a.mount.uid===c.uid);
 const start=a.y;m.command(q,{tilt:true,drop:true});for(let i=0;i<70;i++)m.command(q,{});
 m.followCharge(a);assert(Math.abs(a.y-start)>.1&&Math.abs(a.n.y)<.9);
 for(let i=0;i<700&&!c.locked;i++)m.command(q,{});
 m.followCharge(a);m.settle();m.followCharge(a);
 assert(a.life&&a.mount.uid==null&&a.y<25,'stays attached through landing')
}
console.log('Grenade sticky launcher, arming, cover, long lifetime, disarming, lift and rotating stone mounts passed')
{
 const host=new Net.Host(2);host.join('a',{role:0,name:'Sticky'});host.join('b',{role:0,name:'Target'});
 const w=host.w,p=w.players[0];place(p,0,10,24);w.add(box(0,33,0,9,12,.5));
 host.input('a',[{seq:1,yaw:0,pitch:0,launcher:6,sticky:true}]);
 let last;
 for(let i=0;i<36;i++)host.step((id,ack,frame)=>{last=Net.unpack(frame.buffer)});
 assert.equal(p.mag,15);assert(last.mines.some(m=>m.sticky&&m.owner===p.id));
 host.leave('a');assert(!w.mines.some(m=>m.sticky&&m.owner===p.id));
 p.role=1;p.mag=2;p.load=p.res=p.cd=0;
 w.trigger(p,{fire:true,launcher:7});assert(w.events.some(e=>e[0]==='emptyLauncher'&&e[2]===4))
}
console.log('Authoritative secondary input, disconnect cleanup and empty harpoon passed')
{
 const {warhead,railSeconds}=require('../Turmalin/dist/sim.js');
 assert.equal(railSeconds,5);assert.equal(warhead.ticks,600);assert.equal(warhead.radius,12);
 const w=empty(),p=w.players[0],hold={launcher:5,heavy:true};
 place(p,0,10,24);w.trigger(p,{launcher:5,sticky:true});
 assert(!w.mines.length&&!w.rounds.length);
 w.trigger(p,hold);w.trigger(p,{launcher:6});assert(!p.heavy);
 for(let i=0;i<600;i++)w.trigger(p,hold);
 assert.equal(w.rounds.length,1);const r=w.rounds[0];
 assert(r.heavy&&!r.sticky&&p.heavy<0&&p.mag===0&&p.stats.rockets===1);
 assert(Math.abs(Math.hypot(r.vx,r.vy,r.vz)-warhead.speed)<1e-8);assert(p.vz>10);
 for(let i=0;i<800;i++){w.weaponTimers(p);w.trigger(p,hold)}
 assert.equal(w.rounds.length,1,'one per press, even after auto-reload');
 w.trigger(p,{launcher:5});w.trigger(p,{launcher:5,fire:true});
 assert.equal(w.rounds.length,2);assert(!w.rounds[1].heavy&&p.mag===24);
 p.cd=0;w.trigger(p,hold);assert(p.load&&!p.heavy);
 p.load=0;p.res=0;w.trigger(p,hold);assert(p.heavy<0&&p.mag===24);
 assert(w.events.some(e=>e[0]==='emptyLauncher'&&e[2]===30))
}
{
 const {missile,missileLength,rocketPower}=require('../Turmalin/dist/sim.js');
 for(const ticks of [1,60,82,83,135,136,188,237,330,599]){
 const w=empty(2),[p,q]=w.players;
 place(p,0,10,24);place(q,0,-12,24);
 for(let i=0;i<ticks;i++)w.trigger(p,{launcher:5,heavy:true});
 w.trigger(p,{});assert.equal(p.heavy,ticks,'No input must not release a rocket');
 assert.equal(w.rounds.length,0);
 p.yaw=Math.PI/2;
 w.trigger(p,{launcher:5,fire:true});
 w.trigger(p,{launcher:5});
 assert.equal(w.rounds.length,1);const r=w.rounds[0];
 assert(r.heavy&&r.vx>12&&!p.heavy&&!p.mag&&p.stats.rockets===1);
 assert.equal(r.chargeTicks,ticks);
 r.life=8;
 assert.equal(missileLength(r),1+.72*missile.locks.filter(n=>n<=ticks).length);
 w.detonate(r,q);
 const blast=w.events.find(e=>e[0]==='blast');
 assert.equal(blast[6],rocketPower(ticks));
 assert.equal(blast[7],-1,'Interception in flight is distinct from ignition in the tube')
 }
}
{
 // Use identical targets with extra health to measure the full damage gradient.
 for(const ticks of [1,60,330,599,600]){
 const w=empty(6),[carrier,shooter,near,friend,edge,other]=w.players;
 place(carrier,0,0,24);place(shooter,0,28,24);place(near,6,0,24);
 place(friend,-6,0,24);place(edge,11.9,0,24);place(other,22,0,24);
 near.hp=edge.hp=500;
 for(let i=0;i<ticks;i++)w.trigger(carrier,{launcher:5,heavy:true});
 if(ticks<600){
 w.bulletHit(shooter,carrier,ticks===330?120:5,false,{x:0,y:0,z:-1},[0,25,28],[0,25,0]);
 assert(carrier.dead&&!carrier.heavy);assert(!w.rounds.length);
 assert.equal(shooter.kills,1);assert.equal(carrier.deaths,1);
 }else{
 const r=w.rounds[0];r.y=25;w.detonate(r,shooter);w.detonate(r,shooter);
 }
 const blasts=w.events.filter(e=>e[0]==='blast');assert.equal(blasts.length,1);
 const t=Math.max(0,(ticks-60)/540);
 assert(Math.abs(blasts[0][6]-t)<.00001);
 assert.deepEqual(blasts[0].slice(1,4),[0,25,0]);
 assert.equal(500-near.hp,Math.ceil((185+175*t)*(1-6/(7.2+4.8*t))));
 assert.equal(friend.hp,100);assert.equal(shooter.stats.intercepts,1);
 assert.equal(edge.hp<500,ticks>=599)
 }}
{
 const w=empty(4),[p,q,f]=w.players;
 place(p,0,0,24);place(q,0,14,24);place(f,1,1,24);
 const hold={launcher:5,heavy:true};w.trigger(p,hold);
 const v={x:0,y:0,z:-1};
 p.shield=1;w.bulletHit(q,p,12,false,v);p.shield=0;
 w.bulletHit(f,p,12,false,v);w.hurt(q,p,5,false,null,false,[-1]);
 assert(p.heavy===1&&!p.dead&&!w.events.some(e=>e[0]==='blast'));
 w.trigger(p,{launcher:5});w.bulletHit(q,p,12,false,v);assert(!p.dead);
 q.pitch=q.yaw=0;w.trigger(p,hold);w.trigger(q,{fire:true,ads:true});
 assert(p.dead&&f.dead&&q.kills===2&&q.stats.intercepts===1);
 assert.equal(w.events.filter(e=>e[0]==='blast').length,1)
}
for(const rail of [false,true]){
 const w=empty(5),[p,q,by,ally,outside]=w.players;
 place(p,0,22,24);place(q,0,-18,24);place(by,7,0,24);place(ally,-3,0,24);place(outside,-12.1,0,24);
 p.pitch=0;p.heavy=599;w.trigger(p,{launcher:5,heavy:true});let r=w.rounds[0];
 for(let i=0;i<101;i++)w.stepRound(r);
 assert(!r.spent);q.yaw=Math.PI;q.pitch=0;
 if(rail){q.role=3;q.rail=299}
 w.trigger(q,{fire:true,ads:true});assert(r.spent&&by.dead);
 assert(!q.dead&&!ally.dead&&!outside.dead);
 assert.equal(q.stats.intercepts,1);assert.equal(q.kills,rail?2:1)
}
{
 const w=empty(3),[p,q,f]=w.players;
 place(p,0,18,24);place(q,0,-2,24);place(f,0,14,24);
 w.add(box(0,30,0,10,10,.5));
 p.pitch=0;p.heavy=599;w.trigger(p,{launcher:5,heavy:true});
 const r=w.rounds[0];for(let i=0;i<120&&!r.spent;i++)w.stepRound(r);
 assert(r.spent&&r.z>.8&&r.z<1.1);assert.equal(q.hp,100);
 assert.equal(w.events.filter(e=>e[0]==='blast').length,1)
}
for(const release of [329,600]){
 const h=new Net.Host(2);h.join('a',{name:'Carrier',role:0});h.join('b',{name:'Observer',role:0});
 const w=h.w,p=w.players[0];place(p,12,42,24);place(w.players[1],12,-42,24);
 const state=Net.unpack(Net.pack(w,true).buffer),pred=empty(2),c=pred.players[0];
 Object.assign(c,state.players[0]);let last;
 for(let i=1;i<=Math.min(600,release+1);i++){
 const u={seq:i,yaw:0,pitch:0,heavy:i<=release,launcher:5,chargeTicks:600};
 h.input('a',[u]);pred.predict(c,u);h.step((id,ack,frame)=>{last=Net.unpack(frame.buffer)});
 if(i%3===0){assert.equal(last.players[0].heavy,c.heavy);assert.equal(last.players[0].mag,c.mag)}
 }
 assert.equal(last.rounds.length,1);assert(last.rounds[0].heavy&&last.players[0].mag===0);
 assert.equal(last.rounds[0].chargeTicks,release);
 assert.equal(pred.rounds.length,0);assert.equal(w.rounds.length,1)
}
console.log('Heavy rockets, variable charge blasts, release, hit interruption, interception, cover and online prediction passed')
{
 // The lethal zone ends before the wave does. Survivors on opposite sides
 // of the core must leave the deck in opposite directions, even off a lift.
 const w=empty(10),[owner,a,,b,,wall,,edge,,below]=w.players;
 place(owner,0,26,24);place(a,9,0,24);place(b,-9,0,24);place(wall,0,-9,24);place(edge,12.05,0,24);
 place(below,0,0,14.5);below.ground=false;a.lift=3;a.ride={uid:4,n:1};
 w.add(box(0,30,-5,4,10,.5));
 w.detonate({type:5,heavy:true,uid:3,owner:owner.id,team:0,x:0,y:25,z:0});
 assert(!a.dead&&!b.dead&&a.hp===10&&b.hp===10);
 assert(a.vx>12&&b.vx<-12&&a.vy>5&&b.vy>5);
 assert(!a.ground&&a.lift===-1&&!a.ride&&!b.ground);
 assert(below.vy<-7&&!below.dead);
 for(let q of [wall,edge])assert(q.hp===100&&!q.vx&&!q.vy&&!q.vz);
 for(let i=0;i<15;i++)w.move(a,{yaw:0,pitch:0});
 assert(a.x>11&&a.y>24.4,'the shock carries momentum beyond the initial frame')
}
{
 const w=empty(2),[shooter,bot]=w.players;
 place(shooter,0,26,24);place(bot,0,-20,24);bot.yaw=Math.PI;bot.pitch=0;
 shooter.pitch=0;shooter.heavy=599;w.trigger(shooter,{launcher:5,heavy:true});
 const r=w.rounds[0],u={yaw:bot.yaw,pitch:bot.pitch,z:1};
 w.defendRocket(bot,u);assert(!u.fire,'no instantaneous response');
 for(let i=0;i<113;i++)w.stepRound(r);
 w.defendRocket(bot,u);assert(u.fire&&u.ads&&u.launcher===0);
 w.trigger(bot,u);assert(r.spent&&bot.stats.intercepts===1);
}
console.log('Outward blast throw, airborne direction, cover, edge immunity and bot interception passed')
// A full charge buys one timed wall run, with no second jump charge to spend.
{
 function course(){
 const w=empty(),p=w.players[0];
 w.room(-.5,1.5,1,0,0,3);
 for(let j=.5;j>=-3.5;j--)w.room(.5,j,2,1,0,1);
 place(p,-1.85,13,16);
 return {w,p}
 }
 const go={yaw:.22,pitch:.081,run:true};
 function start(w,p,run=true){
 tick(w,90,{0:{...go,wind:true}});
 w.step({0:{...go,run,launch:true}});
 tick(w,29,{0:{...go,run}});
 }
 {
 const {w,p}=course();
 start(w,p);
 assert(p.wall>85&&p.wallFace===-1&&p.safeFall&&!p.dash&&p.compact);
 assert.equal(p.stats.wallRuns,1);
 const clone=empty(),state=Net.unpack(Net.pack(w,true).buffer);
 clone.syncRooms(state.cells);const q=Object.assign(clone.players[0],state.players[0]);
 assert.equal(p.wall,q.wall);assert.equal(p.wallFace,q.wallFace);
 // Cross panel seams, turn away to fire, then kick clear with a tap.
 for(let i=0;i<38;i++){
 let u={...go,yaw:-.6,fire:i===7,wind:i>=33&&i<37,launch:i===37};
 clone.predict(q,u);w.step({0:u});
 assert.equal(p.wall,q.wall);assert.equal(p.wallFace,q.wallFace);
 assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.03);
 if(i<37)assert(p.wall&&p.vz<-15&&p.y>16.7)
 }
 assert(!p.wall&&p.wallFace===0&&p.vx<-9&&p.vy>7&&p.safeFall&&p.mag===29);
 assert.equal(p.stats.wallKicks,1);assert.equal(p.stats.jumps,1);
 assert.equal(q.stats.wallKicks,0);assert(w.events.some(e=>e[0]==='wallKick'));
 assert.equal(p.jet,67);
 w.add(box(-9,8,-22,14,1,24));
 tick(w,95);
 assert(p.ground&&!p.compact&&!p.safeFall&&p.hp===100)
 }
 {
 const {w,p}=course();start(w,p,false);assert(p.dash&&!p.wall);
 w.step({0:go});assert(p.wall);
 w.step({0:{...go,run:false}});assert(!p.wall&&!p.dash);
 tick(w,25,{0:go});assert(!p.wall&&p.vy<-7);
 w.spawn(p);assert(!p.wallFace&&!p.wall)
 }
 {
 const {w,p}=course();start(w,p);assert(p.wall);
 w.rebuild([]);w.step({0:go});assert(!p.wall&&!p.dash)
 }
 {
 const {w,p}=course();start(w,p);assert(p.wall);
 w.detonate({type:5,heavy:true,x:p.x,y:p.y+1,z:p.z-9.65,owner:0,team:0});
 assert(p.hp>0&&p.hp<100&&!p.wall);
 }
 {
 const {w,p}=course();start(w,p);
 let left=p.wall;tick(w,left-1,{0:go});assert.equal(p.wall,1);
 w.step({0:go});assert(!p.wall&&!p.ground&&p.safeFall);
 tick(w,6,{0:go});assert(!p.wall&&p.vy<-4)
 }
 // Test the four shaft walls, including travel in either axis, and
 // refuse ordinary jumps, head-on dashes, force fields and floor edges.
 for(let face of [-1,1,-2,2]){
 let w=empty(),p=w.players[0],n=Math.sign(face),side=Math.abs(face)===1;
 place(p,side?-n*44.58:22,side?0:-n*44.6,3.8);
 const u={run:true,pitch:0,yaw:side?0:Math.PI/2};
 Object.assign(p,{ground:false,compact:1,safeFall:1,flight:84,vx:side?0:14,vz:side?-14:0});
 w.step({0:u});assert(!p.wall);
 p.dash=48;w.step({0:u});assert.equal(p.wallFace,face);
 p.jet=0;w.step({0:{...u,launch:true}});
 assert(!p.wall&&p.vy>8&&n*(side?p.vx:p.vz)>9)
 }
 {
 const {w,p}=course();place(p,-1,6,17);
 Object.assign(p,{ground:false,charge:90});
 w.step({0:{...go,yaw:Math.PI/2,launch:true}});
 tick(w,15,{0:{...go,yaw:Math.PI/2}});
 assert(!p.wall&&p.dash&&p.x<0);
 place(p,0,45.43,2);assert(!w.wallSupport(p,-2));
 place(p,39.84,0,7.5);assert(!w.wallSupport(p,-1))
 }
 console.log('Huntjump wall runs, four walls, fire, kick, cover loss, blast, safe landing and prediction passed')
}
// Shots can clip a sleeve or the tail fins from either side. The shaft
// follows the flight axis, even for vertical shots. Cover still wins.
{
 const {missile,missileLength,warhead}=Sim;
 assert.equal(missile.locks.length,4);
 assert.equal(missileLength({heavy:false}),1);
 assert.equal(missileLength({life:warhead.life,heavy:true}),warhead.body);
 assert.equal(missileLength({life:8,heavy:true}),3.88);
 for(let [yaw,pitch] of [[0,0],[.75,.4],[0,Math.PI/2]]){
 for(let [aft,high,cover,rail,hit] of [
 [1.32,0,false,false,true],[2.37,0,false,true,true],[3,.44,false,false,true],
 [2.4,.74,false,false,false],[3.72,0,false,false,false],
 [2.36,0,true,false,false],[2.36,0,true,true,true]]){
 const w=empty(2),[p,q]=w.players;
 const d=Sim.aim(yaw,pitch),side=Sim.aim(yaw+Math.PI/2,0),up=Sim.aim(yaw,pitch+Math.PI/2);
 place(p,-22,26,24);Object.assign(p,{yaw,pitch,heavy:599});
 w.trigger(p,{launcher:5,heavy:true});
 const r=w.rounds[0];Object.assign(r,{x:0,y:32,z:0,life:8});
 const target=k=>r[k]-aft*d[k]+high*up[k];
 place(q,target('x')-side.x*17,target('z')-side.z*17,target('y')-1.58);
 q.yaw=yaw+Math.PI/2;q.pitch=0;
 if(cover)w.add(box(target('x')-side.x*8,38,target('z')-side.z*8,1,13,1));
 if(rail){q.role=3;q.rail=299}
 w.trigger(q,{fire:true,ads:true});
 assert.equal(!!r.spent,hit);assert.equal(q.stats.intercepts,+hit)
 }}
 console.log('Segmented rocket head, sleeve and fin interceptions, tilted misses, cover and rail passed')
}
{
 // Four exposed sills sit just inside a full Huntjump from the 264 m ring.
 const m=empty(),p=m.players[0];
 const sills=m.boxes.filter(b=>b.k==='crown');
 assert.equal(sills.length,4);
 for(const lip of sills){
 const dx=Math.sign(lip.x),dz=Math.sign(lip.z),yaw=Math.atan2(-dx,dz),pitch=1.06;
 for(const charge of [Sim.chargeTicks-12,Sim.chargeTicks]){
 m.spawn(p);place(p,40.32*dx,40.32*dz,264);p.charge=charge;
 m.step({0:{launch:true,pitch,yaw}});
 tick(m,117,{0:{yaw,pitch}});
 if(charge<Sim.chargeTicks){assert(p.y<Sim.crownY);continue}
 assert(p.ground&&p.y===Sim.crownY&&overlap(p,lip,.27));
 assert(!m.sheltered(p));
 // Nothing sits behind the player to hide in after a kill refills the jet.
 p.jet=Sim.huntTicks;p.charge=Sim.chargeTicks;
 m.step({0:{launch:true,yaw,pitch:1.52}});
 for(let i=0;i<48;i++){tick(m,1);assert(p.y+1.82<=Sim.vaultLimit+.001)}
 }
 }
 console.log('All four hanging sills require near-full charge, expose the player and prevent roof entry')
}

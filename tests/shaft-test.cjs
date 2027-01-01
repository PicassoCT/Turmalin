'use strict';
// Controlled ticks, real loopback sockets. No external ports or game assets.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {setTimeout:pause}=require('node:timers/promises');
const {createRequire}=require('node:module');
const game=createRequire(require.resolve('../Turmalin/server.js'));
const WS=game('ws'),Net=game('./dist/net.js');
const {seed,join,build,stage,command}=require('./shaft-fixture.cjs');
process.env.TURMALIN_PUBLIC='0';
process.env.TURMALIN_SHAFT100='1';
const {server,rooms,send,encodeShaft}=game('./server.js');
const clients=[];
const paced=process.argv.includes('--paced');
const stamps=[],steps=[];
let bytes=0,lateInputs=0,maxLag=0;
function checkAck(c,ack){
 const expected=c.id*10000+c.received*3+2;
 if(!paced)return assert.equal(ack,expected);
 // Record stalls in the load driver instead of hiding them by stopping
 // the host clock. A held input can legitimately repeat the previous ACK.
 assert.ok(ack>=c.id*10000&&ack<=expected&&ack>=(c.last??-1));
 maxLag=Math.max(maxLag,expected-ack);c.last=ack
}
let url,error;
async function until(predicate){
 const deadline=Date.now()+15000;
 while(!predicate()){
  if(error)throw error;
  if(Date.now()>deadline)throw Error('Loopback test timed out');
  await pause(1)
 }
 if(error)throw error
}
async function connect(info,refused){
 const socket=new WS(url);
 clients.push(socket);socket.binaryType='arraybuffer';
 socket.on('error',e=>{error=e});
 await once(socket,'open');
 socket.send(JSON.stringify({asset:Net.version,room:'SHAFT',count:100,codec:Net.shaftCodec,...info}));
 if(refused){
  assert.equal((await once(socket,'close'))[0],refused);
  return
 }
 const hello=JSON.parse((await once(socket,'message'))[0].toString());
 assert.equal(hello.count,100);assert.equal(hello.codec,Net.shaftCodec);
 let c={socket,id:hello.id,received:0};
 const read=Net.shaftReader((ack,s)=>{
  assert.equal(s.players.length,100);
  assert.equal(s.players[99].id,99);
  checkAck(c,ack);
  assert.ok(Math.abs(s.t-(c.received+1)/20)<.001);
  if(!c.received){assert.equal(s.cells.length,36);assert.equal(s.roster.length,100)}
  if(c.received===10)assert.equal(s.cells.length,37);
  if(c.received===30)assert.equal(s.cells.length,36);
  if(paced&&c.id===0)stamps.push(performance.now());
  c.received++
 },e=>{error=e});
 socket.on('message',(packet,binary)=>{
  assert.ok(binary);
  bytes+=packet.byteLength;
  // In paced mode one client exercises the full decoder. The other
  // clients verify the header without running 99 renderers in this process.
  if(paced&&c.id!==0){
   checkAck(c,new DataView(packet).getInt32(0,true));
   c.received++
  }else read(packet)
 });
 return c
}
function packet(buf){
 const ack=Buffer.alloc(4);
 return Uint8Array.from(Buffer.concat([ack,encodeShaft(buf)])).buffer
}
async function readerTests(){
 const host=new Net.Host(100);
 assert.equal(new Set(host.w.players.map(p=>p.name)).size,100);
 join(host);
 host.step(()=>{});
 assert.equal(new Set(host.w.players.map(p=>[p.x,p.z].join(','))).size,100);
 for(const p of host.w.players){
  assert.ok(Math.abs(p.x)<=9.15&&Math.abs(p.z)>=45.4&&Math.abs(p.z)<=54.6);
  assert.equal(p.lift,p.team)
 }
 let code;
 send({readyState:1,bufferedAmount:256*1024+1,close:c=>{code=c}},-1,new Uint8Array());
 assert.equal(code,1013);
 const body=Net.pack(host.w,true),good=packet(body),out=[];
 const push=Net.shaftReader((ack,s)=>out.push(s),e=>{throw e});
 await Promise.all([push(good),push(good)]);
 assert.deepEqual(out,[Net.unpack(body.buffer),Net.unpack(body.buffer)]);
 for(const bad of [good.slice(0,12),packet(new Uint8Array(2*1024*1024+1)),packet(new Uint8Array(10))]){
  let rejected=false;
  await Net.shaftReader(()=>assert.fail(),()=>{rejected=true})(bad);
  assert.ok(rejected)
 }
 let failures=0,applied=0;
 const stalled=Net.shaftReader(()=>{applied++},()=>{failures++});
 await Promise.all(Array.from({length:9},()=>stalled(good)));
 assert.equal(failures,1);assert.equal(applied,0);
 // A player arriving after construction needs a complete checkpoint.
 const late=new Net.Host(100,1,encodeShaft);
 late.join('first',{});late.w.room(1.5,1.5,0,1,0,2);
 for(let i=0;i<3;i++)late.step(()=>{});
 const slot=late.join('late',{name:'Second'});
 let snapshot;
 for(let i=0;i<3;i++)late.step((id,ack,frame)=>{
  if(id==='late')send({readyState:1,bufferedAmount:0,send:p=>{snapshot=Uint8Array.from(p).buffer}},ack,frame)
 });
 let state;
 await Net.shaftReader((ack,s)=>{assert.equal(ack,-1);state=s},e=>{throw e})(snapshot);
 assert.deepEqual(state.cells,late.w.cells);assert.deepEqual(state.roster[slot],['Second',false]);
}
async function main(){
 seed();await readerTests();
 server.listen(0,'127.0.0.1');await once(server,'listening');
 url='ws://127.0.0.1:'+server.address().port+'/match';
 await connect({codec:undefined},4005);assert.equal(rooms.size,0);
 const crew=await Promise.all(Array.from({length:100},(_,i)=>connect({name:'P'+i,role:i%3})));
 assert.equal(new Set(crew.map(c=>c.id)).size,100);
 const room=rooms.get('SHAFT');assert.equal(room.clients.size,100);
 await connect({invite:true,codec:'old'},4005);
 await connect({invite:true},1013);
 build(room.w);
 const complete=()=>crew.reduce((n,c)=>n+c.received,0);
 const ticks=paced?600:120;
 const queue=t=>{
  for(const {id,socket} of crew)socket.send(JSON.stringify([0,1,2].map(n=>({
   ...command(id,t+n),seq:id*10000+t+n
  }))))
 };
 const queued=()=>[...room.clients.values()].every(c=>c.queue.length>=3);
 queue(0);await until(queued);
 const begin=performance.now();
 for(let t=0;t<ticks;t++){
  if(paced){
   const ms=begin+(t+1)*1000/60-performance.now();
   // Even when behind, let loopback messages run between turns.
   await pause(Math.max(0,ms))
  }
  if(t%3===0){
   if(!paced)await until(queued);
   if(t+3<ticks)queue(t+3)
  }
  if(paced)for(const c of room.clients.values())if(!c.queue.length)lateInputs++;
  stage(room.w,t);
  const start=performance.now();
  room.step(send);
  steps.push(performance.now()-start);
  if(!paced&&t%3===2)await until(()=>complete()===(t+1)/3*100)
 }
 await until(()=>complete()===ticks/3*100);
 const elapsedMs=performance.now()-begin;
 assert.ok(crew.every(c=>c.received===ticks/3));
 if(paced){
  const summary=values=>{
   const a=values.slice().sort((x,y)=>x-y);
   return [50,95,99,100].map(q=>+a[Math.ceil(a.length*q/100)-1].toFixed(3))
  };
  console.log(JSON.stringify({ticks,elapsedMs:+elapsedMs.toFixed(2),frames:complete(),bytes,lateInputs,maxLag,
   stepsMs:summary(steps),overBudget:steps.filter(v=>v>1000/60).length,
   sampleGapsMs:summary(stamps.slice(1).map((t,i)=>t-stamps[i]))}))
 }
 assert.ok(room.w.players.every(p=>p.stats.shots));
 for(const c of crew)c.socket.close();
 await until(()=>!rooms.size);
 console.log('Pass: 100 loopback WebSockets,',ticks,'ticks,',complete(),'ordered deliveries with individual ACKs, full and changed boards, capacity, errors, late join and cleanup')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
 for(const s of clients)s.terminate();
 if(server.listening)server.close()
});

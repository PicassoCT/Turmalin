'use strict';
// Run against a newly deployed service before inviting players. The probe
// only enters matchmaking if the lobby is empty. The second player uses
// the returned invitation. Both sockets close as soon as the checks finish.
const assert=require('node:assert/strict');
const gameRequire=require('node:module').createRequire(require.resolve('../Turmalin/server.js'));
const WS=gameRequire('ws'),Net=gameRequire('./dist/net.js');
const sockets=new Set();
async function probe(){
 const url=new URL(process.argv[2]);
 assert(url.protocol==='https:'&&!url.username&&!url.password,'Supply the public HTTPS address');
 const origin=url.origin;
 async function get(path){
  const res=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(90000)});
  assert.equal(res.status,200,path);
  return res
 }
 assert.equal((await (await get('/healthz')).json()).ok,true);
 const page=await (await get('/')).text();
 assert.match(page,/<html data-public="1"/);
 const lobby=await (await get('/api/lobby')).json();
 assert.equal(lobby.players,0,'People are playing. Wait until the public room is empty.');
 const names=['Probe A','Probe B'];
 const peers=[];
 let done=false;
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>end(new Error('No matching roster received in 15 seconds')),15000);
  function end(error){
   if(done)return;
   done=true;clearTimeout(timer);
   if(error)reject(error);else resolve()
  }
  function connect(index,request){
   const socket=new WS('wss://'+url.host+'/match',{origin,handshakeTimeout:8000,perMessageDeflate:false});
   sockets.add(socket);
   socket.on('error',end);
   socket.on('close',(code,reason)=>end(new Error('Connection closed '+code+' '+reason.toString())));
   socket.on('open',()=>socket.send(JSON.stringify({name:names[index],asset:Net.version,...request})));
   socket.on('message',(data,binary)=>{
    if(done)return;
    try{
     if(!binary){
      const hello=JSON.parse(data);
      assert.match(hello.room,/^[A-Z0-9]{3,8}$/);assert.equal(hello.count,lobby.slots);
      peers[index]=hello;
      if(index===0)connect(1,{room:hello.room,invite:true});
      else{assert.equal(hello.room,peers[0].room);assert.notEqual(hello.id,peers[0].id)}
      socket.send(JSON.stringify([{seq:1,yaw:0,pitch:0}]));
      return
     }
     const frame=Net.unpack(data.buffer.slice(data.byteOffset+4,data.byteOffset+data.byteLength));
     assert.equal(frame.players.length,lobby.slots);
     if(data.readInt32LE(0)===1)peers[index].acked=true;
     if(frame.roster&&peers.length===2&&peers.every((peer,i)=>{
      const [name,bot]=frame.roster[peer.id];return !bot&&name===names[i]
     }))peers[index].matched=true;
     if(peers.length===2&&peers.every(p=>p.matched&&p.acked))end()
    }catch(error){end(error)}
   })
  }
  connect(0,{quick:true})
 });
 console.log('Pass: public HTTPS and WSS, shared '+lobby.slots+'-slot match, two distinct players, invite and input acknowledgements.')
}
probe().catch(err=>{console.error(err.message);process.exitCode=1}).finally(()=>{for(const socket of sockets)socket.close()});

const {Duplex}=require('stream'),assert=require('assert'),gameRequire=require('module').createRequire(require.resolve('../Turmalin/server.js'));
const WS=gameRequire('ws'),{ws,rooms,send}=gameRequire('./server.js'),Net=gameRequire('./dist/net.js');
function stream(){
 const s=new Duplex({read(){},write(data,enc,done){this.other.push(Buffer.from(data));done()}});
 s.setTimeout=s.setNoDelay=()=>s;return s
}
const clients=[],servers=[];
let count=0;
for(let i=0;i<50;i++){
 let c=new WS(null,undefined,{}),s=new WS(null,undefined,{}),one=stream(),two=stream();
 c._isServer=false;one.other=two;two.other=one;
 c.setSocket(one,Buffer.alloc(0),{maxPayload:100000});s.setSocket(two,Buffer.alloc(0),{maxPayload:4096});
 ws.emit('connection',s,{headers:{origin:'http://localhost:8080',host:'localhost:8080'}});
 c.on('message',(data,binary)=>{
 if(!binary){assert.equal(JSON.parse(data.toString()).id,i);return}
 let buf=data.buffer.slice(data.byteOffset+4,data.byteOffset+data.length);
 const players=Net.unpack(buf).players;assert.equal(players.length,50);assert.equal(players[0].role,3);assert.equal(players[1].role,0);count++
 });
 clients.push(c);servers.push(s);
 c.send(JSON.stringify({asset:Net.version,name:'Tester'+i,room:'RIFT',count:50}))
}
const next=()=>new Promise(r=>setImmediate(r));
(async()=>{
 await next();
 const room=rooms.get('RIFT');assert.equal(room.clients.size,50);
 clients[0].send(JSON.stringify({type:'class',id:1,role:3}));await next();
 for(let t=0;t<120;t++){
 if(!(t%2))for(let c of clients)c.send(JSON.stringify([0,1].map(n=>({yaw:0,pitch:0,z:1,fire:true,seq:t+n}))));
 await next();room.step(send);await next()
 }
 assert.equal(count,2000);console.log('Pass:',count,'snapshots decoded after WebSocket framing for',clients.length,'in-memory connections');
 for(let s of servers)s.emit('close');
 assert.equal(rooms.size,0);
})().catch(err=>{console.error(err);process.exit(1)});

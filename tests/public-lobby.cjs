'use strict';
// Exercise the HTTP and socket handlers without a listener, network or game.
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {Writable}=require('node:stream');
process.env.TURMALIN_PUBLIC='1';
process.env.TURMALIN_MAX_ROOMS='2';
process.env.TURMALIN_PUBLIC_SLOTS='10';
delete process.env.GAME_ORIGIN;
delete process.env.TURMALIN_SHAFT100;
class Host{
 constructor(count){this.clients=new Map();this.w={players:new Array(count)}}
 hasSpace(){return this.clients.size<this.w.players.length}
 join(s){
  if(this.finished||this.clients.size>=this.w.players.length)return null;
  this.clients.set(s,{});return this.clients.size-1
 }
 leave(s){this.clients.delete(s)}
}
const netPath=require.resolve('../Turmalin/dist/net.js');
require.cache[netPath]={loaded:true,exports:{Host,version:'test'}};
const {server,rooms,ws}=require('../Turmalin/server.js');
const host='turmalin.example',origin='https://'+host;
function http(url,headers={},method='GET'){
 return new Promise((resolve,reject)=>{
  const chunks=[],out=new Writable({write(data,enc,done){chunks.push(data);done()}});
  const result={status:200,headers:{}};
  out.setHeader=(k,v)=>result.headers[k]=v;
  out.writeHead=status=>result.status=status;
  out.on('error',reject);out.on('finish',()=>resolve({...result,body:Buffer.concat(chunks).toString()}));
  server.emit('request',{url,method,headers:{host,...headers},socket:{remoteAddress:'127.0.0.1'}},out)
 })
}
function join(data,from=origin){
 const socket=new EventEmitter();
 socket.readyState=1;
 socket.send=packet=>{socket.hello=JSON.parse(packet)};
 socket.close=(code=1000)=>{socket.status=code;socket.readyState=3;socket.emit('close')};
 ws.emit('connection',socket,{headers:{host,origin:from}});
 if(socket.readyState===1)socket.emit('message',Buffer.from(JSON.stringify({asset:'test',...data})));
 return socket
}
(async()=>{
 assert(!server.listening);
 assert.deepEqual(JSON.parse((await http('/healthz')).body),{ok:true});
 for(const file of ['/server.js','/../server.js','/boughtModels/work/local-art.js','/local-art.js','/package.json','/../.git/config']){
  assert.equal((await http(file)).status,404,file)
 }
 assert.equal((await http('/healthz',{},'POST')).status,405);
 const page=await http('/?room=ABC',{host:'localhost:8080'});
 assert.doesNotMatch(page.body,/data-shaft100/);
 assert.equal(join({room:'SHAFT',count:100,codec:'shaft-z1'}).status,4005);
 assert.match(page.body,/<html data-public="1"/);assert.match(page.headers['Cache-Control'],/no-store/);
 const css=await http('/style.css');
 assert.equal(css.headers['Content-Type'],'text/css');assert.match(css.body,/.coded summary/);
 assert.equal((await http('/style.css',{'if-none-match':css.headers.ETag})).status,304);
 for(const from of ['null','https://other.example',''])assert.equal(join({quick:true},from).status,1008);
 assert.equal(join({quick:true,asset:'old'}).status,4001);
 assert.equal(join({room:'bad code'}).status,1008);
 assert.equal(join({room:'LAPSED',invite:true}).status,4004);
 assert.equal(rooms.size,0);
 const privateRoom=join({room:'COVEN',count:20});
 assert.equal(privateRoom.hello.count,20);
 assert.equal(join({room:'SECOND'}).status,1013);
 const a=join({quick:true,count:50}),b=join({quick:true});
 const code=a.hello.room;
 assert.match(code,/^[A-F0-9]{6}$/);assert.equal(a.hello.count,10);
 assert.equal(code,b.hello.room);assert.notEqual(a.hello.id,b.hello.id);
 const invited=join({room:code,invite:true});
 assert.equal(invited.hello.room,code);
 assert.deepEqual(JSON.parse((await http('/api/lobby')).body),{players:3,matches:1,slots:10});
 privateRoom.close();
 const extras=Array.from({length:7},()=>join({quick:true}));
 assert(extras.every(s=>s.hello.room===code));
 assert.equal(join({room:code,invite:true}).status,1013);
 const overflow=join({quick:true});assert.notEqual(overflow.hello.room,code);
 extras.pop().close();
 const next=join({quick:true});assert.equal(next.hello.room,code);
 rooms.get(code).finished=true;
 assert.equal(join({room:code,invite:true}).status,4004);
 const reused=join({room:code});
 for(const s of [a,b,invited,next,...extras])s.close();
 assert.equal(rooms.get(code).clients.size,1);
 reused.close();overflow.close();
 assert.equal(rooms.size,0);
 console.log('Pass: public assets, origins, invitations, room privacy, capacity, matchmaking and cleanup')
})().catch(err=>{console.error(err);process.exit(1)});

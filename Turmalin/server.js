'use strict';
const {performance}=require('perf_hooks');
const {randomBytes}=require('crypto');
const http=require('http'),fs=require('fs'),path=require('path'),WS=require('ws'),Net=require('./dist/net.js');
const root=path.join(__dirname,'dist'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.jpg':'image/jpeg','.mp3':'audio/mpeg','.txt':'text/plain'};
const rooms=new Map();
const {deflateSync}=require('node:zlib');
const shaft100=process.env.TURMALIN_SHAFT100==='1';
function encodeShaft(frame){return deflateSync(frame,{level:1})}
const publicSite=process.env.TURMALIN_PUBLIC==='1',sizes=[10,20,30,40,50];
const publicSlots=sizes.includes(+process.env.TURMALIN_PUBLIC_SLOTS)?+process.env.TURMALIN_PUBLIC_SLOTS:10;
const maxRooms=Math.min(8,Math.max(1,parseInt(process.env.TURMALIN_MAX_ROOMS,10)||8));
const validRoom=key=>typeof key==='string'&&/^[A-Z0-9]{3,8}$/.test(key);
function lobby(){
 let players=0,matches=0;
 for(const r of rooms.values())if(r.listed&&!r.finished){players+=r.clients.size;matches++}
 return {players,matches,slots:publicSlots}
}
// Selection and join run in one event-loop turn. A pair of simultaneous
// arrivals will fill the same shaft, even if both saw an empty lobby.
function findRoom(u){
 for(const [code,r] of rooms)if(r.finished)rooms.delete(code);
 let key=u.room;
 if(u.quick===true){
  let best;
  for(const entry of rooms){
   const r=entry[1];
   if(r.listed&&r.hasSpace()&&(!best||r.clients.size>best[1].clients.size))best=entry
  }
  if(best)return best;
  do{key=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(key))
 }else{
  if(!validRoom(key))return [null,null,1008,'Invalid room'];
  // Require the codec for both create and join, including invite URLs.
  const existing=rooms.get(key);
  if((existing?existing.w.players.length:u.count)===100&&(!shaft100||u.codec!==Net.shaftCodec))
   return [null,null,4005,'50v50 unavailable'];
  if(existing)return [key,existing];
  if(u.invite===true)return [null,null,4004,'Match ended']
 }
 // Keep a public slot available when the first arrivals use room codes.
 const reserve=publicSite&&u.quick!==true&&!lobby().matches?1:0;
 if(rooms.size>=maxRooms-reserve)return [null,null,1013,'Host at capacity'];
 const count=u.quick===true?publicSlots:u.count===100?100:sizes.includes(u.count)?u.count:publicSite?10:50;
 const r=new Net.Host(count,1,count===100?encodeShaft:null);
 r.listed=u.quick===true;rooms.set(key,r);return [key,r]
}
// Never expose the development folder as a static route. Only direct
// localhost requests can get the owner's optional models in the start page.
const artFile=path.resolve(__dirname,'../boughtModels/work/local-art.js');
function localArt(req){
 const ip=req.socket.remoteAddress,headers=req.headers;
 return !publicSite&&
 (ip==='127.0.0.1'||ip==='::1'||ip==='::ffff:127.0.0.1')&&
 /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/i.test(headers.host)&&
 !Object.keys(headers).some(k=>k==='forwarded'||k.startsWith('x-forwarded-'))&&
 (!headers['sec-fetch-site']||['none','same-origin'].includes(headers['sec-fetch-site']))
}
const server=http.createServer((req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html';
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end()}
 if(file==='healthz'||file==='api/lobby'){
  res.setHeader('Content-Type','application/json');
  return res.end(JSON.stringify(file==='healthz'?{ok:true}:lobby()))
 }
 if(!/^[a-zA-Z0-9._-]+$/.test(file)||!types[path.extname(file)]){res.writeHead(404);return res.end()}
 const asset=path.join(root,file);
 fs.stat(asset,(err,stat)=>{
 if(err||!stat.isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',types[path.extname(file)]);
 if(file!=='index.html'){
  const tag='"'+stat.size+'-'+stat.mtimeMs+'"';
  res.setHeader('Cache-Control','public, no-cache');res.setHeader('ETag',tag);
  if(req.headers['if-none-match']===tag){res.writeHead(304);return res.end()}
  res.setHeader('Content-Length',stat.size);
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(asset);stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());return stream.pipe(res)
 }
 fs.readFile(asset,(err,data)=>{
 if(err){res.writeHead(404);return res.end()}
 res.setHeader('Cache-Control','private, no-store');
 if(shaft100)data=data.toString().replace('<html ','<html data-shaft100="1" ');
 if(publicSite)return res.end(data.toString().replace('<html ','<html data-public="1" '));
 if(!localArt(req))return res.end(data);
 fs.readFile(artFile,'utf8',(err,js)=>{
 if(err)return res.end(data);
 res.end(data.toString().replace('<script src=',()=>'<script>'+js+'</script><script src='))
 })
 })
 })
});
const ws=new WS.WebSocketServer({server,maxPayload:4096,perMessageDeflate:false,path:'/match'});
ws.on('connection',(s,req)=>{
 s.on('error',()=>s.terminate());
 const origin=req.headers.origin;
 const same=origin==='http://'+req.headers.host||origin==='https://'+req.headers.host;
 if(!same&&!(origin&&origin===process.env.GAME_ORIGIN)&&(publicSite||origin&&origin!=='null'))return s.close(1008);
 let room,key,limit=0;s.alive=true;
 const deadline=setTimeout(()=>s.close(1008,'Join timeout'),12000);
 s.on('pong',()=>{s.alive=true;if(room&&room.clients.has(s))room.clients.get(s).lag=Math.round((Date.now()-s.pingTime)*.03)});
 s.on('message',raw=>{
 if(s.readyState!==WS.OPEN)return;
 if(++limit>160)return s.close(1008);
 try{
 const u=JSON.parse(raw.toString());
 if(room)return room.input(s,u);
 if(!u||u.asset!==Net.version)return s.close(4001,'Room asset mismatch');
 const [code,target,status,message]=findRoom(u);
 if(!target)return s.close(status,message);
 room=target;key=code;
 let id=room.join(s,u);if(id===null)return s.close(1013,'Match full or complete');
 clearTimeout(deadline);
 const hello={id,count:room.w.players.length,room:key};
 if(hello.count===100)hello.codec=Net.shaftCodec;
 s.send(JSON.stringify(hello))
 }catch(e){s.close(1007)}
 });
 const timer=setInterval(()=>{
  limit=0;
  // Clients keep the final scoreboard locally. Release the old world even
  // if someone leaves that screen open while the next match is underway.
  if(room?.finished&&s.readyState===WS.OPEN)s.close(1000,'Match ended')
 },1000);
 s.on('close',()=>{clearTimeout(deadline);clearInterval(timer);if(room){room.leave(s);if(!room.clients.size&&rooms.get(key)===room)rooms.delete(key)}})
});
function send(s,ack,frame){
 if(s.readyState!==WS.OPEN)return;
 if(s.bufferedAmount>256*1024)return s.close(1013,'Slow connection');
 const packet=Buffer.allocUnsafe(4+frame.length);packet.writeInt32LE(ack);packet.set(frame,4);s.send(packet,{binary:true})
}
module.exports={ws,rooms,send,server,encodeShaft};
if(require.main===module){
setInterval(()=>{for(let s of ws.clients){if(!s.alive){s.terminate();continue}s.alive=false;s.pingTime=Date.now();s.ping()}},5000);
let last=performance.now(),due=0;
setInterval(()=>{
 let now=performance.now();due+=Math.min(100,now-last);last=now;
 while(due>=1000/60){for(let w of rooms.values())w.step(send);due-=1000/60}
},4);
server.listen(+process.env.PORT||8080,'0.0.0.0',()=>console.log('Turmalin listening on port '+server.address().port));

}

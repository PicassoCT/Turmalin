'use strict';
const {performance}=require('perf_hooks');
const http=require('http'),fs=require('fs'),path=require('path'),WS=require('ws'),Net=require('./dist/net.js');
const root=path.join(__dirname,'dist'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.jpg':'image/jpeg','.txt':'text/plain'};
const rooms=new Map();
const server=http.createServer((req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html';
 if(!/^[a-zA-Z0-9._-]+$/.test(file)||!types[path.extname(file)]){res.writeHead(404);return res.end()}
 fs.readFile(path.join(root,file),(err,data)=>{
 if(err){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',types[path.extname(file)]);res.end(data)
 })
});
const ws=new WS.WebSocketServer({server,maxPayload:4096,perMessageDeflate:false,path:'/match'});
ws.on('connection',(s,req)=>{
 s.on('error',()=>s.terminate());
 const origin=req.headers.origin;
 if(origin&&origin!=='null'&&origin!=='http://'+req.headers.host&&origin!=='https://'+req.headers.host&&origin!==process.env.GAME_ORIGIN)return s.close(1008);
 let room,key,limit=0;s.alive=true;
 s.on('pong',()=>{s.alive=true;if(room&&room.clients.has(s))room.clients.get(s).lag=Math.round((Date.now()-s.pingTime)*.03)});
 s.on('message',raw=>{
 if(++limit>160)return s.close(1008);
 try{
 const u=JSON.parse(raw.toString());
 if(room)return room.input(s,u);
 if(!u||typeof u.room!=='string'||!/^[A-Z0-9]{3,8}$/.test(u.room))return s.close(1008);
 if(u.asset!==require('./dist/net.js').version)return s.close(4001,'Room asset mismatch');
 key=u.room;room=rooms.get(key);
 if(!room){
 if(rooms.size>=8)return s.close(1013,'Host at capacity');
 room=new Net.Host([10,20,30,40,50].includes(u.count)?u.count:50);rooms.set(key,room)
 }
 let id=room.join(s,u);if(id===null)return s.close(1013,'Match full or complete');
 s.send(JSON.stringify({id,count:room.w.players.length}))
 }catch(e){s.close(1007)}
 });
 const timer=setInterval(()=>{limit=0},1000);
 s.on('close',()=>{clearInterval(timer);if(room){room.leave(s);if(!room.clients.size)rooms.delete(key)}})
});
function send(s,ack,frame){
 if(s.readyState!==WS.OPEN)return;
 if(s.bufferedAmount>256*1024)return s.close(1013,'Slow connection');
 const packet=Buffer.allocUnsafe(4+frame.length);packet.writeInt32LE(ack);packet.set(frame,4);s.send(packet,{binary:true})
}
module.exports={ws,rooms,send};
if(require.main===module){
setInterval(()=>{for(let s of ws.clients){if(!s.alive){s.terminate();continue}s.alive=false;s.pingTime=Date.now();s.ping()}},5000);
let last=performance.now(),due=0;
setInterval(()=>{
 let now=performance.now();due+=Math.min(100,now-last);last=now;
 while(due>=1000/60){for(let w of rooms.values())w.step(send);due-=1000/60}
},4);
server.listen(+process.env.PORT||8080,'0.0.0.0',()=>console.log('Turmalin • http://localhost:'+server.address().port));

}

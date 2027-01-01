'use strict';
// Seven reproducible camera setups. The page uses the game's renderer and
// collision code from the public, single-file build, without a match loop.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),version=require('../Turmalin/package.json').version;
const html=fs.readFileSync(path.join(root,'exports/builds/Turmalin-public.html'),'utf8');
const modules=html.match(/<script>[\s\S]*?<\/script>/g);
const final=modules.findIndex(s=>s.includes('function Arena(canvas,world,settings)'));
if(final<0||!html.includes('BUILD '+version))throw Error('Rebuild Turmalin-public.html first');
function preview(){
 const canvas=document.querySelector('canvas'),tabs=[...document.querySelectorAll('nav button')];
 const options={quality:Math.min(1,1180/innerWidth),fov:57,pbr:true,normals:true,adaptive:false,motion:false,hideWeapon:true};
 const w=new Sim.World(2),[eye,q]=w.players;
 const shots=[[44.22,8,4,2.005,.285,19],[3,2,27,Math.PI,.09,46],[0,17,20,Math.PI,-.12,45],
 [28,69,36,-Math.atan2(24,32),-.35,75],[43,16,6,0,-.038,65],[44.22,8,4,Math.PI/2,-.102,36],
 [39.6,18.45,5.3,.80,-.51,49]];
 const times=[2.37,1.31,.29,1.03,1.1,2.37,1.3];
 let view,index,age=0,last=0,paused=location.hash==='#stills',bomb=null;
 function select(i,still=paused){
 index=i;age=still?times[i]:i===0?2.37:0;last=0;
 view.clearImpacts();w.bombs=[];w.wards=[];w.drops=[];w.rebuild([]);
 const [x,y,z,yaw,pitch,fov]=shots[i];
 Object.assign(eye,{x,y,z,yaw,pitch,shield:0,lift:-1,blade:i===4,role:2,brace:i===4?8:0,bot:false});
 Object.assign(q,{x:43,y:16,z:-5,yaw:Math.PI,pitch:0,shield:0,lift:-1,role:0,dead:i===4?0:10,bot:false});
 options.fov=fov;
 if(i===2)w.wards=[-1,1].map((s,owner)=>({x:2.55*s,y:16,z:29,yaw:.14*s,mirror:s>0,hp:300,owner,team:0}));
 if(i===3){
 w.room(.5,.5,6,0,0,5,7);
 for(const d of [-1,1])for(const l of [4,5,6])w.room(.5+d*3,.5,l,0,0,d<0?4:1);
 bomb={x:4,y:52,z:4,id:7,power:1,owner:1,team:1,end:.8};w.routeFire(bomb);
 }
 if(i===6){
 Object.assign(q,{role:2,z:2,yaw:Math.PI+.35,dead:0});
 w.toggleWard(q)
 }
 tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
 render(-1,still?age:.001)
 }
 function render(prev,dt){
 w.t=age;
 if(index===1){
 const y=42-32*age;
 w.drops=y<-7?[]:[{uid:1,shape:5,first:1,fallSpeed:32,poses:[{x:12,y,z:36,a:0,tip:0,roll:0}]}]
 }
 if(index===2&&Math.floor(prev/.63)!==Math.floor(age/.63)){
 const at=[2.55+1.23*Math.sin(5*age),17.28+.43*Math.cos(age*7),29];
 view.event(['ripple',1,at],0);
 view.event(['soak',0,[-2.55,17.4,29],233],0);
 if(!paused)view.event(['railEcho',1,at,[-8,19,4],[],[]],0)
 }
 if(index===3){
 w.bombs=age<.8?[bomb]:[];
 if(prev<.8&&age>=.8)view.event(['crucible',bomb],0)
 }
 if(index===4)eye.pellets=Math.min(8,Math.floor(age*8));
 if(index===6){
 q.pitch=.76*(1-Math.cos(2*Math.PI*age/2.65));
 Sim.carryWard(w.wards[0],q)
 }
 view.frame(eye,Math.min(dt,.36),{x:0,ads:false})
 }
 function draw(now){
 requestAnimationFrame(draw);
 if(paused||document.hidden){last=0;return}
 if(last&&now-last<1000/40)return;
 let prev=age;age+=last?Math.min(.08,(now-last)/1000)*(index===0||index===5?1:.6):0;last=now;
 if(index>0&&index!==5&&age>2.65){age=0;prev=-.01}
 render(prev,age-prev)
 }
 tabs.forEach((button,i)=>button.onclick=()=>select(i));
 const toggle=document.querySelector('#pause');
 function label(){toggle.textContent=paused?'Play':'Pause'}
 toggle.onclick=()=>{paused=!paused;label()};label();
 window.addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();toggle.click()}
 if(e.code==='ArrowRight')select((index+1)%shots.length);
 if(e.code==='ArrowLeft')select((index+shots.length-1)%shots.length)
 });
 THREE.DefaultLoadingManager.onLoad=()=>{
 const first=tabs.findIndex(b=>b.textContent.toLowerCase()===location.hash.slice(1).toLowerCase());
 select(Math.max(0,first));document.querySelector('aside').hidden=true;requestAnimationFrame(draw)
 };
 view=Arena(canvas,w,options);
 window.addEventListener('resize',()=>{view.resize();if(paused)select(index)})
}
const doc=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Turmalin · The other shaft</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#061016;color:#ecf0ea;font:14px system-ui}
canvas,aside{position:fixed;inset:0;width:100%;height:100%}aside{text-align:center;padding-top:45vh;background:#061016}
header,footer{position:fixed;inset:0 0 auto;padding:18px 4vw;display:flex;align-items:center;gap:14px}
header{background:linear-gradient(#050b10ed,transparent);padding-bottom:42px}
b{color:#f3c793;font:600 14px monospace;letter-spacing:.24em}
span{color:#d7e4ea;font-size:12px;letter-spacing:.1em}footer{inset:auto 0 0;justify-content:center;flex-wrap:wrap;background:linear-gradient(transparent,#030a0bf2);padding-top:48px}
nav{display:flex;gap:4px}button{background:#071418dc;border:1px solid #536565;color:inherit;font:inherit;padding:9px 14px;cursor:pointer}
button[aria-pressed=true]{background:#b4edec;border-color:#b4edec;color:#071418}button:hover{border-color:white}
@media(max-width:680px){footer,header{gap:6px}button{font-size:12px;padding:7px}header,nav{flex-wrap:wrap}}
</style><canvas></canvas><aside>Opening the gallery…</aside>
<header><b>TURMALIN</b><span>STUDIES &nbsp; / &nbsp; ${version}</span></header>
<footer><nav aria-label="View"><button>Far shaft</button><button>Gust</button><button>Shields</button><button>Crucible</button><button>Reflux</button><button>Sea</button><button>Aegis</button></nav>
<button id="pause">Pause</button></footer>
${modules.slice(0,final+1).join('\n')}
<script>(${preview.toString()})();</script>
${html.slice(html.lastIndexOf('<!--'))}`;
const out=path.join(root,'exports/viewers/Turmalin-'+version+'-Studies.html');
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,doc);console.log(out)

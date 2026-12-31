'use strict';
// Run after the public bundle. Use its embedded game renderer and textures,
// leaving out the menus, sound banks, network connection and match loop.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),version=require('../Turmalin/package.json').version;
const html=fs.readFileSync(path.join(root,'exports/builds/Turmalin-public.html'),'utf8');
const modules=html.match(/<script>[\s\S]*?<\/script>/g);
const final=modules.findIndex(s=>s.includes('function Arena(canvas,world,settings)'));
if(final<0||!html.includes('BUILD '+version))throw Error('Rebuild Turmalin-public.html first');
function preview(){
 const canvas=document.querySelector('canvas'),slow=document.querySelector('#slow');
 const tabs=[...document.querySelectorAll('nav button')],meter=document.querySelector('i');
 const world=new Sim.World(2),[eye,sniper]=world.players;
 const options={quality:1,fov:57,pbr:true,normals:true,adaptive:false,motion:false,hideWeapon:true};
 const shots=[
 // Eye, focus, muzzle and aim in shaft coordinates, including eye height.
 [[35.9,15.2,7.3],[41.6,15.4,4],[20,26.2,4],[41.3,16,4]],
 [[40.1,10.1,.95],[45.4,10.4,4],[17,11.1,4],[45.4,11.1,4]],
 [[-22.9,2.4,-40.7],[-19.8,2.2,-46.8],[-19.8,3,-15],[-19.8,3,-47]]
 ];
 function place(p,[x,y,z],[a,b,c]){
 Object.assign(p,{x,y:y-1.58,z,yaw:Math.atan2(a-x,z-c),pitch:Math.atan2(b-y,Math.hypot(a-x,c-z)),
 bot:false,role:3,lift:-1,shield:0,mag:30,crouch:false,vx:0,vy:0,vz:0})
 }
 let view,index=0,age=0,last=0;
 function select(i){
 index=i;age=-.32;view.clearImpacts();
 const [a,b,c,d]=shots[i];place(eye,a,b);place(sniper,c,d);
 tabs.forEach((tab,k)=>tab.setAttribute('aria-pressed',String(k===i)))
 }
 function draw(now){
 requestAnimationFrame(draw);
 if(document.hidden){last=0;return}
 if(last&&now-last<1000/45)return;
 const dt=last?Math.min(.075,(now-last)/1000)*(slow.checked?.32:1):0;last=now;
 if(age<0&&age+dt>=0){
 world.events.length=0;sniper.mag=30;
 world.railShot(sniper,{});
 for(const event of world.events)if(event[0]==='rail')view.event(event,eye.id)
 }
 age+=dt;world.t+=dt;
 meter.style.transform='scaleX('+Math.min(1,(age+.32)/3.52)+')';
 view.frame(eye,dt,{x:0,ads:false});
 if(age>=3.2)select(index)
 }
 tabs.forEach((button,i)=>button.onclick=()=>select(i));
 document.querySelector('#again').onclick=()=>select(index);
 window.addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();select(index)}
 if(e.code==='ArrowRight')select((index+1)%shots.length);
 if(e.code==='ArrowLeft')select((index+shots.length-1)%shots.length)
 });
 THREE.DefaultLoadingManager.onLoad=()=>{document.querySelector('aside').hidden=true;requestAnimationFrame(draw)};
 view=Arena(canvas,world,options);select(0);window.addEventListener('resize',()=>view.resize());
}
const doc=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Turmalin · Obsidian</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#061016;color:#ecf0ea;font:14px system-ui}
canvas,aside{position:fixed;inset:0;width:100%;height:100%}aside{text-align:center;padding-top:45vh;background:#061016}
header,footer{position:fixed;inset:0 0 auto;padding:24px 4vw;display:flex;align-items:center;gap:14px}
header{background:linear-gradient(#050b10ed,transparent);padding-bottom:42px}
b{color:#c2f785;font:600 14px monospace;letter-spacing:.24em}
span{color:#d7e4ea;font-size:12px;letter-spacing:.1em}footer{inset:auto 0 0;justify-content:center;flex-wrap:wrap;background:linear-gradient(transparent,#030a0bf2);padding-top:58px}
nav{display:flex;gap:4px}button,label{background:#071418dc;border:1px solid #536565;color:inherit;font:inherit;padding:10px 15px;cursor:pointer}
button[aria-pressed=true]{background:#bef17e;border-color:#bef17e;color:#071418}button:hover,label:hover{border-color:white}
input{accent-color:#bef17e;vertical-align:middle;margin:0 7px 2px 0}
i{position:absolute;inset:auto 0 0;height:3px;background:#baf275;transform-origin:left}
@media(max-width:680px){footer,header{gap:6px}button,label{font-size:12px;padding:8px}header{flex-wrap:wrap}}
</style><canvas></canvas><aside>Opening the gallery…</aside>
<header><b>TURMALIN</b><span>RAILGUN &nbsp; / &nbsp; OBSIDIAN &nbsp; / &nbsp; ${version}</span></header>
<footer><nav aria-label="View"><button>Gallery</button><button>Glass</button><button>Outer wall</button></nav>
<label><input id="slow" type="checkbox" checked>Slow motion</label><button id="again">Replay</button><i></i></footer>
${modules.slice(0,final+1).join('\n')}
<script>(${preview.toString()})();</script>
${html.slice(html.lastIndexOf('<!--'))}`;
const out=path.join(root,'exports/viewers/Turmalin-'+version+'-Obsidian.html');
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,doc);console.log(out)

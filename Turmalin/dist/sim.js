'use strict';
const Sim=(()=>{
const Verdict=typeof module==='undefined'?ArenaVerdict:require('./verdict.js');
const Room=typeof module==='undefined'?RoomAsset:require('./room.js');
const dt=1/60, H=8, S=8, R=40, clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z), sign=t=>t?-1:1;
const names='Vector Ash Slate Cinder Onyx Helix Pike Haze Ion Fuse Lyra Kestrel Echo Talon Moss Rift Dune Axel Storm Clay Jinx Cipher Mica Scar Nova Delta Vale Steel Trace Halo Sage Fox Quartz Ashen Torch Aero Bolt Orion Knox Vesper Ghost Flint River Apex Geo Havoc Sky Wolf Jet Gale'.split(' ');
const lavaY=-2.8,rimY=-2.4;
const maxDrops=3,layers=32,shaftTop=layers*H,matchDuration=600;
// Open lips of the inverted city. The city beyond the archways is scenery.
const crownY=shaftTop+H+19.65,crownRadius=27.55,vaultLimit=288;
const galleries=[rimY,...Array.from({length:layers+1},(_,i)=>i*H)];
const expressStops=[rimY,0,32,64,96,128,160,192,224,256,224,192,160,128,96,64,32,0];
const serviceStops=[...galleries,...galleries.slice(1,-1).reverse()];
const shapes=[[[0,0],[1,0],[0,1]],[[0,0],[1,0]],[[0,0]],[[0,0],[1,0],[-1,0]],[[0,0],[0,1],[1,1],[1,2]],[[0,0],[1,0],[-1,0],[0,1]],[[0,0],[0,1],[-1,1],[-1,2]]];
// The hue belongs to the formation and stays with its rooms after landing.
const palette=['#ff842f','#518bff','#ffdb39','#24e5ff','#49eb8a','#bb71ff','#ff4964'];
const railSeconds=5,railTicks=Math.round(railSeconds/dt),railRadius=2*S;
// The heavy warhead spans three cube widths at the edge of its blast.
const warhead=Object.freeze({ticks:Math.round(10/dt),ammo:30,radius:S*1.5,damage:360,speed:13,life:9,body:.68});
// The first metre is the entire primary rocket. Each feed stroke locks
// another sleeve behind it. Animation and audio share the simulation clock.
const missile=Object.freeze({head:1,section:.72,locks:Object.freeze([83,136,188,237])});
function missileLength(r){
 if(!r.heavy)return missile.head;
 let sections=0;
 for(const lock of missile.locks)if(r.chargeTicks==null||r.chargeTicks>=lock)sections++;
 const total=missile.head+missile.section*sections;
 // Only the part that has left the tube is visible and interceptable.
 return Math.min(total,warhead.body+Math.max(0,warhead.life-r.life)*warhead.speed)
}
// The first second has the standard payload. The remaining nine seconds
// linearly increase both falloff distance and peak damage.
function rocketPower(ticks){
 return clamp((ticks*dt-1)/(warhead.ticks*dt-1),0,1)
}
const gunType=p=>p.spiral?3:p.role===3?4:p.role===1&&p.launcher===7?7:p.role===0&&p.launcher?p.launcher:p.role;
const huntTicks=480,chargeTicks=90,maxRange=23.6,tapTicks=10;
const unsealTicks=90;
const crucible=Object.freeze({ammo:60,ticks:120,fuse:360,reach:Object.freeze([0,10,5,3,3,3,3])});
const aegis=Object.freeze({width:4.8,height:2.55,hp:300,delay:18,reach:1.55});
// Keep the full bullet hitbox behind even a diagonal planted shield.
const wardDepth=(s,c)=>.4*(Math.abs(s)+Math.abs(c));
// The shield pivots around the chest. Draw it closer to the body as
// it rises over the helmet. Its centre is always m.y + half its height.
function carryWard(m,p,look=p){
 m.yaw=look.yaw;m.pitch=look.pitch||0;
 const f=aim(m.yaw,m.pitch),reach=aegis.reach-.57*f.y*f.y;
 m.x=p.x+reach*f.x;m.z=p.z+reach*f.z;
 m.y=p.y-(p.crouch?.64:0)+reach*f.y
}
function wardBasis(m){
 const s=Math.sin(m.yaw),c=Math.cos(m.yaw),sp=Math.sin(m.pitch||0),cp=Math.cos(m.pitch||0);
 return {right:{x:c,y:0,z:s},up:{x:-s*sp,y:cp,z:c*sp},normal:{x:s*cp,y:sp,z:-c*cp}}
}
function stopRig(p){p.rigTicks=0;p.rigId=null}
// One cubical core and one ray per face. Both warnings
// and damage use the same clipped lengths. A shield can cut a jet
// partway through a chamber, so two players in it can be on opposite sides.
function fireDamage(b,distance){return Math.ceil((85+145*b.power)/(1+distance/23))}
function inFire(b,p){
 const delta=[p.x-b.x,p.y+(p.crouch?.56:.91)-b.y,p.z-b.z];
 const d=delta.map(v=>Math.floor(v/S+.5));
 if(!d[0]&&!d[1]&&!d[2])return true;
 for(const {i,n,s,u,v} of Room.cross.faces){
 if(d[n]*s<=0||d[u]||d[v])continue;
 const length=b.jets[i];
 if(length>0&&delta[n]*s<(length+.5)*S)return true
 }
 return false
}
const respawnTime=3.2,replaySeconds=1.5,reverseSeconds=respawnTime-replaySeconds;
function stopUnseal(p){p.unseal=0;p.unsealKey=null}
// Convert the powered part of a Huntjump into a single timed run.
// Signed faces are outward normals (+/-1 for X, +/-2 for Z).
const wallLimit=p=>Math.round(p.flight*96/84);
function leaveWall(p){p.wall=p.wallFace=0}
function wallSide(p){
 return -Math.sign(p.wallFace)*(Math.abs(p.wallFace)===1?Math.cos(p.yaw):Math.sin(p.yaw))
}
function spiralStats(ticks){
 const rpm=240*Math.pow(3.75,clamp(ticks/90,0,1));
 return {rpm,damage:Math.round(10+12*(rpm-240)/660),interval:60/rpm}
}
// Impulse speeds in metres per second. Spiral follows the actual damage ramp.
function gunForce(p,hit){
 const gun=gunType(p);
 if(gun>=5)return gun===5?5.8:4.1;
 if(gun===3){
 let power=(spiralStats(p.spin).damage-10)/12;
 return hit?1.35+1.35*power:.72+.73*power
 }
 return (hit?[3.15,4.7,2.1,0,13]:[1.65,2.95,1.08,0,10])[gun]
}
function impulse(p,dir,force){
 // Store only the externally driven part of velocity. Limit overlapping hits
 // without capping sprint or Huntjump speed, or erasing an opposing shove.
 let x=p.kx+dir.x*force,z=p.kz+dir.z*force;
 let scale=Math.min(1,14/(Math.hypot(x,z)||1));
 p.vx+=x*scale-p.kx;p.vz+=z*scale-p.kz;p.kx=x*scale;p.kz=z*scale;
 let up=dir.y*force*.55;
 // Avoid breaking floor contact for shallow downward shots.
 if(p.ground&&up>0&&up<1)up=0;
 if(up>0)up=Math.min(up,Math.max(0,7-p.vy));
 p.vy+=up;
 if(p.ground&&p.vy>dt*24){p.ground=false;p.lift=-1;p.ride=null}
}
// A heavy pressure wave carries survivors into normal airborne movement.
// Keep the sustained part out of the short-lived recoil damping channel.
function applyPush(p,v,force,throwSpeed=0){
 const grounded=p.ground;
 impulse(p,v,force);
 if(!throwSpeed||p.dead)return;
 leaveWall(p);
 const along=p.vx*v.x+p.vy*v.y+p.vz*v.z;
 const delta=Math.min(throwSpeed,Math.max(0,22-along));
 p.vx+=v.x*delta;p.vz+=v.z*delta;
 // The floor deflects a shallow blast upward. In flight, preserve the
 // vertical direction, including the downward push from a detonation above.
 const up=grounded?Math.max(.63,v.y):v.y;
 p.vy+=Math.sign(up)*Math.min(Math.abs(up*delta),Math.max(0,14-Math.sign(up)*p.vy));
 if(p.vy>dt*24){p.ground=false;p.lift=-1;p.ride=null;p.slide=0}
}
function recoilBody(p,u,force=gunForce(p,false)){
 const brace=p.ground&&!p.slide?(p.crouch?.55:1)*(u.ads?.76:1):1;
 impulse(p,aim(p.yaw,p.pitch),-force*brace)
}
// A straight powered flight that sheds thrust over its final fifth.
// Normalize the integral so the aimed distance remains exactly the charge.
function flightProgress(t){
 const end=Math.max(0,t-.8);
 return (t-2.25*end*end)/.91
}
function spearFlex(t){return Math.sin(2*Math.PI*8.6*t)*Math.exp(-5*t)}
function skim(t){return (1-(1-t)**4)*(1-t**9)}
function launchPlan(p){
 const power=Math.min(Math.max(0,p.charge-tapTicks)/(chargeTicks-tapTicks),p.jet/huntTicks,1),range=maxRange*power;
 const ticks=Math.max(1,Math.round(84*Math.sqrt(power))),v=aim(p.yaw,p.pitch);
 const speed=range*flightProgress(1/ticks)/dt;
 return {range,power,ticks,vx:v.x*speed,vz:v.z*speed,vy:v.y*speed,clearance:.78*power*clamp(1-Math.abs(p.pitch)/.19,0,1)}
}
const dropIn={i:-4.5,j:-.5},dropOut={i:4.5,j:.5};
const reserved=(i,j)=>i===dropIn.i&&j===dropIn.j;
function box(x,y,z,w,h,d,k='deck',team=-1){return {x,y,z,w,h,d,k,team}}
function actor(i,bot=true){return {id:i,stats:{duels:0,assists:0,streak:0,best:0,damage:0,taken:0,healed:0,shots:0,hits:0,heads:0,hooks:0,sentries:0,sentryHits:0,bombs:0,absorbed:0,rockets:0,grenades:0,intercepts:0,fang:0,mines:0,spears:0,jumps:0,wallRuns:0,wallKicks:0,caps:0,control:0,stones:0,cubes:0,crushes:0,layers:0,cost:0,paid:0},name:names[i],team:i%2,bot,form:i%3,role:Math.floor(i/2)%4,kills:0,deaths:0,spearCount:0,wardCD:0}}
function overlap(p,b,r=.36){return !b.off&&Math.abs(b.x-p.x)<b.w/2+r&&Math.abs(b.z-p.z)<b.d/2+r}
function ray(o,v,b,limit,hit,stone,pose){
 if(b.off)return limit;
 let a=0,c=limit,axis=0,sign=1;
 for(let i=0;i<3;i++){
 let u=i===0?o.x:i===1?o.y:o.z,d=i===0?v.x:i===1?v.y:v.z,m=i===0?b.x-b.w*.5:i===1?b.y-b.h:b.z-b.d*.5,
 n=m+(i===0?b.w:i===1?b.h:b.d);
 if(Math.abs(d)<1e-7){if(u<m||u>n)return limit;continue}
 let t=(m-u)/d,s=(n-u)/d;
 if(hit&&Math.min(t,s)>=a){axis=i;sign=-Math.sign(d)}
 a=Math.max(a,Math.min(t,s));c=Math.min(c,Math.max(t,s));if(a>c)return limit;
 }
 if(hit&&a<limit){
 hit.b=b;hit.stone=stone;hit.pose=pose;
 hit.normal={x:axis===0?sign:0,y:axis===1?sign:0,z:axis===2?sign:0}
 }
 return a
}
function aim(yaw,pitch){return {x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)}}
function elevator(t,i,base=0){
 if(i<2)return base;
 let fast=i>=6,stops=fast?expressStops:serviceStops;
 let n=fast?t/2.5+(i-6)*4.5:t/1.82+(i-2)*16.5;
 let k=Math.floor(n)%stops.length,dwell=fast?.38:.54,a=clamp((n%1-dwell)/(1-dwell),0,1);
 return stops[k]+(stops[(k+1)%stops.length]-stops[k])*a*a*(3-2*a)
}
// Legacy static room imports use a roof rim. The six-face chamber supplies its own shell.
const movingBoxes=[box(0,0,0,8,.35,8,'floor'),...Room.boxes.map(([k,...a])=>box(...a,k))];
for(let s of [-1,1])movingBoxes.push(box(s*2.8,H,0,2.4,.38,8,'roof'),box(0,H,s*2.8,3.2,.38,2.4,'roof'));
if(Room.cross){
 movingBoxes.length=0;
 for(let {c:[x,y,z],d:[w,h,d],kind} of Room.cross.shell.concat(Room.cross.panels))
 movingBoxes.push(box(x,4+y+h/2,z,w,h,d,kind))
}
// The same rigid frame drives the mesh, bullet rays, passengers and contact normals.
// Columns are the world directions of the local X, Y, Z axes (Euler YXZ).
function frameOf(b){
 const c=Math.cos(b.a),s=Math.sin(b.a),u=Math.cos(b.tip||0),v=Math.sin(b.tip||0),m=Math.cos(b.roll||0),n=Math.sin(b.roll||0);
 return {x:b.x,y:b.y+4,z:b.z,
 xx:c*u+s*v*n,xy:v*m,xz:s*u-c*v*n,
 yx:-c*v+s*u*n,yy:u*m,yz:-s*v-c*u*n,
 zx:-s*m,zy:n,zz:c*m}
}
function local(f,x,y,z){
 return {x:f.xx*x+f.xy*y+f.xz*z,y:f.yx*x+f.yy*y+f.yz*z,z:f.zx*x+f.zy*y+f.zz*z}
}
function globalVector(f,x,y,z){
 return {x:f.xx*x+f.yx*y+f.zx*z,y:f.xy*x+f.yy*y+f.zy*z,z:f.xz*x+f.yz*y+f.zz*z}
}
// During flight every arm is shut. Merge coplanar leaves to remove panel seams.
const flightHull=[];
if(Room.cross){
 const A=Room.cross.A,T=Room.cross.T;
 for(let f of Room.cross.faces)for(let side of [-1,1])for(let across of [0,1]){
 let c=[0,0,0],d=[];
 c[f.n]=f.s*(4-T/2);d[f.n]=T;
 c[across?f.u:f.v]=side*(4+A)/2;
 d[f.u]=across?4-A:8;d[f.v]=across?2*A:4-A;
 flightHull.push(box(c[0],4+c[1]+d[1]/2,c[2],d[0],d[1],d[2]))
 }
}else flightHull.push(...movingBoxes);
const radius=.36;
// Distance between the upright capsule's spine and a box in the chamber frame.
// The derivative is monotone, so bracket its zero only for an interior minimum.
function deepestContact(p,h,frames){
 const radius=p.compact?.16:.36;
 let best=null,depth=0;
 for(let f of frames){
 let x=p.x-f.x,y=p.y+radius-f.y,z=p.z-f.z;
 if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>8.5)continue;
 let a=local(f,x,y,z),len=h-2*radius;
 for(let b of flightHull){
 let X=a.x-b.x,Y=a.y+4-b.y+b.h*.5,Z=a.z-b.z;
 let w=b.w*.5,d=b.d*.5,k=b.h*.5;
 if(Math.abs(X)>w+radius+Math.abs(f.xy)*len||Math.abs(Y)>k+radius+Math.abs(f.yy)*len||Math.abs(Z)>d+radius+Math.abs(f.zy)*len)continue;
 let dx,dy,dz,lo=0,hi=len,t=0;
 for(let j=0;j<14;j++){
 let q=X+t*f.xy,r=Y+t*f.yy,s=Z+t*f.zy;
 dx=q-clamp(q,-w,w);dy=r-clamp(r,-k,k);dz=s-clamp(s,-d,d);
 let slope=dx*f.xy+dy*f.yy+dz*f.zy;
 if(Math.abs(slope)<1e-10||j===0&&slope>0||j===1&&slope<0)break;
 if(slope<0)lo=t;else hi=t;
 t=j===0?len:(hi+lo)/2
 }
 let dist=Math.hypot(dx,dy,dz);
 if(dist>=radius-depth-1e-7)continue;
 if(dist<1e-8){
 // Spawn or network correction inside a panel. Exit through its nearest face.
 let u=X+t*f.xy,v=Y+t*f.yy,l=Z+t*f.zy;
 let gap=Math.min(w-Math.abs(u),k-Math.abs(v),d-Math.abs(l));
 if(gap===w-Math.abs(u))dx=Math.sign(u||1);
 else if(gap===k-Math.abs(v))dy=Math.sign(v||1);
 else dz=Math.sign(l||1);
 depth=radius+gap;dist=1
 }else depth=radius-dist;
 let normal=globalVector(f,dx/dist,dy/dist,dz/dist);
 best={...normal,depth,n:f.n}
 }
 }
 return best
}
function projectVelocity(p,v){
 // Only the inward component is blocked. Preserve momentum along the surface.
 let inward=Math.min(0,v.x*p.vx+v.y*p.vy+v.z*p.vz);
 let blocked=Math.min(0,v.x*p.kx+v.z*p.kz);
 p.kx-=v.x*blocked;p.kz-=v.z*blocked;
 p.vx-=v.x*inward;p.vy-=v.y*inward;p.vz-=v.z*inward
}
// Both the renderer and authoritative hit tests use this hand and tip trajectory.
const fangTicks=24;
// Sign is the live guard, magnitude is the six-frame blend into or out of it.
// Guard is sampled before anyone fires so the first frame works in either slot.
const braceTicks=6,blockCos=Math.cos(55*Math.PI/180);
function updateBrace(p,u,lodged=false){
 const raised=!lodged&&u&&u.blade&&u.block&&p.role!==1&&!p.strike&&!u.draw&&!u.cut;
 const t=Math.abs(p.brace||0);
 p.brace=raised?Math.min(t+1,braceTicks):Math.min(0,1-t);
 if(raised){p.yaw=u.yaw;p.pitch=u.pitch}
}
function facingGuard(q,x,y,z){
 if(!(q.brace>0)||q.role===1)return false;
 const f=aim(q.yaw,q.pitch);
 return f.x*x+f.y*y+f.z*z>=blockCos
}
const fullSweep=p=>p.cut===2&&p.role!==1;
const sweepStart=8,sweepEnd=37;
const bladeDuration=(cut,role)=>cut===2?(role===1?44:51):34;
const easeBlade=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
// Use a single clock for the grip, the body step, and first-person weight.
// A stab leads with its point. The hands, then the player's weight follow.
function fangMotion(p,age=p.strike){
 const swing=age&&fullSweep(p),stab=age&&!swing;
 const load=easeBlade(p.draw/fangTicks);
 const sweep=swing?easeBlade((age-1)/(sweepStart-1))*easeBlade((bladeDuration(2)-age)/(bladeDuration(2)-sweepEnd)):0;
 const wind=swing?1-easeBlade((age-1)/(sweepStart-1)):stab?load*(1-easeBlade((age-1)/7)):load;
 const cock=stab?easeBlade((age-1)/5)*(1-easeBlade((age-6)/5)):0;
 const point=stab?easeBlade((age-3)/6)*easeBlade((33-age)/10):0;
 const drive=stab?easeBlade((age-6)/6)*easeBlade((32-age)/13):0;
 // Difference the eased path so a complete thrust travels exactly one room.
 const stride=stab?S*(easeBlade((age-7)/18)-easeBlade((age-8)/18)):0;
 const pull=stride/(S*1.5/18);
 const brace=easeBlade(Math.abs(p.brace||0)/braceTicks);
 return {wind,cock,point,drive,pull,stride,sweep,brace}
}
// The body winds left, drives across the target and decelerates under
// the weight of the last quarter turn. The camera remains free.
function fangYaw(p,age=p.strike){
 if(!fullSweep(p)||!age)return p.yaw;
 const u=clamp((age-sweepStart)/(sweepEnd-sweepStart),0,1);
 const yaw=Number.isFinite(p.strikeYaw)?p.strikeYaw:p.yaw;
 const delta=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw));
 const phase=u*2*Math.PI;
 return p.yaw+fangMotion(p,age).sweep*(delta-1.08)+phase-.66*Math.sin(phase)
}
function fangPose(p,age){
 const {wind,cock,point,drive,sweep,brace}=fangMotion(p,age);
 const a=fangYaw(p,age),sn=Math.sin(a),cs=Math.cos(a);
 const h=p.y+(p.crouch?.94:1.58),rise=clamp((p.strikePitch||0)*.55,-.52,.46);
 const pitch=p.pitch*(1-sweep),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const place=(x,y,z)=>({x:p.x+x*cs+(z*cp-y*sp)*sn,y:h+y*cp+z*sp,z:p.z+x*sn-(z*cp-y*sp)*cs});
 const blend=(v,w,f)=>v+(w-v)*f;
 // Haul the pommel across the chest before lifting the tip. Maintain
 // a constant 1.67 m cutting edge, even when recovering from a high aim.
 const travel=wind*(1-wind)*4;
 // Bring the wrists onto the centre line before contact so equal thrusts clash.
 let x=(.25-.54*wind+.095*cock-.245*drive+.055*brace)*(1-.72*point);
 let y=-.28+.18*wind-.10*travel-.056*cock+.215*drive+.074*brace;
 let z=.54-.14*wind-.17*cock+.32*drive+.075*brace;
 let dx=.34-1.18*wind+.27*travel,dy=.77+.13*wind-.4*travel,dz=.96-.65*wind;
 dx=blend(dx,-.86,brace);dy=blend(dy,.72,brace);dz=blend(dz,.32,brace);
 dx=blend(dx,0,point);dy=blend(dy,.028,point);dz=blend(dz,1,point);
 const arc=age?Math.sin(2*Math.PI*clamp((age-sweepStart)/(sweepEnd-sweepStart),0,1)):0;
 const hand=place(blend(x,.045,sweep),blend(y,-.258+.38*rise,sweep),blend(z,.61,sweep));
 dx*=1-sweep;dy=blend(dy,rise-.085*arc,sweep);dz=blend(dz,1,sweep);
 const k=1.67/Math.hypot(dx,dy,dz),v=place(k*dx,k*dy,k*dz);
 const tip={x:hand.x+v.x-p.x,y:hand.y+v.y-h,z:hand.z+v.z-p.z};
 const active=fullSweep(p)?age>=sweepStart&&age<=sweepEnd:age>=10&&age<=25;
 return {a:hand,b:tip,active}
}
function bladePose(p,age=p.strike){
 if(p.role!==1)return fangPose(p,age);
 const swing=p.cut===2,duration=bladeDuration(p.cut,p.role)-1,t=age>0?clamp((age-1)/duration,0,1):0;
 const smooth=easeBlade;
 let drive=smooth((t-.15)/.23)*smooth((1-t)/.26);
 let wind=age?(p.draw/24+(1-p.draw/24)*smooth(t/.16))*(1-smooth((t-.16)/.21)):p.draw/24;
 let arc=smooth((t-.30)/.45),theta=(arc-.5)*Math.PI*.84;
 let right=swing?p.sxCut*Math.sin(theta):0,up=swing?.085*Math.sin(theta):0;
 let forward=swing?Math.cos(theta):Math.sqrt(Math.max(0,1-right*right-up*up));
 let cy=Math.cos(p.yaw),sy=Math.sin(p.yaw),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
 const point=(x,y,z)=>({x:p.x+x*cy+(z*cp-y*sp)*sy,y:p.y+(p.crouch?.94:1.58)+y*cp+z*sp,z:p.z+x*sy-(z*cp-y*sp)*cy});
 let x=(.25+.045*wind)*(1-drive)+(.015+.39*right)*drive,y=(-.28-.075*wind)*(1-drive)+(-.07+.39*up)*drive,z=.54-.12*wind+drive*(swing?.12:.29+p.draw*.016);
 let a=point(x,y,z),dx=(.34+.44*wind)*(1-drive)+right*drive,dy=(.77-.54*wind)*(1-drive)+up*drive,dz=(.96-.47*wind)*(1-drive)+forward*drive;
 let k=1.67/Math.hypot(dx,dy,dz);
 return {a,b:point(x+k*dx,y+k*dy,z+k*dz),active:age>0&&t>=.36&&t<=.76}
}
const lerpPoint=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
function intersects(a,b){
 let v={x:b.b.x-b.a.x,y:b.b.y-b.a.y,z:b.b.z-b.a.z},l=v.x*v.x+v.y*v.y+v.z*v.z;
 for(let i=0;i<17;i++){
 let u=lerpPoint(a.a,a.b,i/16),t=clamp(((u.x-b.a.x)*v.x+(u.y-b.a.y)*v.y+(u.z-b.a.z)*v.z)/(l||1),0,1),p=lerpPoint(b.a,b.b,t);
 if(Math.hypot(u.x-p.x,u.y-p.y,u.z-p.z)<.155)return u
 }
}
function bladeInput(p,u){
 if(p.role===2){if(u.blade!==undefined)p.blade=!!u.blade;return false}
 if(p.strike&&++p.strike>bladeDuration(p.cut,p.role)){p.strike=0;p.draw=0}
 if(p.recovery)p.recovery--;
 if(!p.strike&&u.blade!==undefined)p.blade=!!u.blade;
 if(!p.strike&&!u.cut)p.draw=p.blade&&u.draw&&!p.recovery?Math.min(fangTicks,p.draw+1):0;
 if(!p.blade||!u.cut||p.recovery||p.cd>0)return false;
 let x=u.sxCut||0,y=u.syCut||0,n=Math.hypot(x,y);
 // Clients request release. Only the server's accumulated hold can arm a Fang sweep.
 p.cut=p.role===1?(u.cut===2&&n>.01?2:1):(p.draw>=fangTicks?2:1);
 p.strikeYaw=p.yaw;p.strikePitch=p.pitch;
 if(p.role!==1)x=1;
 p.sxCut=p.cut===2?Math.sign(Math.abs(x)>Math.abs(y)?x:y):0;p.syCut=0;
 p.strike=1;p.recovery=p.cut===2?63:51;p.cd=.54;p.shield=0;
 p.hitSet=new Set();p.oldBlade=null;return true
}
// The same eight links define the visible cable and its swept cut tests.
// Rewind player anchors for a network Railgun shot, just as for body hits.
function ropePath(players,h,history){
 const p=history&&history[h.owner]||players[h.owner],q=history&&history[h.target]||players[h.target];
 const yaw=p.yaw===undefined?players[h.owner].yaw:p.yaw;
 const a={x:p.x+.19*Math.cos(yaw),y:p.y+(p.crouch?.65:1.26),z:p.z+.19*Math.sin(yaw)};
 const b=q?{x:q.x,y:q.y+(q.crouch?.68:1.07),z:q.z}:h;
 const length=unit(a,b).l,sag=.075+.38*clamp(((h.length||0)-length)/1.5,0,1);
 function point(t){
 const v=lerpPoint(a,b,t);v.y-=sag*Math.sin(Math.PI*t);return v
 }
 return {length,point}
}
// Closest pair on two finite segments. Clamping both parameters handles
// parallel lines, end contacts and very short sections without ray extension.
function ropeContact(a,b,c,d,r){
 const ab=unit(a,b),cd=unit(c,d),x=a.x-c.x,y=a.y-c.y,z=a.z-c.z;
 const m=ab.x*cd.x+ab.y*cd.y+ab.z*cd.z;
 const u=x*ab.x+y*ab.y+z*ab.z,v=x*cd.x+y*cd.y+z*cd.z;
 let s=1-m*m>1e-8?clamp((m*v-u)/(1-m*m),0,ab.l):0;
 let t=clamp(v+m*s,0,cd.l);
 s=clamp(m*t-u,0,ab.l);
 if((x+s*ab.x-t*cd.x)**2+(y+s*ab.y-t*cd.y)**2+(z+s*ab.z-t*cd.z)**2<=r*r)
 return {x:c.x+t*cd.x,y:c.y+t*cd.y,z:c.z+t*cd.z}
}
function sever(w,a,b,weapon){
 for(let i=w.hooks.length-1;i>=0;i--){
 const h=w.hooks[i],path=ropePath(w.players,h,weapon==='rail'?w.rewind:null);
 let start=path.point(0);
 for(let j=1;j<=8;j++){
 const end=path.point(j/8);
 const hit=ropeContact(a,b,start,end,weapon==='rail'?.115:.145);
 if(hit){
 w.hooks.splice(i,1);
 w.event('sever',h.owner,h.target,weapon,[hit.x,hit.y,hit.z]);
 // A held reel button must not immediately launch a replacement.
 if(h.reel)w.players[h.owner].releaseReel=true;
 break
 }
 start=end
 }
 }
}
// Clip a single swept blade segment to the first facing guard. This is
// independent of roster order, including targets along the same radius.
function bladeContacts(p,players,control,a,v,len,contacts,w=null){
 let parry;
 const cleave=fullSweep(p),limit=len;
 contacts.length=0;
 for(let q of players){
 if(q===p||(!cleave&&q.team===p.team)||q.dead||q.id===control||p.hitSet.has(q.id)||dist(q,p)>3.2)continue;
 let h=q.crouch?1.16:1.85,d=ray(a,v,box(q.x,q.y+h+.05,q.z,.9,h+.1,.9),len);
 if(d>=len)continue;
 if(q.brace>0){
 const toAttacker=unit(q,p);
 if(q.role!==2&&facingGuard(q,toAttacker.x,toAttacker.y,toAttacker.z)){len=d;parry=q;continue}
 }
 contacts.push({q,d})
 }
 if(w&&parry)w.court.clash(w,p,parry);
 if(len<limit)for(let k=contacts.length-1;k>=0;k--)if(contacts[k].d>=len)contacts.splice(k,1);
 return len
}
function stopBlade(actor){
 actor.strike=0;actor.draw=0;actor.recovery=34;actor.cd=.42;actor.oldBlade=null
}
function blades(w){
 const attacks=[];
 for(let p of w.players)if(!p.dead&&p.id!==w.control&&p.blade&&p.strike){
 let pose=bladePose(p);
 if(pose.active)attacks.push({p,pose,last:p.oldBlade&&p.oldBlade.active?p.oldBlade:pose});p.oldBlade=pose
 }
 // Resolve mutual contact before damage, independent of player iteration order.
 for(let i=0;i<attacks.length;i++)for(let j=i+1;j<attacks.length;j++){
 let a=attacks[i],b=attacks[j];if(a.p.team===b.p.team||!a.p.strike||!b.p.strike||dist(a.p,b.p)>5)continue;
 let contact=intersects(a.pose,b.pose);
 if(contact){w.court.clash(w,a.p,b.p);stopBlade(a.p);stopBlade(b.p);w.event('clang',contact.x,contact.y,contact.z)}
 }
 for(let {p,pose,last} of attacks){
 if(!p.strike||p.dead)continue;
 let span=Math.hypot(pose.b.x-last.b.x,pose.b.y-last.b.y,pose.b.z-last.b.z);
 let steps=clamp(Math.ceil(span/.09),1,15);
 const cleave=fullSweep(p),contacts=[];
 for(let i=1;i<=steps;i++){
 let a=lerpPoint(last.a,pose.a,i/steps),b=lerpPoint(last.b,pose.b,i/steps),
 eye={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z};
 // Sweep the blade in substeps as the attacker moves. A blocked wrist cannot reach through a wall.
 let arm=unit(eye,a);if(w.blockRay(eye,arm,arm.l)<arm.l)continue;
 let v=unit(a,b),stoneHit={},len=w.blockRay(a,v,v.l,false,stoneHit),blocked=false;
 const field=w.wardHit(a,v,len,p.team);
 if(field&&!p.hitSet.has(field.m)){
 p.hitSet.add(field.m);
 if(field.m.mirror){w.transmit(field,8);w.shatter(field)}else w.soak(field,100,8)
 }
 const stop=bladeContacts(p,w.players,w.control,a,v,len,contacts,w);
 blocked=stop<len;len=stop;
 const end=lerpPoint(a,b,len/v.l);
 if(w.hooks.length&&len>0)sever(w,a,end,'blade');
 if(!blocked&&len<v.l&&!p.hitSet.has('stone')){
 p.hitSet.add('stone');w.event('chip',end.x,end.y,end.z)
 }
 for(const {q,d} of contacts){
 p.hitSet.add(q.id);
 const contact=lerpPoint(a,b,d/v.l),at=[contact.x,contact.y,contact.z];
 if(q.shield)continue;
 // Carry the actual contact and travel to every client, including on
 // lethal hits where the next snapshot already shows the ragdoll.
 const dx=pose.b.x-last.b.x,dy=pose.b.y-last.b.y,dz=pose.b.z-last.b.z;
 const tangent=span>.0001?[dx/span,dy/span,dz/span]:[-v.z,0,v.x];
 w.event('slash',...at,q.form,p.cut===2?tangent:[v.x,v.y,v.z],p.role===1,p.cut);
 if(q.team!==p.team)p.stats.fang++;
 if(cleave){
 // Send the clipped, sub-frame cutting edge and its travel, not a random
 // dismemberment choice. Both the live body and killcam use this plane.
 const push=[tangent[0]*5,1.3+tangent[1]*3,tangent[2]*5];
 const launchPose={t:w.t,blade:q.blade,brace:q.brace,draw:q.draw,strike:q.strike,cut:q.cut,sxCut:q.sxCut,
 strikeYaw:q.strikeYaw,strikePitch:q.strikePitch,dash:q.dash,ground:q.ground,wall:q.wall,wallFace:q.wallFace};
 w.hurt(p,q,110,false,push,false,[-3,[a.x,a.y,a.z],at,[end.x,end.y,end.z],tangent,launchPose])
 }else w.hurt(p,q,p.cut===2?72:105,false,null,false,[-2,[p.x,p.y+1,p.z],at])
 }
 for(let m of w.sentries)if(m.hp>0&&m.team!==p.team&&!p.hitSet.has(m)&&ray(a,v,box(m.x,m.y+1.23,m.z,.86,1.23,.86),len)<len){p.hitSet.add(m);w.damageSentry(m,80)}
 for(let m of w.mines)if(m.life>0&&ray(a,v,mineBounds(m,.76),len)<len){
 m.life=0;w.event('bang',m.x,m.y,m.z,'mine')
 }
 if(blocked){stopBlade(p);w.event('clang',end.x,end.y,end.z);break}
 // Only an actual thrust into a settled cube's vertical face can lodge.
 // The existing guard, field and arm traces retain precedence.
 if(!field&&len<v.l&&w.lodgeFang(p,end,v,stoneHit))break
 }
 }
}
// Keep the familiar nose target. Follow the rest of the shaft with a
// finite cylinder along the flight vector so diagonal shots see no box corners.
function roundHit(o,v,r,limit){
 const radius=r.heavy?warhead.body+.1:.42;
 const near=ray(o,v,box(r.x,r.y+radius,r.z,2*radius,2*radius,2*radius),limit);
 if(!r.heavy||near===0)return near;
 const tail=missileLength(r)-warhead.body;
 if(tail<=radius)return near;
 const length=Math.hypot(r.vx,r.vy,r.vz);
 if(!length)return near;
 const ax=-r.vx/length,ay=-r.vy/length,az=-r.vz/length;
 const x=o.x-r.x,y=o.y-r.y,z=o.z-r.z;
 const u=x*ax+y*ay+z*az,du=v.x*ax+v.y*ay+v.z*az;
 const a=1-du*du,b=x*v.x+y*v.y+z*v.z-u*du,offset=x*x+y*y+z*z-u*u;
 function intersect(start,end,width,max){
 let lo=0,hi=max;
 if(Math.abs(du)<1e-8){if(u<start||u>end)return max}
 else{
 const t0=(start-u)/du,t1=(end-u)/du;
 lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1))
 }
 if(hi<lo)return max;
 const c=offset-width*width;
 if(a<1e-9)return c<=0?lo:max;
 const disc=b*b-a*c;
 if(disc<0)return max;
 const d=Math.sqrt(disc);
 lo=Math.max(lo,(-b-d)/a);hi=Math.min(hi,(-b+d)/a);
 return lo<=hi?lo:max
 }
 const body=intersect(0,tail,.36,near);
 return intersect(tail-.46,tail,.55,body)
}
function mineBounds(m,d){return box(m.x,m.y+.35,m.z,d,m.sticky?.7:.35,d)}
function unit(a,b){let x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,l=Math.hypot(x,y,z)||.0001;return {x:x/l,y:y/l,z:z/l,l}}


// Private to a single tether. Symbols stay out of JSON snapshots.
const traction=Symbol('traction');
class World{
 constructor(count=10,skill=1){
 this.court=new Verdict.Court();this.verdict=null;this.exile=null;
 this.serial=0;this.gates=new Map();this.lowest=null;
 this.fangs=[];this.fangWalls=new Map();this.cellById=new Map();
 this.cores=new Map();this.bombs=[];this.bombRevision=-1;this.wards=[];this.fireRoutes=new WeakMap();
 this.tower=null;this.drops=[];this.previousPoses=new WeakMap();this.reignDrops=0;
 this.runners=new Set();this.baseY=0;this.baseSpeed=0;this.highest=null;this.t=0;this.revision=0;this.boxes=[];this.grid={};this.bands={};this.floors={};this.lifts=[];this.levels=new Map();this.cells=[];this.roundId=0;this.rounds=[];this.spears=[];this.sentries=[];this.hooks=[];this.items=[];this.mines=[];this.events=[];this.score=[0,0];this.time=matchDuration;this.control=-1;this.cursor=null;this.piece=0;this.ammo=[0,0];this.wave=0;this.topOut=null;this.over=false;this.players=[];
 for(let s of [1,-1]){
 let team=s<0?1:0;
 this.lifts.push(box(0,0,s*50,19,.65,10,'base',team));
 for(let z of [-14,14])this.lifts.push(box(s*41.7,0,z,3.4,.45,6,'lift'));
 for(let z of [-30,30])this.lifts.push(box(s*41.7,0,z,3.4,.45,4,'express'));
 for(let h of [...galleries,shaftTop+H]){
 let w=h===rimY?2.3:5;
 this.add(box(0,h,s*(45-w/2),90,.48,w,'ring'));
 // Leave a walkable bypass behind each service lift.
 for(let z of [-14,14])this.add(box(s*44.2,h,z,1.6,.48,6,'ring'));
 for(let z of [-30,30])this.add(box(s*44.2,h,z,1.6,.48,4,'ring'));
 for(let [center,length] of [[-36,8],[-22.5,11],[0,22],[22.5,11],[36,8]])this.add(box(s*(45-w/2),h,center,w,.48,length,'ring'));
 if(h===rimY)continue;
 // Offset the front parapet and backstop. Preserve a clear 1.8 m lane plus open ledge runs.
 for(let a of [-1,1])for(let along of [false,true]){
 const bay=(u,v,length,depth,height)=>this.add(along?
 box(s*v,h+height,a*u,depth,height,length,'bastion'):
 box(a*u,h+height,s*v,length,height,depth,'bastion'));
 // Lower breaks between the great piers. Keep the rear lane open.
 let shift=((h/H)%2)*.6;
 bay(along?33.5:23.7+shift,40.95,along?1.6:3.6,.88,1.21);
 for(let u of along?[5.75,25.9,36.1]:[18.5,34.8])bay(u,44.1,.88,1.72,2.76)
 }
 }
 // One continuous solid per buttress. Stay outside the build volume and the lift
 // shafts. The inner pair beside the spawn arches is set back for the front lane.
 for(let a of [-1,1]){
 for(let u of [8,16,32]){
 let inset=u===8;
 this.add(box(a*u,shaftTop+2*H,s*(inset?42.16:40.74),inset?2.74:3.8,shaftTop+2*H-lavaY,inset?1.28:1.36,'buttress'))
 }
 for(let u of [8,24])this.add(box(s*40.74,shaftTop+2*H,a*u,1.36,shaftTop+2*H-lavaY,u===8?3.2:3.8,'buttress'))
 }
 for(let y of [0,8,16])for(let x of [-4.8,4.8])this.add(box(x,y+6.976,s*42.2,3.54,6.976,1.58,'altar'));
 }
 for(const sign of [-1,1]){
 this.add(box(sign*crownRadius,crownY,0,2.4,.38,5.6,'crown'));
 this.add(box(0,crownY,sign*crownRadius,5.6,.38,2.4,'crown'))
 }
 const order={base:0,lift:1,express:2};this.lifts.sort((a,b)=>order[a.k]-order[b.k]);
 // The undercroft spans the entire 19 m base shaft and joins the lava rim.
 for(let team of [0,1])this.add(box(0,rimY,sign(team)*50,19,.65,10,'refuge',team));
 this.fixedCount=this.boxes.length;this.layout=0;
 // The only object over the empty playfield at kickoff is the flag platform.
 this.entry=box(dropIn.i*S,0,dropIn.j*S,3.2,.25,3.2,'flag');this.flagLift=this.lifts.push(this.entry)-1;
 this.returns=[0,1].map(team=>{
 let b=box(0,rimY,sign(team)*50,6,.46,5,'return',team);
 b.index=this.lifts.push(b)-1;b.up=false;return b
 });
 this.doors=[0,1].map(team=>{
 const z=sign(team)*45.65,field=box(0,0,z,19,6.6,.12,'field',team),walls=[];
 for(let side of [-1,1]){
 walls.push(box(6.11*side,6.6,z,6.78,6.6,.94,'jamb',team));
 walls.push(box(1.36*side,4.52,z,2.72,4.52,.38,'leaf',team))
 }
 walls.push(box(0,6.6,z,5.44,2.08,.94,'lintel',team));
 for(let b of walls)b.top=b.y;
 return {team,open:0,until:0,walls,field}
 });
 this.updateLifts();
 this.roster(count,skill)
 }
 roster(count,skill){
 this.skill=skill;this.goal=Math.max(100,count*7);this.fangs.length=0;this.players.length=0;
 for(let i=0;i<count;i++){let p=actor(i);this.players.push(p);this.spawn(p)}
 }
 add(b){
 this.boxes.push(b);
 for(let y=Math.floor((b.y-b.h-3)/H);y<=Math.floor((b.y+3)/H);y++)(this.floors[y]||(this.floors[y]=[])).push(b);
 for(let i=Math.floor((b.x-b.w/2-1)/8);i<=Math.floor((b.x+b.w/2+1)/8);i++)
 for(let j=Math.floor((b.z-b.d/2-1)/8);j<=Math.floor((b.z+b.d/2+1)/8);j++){
 let k=i*32+j;(this.grid[k]||(this.grid[k]=[])).push(b);
 for(let y=Math.floor((b.y-b.h-3)/H);y<=Math.floor((b.y+3)/H);y++){
 let key=k+y*1024;(this.bands[key]||(this.bands[key]=[])).push(b)
 }
 }return b
 }
 around(p,y=p.y){return this.bands[Math.floor(p.x/8)*32+Math.floor(p.z/8)+Math.floor(y/H)*1024]||[]}
 // Check upward from the local floor. A single gallery column may
 // contain thousands of faces in a late game.
 sheltered(p){
 const column=Math.floor(p.x/8)*32+Math.floor(p.z/8);
 for(let y=Math.floor((p.y+1.85)/H);y<=33;y++){
 let row=this.bands[column+y*1024];if(!row)continue;
 for(let b of row)if(!b.off&&b.y>p.y+1.85&&overlap(p,b,0))return true
 }
 return false
 }
 near(p){return this.grid[Math.floor(p.x/8)*32+Math.floor(p.z/8)]||[]}
 // Each boundary is shared by its adjoining cells. A seal latches both sides.
 bindChamber(cell){
 let [i,j,l,team,,shape,id]=cell,center=[i*S,l*H+4,j*S],part=0;
 const add=b=>{
 let [x,y,z]=b.c.map((n,k)=>center[k]+n),[w,h,d]=b.d;
 let o=box(x,y+h/2,z,w,h,d,b.kind,team);o.interior=true;o.shape=shape;
 this.bindFangWall(o,id,part++);
 return this.add(o)
 };
 const boundaries=[];
 for(let body of Room.cross.shell)add(body);
 for(let face of Room.cross.faces){
 let pt=center.map((a,k)=>a+face.dir[k]*4),key=pt.join(',');
 let gate=this.gates.get(key);
 if(!gate){
 gate={pt,key,axis:face.n,links:[],sealed:false,opened:0,cap:0,lock:0};
 this.gates.set(key,gate)
 }
 const doors=[],link={cell,face,doors};gate.links.push(link);
 for(let a of face.arms){
 if(a.arm<2||face.n===1){add(a);continue}
 doors.push({b:add(a),arm:a.arm})
 }
 let c=face.dir.map(t=>t*(4-Room.cross.T/2)),d=face.dir.map(t=>t?Room.cross.T:2*Room.cross.A);
 let b=add({c,d,kind:'seal'});b.off=true;doors.push({b,arm:4});
 if(cell[7]&(1<<face.i))gate.sealed=true;
 boundaries.push(gate)
 }
 for(let gate of boundaries)this.setGate(gate)
 }
 setGate(g){
 // A perimeter socket faces the gallery even if the lift shaft below is empty.
 g.gallery=g.axis!==1&&Math.abs(g.pt[g.axis])===R;
 let safe=(g.links.length===2||g.gallery)&&!g.sealed&&g.axis!==1;
 // Test both landing strips after all floor panels have been registered.
 let supported=true;
 if(g.gallery){
 let [x,y,z]=g.pt,face=g.links[0].face;
 // Both jambs and the middle must be supported by fixed stone at this level.
 // A passing lift is never a permanent landing.
 supported=[-Room.cross.A,0,Room.cross.A].every(u=>{
 let spot={x:x+face.dir[0]*.85+(g.axis===2?u:0),z:z+face.dir[2]*.85+(g.axis===0?u:0)};
 return this.around(spot,y-H/2).some(b=>b.k==='ring'&&b.y===y-H/2&&overlap(spot,b,0))
 })
 }
 let walk=safe&&supported&&g.links.every(({cell,face})=>{
 let [i,j,l]=cell,spot={x:i*8+face.dir[0]*2.4,z:j*8+face.dir[2]*2.4};
 return this.around(spot,l*H).some(b=>b.k==='floor'&&Math.abs(b.y-l*8-Room.cross.T)<.001&&overlap(spot,b,0))
 });
 for(let a of g.links){
 // A shared seal stays paired across late joins, placement and line clears.
 let bit=1<<a.face.i;
 a.cell[7]=g.sealed?a.cell[7]|bit:a.cell[7]&~bit;
 for(let {b,arm} of a.doors)b.off=arm===4?!g.sealed:arm===2?walk:safe
 }
 g.lower=walk?1:0;g.goal=safe?1:0;g.cap=g.sealed?1:0;
 }
 hatchTarget(p,only=null){
 if(!Room.cross||p.role!==1||p.dead||p.id===this.control)return null;
 let v=aim(p.yaw,p.pitch),o={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z};
 let target=null,reach=6.5;
 const axes=['x','y','z'];
 // The player can aim through the empty centre or at the shutter itself.
 for(let gate of only?[this.gates.get(only)]:this.gates.values()){
 if(!gate)continue;
 let axis=axes[gate.axis],dir=v[axis];
 if(Math.abs(dir)<.001)continue;
 let t=(gate.pt[gate.axis]-o[axis])/dir;
 if(t<.01||t>reach)continue;
 if(axes.some((k,j)=>j!==gate.axis&&Math.abs(o[k]+t*v[k]-gate.pt[j])>Room.cross.A+.001))continue;
 let limit=Math.max(0,t-(Room.cross.T+.01)/Math.abs(dir));
 if(this.blockRay(o,v,limit)<limit-.001)continue;
 target=gate;reach=t
 }
 return target
 }
 toggleHatch(p,u={hatch:true},predict=false){
 // Only a new press can close a hatch. A hold stays bound to its
 // original face, even when two Trappers work from opposite sides.
 if(u.hatch)stopUnseal(p);
 if(!u.hatch&&!p.unseal)return;
 if(p.unseal&&(!u.unseal||!p.ground))return stopUnseal(p);
 const g=this.hatchTarget(p,p.unsealKey);
 if(!g)return stopUnseal(p);
 if(g.sealed){
 if(!u.unseal||!p.ground||p.wall)return stopUnseal(p);
 // Never finish the hold on extrapolated input during packet jitter.
 if(u.repeated)return;
 p.unsealKey=g.key;
 p.unseal=Math.min(unsealTicks,p.unseal+1);
 // Prediction drives the meter. Only the authority can change passage collision.
 if(predict||p.unseal<unsealTicks||this.t<g.lock)return;
 stopUnseal(p)
 }else{
 stopUnseal(p);
 if(predict||!u.hatch||this.t<g.lock)return;
 for(let q of this.players)if(!q.dead&&q.id!==this.control){
 for(let link of g.links)for(let {b} of link.doors){
 if(overlap(q,{...b,off:false},.37)&&q.y<b.y-.001&&q.y+(q.crouch?1.12:1.82)>b.y-b.h+.001){
 this.event('obstructed',p.id);return
 }
 }}
 }
 g.sealed=!g.sealed;g.lock=this.t+.55;this.setGate(g);this.revision++;
 this.event('hatch',p.id,g.sealed,...g.pt)
 }
 room(i,j,l,team,turn=0,shape=-1,id=this.serial+1,mask=0){
 this.serial=Math.max(id,this.serial);let cell=[i,j,l,team,turn,shape,id,mask];
 this.levels.set(i*20+j,Math.max(this.height(i,j),l+1));this.cells.push(cell);this.cellById.set(id,cell);this.revision++;
 let x=S*i,z=S*j,y=H*l;
 // DropOut stays on the first floor of the lowest surviving layer, even
 // when the column is buried. The corner clears every hatch and the engine.
 if(!this.lowest||l<this.lowest[2])this.lowest=cell;
 if(!this.highest||l+1>=this.highest.level){
 this.highest={x:Room.cross?x+Math.sign(x)*2.5:x,z:Room.cross?z+Math.sign(z)*2.5:z,level:l+1};this.updateFlag()
 }
 if(Room.cross){
 if(id%7===0)this.cores.set([i,j,l].join(','),cell);
 this.bindChamber(cell);return
 }
 if(!l)this.add(box(x,0,z,8,.45,8,'floor',team));
 this.add(box(x,y+H,z,8,.38,8,'roof',team)).shape=shape;
 let part=0;
 for(let [kind,dx,top,dz,w,h,d] of Room.boxes){
 for(let a=0;a<turn;a++){[dx,dz]=[-dz,dx];[w,d]=[d,w]}
 let b=this.add(box(x+dx,y+top,z+dz,w,h,d,kind,team));b.interior=true;this.bindFangWall(b,id,part++)
 }
 }
 get baseTarget(){return Math.max(0,this.entry.y-H)}
 get outlet(){
 if(!this.lowest)return {x:dropOut.i*S,z:dropOut.j*S,y:-1.5};
 const [i,j,l]=this.lowest;
 return Room.cross?{x:i*S-Math.sign(i)*2.35,z:j*S-Math.sign(j)*2.35,y:l*H+Room.cross.T}:{x:i*S,z:j*S,y:l*H}
 }
 // Look along the strip of floor beside the hatch on return.
 get exitYaw(){return this.lowest?Math.sign(this.lowest[0])*Math.PI/2:Math.PI/2}
 updateFlag(){
 let b=this.entry,roof=this.highest;
 if(Room.cross)b.w=b.d=roof?1.95:3.2;
 let x=roof?roof.x:dropIn.i*S+1.4*Math.cos(this.t*.46);
 let z=roof?roof.z:dropIn.j*S+1.85*Math.sin(this.t*.46);
 let y=roof?roof.level*H:0;
 if(Math.hypot(x-b.x,z-b.z,y-b.y)>1){
 // A relocated flag must never teleport a player on the old pad.
 for(let p of this.players)if(p.lift===this.flagLift)p.lift=-1;
 b.x=x;b.z=z;b.y=y
 }
 b.dx=x-b.x;b.dz=z-b.z;b.dy=y-b.y;b.x=x;b.z=z;b.y=y
 }
 updateDoors(remote){
 // Split leaves slide behind solid jambs. The field across the mouth
 // absorbs incoming and outgoing shots, including rails, even in transit.
 for(let d of this.doors){
 const z=d.field.z,t=d.team;
 if(remote)d.open=remote[t];
 else{
 const was=d.open;
 const approach=this.players.some(p=>!p.dead&&p.id!==this.control&&p.team===t&&
 Math.abs(p.x)<3.35&&Math.abs(p.z-z)<3.3&&p.y>=this.baseY-.55&&p.y<this.baseY+4.4);
 if(approach)d.until=this.t+.53;
 d.open=clamp(d.open+(d.until>this.t?dt/.29:-dt/.46),0,1);
 if((!was&&d.open)||(was===1&&d.open<1))this.event('door',t,d.open>was)
 }
 d.field.y=this.baseY+6.6;
 const width=2.74*d.open*d.open*(3-2*d.open);
 for(let b of d.walls){
 b.y=this.baseY+b.top;
 if(b.k==='leaf')b.x=Math.sign(b.x)*(1.36+width)
 }
 }
 }
 fieldRay(o,v,len){
 for(let d of this.doors)len=ray(o,v,d.field,len);
 return len
 }
 updateLifts(authoritativeY,returns,doors){
 this.updateFlag();
 let gap=this.baseTarget-this.baseY;
 if(authoritativeY!==undefined)this.baseY=authoritativeY;
 else{
 let desired=Math.sign(gap)*Math.min(11,Math.sqrt(Math.abs(gap)*40));
 this.baseSpeed+=clamp(desired-this.baseSpeed,-.4,.4);
 if(Math.abs(gap)<=Math.abs(this.baseSpeed)*dt+.001){this.baseY=this.baseTarget;this.baseSpeed=0}
 else this.baseY+=this.baseSpeed*dt
 }
 this.moveDecks(this.t);
 this.updateDoors(doors);
 for(let b of this.returns){
 const old=b.y;
 if(returns)b.y=returns[b.team];
 else{
 const riders=this.players.filter(p=>p.lift===b.index&&!p.dead&&p.id!==this.control);
 if(old<=rimY+.01&&riders.length)b.up=true;
 const dest=b.up?this.baseY:rimY;
 b.y+=clamp(dest-old,-16*dt,16*dt);
 if(b.y===this.baseY){
 for(let q of riders){q.lift=b.team;q.y=b.y}
 b.up=false
 }
 }
 b.dy=b.y-old
 }
 }
 moveDecks(t){
 this.deckTime=t;
 for(let i=0;i<this.flagLift;i++){
 const b=this.lifts[i],y=elevator(t,i,this.baseY);
 b.dy=y-b.y;b.y=y
 }
 }
 canSwitchClass(p){
 return !p.dead&&p.id!==this.control&&p.ground&&p.lift===p.team
 }
 switchClass(p,role){
 if(p.held||this.over||!Number.isInteger(role)||role<0||role>3)return;
 p.nextRole=-1;
 if(role===p.role)return;
 if(!this.canSwitchClass(p)){p.nextRole=role;return}
 stopUnseal(p);stopRig(p);this.removeWard(p.id);this.releaseFang(p.id);p.pellets=0;
 // Keep the ammo pool, reload, cooldowns, health, energy and deployed devices.
 Object.assign(p,{role,blade:false,brace:0,draw:0,strike:0,cut:0,spin:0,rail:0,heavy:0,launcher:0,spiral:false,releaseReel:false,guard:0,scan:0});
 for(let h of this.hooks)if(h.owner===p.id)h.reel=false
 }
 spawn(p){
 this.disarm(p.id);
 p.brace=0;
 if(p.nextRole>=0)p.role=p.nextRole;
 p.nextRole=-1;
 p.releaseReel=false;
 let side=sign(p.team),slot=Math.floor(p.id/2);
 Object.assign(p,{x:((slot+2)%5-2)*3,y:this.lifts[p.team].y,z:side*(50+Math.floor(slot/5)*1.05),yaw:p.team?Math.PI:0,pitch:-.035,kx:0,kz:0,vx:0,vy:0,vz:0,hp:100,mag:30,res:60,launcher:0,compact:0,guide:null,hop:null,spiral:false,spin:0,rail:0,heavy:0,cd:0,load:0,dead:0,blade:false,draw:0,cut:0,strike:0,recovery:0,sxCut:0,syCut:0,ground:true,lift:p.team,fangFoot:-1,jet:huntTicks,charge:0,dash:0,wall:0,wallFace:0,braked:0,safeFall:0,crouch:false,slide:0,shield:2.5,hurt:0,boost:0,air:0,blocked:0,leaping:false,plan:null,ascent:null,watch:null,railMark:null,tubeReady:0,post:0,perch:null,takeoff:null,routeLift:null,patrol:slot%2?(p.team?2:3):p.team,direction:(slot%2?-1:1)*side,brain:null,node:null,seen:0,delay:0,goal:null,skillCD:0,scan:0,guard:0,ride:null,step:0,lock:0,still:0,sx:0,sz:0})
 }
 event(k,...a){this.events.push([k,...a])}
 rain(n=3){
 if(!this.cells.length)return;
 for(let a=0;a<n;a++){
 let c=this.cells[Math.floor(Math.random()*this.cells.length)],x=c[0]*8+(Room.cross?2.2:0),z=c[1]*8+(Room.cross?-2.2:0);
 this.items.push({x,y:Math.max(67,(c[2]+1)*8+28)+a*1.6,z,kind:(this.wave++)%3,life:65,down:true})
 }}
 height(i,j){return this.levels.get(i*20+j)||0}
 // Only physically spawned formations are solid. A staged stone is
 // steerable immediately, even while the preceding one clears the ceiling.
 get airborne(){
 if(!this.tower&&!this.drops.length)return this.cursor&&this.cursor.poses&&!this.cursor.staged?[this.cursor]:[];
 const live=this.drops.filter(c=>!c.staged);
 if(this.cursor&&!this.cursor.staged)live.push(this.cursor);
 if(this.tower)live.push(this.tower);
 return live
 }
 stone(uid){
 if(this.tower&&uid===this.tower.uid)return this.tower;
 const c=this.cursor&&this.cursor.uid===uid?this.cursor:this.drops.find(d=>d.uid===uid);
 return c&&!c.staged?c:null
 }
 // Forecast committed footprints for the landing guide and bot planner.
 // Never put them into the score, colliders or flag calculation early.
 forecast(){
 if(!this.drops.length)return this;
 const key=this.revision+':'+this.drops.map(c=>c.uid).join(',');
 if(this.preview&&this.preview.key===key)return this.preview;
 const board={key,levels:new Map(this.levels),cells:this.cells.slice(),highest:this.highest};
 // Predict each touchdown in launch order, including layer collapses.
 // Otherwise the keeper aims at a phantom floor after a pending clear.
 const counts=new Uint16Array(layers);
 for(const cell of board.cells)counts[cell[2]]++;
 for(const c of this.drops){
 const d=this.landing(c,board.levels),full=[];
 for(const [i,j,l] of d.pts){
 const h=d.y+l,k=i*20+j;
 board.levels.set(k,Math.max(h+1,board.levels.get(k)||0));
 board.cells.push([i,j,h]);
 if(++counts[h]===100)full.push(h);
 if(!board.highest||h+1>=board.highest.level)
 board.highest={x:i*S,z:j*S,level:h+1}
 }
 if(!full.length)continue;
 const old=board.cells;board.cells=[];board.highest=null;
 board.levels.clear();counts.fill(0);
 for(const [i,j,l] of old){
 if(full.includes(l))continue;
 const h=l-full.filter(y=>y<l).length,k=i*20+j;
 counts[h]++;board.cells.push([i,j,h]);
 board.levels.set(k,Math.max(h+1,board.levels.get(k)||0));
 if(!board.highest||h+1>=board.highest.level)board.highest={x:i*S,z:j*S,level:h+1}
 }
 }
 return this.preview=board
 }
 landing(c=this.cursor,levels=c&&c.hard?this.levels:this.forecast().levels){
 if(!c)return null;
 let pts=shapes[c.shape].map(([x,z])=>{
 let l=0;
 for(let n=0;n<c.tilt;n++) [x,l]=[-l,x];
 for(let n=0;n<c.roll;n++) [z,l]=[-l,z];
 for(let n=0;n<c.r;n++) [x,z]=[-z,x];
 return [x+c.x,z+c.z,l]
 });
 let min=Math.min(...pts.map(p=>p[2]));
 for(let p of pts)p[2]-=min;
 // The lowest room in each footprint column sweeps straight down.
 // First contact stops the whole rigid stone, including any raised arms.
 const feet=pts.filter(([i,j,l])=>!pts.some(([a,b,k])=>a===i&&b===j&&k<l));
 const y=Math.max(...feet.map(([i,j,l])=>(levels.get(i*20+j)||0)-l));
 const valid=pts.every(([i,j,l])=>
 Math.abs(i)<=4.5&&Math.abs(j)<=4.5&&Number.isInteger(i+.5)&&Number.isInteger(j+.5)&&(!reserved(i,j)||levels.size>0)&&y+l<layers);
 // Gaps remain air. Only the rooms in pts become colliders or score.
 // A severed stack has priority in its landing cells only. Other
 // formations keep moving, including flights launched before the blast.
 const reservedByTower=this.tower&&!c.hard&&feet.some(([i,j])=>
  this.tower.plan.pts.some(([x,z])=>x===i&&z===j));
 let gaps=0;
 for(let [i,j,l] of feet)gaps+=y+l-(levels.get(i*20+j)||0);
 return {pts,feet,y,valid:valid&&!reservedByTower,gaps}
 }
 spawnFormation(){
 let c=this.cursor;
 // The center of every new stone starts in storey 32.
 c.base=shaftTop-H;
 c.tilt=c.tilt||0;c.uid=this.piece;c.first=this.serial+1;c.theta=c.r*Math.PI/2;c.xw=c.x*S;c.zw=c.z*S;c.fall=10;c.tipping=(c.tilt||0)*Math.PI/2;
 c.roll=c.roll||0;c.rolling=c.rollTarget=c.roll*Math.PI/2;c.turn=c.theta;c.tip=c.tipping;this.previousPoses.delete(c);c.poses=[];this.pose(c)
 }
 pose(c=this.cursor){
 if(!c)return;
 let ct=Math.cos(c.theta),st=Math.sin(c.theta),cs=Math.cos(c.tipping),sn=Math.sin(c.tipping);
 let cr=Math.cos(c.rolling),sr=Math.sin(c.rolling);
 let offsets=shapes[c.shape].map(([x,z])=>[x*cs,z*cr-x*sn*sr,z*sr+x*sn*cr]);
 let min=Math.min(...offsets.map(a=>a[2]));
 c.poses=offsets.map(([x,z,l])=>({x:c.xw+S*(x*ct-z*st),y:c.base+H*(l-min),z:c.zw+S*(x*st+z*ct),a:c.theta,tip:Room.cross?c.tipping:0,roll:Room.cross?c.rolling:0}))
 }
 defending(p){
 return this.control>=0&&this.players[this.control].team===p.team
 }
 enter(p){
 if(p.dead||p.held||this.defending(p))return false;
 stopUnseal(p);stopRig(p);this.removeWard(p.id);this.releaseFang(p.id);p.fangFoot=-1;
 if(this.control>=0)this.exit(true);
 leaveWall(p);this.reignDrops=0;p.stats.caps++;p.charge=p.spin=p.rail=p.heavy=0;this.control=p.id;this.end=this.t+25;if(!this.cursor)this.next();this.event('in',p.id);return true
 }
 blockedSpawn(shape=this.piece%shapes.length){
 if(!this.highest||this.highest.level<layers)return false;
 const pts=shapes[shape];
 const mid=k=>(Math.min(...pts.map(v=>v[k]))+Math.max(...pts.map(v=>v[k])))/2;
 const x=mid(0),z=mid(1);
 // A centered odd-width shape straddles the middle grid seam. Count
 // positive-volume intersections only. Touching a side is safe.
 return this.cells.some(([i,j,l])=>l===layers-1&&pts.some(([u,v])=>Math.abs(u-x-i)<1&&Math.abs(v-z-j)<1))
 }
 loseSpawn(team){
 this.topOut=team;this.over=true;this.cursor=null;this.control=-1;
 this.event('topOut',team)
 }
 next(){
 if(this.blockedSpawn()){
 this.loseSpawn(this.lastBuilder==null?this.players[this.control].team:this.lastBuilder);return
 }
 let shape=this.piece++%shapes.length,pts=shapes[shape];
 let mid=k=>(Math.min(...pts.map(v=>v[k]))+Math.max(...pts.map(v=>v[k])))/2;
 // Even grid: center the bounding box exactly in flight, align to cells during steering.
 let c=this.cursor={x:.5-Math.ceil(mid(0)),z:.5-Math.ceil(mid(1)),r:0,shape,tilt:0,fall:10,centered:true};
 this.spawnFormation();c.xw=-mid(0)*S;c.zw=-mid(1)*S;this.pose();
 c.staged=!this.canSpawn(c)
 }
 canSpawn(c){
 if(c===this.cursor&&this.drops.length>=maxDrops)return false;
 for(const prior of this.drops){
 if(prior===c)break;
 // Leave room for a rotating cube's furthest corner. After release,
 // earlier stones accelerate away and can never be overtaken.
 if(prior.staged||!prior.fallSpeed||prior.poses.some(b=>b.y+H>shaftTop-H-3.5))return false
 }
 return true
 }
 dispatch(p){
 const c=this.cursor;
 if(!c||!c.hard||this.drops.length>=maxDrops)return;
 if(!c.poses)this.spawnFormation();
 this.serial=Math.max(this.serial,c.first+c.poses.length-1);
 this.drops.push(c);this.cursor=null;this.reignDrops++;
 if(this.control<0)return;
 if(p.bot&&(this.end-this.t<14||this.reignDrops>=maxDrops))this.exit();
 else this.next()
 }
 autoPlace(){
 let c=this.cursor,best=Infinity,at=null,ox=c.x,oz=c.z;
 for(let x=-4.5;x<=4.5;x++)for(let z=-4.5;z<=4.5;z++){
 let cost=Math.abs(x-ox)+Math.abs(z-oz);
 if(cost>=best)continue;
 c.x=x;c.z=z;
 if(this.landing().valid){at=[x,z];best=cost}
 }
 [c.x,c.z]=at||[ox,oz];c.centered=false
 }
 exit(transfer=false){
 let p=this.players[this.control];if(!p)return;
 let exit=this.outlet,launch=exit.y<0;
 Object.assign(p,{...exit,lift:-1,kx:0,kz:0,vx:0,vy:launch?14:0,vz:0,shield:1.2,lock:1.5,ground:!launch,jet:p.jet,charge:0,dash:0,wall:0,wallFace:0,braked:0,safeFall:0,guide:null,hop:null,ride:null});
 p.compact=0;p.yaw=this.exitYaw;p.pitch=launch?.24:0;
 if(launch)p.vx=6
 this.event('out',p.id);this.control=-1;
 if(this.cursor&&!transfer){
 if(this.drops.length<maxDrops&&this.landing().valid&&(!this.cursor.centered||this.cursor.hard)){
 this.cursor.hard=true;if(this.cursor.owner==null)this.cursor.owner=p.id;
 this.dispatch(p)
 }
 else this.cursor=null
 }
 }
 command(p,u){
 let c=this.cursor;if(!c)return;
 if(!c.poses)this.spawnFormation();
 if(this.control>=0&&(u.exit||this.t>=this.end)){this.exit();return}
 if(this.control===p.id&&u.spear)this.throwSpear(p,u.spear);
 if(!c.hard){
 const full=this.drops.length>=maxDrops;
 if(full&&u.drop){this.event('dropFull',p.id);u={...u,drop:false}}
 let ox=c.x,oz=c.z,or=c.r,ot=c.tilt,ol=c.roll;
 // Avoid accumulating minutes of pending turns from repeated commands.
 if(u.rot||u.tilt||u.roll)u={...u,rot:Math.abs(c.turn-c.theta)<1.58?u.rot:0,
 tilt:c.tip-c.tipping<1.58&&u.tilt,roll:c.rollTarget-c.rolling<1.58&&u.roll};
 if(u.dx||u.dz||u.rot||u.roll||u.tilt||u.drop)c.centered=false;
 if(!full&&(p.bot&&u.drop||c.fall<=dt&&c.fall>0)&&!this.landing().valid)this.autoPlace();
 if(u.dx)c.x=clamp(c.x+Math.sign(u.dx),-4.5,4.5);
 if(u.dz)c.z=clamp(c.z+Math.sign(u.dz),-4.5,4.5);
 if(u.roll)c.roll=(c.roll+1)%4;
 if(u.tilt)c.tilt=(c.tilt+1)%4;
 if(u.rot)c.r=(c.r+(u.rot>0?1:3))%4;
 let d=this.landing();
 if(d.pts.some(([i,j])=>Math.abs(i)>4.5||Math.abs(j)>4.5)){
 c.x=ox;c.z=oz;c.r=or;c.tilt=ot;c.roll=ol
 }else{
 if(u.rot)c.turn+=Math.sign(u.rot)*Math.PI/2;
 if(u.roll)c.rollTarget+=Math.PI/2;
 if(u.tilt)c.tip+=Math.PI/2
 }
 if(!full)c.fall=Math.max(0,c.fall-dt);
 if(!full&&(u.drop||c.fall<=0)){
 if(this.landing().valid){c.hard=true;c.owner=p.id}
 else if(u.drop)this.event('invalid',p.id)
 }
 }
 this.advanceStone(c)
 }
 advanceStone(c){
 if(c.staged){
 if(!this.canSpawn(c))return;
 c.staged=false
 }
 this.previousPoses.set(c,c.poses);
 const d=this.landing(c,this.levels),goal=d.y*H;
 // Smooth acceleration and braking, with a bounded speed for continuous contact.
 const approach=(from,to,max)=>Math.abs(to-from)<.0008?to:from+clamp((to-from)*.155,-max,max);
 // Ease into and out of a quarter-turn over 2.4 s. Retarget from the current pose.
 for(let [key,goal] of [['theta','turn'],['tipping','tip'],['rolling','rollTarget']]){
 let turn=key+'Motion',m=c[turn];
 if(c[key]===c[goal]&&!m)continue;
 if(!m||m.end!==c[goal]){
 let delta=c[goal]-c[key],seconds=Math.max(.35,2.4*Math.abs(delta)/(Math.PI/2));
 m=c[turn]={start:c[key],end:c[goal],age:0,ticks:Math.round(seconds/dt),v:(m&&m.speed||0)*seconds}
 }
 let t=++m.age/m.ticks,old=c[key];
 c[key]=m.start+(m.end-m.start)*t*t*(3-2*t)+m.v*t*(1-t)*(1-t);
 m.speed=(c[key]-old)/dt;
 if(m.age>=m.ticks){c[key]=m.end;delete c[turn]}
 }
 if(!c.centered||c.hard){c.xw=approach(c.xw,c.x*S,.43);c.zw=approach(c.zw,c.z*S,.43)}
 let aligned=c.rolling===c.rollTarget&&c.theta===c.turn&&c.tipping===c.tip&&c.xw===c.x*S&&c.zw===c.z*S;
 // Let long turns finish clear of the landing, then release under gravity.
 if(c.hard&&aligned&&c.base>=goal){
 let speed=c.fallSpeed||3.4;
 c.base=Math.max(goal,c.base-speed*dt-4.905*dt*dt);
 c.fallSpeed=speed+9.81*dt
 }else{
 // Steering across columns never changes altitude. Stay above the entire
 // settled field until committed and aligned, then fall to the chosen cells.
 const clearance=Math.max(this.highest?this.highest.level*H:0,
  this.tower?(this.tower.level+this.tower.cells.length)*H:0)+3.5;
 c.base=c.base<clearance?Math.min(clearance,c.base+.16):Math.max(clearance,c.base-3.4*dt)
 }
 this.pose(c);
 c.locked=d.valid&&aligned&&c.base===goal&&c.hard
 }
 settle(c=this.cursor){
 if(!c||!c.locked)return;
 let p=this.players[c.owner==null?this.control:c.owner];
 const {pts,y,valid}=this.landing(c,this.levels);
 // Another touchdown in this tick may have dissolved the supporting layer.
 // Continue falling to the new surface without teleporting the second stone.
 if(c!==this.cursor&&(!valid||y*H!==c.base)){c.locked=false;return}
 for(let pt of pts.slice().sort((a,b)=>a[2]-b[2])){
 let [i,j,l]=pt,h=y+l;this.room(i,j,h,p.team,c.r,c.shape,c.first+pts.indexOf(pt));
 for(let q of this.players)if(!q.dead&&q.id!==this.control&&Math.abs(q.x-8*i)<4&&Math.abs(q.z-8*j)<4&&q.y>h*H-1.6&&q.y<(h+1)*H-.001){
 // The final flight step already tested the player capsule. Rounded hatch
 // edges can overlap the static controller's square footprint on handoff.
 if(!Room.cross&&this.near(q).some(b=>overlap(q,b)&&q.y<b.y-.001&&q.y+(q.crouch?1.12:1.82)>b.y-b.h+.001))this.crush(q,c)
 }
 }
 p.stats.stones++;p.stats.cubes+=pts.length;this.event('build',p.id,pts,y);
 let payout=this.clearLayers(p.team,pts,y);
 if(payout){p.stats.paid+=payout;p.stats.layers+=payout/2000}else{
 p.stats.cost+=10;
 this.score[p.team]-=10;
 this.event('cost',p.id,p.team)
 }
 if(c===this.cursor)this.cursor=null;
 else this.drops.splice(this.drops.indexOf(c),1);
 this.lastBuilder=p.team;
 const next=this.drops[0]||this.cursor;
 if(this.blockedSpawn(next?next.shape:undefined)){this.loseSpawn(p.team);return}
 if(this.control>=0&&!this.cursor)this.next()
 }
 rebuild(cells){
 // A collapse can replace a gate at the very same coordinates.
 for(const p of this.players)stopUnseal(p);
 this.cores.clear();this.fangWalls.clear();this.cellById.clear();
 let fixed=this.boxes.slice(0,this.fixedCount);
 this.grid={};this.bands={};this.floors={};this.boxes=[];this.cells=[];this.levels.clear();this.gates.clear();this.highest=this.lowest=null;this.layout++;
 for(let b of fixed)this.add(b);
 for(let c of cells)this.room(...c);
 // A bomb rides its original mechanism through a layer collapse. Never
 // transfer a running fuse to a replacement at the old coordinates.
 if(this.bombs.length)this.bombs=this.bombs.filter(b=>{
 const c=cells.find(c=>c[6]===b.id);
 if(!c)return false;
 b.y=(c[2]+.5)*H;return true
 });
 this.updateFlag();this.revision++;this.syncFangs()
 }
 syncRooms(cells){
 if(this.cells.length>cells.length||this.cells.some((c,i)=>c.some((n,k)=>cells[i][k]!==n)))this.rebuild(cells);
 else for(let c of cells.slice(this.cells.length))this.room(...c)
 }
 clearLayers(team,pts,y){
 // Count actual occupied cells, not tower height. A layer clears atomically.
 let candidates=new Map(pts.map(pt=>[pt[2]+y,new Set()]));
 for(let [x,z,l] of this.cells){
 let layer=candidates.get(l);
 if(layer)layer.add(x*20+z)
 }
 let full=new Set();
 for(let [l,layer] of candidates)if(layer.size===100)full.add(l);
 if(!full.size)return;
 const removed=this.collapse(c=>full.has(c[2]));
 this.score[team]+=20*removed.length;this.event('dissolve',team,removed,20*removed.length);return 20*removed.length
 }
 collapse(remove){
 let removed=[],kept=[],columns=new Map();
 for(let cell of this.cells){
 let [i,j,l]=cell;
 if(!remove(cell)){kept.push(cell.slice());continue}
 removed.push([i,j,l]);let k=i*20+j;
 if(!columns.has(k))columns.set(k,[]);
 columns.get(k).push(l)
 }
 for(let c of kept){
 let col=columns.get(c[0]*20+c[1]);
 if(col)c[2]-=col.filter(h=>h<c[2]).length
 }
 this.rebuild(kept);
 for(let obj of [...this.players,...this.items,...this.mines,...this.sentries,...this.wards.filter(m=>!m.carried)]){
 if(obj.sticky){
 const a=obj.mount;
 if(a.lift||a.uid!=null)continue;
 const i=Math.floor((obj.x-obj.n.x*.28)/S)+.5,j=Math.floor((obj.z-obj.n.z*.28)/S)+.5;
 const col=columns.get(i*20+j),h=Math.floor((obj.y-obj.n.y*.28)/H);
 if(col&&Math.max(Math.abs(i),Math.abs(j))<5){
 if(col.includes(h))obj.life=0;
 else obj.y-=col.filter(l=>l<h).length*H
 }
 continue
 }
 let i=Math.floor(obj.x/S)+.5,j=Math.floor(obj.z/S)+.5,col=columns.get(i*20+j);
 if(!col||Math.max(Math.abs(i),Math.abs(j))>4.5)continue;
 let top=this.height(i,j)*H;
 if(obj.y>top+H*col.length+.1)continue;
 obj.y-=col.filter(h=>obj.y>=(h+1)*H-.01).length*H;
 if(obj.id!==undefined){
 obj.ride=null;obj.ground=false;
 if(this.near(obj).some(b=>overlap(obj,b)&&obj.y<b.y-.01&&obj.y+(obj.crouch?1.12:1.82)>b.y-b.h+.01))this.crush(obj)
 }else if(obj.mirror){obj.y=Math.min(obj.y,top)}
 else if(obj.owner!==undefined){if(obj.y>top+.1||!top)obj.life=0}
 else obj.down=true
 }
 this.wards=this.wards.filter(m=>m.life!==0);
 return removed
 }
 crush(p,stone=null){
 if(p.dead||p.id===this.control)return;
 let owner=stone&&this.players[stone.owner==null?this.control:stone.owner];
 let enemy=owner&&p.team!==owner.team;
 this.hurt(enemy?owner:p,p,200,false,null,true);
 if(!p.dead)return;
 if(enemy){
 owner.stats.crushes++;owner.spearCount++;
 this.event('earned',owner.id,owner.spearCount)
 }
 this.event('crush',p.id);this.crushDrip(p);this.event('bang',p.x,p.y+1,p.z)
 }
 // Emit only into the roof hatch of a nearby settled chamber. No effect
 // through the solid roof or over empty lava. The cell ID survives collapse.
 crushDrip(p){
 if(!Room.cross)return;
 const i=Math.floor(p.x/S)+.5,j=Math.floor(p.z/S)+.5;
 const cells=this.cells.filter(c=>c[0]===i&&c[1]===j);
 let cell=null,near=Infinity;
 for(const c of cells){
 const dy=(c[2]+1)*H-p.y;
 if(dy>=-1.6&&dy<=2.25&&Math.abs(dy)<near){cell=c;near=Math.abs(dy)}
 }
 if(!cell)return;
 const edge=Room.cross.A-.18;
 let x=clamp(p.x-i*S,-edge,edge),z=clamp(p.z-j*S,-edge,edge);
 // Collect along the closest inside edge of the opening, not its center.
 if(Math.abs(x)>=Math.abs(z))x=(Math.sign(x)||1)*edge;
 else z=(Math.sign(z)||1)*edge;
 this.event('crushDrip',cell[6],i*S+x,j*S+z,p.form)
 }
 spearHeight(){
 let top=this.entry.y;
 for(const c of this.airborne)for(let b of c.poses)top=Math.max(top,b.y+12);
 return Math.max(36,top+9)
 }
 throwSpear(p,point){
 if(p.id!==this.control||p.dead||p.spearCount<1||!Array.isArray(point)||point.length!==2)return;
 let [x,z]=point;
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>R||Math.abs(z)>R)return;
 p.stats.spears++;p.spearCount--;
 this.spears.push({serial:++this.roundId,owner:p.id,team:p.team,x,y:this.spearHeight(),z,wait:0});
 this.event('cast',p.id,x,z)
 }
 parrySky(s,q){
 if(!q.blade||(q.role!==0&&q.role!==3)||!(q.pitch>=Math.PI/3))return false;
 const x=Math.sin(q.yaw),z=-Math.cos(q.yaw);
 s.y=q.y+(q.crouch?1.32:2.02);s.wait=0;s.stuck=true;
 s.parried={x:x*14,y:10,z:z*14};
 this.event('deflect',q.id,[s.x,s.y,s.z],[s.x+x*5,s.y+2,s.z+z*5]);
 return true
 }
 rebound(s){
 const v=s.parried;
 v.y-=dt*32;s.wait-=dt;
 const length=Math.hypot(v.x,v.y,v.z);
 const dir={x:v.x/length,y:v.y/length,z:v.z/length};
 if(s.wait<-.93||this.blockRay(s,dir,length*dt)<length*dt){s.wait=-4;return}
 s.x+=v.x*dt;s.y+=v.y*dt;s.z+=v.z*dt
 }
 stepSpear(s){
 if(s.stuck){s.wait-=dt;return}
 // Sweep the tip down to the first solid. A roof, moving panel or sealed hatch
 // can save the target even when it moved into place after release.
 const stride=96*dt,down={x:0,y:-1,z:0};
 let distance=this.blockRay(s,down,stride),target=null;
 for(let q of this.players){
 if(q.dead||q.id===this.control||q.team===s.team||dist(s,q)>.91)continue;
 let top=q.y+(q.crouch?1.12:1.82),d=Math.max(0,s.y-top);
 if(s.y>=q.y&&d<distance){target=q;distance=d}
 }
 const field=this.wardHit(s,down,distance,s.team);
 if(field){
 this.soak(field,200,12);s.wait=-4;
 this.event('bang',...field.point,'spear',s.serial,false);return
 }
 s.y-=distance;
 if(s.y<lavaY){s.wait=-4;return}
 if(distance>=stride||target&&this.parrySky(s,target))return;
 s.stuck=true;this.event('bang',s.x,s.y,s.z,'spear',s.serial,!target);
 if(target){
 this.hurt(this.players[s.owner],target,200);
 if(target.dead){s.victim=target.id;this.event('impale',target.id,s.owner,s.serial)}
 }
 }
 ride(p,u){
 let r=p.ride,c=r&&this.stone(r.uid);
 if(!c||!c.poses[r.n]){p.ride=null;return}
 let f=frameOf(c.poses[r.n]),offset=globalVector(f,r.x,r.y,r.z);
 p.x=f.x+offset.x;p.z=f.z+offset.z;p.y=f.y+offset.y-(r.radius||radius);
 if(u.jump||u.launch)p.ride=null
 }
 flightContact(p,start,predict){
 if(!start)return;
 const radius=p.compact?.16:.36,h=p.compact?.88:p.crouch?1.12:1.82;
 let nearby=[],travel=Math.hypot(p.x-start.x,p.y-start.y,p.z-start.z),span=0;
 for(const c of this.airborne){
 const old=predict?null:this.previousPoses.get(c);
 for(let n=0;n<c.poses.length;n++){
 let b=c.poses[n],a=old&&old[n]||b;
 if(Math.max(Math.abs(p.x-b.x),Math.abs(p.y+1-b.y-4),Math.abs(p.z-b.z))>9+travel)continue;
 nearby.push({a,b,n,c});
 span=Math.max(span,Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)+7*(Math.abs(b.a-a.a)+Math.abs(b.tip-a.tip)+Math.abs(b.roll-a.roll)))
 }}
 p.ride=null;
 if(!nearby.length)return;
 // Bound relative motion to less than half the radius, even during a long free fall.
 let steps=Math.max(1,Math.ceil((travel+span)/.15)),on=null;
 let dx=(p.x-start.x)/steps,dy=(p.y-start.y)/steps,dz=(p.z-start.z)/steps;
 p.x=start.x;p.y=start.y;p.z=start.z;
 for(let i=1;i<=steps;i++){
 let frames=nearby.map(({a,b},n)=>{
 let pose=b;
 if(i<steps&&a!==b){
 pose={};for(let k of ['x','y','z','a','tip','roll'])pose[k]=a[k]+(b[k]-a[k])*i/steps
 }
 let f=frameOf(pose);f.n=n;return f
 });
 p.x+=dx;p.y+=dy;p.z+=dz;on=null;
 let touched=false;
 for(let pass=0;pass<12;pass++){
 let v=deepestContact(p,h,frames);
 if(!v)break;
 touched=true;
 p.x+=v.x*v.depth;p.y+=v.y*v.depth;p.z+=v.z*v.depth;
 projectVelocity(p,v);
 if(v.y>.64)on=v.n;
 // A floor or fixed wall can constrain the other side of a moving contact.
 // Reproject on it before deciding that a real pinch has occurred.
 for(let b of this.near(p)){
 if(!overlap(p,b,radius-.00001)||p.y>=b.y-.00001||p.y+h<=b.y-b.h+.00001)continue;
 let px=b.w*.5+radius-Math.abs(p.x-b.x),pz=b.d*.5+radius-Math.abs(p.z-b.z);
 let up=b.y-p.y,down=p.y+h-b.y+b.h,pen=Math.min(px,pz,up,down);
 if(pen===up){p.y=b.y;p.vy=Math.max(0,p.vy)}
 else if(pen===down){p.y=b.y-b.h-h;p.vy=Math.min(0,p.vy)}
 else if(pen===px){p.x+=Math.sign(p.x-b.x||1)*px;p.vx=p.kx=0}
 else{p.z+=Math.sign(p.z-b.z||1)*pz;p.vz=p.kz=0}
 }
 }
 if(touched&&!predict){
 let pinch=deepestContact(p,h,frames);
 if(pinch&&pinch.depth>.025){
 const {a,b,c}=nearby[pinch.n];
 const lower=pinch.y<-.4&&a.y>b.y;
 this.crush(p,lower?c:null);return
 }
 }
 }
 if(on!==null){
 const {b,c,n}=nearby[on],f=frameOf(b);
 p.ground=true;p.lift=-1;
 p.ride={uid:c.uid,n,radius,...local(f,p.x-f.x,p.y+radius-f.y,p.z-f.z)}
 }
 }

 blockRay(o,v,len,ignoreField=false,hit=null){
 let end=ignoreField?len:this.fieldRay(o,v,len),token=++World.token,previous;
 // Sample grid buckets along the segment, testing each solid only once.
 for(let i=0;i<=end+1.25;i+=1.25){
 let list=this.bands[Math.floor((o.x+v.x*i)/8)*32+Math.floor((o.z+v.z*i)/8)+Math.floor((o.y+v.y*i)/H)*1024];
 if(list===previous)continue;previous=list;
 if(list)for(let b of list)if(b.hit!==token){b.hit=token;end=ray(o,v,b,end,hit)}
 }for(let b of this.lifts)end=ray(o,v,b,end,hit);
 for(const stone of this.airborne)for(const b of stone.poses){
 if(Math.max(o.y,o.y+v.y*end)<b.y-3||Math.min(o.y,o.y+v.y*end)>b.y+11)continue;
 let f=frameOf(b),from=local(f,o.x-f.x,o.y-f.y,o.z-f.z),dir=local(f,v.x,v.y,v.z);
 from.y+=4;
 for(let a of movingBoxes)end=ray(from,dir,a,end,hit,stone,b)
 }
 return end
 }
 galleryStep(p,b,ht,list){
 if(!Room.cross||!p.ground||p.vy>0||b.k!=='floor'||Math.abs(b.y-p.y-Room.cross.T)>.001)return false;
 for(let axis of ['x','z']){
 let a=p[axis],side=p[axis==='x'?'z':'x'];
 if(Math.abs(Math.abs(a)-R)>.37)continue;
 let mid=Math.floor(side/S)*S+4;
 if(Math.abs(side-mid)>Room.cross.A-radius)continue;
 let edge=Math.sign(a)*R,cy=p.y+H/2;
 let gate=this.gates.get((axis==='x'?[edge,cy,mid]:[mid,cy,edge]).join(','));
 if(!gate||!gate.gallery||!gate.lower)continue;
 if(list.some(o=>o.y>b.y+.001&&o.y-o.h<b.y+ht-.001&&overlap(p,o,.35999)))continue;
 p.y=b.y;return true
 }
 return false
 }
 // A steep launch aimed near an open ceiling aligns the ascent with its center.
 // Never bypass hull collision. Stop guiding as soon as the feet clear the rim.
 guideJump(p,plan){
 if(!Room.cross)return null;
 // For side windows, bend the initial arc through the center of the open
 // aperture when the reticle is close. Preserve charge and horizontal speed.
 const dir=aim(p.yaw,p.pitch),eye={x:p.x,y:p.y+1.58,z:p.z};
 if(Math.abs(p.pitch)<.94){
 let best=Infinity,at;
 for(let g of this.gates.values()){
 if(g.axis===1||g.sealed)continue;
 let [x,y,z]=g.pt,axis=g.axis===0?'x':'z',v=dir[axis];
 if(Math.abs(v)<.45)continue;
 let t=(g.pt[g.axis]-p[axis])/v;
 if(t<1.3||t>Math.min(plan.range,22)||t>=best)continue;
 let miss=Math.hypot(x-p.x-t*dir.x,y-eye.y-t*dir.y,z-p.z-t*dir.z);
 if(miss>1.82||this.blockRay(eye,unit(eye,{x,y,z}),Math.max(0,t-1.6))<t-1.61)continue;
 at={x,y,z};best=t
 }
 if(at){
 let t=best/(plan.range*flightProgress(1/plan.ticks)/dt);plan.clearance=0;
 plan.vx=(at.x-p.x)/t;plan.vz=(at.z-p.z)/t;
 plan.vy=(at.y-.48-p.y)/t;
 return null
 }
 }
 if(p.pitch<.65||plan.vy<=0)return null;
 let v=aim(p.yaw,p.pitch),best=2.65,target=null;
 const check=(x,y,z,uid,n)=>{
 let gap=y-p.y;
 if(gap<2.1||gap>8.6||plan.range*v.y<gap+.45)return;
 let t=(gap-1.55)/v.y;
 let miss=Math.hypot(p.x+v.x*t-x,p.z+v.z*t-z);
 if(miss>=best||Math.max(Math.abs(x-p.x),Math.abs(z-p.z))>3.7)return;
 best=miss;target={x,y,z,uid,n,exitX:Math.sin(p.yaw),exitZ:-Math.cos(p.yaw)}
 };
 const x=(Math.floor(p.x/S)+.5)*S,z=(Math.floor(p.z/S)+.5)*S,y=(Math.floor(p.y/H)+1)*H;
 let g=this.gates.get([x,y,z].join(','));
 if(g&&!g.sealed)check(x,y,z);
 for(const c of this.airborne)c.poses.forEach((b,n)=>{
 if(Math.abs(Math.sin(b.tip))+Math.abs(Math.sin(b.roll))<.035)check(b.x,b.y+H,b.z,c.uid,n)
 });
 return target
 }
 alignJump(p){
 let g=p.guide;
 if(!g)return;
 const carrier=g.uid!==undefined&&this.stone(g.uid);
 if(carrier){
 const b=carrier.poses[g.n];g.x=b.x;g.y=b.y+H;g.z=b.z
 }
 let rise=g.y-p.y;
 if(rise<-.43&&p.vy>0){
 // Carry the player beyond the opening, onto a roof lip. In a stacked
 // shaft the next open hatch takes over instead.
 let next=this.gates.get([g.x,g.y+H,g.z].join(','));
 if(next&&!next.sealed&&p.vy*p.dash*dt>H+.6){g.y+=H;return}
 p.vx=2.55*g.exitX;p.vz=2.55*g.exitZ;p.guide=null;return
 }
 if(p.vy<=0||p.ground||Math.hypot(g.x-p.x,g.z-p.z)>5.6){
 p.guide=null;return
 }
 let t=Math.max(.045,(rise-1.25)/Math.max(1,p.vy));
 p.vx=clamp((g.x-p.x)/t,-19,19);
 p.vz=clamp((g.z-p.z)/t,-19,19)
 }
 // Shared launch routes, generated lazily per storey. Check the same discrete
 // parabola and player height used by movement. Dynamic hazards stay live.
 jumpNet(y){
 if(this.jumpRevision!==this.revision){this.jumpRevision=this.revision;this.jumpMaps=new Map()}
 if(this.jumpMaps.has(y))return this.jumpMaps.get(y);
 let nodes=[];
 const add=(x,z)=>{
 let q={x,y,z},list=this.around(q);
 if(!list.some(b=>!b.off&&Math.abs(b.y-y)<.01&&overlap(q,b,0)&&['roof','ring'].includes(b.k)))return;
 if(list.some(b=>b.y>y+.001&&b.y-b.h<y+1.83&&overlap(q,b,.59)))return;
 nodes.push({...q,links:[]})
 };
 for(let s of [-1,1])for(let a=-40;a<=40;a+=4){
 add(a,42.4*s);add(42.4*s,a)
 }
 for(let [i,j,l] of this.cells)if((l+1)*H===y)for(let k of [-1,1])add(i*S+k*2.35,j*S+2.35);
 this.jumpMaps.set(y,nodes);
 return nodes
 }
 clearArc(a,b){
 let length=dist(a,b),ticks=Math.round(84*Math.sqrt(length/maxRange)),t=ticks*dt;
 for(let j=1;j<=ticks;j+=3){
 let u=flightProgress(j/ticks),y=a.y+.78*length/maxRange*skim(j/ticks),pt={x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};
 for(let block of this.around(pt,y)){
 if(block.y>y+.04&&block.y-block.h<y+1.88&&overlap(pt,block,.45))return false
 }
 }
 return true
 }
 shortcut(p,dest,y){
 let nodes=this.jumpNet(y),pos=null,min=3.6;
 for(let q of nodes){let d=dist(q,p);if(d<min){pos=q;min=d}}
 if(!pos)return;
 if(!pos.ready){
 pos.ready=true;
 for(let q of nodes){
 let length=dist(pos,q);
 if(length>=9&&length<=20.5&&this.clearArc(pos,q))pos.links.push(q)
 }}
 let best=7,at=null;
 for(let q of pos.links){
 let gain=dist(p,dest)-dist(q,dest);
 if(gain>best&&dist(p,q)<maxRange*(p.jet/huntTicks)-.45&&this.clearArc(p,q)){
 at=q;best=gain
 }}
 if(at)p.hop={x:at.x,z:at.z,y,rev:this.revision}
 }
 // Local subdivisions for busy bands. Keep the original ordered collider
 // references so opening a seal takes effect immediately. Fast sweeps still
 // use the complete band. Dynamic doors and lifts are handled afterwards.
 movementBand(p){
 const band=this.around(p);
 if(band.length<35||Math.abs(p.vx)>26||Math.abs(p.vz)>26||Math.abs(p.vy)>55)return band;
 const x=Math.floor(p.x/2),z=Math.floor(p.z/2),y=Math.floor(p.y/2);
 const key=(x&3)+4*(z&3)+16*(y&3);
 if(!band.subsets||band.size!==band.length){band.subsets=[];band.size=band.length}
 if(band.subsets[key])return band.subsets[key];
 const subset=[];
 for(const b of band){
 if(b.y<y*2-1.25||b.y-b.h>y*2+5.25)continue;
 if(Math.abs(b.x-x*2-1)>2.25+b.w*.5||Math.abs(b.z-z*2-1)>2.25+b.d*.5)continue;
 subset.push(b)
 }
 return band.subsets[key]=subset
 }
 // Check actual support at the feet. Ignore floor lips, doors, the force
 // field and rotating hulls. A vanished layer or open hatch ends contact.
 wallSupport(p,face){
 if(p.y<lavaY||p.y>=shaftTop+2*H)return false;
 const alongX=Math.abs(face)===2,n=Math.sign(face);
 const normal=alongX?p.z:p.x,along=alongX?p.x:p.z;
 const near=distance=>Math.abs(distance)<.026;
 if(!alongX&&near(normal+n*44.58)&&Math.abs(along)<=44.6)return true;
 if(alongX&&near(normal+n*44.6)&&Math.abs(along)>9.15)return true;
 const y=p.y+.42;
 for(let b of this.around(p)){
 if(b.off||y<b.y-b.h||y>b.y)continue;
 if(b.k!=='wall'&&b.k!=='buttress'&&b.k!=='bastion'&&b.k!=='altar'&&b.k!=='seal')continue;
 const width=alongX?b.w:b.d;
 if(Math.abs(along-(alongX?b.x:b.z))>width*.5+.003)continue;
 const depth=alongX?b.d:b.w;
 if(b.k==='seal'&&(b.h<1||depth>1))continue;
 if(near(normal-(alongX?b.z:b.x)-n*(depth*.5+.16)))return true
 }
 return false
 }
 catchWall(p){
 if(!p.dash||!p.compact||p.guide||Math.abs(p.vy)>9)return;
 // Require real speed along the face. Head-on collisions still slide.
 for(const face of [-1,1,-2,2]){
 const alongX=Math.abs(face)===2,n=Math.sign(face);
 const tangent=alongX?p.vx-p.kx:p.vz-p.kz;
 if(Math.abs(tangent)<6.5||n*(alongX?p.vz:p.vx)>.45||!this.wallSupport(p,face))continue;
 p.wallFace=face;p.wall=wallLimit(p);p.dash=0;p.skim=0;
 if(alongX)p.vz=p.kz=0;else p.vx=p.kx=0;
 p.vy=clamp(p.vy,.95,2.4);
 return
 }
 }
 bindFangWall(b,cell,part){
 if(b.k!=='wall'&&b.k!=='seal')return;
 b.fangKey=cell+'/'+part;this.fangWalls.set(b.fangKey,b)
 }
 // One physical Fang per owner. The visual pose and foothold share its
 // exact exposed segment; the tip sits .22 m into the struck wall.
 lodgeFang(p,at,v,hit){
 const b=hit.b,n=hit.normal;
 if(p.dead||p.id===this.control||p.role===1||p.role===2||p.cut!==1||
    !p.strike||hit.stone||!b?.fangKey||b.off||!n||n.y||
    -(v.x*n.x+v.z*n.z)<.45||this.fangs.some(f=>f.owner===p.id))return false;
 const a={x:at.x-v.x*1.45,y:at.y-v.y*1.45,z:at.z-v.z*1.45};
 const tip={x:at.x+v.x*.22,y:at.y+v.y*.22,z:at.z+v.z*.22};
 this.fangs.push({owner:p.id,key:b.fangKey,top:b.y,a,b:tip});
 stopBlade(p);p.brace=0;
 this.event('fangLodge',p.id,[at.x,at.y,at.z]);return true
 }
 clearFangFeet(owner){
 for(const p of this.players)if(p.fangFoot===owner){p.fangFoot=-1;p.ground=false}
 }
 releaseFang(owner,predict=false){
 const index=this.fangs.findIndex(f=>f.owner===owner);
 if(index<0)return false;
 const [f]=this.fangs.splice(index,1);
 this.clearFangFeet(owner);
 if(!predict)this.event('fangRelease',owner,[f.a.x,f.a.y,f.a.z]);
 return true
 }
 syncFangs(){
 if(!this.fangs.length)return;
 for(const f of this.fangs.slice()){
 const wall=this.fangWalls.get(f.key);
 if(!wall||wall.off){this.releaseFang(f.owner);continue}
 const dy=wall.y-f.top;
 if(dy){f.a.y+=dy;f.b.y+=dy;f.top=wall.y;this.clearFangFeet(f.owner)}
 }
 }
 // Descending feet can land on the exposed blade, never collide with its
 // sides. Sample the swept movement as well as standing contact.
 fangLanding(p,prev,endY,footX,footZ,vertical,oldFoot,predict){
 if(vertical>0||p.dead||!this.fangs.length)return;
 let best=null,top=p.ground?p.y+.01:p.y-.02;
 const airborne=!p.ground&&oldFoot<0;
 for(const f of this.fangs){
 const wall=this.fangWalls.get(f.key);if(!wall||wall.off)continue;
 const {a,b}=f,dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;
 if(d<.05||Math.abs(footX-a.x)>3||Math.abs(footZ-a.z)>3||Math.abs(prev-a.y)>3)continue;
 // Only the blade outside the wall, excluding the embedded tip.
 // Prefer end-of-tick feet; swept samples catch a fast Huntjump.
 const steps=airborne?Math.max(1,Math.ceil(Math.hypot(p.x-footX,p.z-footZ)/.12)):1;
 for(let j=steps;j>=(airborne?0:1);j--){
 const t=j/steps,x=footX+(p.x-footX)*t,z=footZ+(p.z-footZ)*t;
 const u=clamp(((x-a.x)*dx+(z-a.z)*dz)/d,0,.78);
 if(Math.hypot(x-a.x-u*dx,z-a.z-u*dz)>.285)continue;
 const y=a.y+(b.y-a.y)*u+.085;
 if(y<=top||prev<y-.065||endY>y+.001)continue;
 const at={x,y,z};
 if(this.around(at).some(w=>w.y>y+.01&&w.y-w.h<y+(p.crouch?1.12:1.82)-.01&&overlap(at,w,.359)))continue;
 best={f,x,y,z};top=y;break
 }
 }
 if(!best)return;
 const {f,x,y,z}=best;
 p.x=x;p.y=y;p.z=z;p.vy=0;p.ground=true;p.lift=-1;p.ride=null;p.fangFoot=f.owner;
 if(oldFoot!==f.owner){
 p.jet=huntTicks;
 if(p.dash){p.vx=p.vz=p.kx=p.kz=0}
 if(!predict)this.event('fangLand',p.id,f.owner)
 }
 }
 move(p,u,predict=false){
 if(p.strike&&p.role!==1&&!p.dead)p.previousGrip={x:p.x,y:p.y,z:p.z};
 else p.previousGrip=null;
 const oldFoot=p.fangFoot??-1;p.fangFoot=-1;
 let start=(this.cursor||this.drops.length||this.tower)&&{x:p.x,y:p.y,z:p.z};
 this.ride(p,u);
 let yaw=p.yaw=u.yaw,pitch=p.pitch=u.pitch;
 let x=u.x||0,z=u.z||0,len=Math.max(1,Math.hypot(x,z)),c=Math.cos(yaw),s=Math.sin(yaw);
 const carried=p.lift;
 if(carried>=0){
 let b=this.lifts[carried];p.y=b.y;if(b.k==='flag'){p.x+=b.dx;p.z+=b.dz}
 }
 // Input controls locomotion independently of kick. Recombine before all
 // sweeps, so wall sliding, rotating hulls and ledges see the full velocity.
 p.vx-=p.kx;p.vz-=p.kz;
 let drag=Math.exp(-dt*(p.ground&&!p.slide?12:7.5));
 p.kx*=drag;p.kz*=drag;
 if(Math.abs(p.kx)<.006)p.kx=0;
 if(Math.abs(p.kz)<.006)p.kz=0;
 p.slide=Math.max(0,p.slide-dt);
 if(u.crouch&&!p.crouch&&p.ground&&Math.hypot(p.vx,p.vz)>7.8){p.slide=.53;p.vx*=1.35;p.vz*=1.35}
 p.crouch=!!u.crouch||p.slide>0;
 let speed=(p.crouch?3.3:u.ads?4.1:u.run?9.8:6.7)*(p.boost?1.26:1),a=1-Math.exp(-dt*(p.slide?1.25:p.ground?17:5));
 let ix=(x*c+z*s)/len,iz=(x*s-z*c)/len;
 if(p.blade)speed*=p.role===1?(p.strike?.56:p.draw?.66:.84):
 p.strike?.36:p.brace>0?.46:p.draw?.84-.42*easeBlade(p.draw/fangTicks):.84;
 if(p.wall){
 const alongX=Math.abs(p.wallFace)===2,n=Math.sign(p.wallFace);
 const tap=u.jump||u.launch&&p.charge<=tapTicks;
 if(p.ground||p.dead||p.crouch||!this.wallSupport(p,p.wallFace))leaveWall(p);
 else if(tap){
 // A short Space release kicks clear even on an empty jet.
 if(alongX)p.vz=n*10;else p.vx=n*10;
 p.vy=8.6;leaveWall(p);
 if(!predict){p.stats.wallKicks++;this.event('wallKick',p.id)}
 }else if(!u.run||--p.wall<=0)leaveWall(p)
 }
 if(p.wall){
 // Keep the incoming tangent while allowing independent look and fire.
 // Braking can end the run. Recoil and other forces still go through the sweep.
 const alongX=Math.abs(p.wallFace)===2,key=alongX?'vx':'vz';
 const input=alongX?ix:iz;
 const decel=input*p[key]<-2?19:1.55;
 p[key]-=Math.sign(p[key])*decel*dt
 }else if(p.ground){p.vx+=(ix*speed-p.vx)*a;p.vz+=(iz*speed-p.vz)*a}
 else{
 // Preserve aerial momentum. Limit steering by acceleration, independent of frame rate.
 let dx=ix*speed-p.vx,dz=iz*speed-p.vz;
 let rate=p.dash?0:(x||z)?12:2,steer=Math.min(1,rate*dt/(Math.hypot(dx,dz)||1));
 p.vx+=dx*steer;p.vz+=dz*steer;
 if(p.dash){p.vx+=ix*dt*4;p.vz+=iz*dt*4;p.dash--;
 if(p.dash&&p.flight){
 let n=p.flight,i=n-p.dash;
 if((i+1)/n>.8){
 const f=(flightProgress((i+1)/n)-flightProgress(i/n))/(flightProgress(i/n)-flightProgress((i-1)/n));
 p.vx*=f;p.vy*=f;p.vz*=f
 }
 }}
 }
 // Space starts a wind-up. Only the server's elapsed ticks determine the distance.
 if(u.wind)p.charge=Math.min(chargeTicks,p.charge+1);
 else if(!u.launch)p.charge=0;
 let tap=u.jump||(u.launch&&p.charge<=tapTicks);
 if((tap||u.wind&&p.charge===1)&&!p.ground&&!p.braked&&p.vy<-5){
 let window=Math.max(1.25,-p.vy*.14+.22);
 if(this.blockRay(p,{x:0,y:-1,z:0},window)<window){
 p.braked=p.safeFall=1;p.vy=4.8;tap=false;
 if(!predict)this.event('brake',p.id)
 }
 }
 if(u.launch&&p.charge>tapTicks){
 let plan=launchPlan(p);
 if(plan.power>0){
 leaveWall(p);p.compact=1;p.guide=this.guideJump(p,plan);p.vx=plan.vx;p.vy=plan.vy;p.vz=plan.vz;p.dash=p.flight=plan.ticks;p.skim=plan.clearance;
 p.jet=Math.max(0,p.jet-Math.round(plan.power*huntTicks));p.safeFall=1;
 p.ground=false;p.lift=-1;p.ride=null;p.slide=0;
 if(!predict){p.stats.jumps++;this.event('launch',p.id,plan.power)}
 }else tap=true
 }
 if(tap&&p.ground){
 p.vy=9.6;p.ground=false;p.lift=-1;p.slide=0;p.ride=null
 }
 if(u.launch)p.charge=0;
 this.alignJump(p);
 p.vx+=p.kx;p.vz+=p.kz;
 // Apply follow-through before the ordinary swept floor and wall checks.
 let pull=0,pullHeading=yaw,bladeLift=0;
 if(p.strike&&!p.dead&&p.role===1){
 let progress=(p.strike-1)/(bladeDuration(p.cut,p.role)-1);
 let lunge=clamp((progress-.22)/.43,0,1);
 pull=Math.sin(Math.PI*lunge)*(p.cut===2?4.7:3.75+p.draw*.12)
 }else if(p.strike&&!p.dead&&!p.wall&&!p.dash){
 // Commit to release direction even when the player turns to track a hit.
 // This is swept displacement, never extra jet energy or fall immunity.
 pullHeading=p.strikeYaw;
 if(fullSweep(p)){
 pull=6*easeBlade((p.strike-8)/9)*easeBlade((26-p.strike)/9)
 }else{
 const force=fangMotion(p).stride/dt;
 pull=force*Math.cos(p.strikePitch);bladeLift=force*Math.sin(p.strikePitch)
 }
 }
 let list=this.movementBand(p);
 const footX=p.x,footZ=p.z;
 const side=p.z<0?1:0,gate=this.doors[side];
 if(Math.abs(p.x)<11&&Math.abs(p.z)>43&&p.y>=this.baseY-2.5&&p.y<=this.baseY+7){
 list=list.concat(gate.walls);
 if(side!==p.team)list.push(gate.field)
 }
 const rad=p.compact?.16:.36,ht=p.compact?.88:p.crouch?1.12:1.82;
 for(let axis of ['x','z']){
 let v='v'+axis,step=(p[v]+(axis==='x'?Math.sin(pullHeading):-Math.cos(pullHeading))*pull)*dt;
 p[axis]+=step;
 for(let b of list)if(p.y<b.y-.001&&p.y+ht>b.y-b.h+.001&&overlap(p,b,rad-.00001)){
 if(this.galleryStep(p,b,ht,list))continue;
 let d=(axis==='x'?b.w:b.d)/2+rad;
 // Slide along the face already touching the player, even at a shared corner.
 let other=axis==='x'?'z':'x',cross=(axis==='x'?b.d:b.w)/2+rad;
 if(d-Math.abs(p[axis]-b[axis])>cross-Math.abs(p[other]-b[other])+.00001&&
 Math.abs(p[axis]-step-b[axis])<d-.00001)continue;
 // A fast thrust can reach past the midpoint of a thin panel in one tick.
 const before=p[axis]-step-b[axis];
 const side=Math.abs(before)>=d-.00001?before:p[axis]-b[axis];
 p[axis]=b[axis]+(side>=0?d:-d);p[v]=p["k"+axis]=0
 }}
 // A planted field blocks both teams. Sweep the side in the previous
 // frame to keep fast Huntjumps from tunnelling through the thin screen.
 for(const m of this.wards){
 if(m.carried||p.y>=m.y+aegis.height||p.y+ht<=m.y)continue;
 const s=Math.sin(m.yaw),c=Math.cos(m.yaw);
 const prev=(footX-m.x)*s-(footZ-m.z)*c,now=(p.x-m.x)*s-(p.z-m.z)*c;
 const side=prev<0?-1:1;
 const depth=wardDepth(s,c);
 if(now*side>=depth||Math.abs((p.x-m.x)*c+(p.z-m.z)*s)>aegis.width*.5+rad)continue;
 p.x+=s*(side*depth-now);p.z-=c*(side*depth-now);
 if(list.some(b=>p.y<b.y-.001&&p.y+ht>b.y-b.h+.001&&overlap(p,b,rad-.00001))){p.x=footX;p.z=footZ}
 }
 p.x=clamp(p.x,-44.58,44.58);p.z=clamp(p.z,-54.6,54.6);
 if(Math.abs(p.z)>44.6&&Math.abs(p.x)>9.15){
 if(Math.abs(p.z-p.vz*dt)<=44.601||Math.abs(p.x)-9.15>Math.abs(p.z)-44.6){p.z=Math.sign(p.z)*44.6;p.vz=p.kz=0}else{p.x=Math.sign(p.x)*9.15;p.vx=p.kx=0}}
 // No riding an enemy rescue lift into a spawn bay, or bypassing the
 // gate by diving down the shaft when the deck changes level.
 if(p.team!==side&&Math.abs(p.z)>45.4&&p.y>=this.baseY-.18&&p.y<this.baseY+6.6){
 p.z=sign(side)*44.72;p.vz=p.kz=0
 }
 // A fast lift is solid under passengers, with no side walls across the landings.
 let prev=p.y;
 if(p.wall)p.vy-=2.2*dt;
 else if(!p.dash)p.vy-=24*dt;
 else if(p.skim&&p.flight){
 let i=p.flight-p.dash;p.y+=p.skim*(skim((i+1)/p.flight)-skim(i/p.flight))
 }
 let vertical=p.vy+bladeLift,impact=-p.vy;p.y+=vertical*dt;p.ground=false;p.lift=-1;
 const endY=p.y;
 for(let b of list){
 if(b.k==='field'||!overlap(p,b,b.interior?rad-.00001:.27))continue;
 if(vertical<=0&&prev>=b.y-.001&&p.y<=b.y+.000001){
 p.y=b.y;p.vy=0;p.ground=true
 }else if(vertical>0&&prev+ht<=b.y-b.h+.01&&p.y+ht>b.y-b.h){p.y=b.y-b.h-ht;p.vy=Math.min(p.vy,0)}
 }
 // Huntjump shrinks the collision hull for hatches, never for the vault.
 const fullHeight=p.crouch?1.12:1.82;
 if(p.y+fullHeight>vaultLimit){
 p.y=vaultLimit-fullHeight;p.vy=Math.min(0,p.vy);p.dash=0;p.guide=null
 }
 // Sweep feet against the moving top in its own frame. An express deck
 // can overtake even a rising jumper. Riders already received this tick's
 // deck displacement before takeoff, so never count it twice.
 for(let i=0;i<this.lifts.length;i++){
 const b=this.lifts[i];
 if((b.k==='return'&&b.y===this.baseY)||p.y>b.y+.000001)continue;
 const old=prev-b.y+(i===carried?0:b.dy),end=endY-b.y;
 if(old<-.006||end>.000001||end>old+.000001)continue;
 // Standing contact uses the end of the step so walking off releases
 // the deck immediately. An airborne contact uses the crossing instant.
 const f=i===carried?1:clamp(old/(old-end||1),0,1);
 const x=footX+(p.x-footX)*f+(i===carried?0:(b.dx||0)*(1-f));
 const z=footZ+(p.z-footZ)*f+(i===carried?0:(b.dz||0)*(1-f));
 if(Math.abs(x-b.x)>=b.w/2+.27||Math.abs(z-b.z)>=b.d/2+.27)continue;
 p.y=b.y;p.vy=0;p.ground=true;p.lift=i
 }
 this.fangLanding(p,prev,endY,footX,footZ,vertical,oldFoot,predict);
 this.flightContact(p,start,predict);
 if(p.ground){
 if(p.ride||p.lift>=0)p.fangFoot=-1;
 if(!predict&&!p.safeFall&&impact>22&&!(p.ground&&Math.abs(p.z)>=45&&Math.abs(p.x)<9.5&&(p.y===rimY||p.lift>this.flagLift))){
 this.hurt(p,p,Math.ceil((impact-22)*6),false,null,false,null,true);this.event('impact',p.id)
 }
 leaveWall(p);p.compact=0;p.guide=null;p.dash=p.safeFall=p.braked=0
 }else if(p.wall){
 const tangent=Math.abs(p.wallFace)===2?p.vx:p.vz;
 if(Math.abs(tangent)<5||!this.wallSupport(p,p.wallFace))leaveWall(p)
 }else if(p.dash&&u.run&&!p.crouch&&!p.dead){
 this.catchWall(p);
 if(p.wall&&!predict)p.stats.wallRuns++
 }
 p.step+=Math.hypot(p.vx,p.vz)*dt;
 p.air=p.ground?0:p.air+dt
 }
 hurt(p,q,d,head=false,push=null,crushing=false,impact=null,fall=false,shot=impact&&impact[0]>=0,automated=false){
 // Unlike spawn protection, the victor's grace survives firing and self damage.
 if(this.verdict?.winner===q.id&&this.t<this.verdict.rite?.guardUntil)return;
 if(q.dead||q.id===this.control||!crushing&&q.shield>0&&p!==q)return;
 // Give a Trapper credit when the tether pulls an opponent into the lava
 // or a fatal fall. Other self-inflicted damage stays self-inflicted.
 if(p===q&&fall){
 head=false;
 if(this.t-q.pulledAt<1.6&&this.players[q.pulledBy]&&q.team!==this.players[q.pulledBy].team)p=this.players[q.pulledBy]
 }
 if(!crushing&&q.guard&&p!==q)d=Math.round(.6*d);const actual=Math.min(q.hp,d);
 // A direct weapon hit cooks off the loaded round, even if the hit is
 // itself fatal. Clear the charge first so its own blast cannot recurse.
 const interrupted=shot&&actual>0&&p.team!==q.team&&q.heavy>0?q.heavy:0;
 if(interrupted){q.heavy=0;q.mag=Math.max(0,q.mag-warhead.ammo)}
 const direct=actual>0&&!automated&&!crushing&&!fall&&p.team!==q.team&&
  (shot||impact?.[0]===-2||impact?.[0]===-3);
 if(direct)this.court.contest(this,p,q);
 q.stats.taken+=actual;
 if(p.team!==q.team){p.stats.damage+=actual;if(head)p.stats.heads++;if(!q.wounds)q.wounds={};q.wounds[p.id]=this.t}
 q.hp=Math.max(0,q.hp-d);q.hurt=4;
 if(p!==q)this.event('hit',p.id,q.id,d,head,push);
 if(!q.hp){
 q.stats.streak=0;
 for(let [key,t] of Object.entries(q.wounds||{}))if(+key!==p.id&&this.t-t<=8)this.players[key].stats.assists++;
 q.wounds=null;q.deaths++;q.dead=respawnTime;leaveWall(q);q.rail=q.heavy=0;this.disarm(q.id);
 // Remove every incoming and outgoing line immediately, even for lethal
 // hook impacts or kills after this tick's cable update. No respawn links.
 if(this.hooks.length)this.hooks=this.hooks.filter(h=>{
 if(h.owner!==q.id&&h.target!==q.id)return true;
 if(h.reel&&h.owner!==q.id)this.players[h.owner].releaseReel=true;
 return false
 });
 const loot=p.team!==q.team&&!p.dead?Math.max(0,Math.min(q.mag+q.res,90-p.mag-p.res)):0;
 if(loot){
 const reserve=Math.min(q.res,loot);
 q.res-=reserve;q.mag-=loot-reserve;p.res+=loot
 }
 if(p.team!==q.team){p.stats.best=Math.max(p.stats.best,++p.stats.streak);p.kills++;p.jet=huntTicks;this.score[p.team]++}
 // Send a single launch pose. Physics and draw cost stay on the client.
 this.court.fallen(this,p,q,direct);
 this.event('kill',p.id,q.id,head,[q.x,q.y,q.z,q.yaw,q.pitch,q.step,q.crouch,q.vx,q.vy,q.vz,q.form,q.role,push,crushing],loot,impact)
 }
 if(interrupted){
 const round={owner:q.id,team:q.team,type:5,heavy:true,ignited:true,chargeTicks:interrupted,x:q.x,y:q.y+(q.crouch?.56:1),z:q.z};
 this.detonate(round,p)
 }
 }
 // Only conventional rounds use this test. Rewind locates the target,
 // but a guard raised now can still catch a round already on its way.
 deflect(q,v,pt){
 if(!facingGuard(q,-v.x,-v.y,-v.z)||q.shield)return false;
 if(q.role===2)return this.catchShot(q,pt);
 const f=aim(q.yaw,q.pitch),facing=-(v.x*f.x+v.y*f.y+v.z*f.z);
 // Kick the spent round up and away along the flat. This is a cosmetic
 // ricochet, clipped to nearby cover, with no second damage ray.
 const side=v.x*Math.cos(q.yaw)+v.z*Math.sin(q.yaw)>0?1:-1;
 const x=v.x+2*facing*f.x+.62*side*Math.cos(q.yaw);
 const z=v.z+2*facing*f.z+.62*side*Math.sin(q.yaw),y=v.y+2*facing*f.y+.76;
 const len=Math.hypot(x,y,z),dir={x:x/len,y:y/len,z:z/len};
 const d=this.blockRay({x:pt[0],y:pt[1],z:pt[2]},dir,4.8);
 this.event('deflect',q.id,pt,[pt[0]+dir.x*d,pt[1]+dir.y*d,pt[2]+dir.z*d]);
 return true
 }
 bulletHit(p,q,d,head,v,from,at){
 if(q.dead||q.id===this.control||q.shield>0||p.team===q.team)return;
 let force=gunForce(p,true)*(q.guard?.6:1)*(q.ground&&q.crouch&&!q.slide?.72:1);
 let push=[v.x*force,v.y*force,v.z*force];
 this.hurt(p,q,d,head,push,false,at?[gunType(p),from,at,[p.yaw,p.pitch,p.crouch,p.role,p.form]]:null,false,true);
 this.pushBody(q,v,force)
 }
 pushBody(q,v,force,throwSpeed=0){
 // In a tick, defer the physical response until every player has moved.
 if(this.pushes)this.pushes.push({q,v,force,throwSpeed});
 else applyPush(q,v,force,throwSpeed)
 }
 castHook(p,u,predict){
 if(p.releaseReel||this.hooks.some(h=>h.owner===p.id)||u.ads)return;
 if(p.mag<4){if(p.res)p.load=1.55;else if(!predict)this.event('emptyLauncher',p.id,4);return}
 p.mag-=4;p.shield=0;p.cd=1.25;recoilBody(p,u);
 if(predict)return;
 const v=aim(p.yaw,p.pitch);
 this.hooks.push({x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z,owner:p.id,target:-1,dir:v,left:32});
 this.event('tube',p.id,7,u.seq||0)
 }
 stepHook(h){
 const p=this.players[h.owner];
 if(p.dead)return false;
 const a={x:p.x,y:p.y+(p.crouch?.76:1.24),z:p.z};
 if(h.target<0){
 // Unlatched bolts still have a finite flight and stop at solid cover.
 const v=h.dir,len=Math.min(h.left,48*dt);
 let near=this.blockRay(h,v,len),who=null;
 for(let q of this.players){
 if(q.dead||q.id===this.control||q.team===p.team)continue;
 const ht=q.crouch?1.12:1.82,d=ray(h,v,box(q.x,q.y+ht,q.z,.94,ht,.94),near);
 if(d<near){who=q;near=d}
 }
 const field=this.wardHit(h,v,near,p.team);
 if(field){
 if(!field.m.mirror){this.soak(field,14,4.1);return false}
 const bounce=this.reflect(field,v,4.1);
 Object.assign(h,bounce.o,{dir:bounce.v,owner:field.m.owner,left:h.left-near});return h.left>0
 }
 h.x+=near*v.x;h.y+=near*v.y;h.z+=near*v.z;h.left-=near;
 if(!who)return near>=len&&h.left>.001;
 if(who.shield||this.hooks.some(k=>k!==h&&k.target===who.id))return false;
 h.target=who.id;h.length=Math.max(1.6,Math.hypot(who.x-a.x,who.y+1-a.y,who.z-a.z));
 p.stats.hooks++;this.event('hook',p.id,who.id,[h.x,h.y,h.z],who.form);
 this.hurt(p,who,14,false,null,false,[7,[a.x,a.y,a.z],[h.x,h.y,h.z]])
 }
 const q=this.players[h.target];
 if(q.dead)return false;
 h.x=q.x;h.y=q.y+(q.crouch?.68:1.07);h.z=q.z;
 let pull=unit(h,a);
 // The line may lift someone in this tick or pull them off a ledge
 // during the next movement sweep. Slack, cover and jumps break the link.
 const dragged=h[traction]===1,standing=q.ground;
 if(dragged)h[traction]=0;
 // Suspend tension for shields and builder transitions, paying out
 // slack to avoid an impulse when an endpoint returns to combat.
 if(p.id===this.control||q.id===this.control||p.shield||q.shield){
 h.length=Math.max(h.length,pull.l);h.reel=false;return true
 }
 if(this.blockRay(h,pull,pull.l)<pull.l-.12)return true;
 const offEdge=dragged&&!standing&&q.vy<=0&&!q.dash&&!q.wall;
 // The ratchet takes up slack without requiring a second firing action.
 // The target keeps full weapon and movement input throughout.
 h.length=Math.max(1.6,Math.min(h.length,pull.l+.18)-(h.reel?9.8:0)*dt);
 let stretch=pull.l-h.length;
 if(stretch>.02){
 q.pulledBy=p.id;q.pulledAt=this.t;
 let speed=q.vx*pull.x+q.vy*pull.y+q.vz*pull.z;
 let force=clamp(stretch*2.9-speed*.2,0,3.8);
 impulse(q,{x:pull.x,y:0,z:pull.z},force);
 if(Math.abs(pull.y)>.13){
 let vy=clamp(pull.y*force*.53,-1.34,1.34);
 if(vy<0||q.vy<12)q.vy=Math.max(-48,q.vy+vy);
 if(q.ground&&q.vy>.44){q.ground=false;q.lift=-1;q.ride=null}
 }
 if(h[traction]!==2&&standing&&force>.05)h[traction]=1
 }
 if(h[traction]!==2&&(offEdge||standing&&!q.ground)){
 h[traction]=2;
 this.event('yank',p.id,q.id,[h.x,h.y,h.z],q.form)
 }
 return true
 }
 catchShot(p,at,r=null){
 if(p.held||p.cd>0||p.pellets>=8||r&&p.pellets)return false;
 if(r)p.held={...r};else p.pellets++;
 this.event('catch',p.id,at,!!r);
 return true
 }
 throwShots(p){
 if(!p.held&&!p.pellets)return;
 const o={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z};
 const v=aim(p.yaw,p.pitch);
 if(p.held){
 const r=p.held,speed=r.type===5?(r.heavy?warhead.speed:28):23;
 Object.assign(r,o,{vx:v.x*speed,vy:v.y*speed,vz:v.z*speed,owner:p.id,team:p.team});
 this.rounds.push(r);p.held=null
 }else{
 for(let i=0;i<p.pellets;i++){
 const r=.033*Math.sqrt(i),a=2.4*i;
 this.returnRay(p,o,aim(p.yaw+Math.cos(a)*r,p.pitch+Math.sin(a)*r),23,42,0)
 }
 p.pellets=0
 }
 this.event('throw',p.id);p.cd=.72;p.shield=0;impulse(p,v,-4)
 }
 bounceShot(field,v,damage,range,depth,force){
 if(depth>=8)return;
 const bounce=this.reflect(field,v,force);
 this.returnRay(this.players[field.m.owner],bounce.o,bounce.v,damage,range-field.t,depth+1,force)
 }
 returnRay(p,o,v,damage,range,depth,force=2.1){
 let end=this.blockRay(o,v,range),victim=null;
 for(const q of this.players){
 if(q.dead||q.id===this.control||q.team===p.team)continue;
 const h=q.crouch?1.16:1.85,d=ray(o,v,box(q.x,q.y+h,q.z,.78,h,.78),end);
 if(d<end){end=d;victim=q}
 }
 for(const r of this.rounds)if(!r.spent){
 const d=roundHit(o,v,r,end);if(d<end){end=d;victim=r}
 }
 for(const m of this.sentries)if(m.team!==p.team){
 const d=ray(o,v,box(m.x,m.y+1.23,m.z,.86,1.23,.86),end);
 if(d<end){end=d;victim=m}
 }
 const field=this.wardHit(o,v,end,p.team);
 if(field)end=field.t;
 const from=[o.x,o.y,o.z],at=[o.x+end*v.x,o.y+end*v.y,o.z+end*v.z];
 this.event('returnRay',p.id,from,at,!!depth);
 if(field){
 if(field.m.mirror)this.bounceShot(field,v,damage,range,depth,force);
 else this.soak(field,damage,force)
 }else if(victim){
 if(victim.uid!==undefined)this.detonate(victim,p);
 else if(victim.owner!==undefined)this.damageSentry(victim,damage);
 else if(!this.deflect(victim,v,at))this.bulletHit(p,victim,damage,false,v,from,at)
 }
 }
 bounceRound(r,field,v,speed){
 const {o,v:out}=this.reflect(field,v,r.type===5?5.8:4.1);
 Object.assign(r,o,{vx:out.x*speed,vy:out.y*speed,vz:out.z*speed,owner:field.m.owner,team:field.m.team});
 if(r.sticky)r.life-=dt;
 if(r.life<=0){if(r.sticky)r.spent=true;else this.detonate(r)}
 }
 // Keep the normal navigation target. Approach the field with enough
 // run-up to clear the rim, then let the regular jump controller take over.
 vaultWard(p,u){
 if(!p.ground||p.dash||p.lift>=0||u.launch)return;
 const a=u.yaw,s=Math.sin(a),c=Math.cos(a);
 let x=u.x*c+u.z*s,z=u.x*s-u.z*c;
 const l=Math.hypot(x,z);
 if(!l)return;
 x/=l;z/=l;
 const m=this.wards.find(m=>{
 if(m.carried||Math.abs(m.y-p.y)>1.3||dist(m,p)>6)return false;
 const sn=Math.sin(m.yaw),cs=Math.cos(m.yaw);
 const t=((m.x-p.x)*sn-(m.z-p.z)*cs)/(x*sn-z*cs);
 return t>=0&&t<5&&Math.abs((p.x+x*t-m.x)*cs+(p.z+z*t-m.z)*sn)<aegis.width*.5+.35
 });
 if(!m)return;
 u.run=u.ads=u.crouch=u.fire=u.jump=false;
 u.yaw=Math.atan2(x,-z);u.pitch=.79;u.x=0;u.z=0;
 const delta=(m.x-p.x)*x+(m.z-p.z)*z;
 if(p.jet>=156){
 u.wind=p.charge<36||delta<3.1&&this.blockRay({x:p.x,y:p.y+1,z:p.z},{x:-x,y:0,z:-z},1)>.6;
 u.z=delta<3.25&&u.wind?-1:0;u.launch=!u.wind
 }else{
 // Step towards the nearer end while the pack recharges.
 const dx=Math.cos(m.yaw),dz=Math.sin(m.yaw),side=(p.x-m.x)*dx+(p.z-m.z)*dz;
 const sign=Math.abs(side)>.1?Math.sign(side):m.x*dx+m.z*dz>0?-1:1;
 u.yaw=Math.atan2(sign*dx,-sign*dz);u.z=1;u.jump=true
 }
 }
 // Personal fields can be recalled. Mirrors remain where they were planted.
 removeWard(owner){
 if(this.wards.length)this.wards=this.wards.filter(m=>m.owner!==owner||m.mirror)
 }
 toggleWard(p,mirror=false){
 if(p.role!==2||p.dead||p.id===this.control||(!mirror&&p.wardCD>0))return;
 let m=this.wards.find(m=>m.owner===p.id&&m.mirror===mirror);
 if(mirror&&m){this.event('wardDenied',p.id,true);return}
 const fresh=!m;
 if(fresh)m={owner:p.id,team:p.team,hp:aegis.hp,mirror};
 if(mirror||m.carried){
 // Probe a separate upright pose. A failed placement must not lower a
 // shield the Medic is still holding overhead.
 const o={x:p.x,y:p.y+1,z:p.z},v=aim(p.yaw,0);
 const at={x:p.x+v.x*aegis.reach,z:p.z+v.z*aegis.reach,y:p.y,yaw:p.yaw,pitch:0};
 const down=this.blockRay({x:at.x,y:o.y,z:at.z},{x:0,y:-1,z:0},1.42);
 const occupied=this.players.some(q=>!q.dead&&q.id!==this.control&&q.y<at.y+aegis.height&&q.y+1.82>at.y&&
 Math.abs((q.x-at.x)*v.x+(q.z-at.z)*v.z)<wardDepth(v.x,v.z)&&Math.abs((q.z-at.z)*v.x-(q.x-at.x)*v.z)<aegis.width*.5+.4);
 if(occupied||!p.ground||p.lift>=0||down>=1.42||this.blockRay(o,v,aegis.reach)<aegis.reach||
 this.wards.some(a=>a!==m&&!a.carried&&Math.abs(a.y-at.y)<aegis.height&&dist(at,a)<1)){
 if(!p.bot)this.event('wardDenied',p.id);return
 }
 Object.assign(m,at,{y:o.y-down,carried:false})
 }else{
 m.carried=true;carryWard(m,p)
 }
 if(fresh)this.wards.push(m);
 this.event('ward',p.id,m.carried,mirror)
 }
 wardHit(o,v,end,team){
 let hit=null;
 for(const m of this.wards){
 if(!m.mirror&&m.team===team||m.hp<=0)continue;
 const {right,up,normal:n}=wardBasis(m),half=aegis.height/2;
 const den=v.x*n.x+v.y*n.y+v.z*n.z;
 if(Math.abs(den)<1e-6)continue;
 const t=((m.x-o.x)*n.x+(m.y+half-o.y)*n.y+(m.z-o.z)*n.z)/den;
 if(t<0||t>=end)continue;
 const x=o.x+t*v.x,y=o.y+t*v.y,z=o.z+t*v.z;
 const dx=x-m.x,dy=y-m.y-half,dz=z-m.z;
 if(Math.abs(dx*up.x+dy*up.y+dz*up.z)>half||Math.abs(dx*right.x+dz*right.z)>aegis.width*.5)continue;
 end=t;hit={m,t,point:[x,y,z],dir:v}
 }
 return hit
 }
 transmit({m,dir},force,throwSpeed=0){
 // A carried screen transfers the incoming momentum to its bearer.
 // A planted screen loads its footings and anyone touching the far side.
 if(m.carried){
 const q=this.players[m.owner];
 if(!q.dead&&q.id!==this.control)this.pushBody(q,dir,force*(q.ground&&q.crouch&&!q.slide?.72:1),throwSpeed);
 return
 }
 const {right,normal:n}=wardBasis(m),dot=n.x*dir.x+n.z*dir.z;
 const sign=Math.sign(dot),pressure=Math.abs(dot),touch=wardDepth(n.x,n.z)+.1;
 if(!sign)return;
 for(const q of this.players){
 if(q.dead||q.id===this.control||q.y>=m.y+aegis.height||q.y+(q.crouch?1.12:1.82)<=m.y)continue;
 const x=q.x-m.x,z=q.z-m.z,depth=(x*n.x+z*n.z)*sign;
 if(depth<=0||depth>touch||Math.abs(x*right.x+z*right.z)>aegis.width*.5)continue;
 this.pushBody(q,{x:n.x*sign,y:0,z:n.z*sign},force*pressure*(q.ground&&q.crouch&&!q.slide?.72:1),throwSpeed*pressure)
 }
 }
 reflect(hit,v,force){
 const {m,point}=hit;
 const s=Math.sin(m.yaw),c=Math.cos(m.yaw),twice=2*(s*v.x-c*v.z);
 const out={x:v.x-s*twice,y:v.y,z:v.z+c*twice};
 const o={x:point[0]+out.x*.005,y:point[1]+out.y*.005,z:point[2]+out.z*.005};
 // Specular reflection reverses the normal component, doubling its impulse.
 if(force)this.transmit(hit,2*force);
 this.event('ripple',m.owner,point,force);return {v:out,o}
 }
 shatter({m,point}){
 this.wards=this.wards.filter(k=>k!==m);this.event('shatter',m.owner,point)
 }
 soak(hit,damage,force,throwSpeed=0){
 const {m,point}=hit;
 if(!m.hp)return;
 this.transmit(hit,force,throwSpeed);
 if(m.mirror)return;
 const p=this.players[m.owner];
 p.stats.absorbed+=Math.min(m.hp,damage);
 m.hp=Math.max(0,m.hp-damage);
 this.event('soak',m.owner,point,m.hp,force);
 if(!m.hp){this.wards=this.wards.filter(k=>k!==m);p.wardCD=aegis.delay}
 }
 coreAt(p){
 return this.cores.get([Math.floor(p.x/S)+.5,Math.floor(p.z/S)+.5,Math.floor(p.y/H)].join(','))
 }
 rigBomb(p,u,predict=false){
 if(p.role!==1||p.dead||p.id===this.control)return stopRig(p);
 if(u.repeated)return;
 if(!u.rig&&!p.rigTicks)return;
 const c=this.coreAt(p);
 const reason=!c?'core':p.load||p.mag+p.res<crucible.ammo?'ammo':
 this.bombs.some(b=>b.owner===p.id||b.id===c[6])?'busy':null;
 if(reason){
 if(!predict&&u.rig)this.event('rigDenied',p.id,reason);
 return stopRig(p)
 }
 if(u.rig){p.rigId=c[6];p.rigTicks=0}
 if(p.rigId!==c[6]||!u.prime&&!u.arm)return stopRig(p);
 if(u.prime||!p.rigTicks)p.rigTicks=Math.min(crucible.ticks,p.rigTicks+1);
 if(!u.arm)return;
 const power=p.rigTicks/crucible.ticks;
 stopRig(p);
 if(predict)return;
 p.mag-=Math.max(0,crucible.ammo-p.res);p.res=Math.max(0,p.res-crucible.ammo);
 p.shield=0;p.stats.bombs++;
 const b={id:c[6],owner:p.id,team:p.team,x:c[0]*S,y:(c[2]+.5)*H,z:c[1]*S,
 power,end:this.t+crucible.fuse*dt};
 this.bombs.push(b);this.bombRevision=-1;
 this.event('armed',p.id)
 }
 routeFire(b){
 const mask=this.coreAt(b)[7],faces=Room.cross.faces;
 const open=faces.filter(f=>!(mask&1<<f.i)).length;
 // Hatch changes during the fuse set reach. Charge controls damage alone.
 b.open=open;b.range=crucible.reach[open];
 b.jets=new Array(6).fill(0);
 const limits=[R,shaftTop,R],low=[-R,0,-R];
 for(const {i,n,s} of faces){
 if(mask&1<<i)continue;
 const pos=[b.x,b.y,b.z];
 pos[n]+=s*S*.5;
 for(let j=0;j<b.range&&pos[n]>low[n]&&pos[n]<limits[n];j++,pos[n]+=s*S){
 if(this.gates.get(pos.join(','))?.sealed)break;
 b.jets[i]++
 }
 }
 this.fireRoutes.set(b,b.jets)
 }
 screenFire(b,ignite){
 // Trace shutters only when the layout changes. Shields can move during
 // the fuse, so refresh their shadows for the warnings on every tick.
 const full=this.fireRoutes.get(b);
 b.jets=full;
 if(!b.open||!this.wards.length)return;
 let screens;
 for(const m of this.wards){
 const dx=m.x-b.x,dz=m.z-b.z,dy=m.y+aegis.height/2-b.y;
 // Each screen covers one lane on the axis closest to its normal.
 const n=wardBasis(m).normal,vertical=Math.abs(n.y)>Math.max(Math.abs(n.x),Math.abs(n.z));
 const alongX=Math.abs(n.x)>Math.abs(n.z);
 const axial=vertical?dy:alongX?dx:dz,lateral=vertical?dx:alongX?dz:dx;
 if(Math.floor(lateral/S+.5)||Math.floor((vertical?dz:dy)/S+.5)||Math.abs(axial)<.01)continue;
 const index=(vertical?2:alongX?0:4)+(axial>0?1:0);
 const stop=Math.max(0,Math.abs(axial)/S-.5);
 if(stop>=b.jets[index])continue;
 if(b.jets===full)b.jets=full.slice();
 b.jets[index]=stop;
 if(ignite)(screens??=new Map()).set(index,m)
 }
 if(!screens)return;
 for(const [index,m] of screens){
 const point=[m.x,m.y+aegis.height/2,m.z];
 const [x,y,z]=Room.cross.faces[index].dir;
 const damage=fireDamage(b,Math.hypot(m.x-b.x,point[1]-b.y,m.z-b.z));
 this.soak({m,point,dir:{x,y,z}},damage,damage*.06);
 if(m.mirror)this.event('ripple',m.owner,point,damage*.06);
 }
 }
 // A severed stack keeps its own cells, teams and serials. The blasted
 // column is excluded from the entire footprint, even after a turn.
 towerPlan(c,x,z,dx,dz,upright){
 const pts=[];let y=0;
 for(let n=0;n<c.cells.length;n++){
 const i=x+(upright?0:n*dx),j=z+(upright?0:n*dz);
 if(Math.abs(i)>4.5||Math.abs(j)>4.5||i===c.i&&j===c.j)return null;
 y=Math.max(y,this.height(i,j));
 if(y>c.level)return null;
 pts.push([i,j,upright?n:0])
 }
 for(const d of this.drops){
  const feet=this.landing(d,this.levels).feet;
  if(pts.some(([x,z])=>feet.some(([i,j])=>i===x&&j===z)))return null
 }
 return {x,z,dx,dz,upright,pts,y}
 }
 fellTower(b){
 if(this.tower||b.power<1||b.open)return false;
 const core=this.coreAt(b);
 if(!core||core[7]!==63)return false;
 const [i,j,l]=core,level=l+1;
 const cells=this.cells.filter(a=>a[0]===i&&a[1]===j&&a[2]>l).sort((a,b)=>a[2]-b[2]);
 if(!cells.length||cells.length>6||cells.some((a,n)=>a[2]!==level+n))return false;
 // Side ties make this a wall. It can still lose the core in a normal blast.
 if(this.cells.some(([x,z,h])=>h>=level&&h<level+cells.length&&Math.abs(x-i)+Math.abs(z-j)===1))return false;
 const c={uid:-b.id,i,j,level,cells,owner:b.owner,team:b.team,
  poses:[],time:0,limit:2.6,base:level*H,fallSpeed:0,angle:0,cx:i,cz:j};
 const f=-sign(b.team);
 for(const [dx,dz] of [[0,f],[i<0?1:-1,0],[i<0?-1:1,0],[0,-f]]){
  c.plan=this.towerPlan(c,i+dx,j+dz,dx,dz,false);
  if(c.plan)break
 }
 // A long tower near the middle can clear the stump sideways before tipping.
 if(!c.plan)for(const [dx,dz] of [[0,f],[1,0],[-1,0],[0,-f]]){
  for(const s of [-1,1]){
   const x=i+s*dz,z=j-s*dx;
   if(this.height(x,z)>level)continue;
   c.plan=this.towerPlan(c,x,z,dx,dz,false);
   if(c.plan)break;
   c.plan=this.towerPlan(c,x-dx,z-dz,dx,dz,false);
   if(c.plan)break
  }
  if(c.plan)break
 }
 if(!c.plan)return false;
 c.heading=Math.atan2(c.plan.dx,c.plan.dz);
 this.tower=c;
 this.towerPose(c);
 this.rebuild(this.cells.filter(a=>a!==core&&!cells.includes(a)));
 this.event('timber',b.owner,b.x,b.y,b.z);
 return true
 }
 towerPose(c){
 const sin=Math.sin(c.angle),up=Math.cos(c.angle),dx=Math.sin(c.heading)*sin,dz=Math.cos(c.heading)*sin;
 // The lower cube stays centred over its destination. Lift its bottom
 // edge through the roll so it never dips through the supporting floor.
 const tip=-Math.asin(clamp(dx,-1,1)),roll=Math.abs(dz)<1e-8?0:Math.atan2(dz,up);
 c.poses=c.cells.map((a,n)=>({
  x:(c.cx+n*dx)*S,z:(c.cz+n*dz)*S,y:c.base+H*((n+.5)*up+.5*sin-.5),
  a:0,tip,roll,shape:a[5],serial:a[6]
 }))
 }
 stepTower(u={}){
 const c=this.tower;if(!c)return;
 this.previousPoses.set(c,c.poses);
 c.time+=dt;
 let p=c.plan;
 // A separate stone may have just cleared a layer under this landing.
 if(c.revision!==this.revision){
  c.revision=this.revision;
  p.y=Math.max(...p.pts.map(([i,j])=>this.height(i,j)))
 }
 const step=(x,to,d)=>x+clamp(to-x,-d,d);
 if(c.time<c.limit){
  let {x,z,dx,dz,upright}=p;
  if(u.dx)x+=Math.sign(u.dx);else if(u.dz)z+=Math.sign(u.dz);
  if(u.rot){[dx,dz]=u.rot>0?[-dz,dx]:[dz,-dx];upright=false}
  if((u.tilt||u.roll)&&c.freed)upright=!upright;
  if(x!==p.x||z!==p.z||dx!==p.dx||dz!==p.dz||upright!==p.upright){
   const next=this.towerPlan(c,x,z,dx,dz,upright);
   if(next&&Math.hypot(x-c.cx,z-c.cz)<1.9)c.plan=p=next
  }
  if(u.drop)c.limit=c.time
 }
 // Steer on the loose hinge. No input can skip the initial separation,
 // or bypass the physical travel time by committing a last-tick turn.
 const speed=dt*2.35,delta=Math.hypot(p.x-c.cx,p.z-c.cz);
 const ratio=delta<=speed?1:speed/delta;
 c.cx+=(p.x-c.cx)*ratio;c.cz+=(p.z-c.cz)*ratio;
 const error=Math.atan2(p.dx,p.dz)-c.heading;
 const turn=Math.atan2(Math.sin(error),Math.cos(error));
 c.heading+=clamp(turn,-dt*3.1,dt*3.1);
 if(delta<=speed)c.freed=true;
 const ready=c.freed&&delta<=speed&&Math.abs(turn)<=dt*3.1;
 const committed=c.time>=c.limit&&ready;
 const lean=Math.min(.32,1.35/c.cells.length);
 if(!committed||p.upright)c.angle=step(c.angle,p.upright?0:lean,dt*.47);
 else{
  c.speed=(c.speed||.28)+dt*1.35;
  c.angle=Math.min(Math.PI/2,c.angle+c.speed*dt)
 }
 if(committed&&c.angle===(p.upright?0:Math.PI/2)){
  p.y=Math.max(...p.pts.map(([i,j])=>this.height(i,j)));
  c.fallSpeed=Math.min(65,c.fallSpeed+dt*36);
  c.base=Math.max(p.y*H,c.base-c.fallSpeed*dt);
  c.locked=c.base===p.y*H
 }
 this.towerPose(c)
 }
 landTower(){
 const c=this.tower,{pts,y}=c.plan,faces=Room.cross.faces;
 this.tower=null;
 for(let n=0;n<pts.length;n++){
  const [i,j,h]=pts[n],a=c.cells[n],frame=frameOf(c.poses[n]);
  let mask=0;
  for(const f of faces)if(a[7]&1<<f.i){
   const v=globalVector(frame,...f.dir);
   const target=faces.find(t=>t.dir[0]*v.x+t.dir[1]*v.y+t.dir[2]*v.z>.99);
   mask|=1<<target.i
  }
  this.room(i,j,y+h,a[3],a[4],a[5],a[6],mask)
 }
 const player=this.players[c.owner];
 this.event('build',c.owner,pts,y);
 const payout=this.clearLayers(c.team,pts,y);
 if(payout){player.stats.paid+=payout;player.stats.layers+=payout/2000}
 if(this.blockedSpawn(this.drops[0]?.shape??this.cursor?.shape))this.loseSpawn(c.team)
 }
 stepBombs(){
 if(!this.bombs.length)return;
 const changed=this.bombRevision!==this.revision;
 this.bombRevision=this.revision;
 for(const b of this.bombs){
 if(changed||this.revision!==this.bombRevision)this.routeFire(b);
 const ticks=Math.round((b.end-this.t)/dt);
 this.screenFire(b,ticks<=0);
 if(ticks>0){
 if(ticks%(ticks<=60?15:ticks<=120?30:60)===0)this.event('toll',b.owner,b.id,ticks);
 continue
 }
 this.bombs=this.bombs.filter(k=>k!==b);
 this.event('crucible',b);
 const p=this.players[b.owner];
 for(const q of this.players){
 if(q.dead||q.id===this.control||q.team===b.team&&p!==q||!inFire(b,q))continue;
 const hit={x:q.x,y:q.y+(q.crouch?.56:.91),z:q.z},dir=unit(b,hit);
 const damage=fireDamage(b,dir.l);
 this.hurt(p,q,damage,false,null,false,[-1,[b.x,b.y,b.z],[hit.x,hit.y,hit.z]])
 }
 if(!b.open&&!this.fellTower(b))this.collapse(c=>c[6]===b.id)
 }
 }
 plantSentry(p){
 if(p.role!==1)return;
 let a={x:p.x,y:p.y+.8,z:p.z};
 if(!p.ground||p.lift>=0||p.mag+p.res<45||p.load||Math.abs(p.z)>42&&Math.abs(p.x)<10||
 dist(p,this.entry)<3||dist(p,this.outlet)<3||this.sentries.some(m=>m.hp>0&&(m.owner===p.id||dist(m,p)<2&&Math.abs(m.y-p.y)<2))||
 this.blockRay(a,{x:0,y:1,z:0},.6)<.6||this.blockRay(a,{x:0,y:-1,z:0},1)>.91){
 if(!p.bot)this.event('sentryDenied',p.id);return
 }
 p.mag-=Math.max(0,45-p.res);p.res=Math.max(0,p.res-45);p.shield=0;p.stats.sentries++;
 this.sentries.push({x:p.x,y:p.y,z:p.z,hp:72,team:p.team,owner:p.id,life:42,yaw:p.yaw,pitch:0,next:1,target:-1});
 this.event('sentry',p.id)
 }
 damageSentry(m,d){
 if(m.hp<=0)return;
 m.hp-=d;
 if(m.hp<=0)this.event('bang',m.x,m.y+.62,m.z)
 }
 stepSentry(m){
 const p=this.players[m.owner];
 if(m.hp<=0||(m.life-=dt)<=0||p.role!==1||m.y<lavaY)return false;
 if((m.next-=dt)>0)return true;
 const o={x:m.x,y:m.y+.92,z:m.z};
 if(this.blockRay(o,{x:0,y:-1,z:0},1.12)>1.05||this.blockRay(o,{x:0,y:1,z:0},.32)<.31)return false;
 let target=null,range=22,v;
 for(let q of this.players){
 if(q.team===m.team||q.dead||q.shield||q.id===this.control)continue;
 let d=unit(o,{x:q.x,y:q.y+(q.crouch?.65:1.03),z:q.z});
 if(d.l>=range||this.blockRay(o,d,d.l)<d.l-.04)continue;
 v=d;range=d.l;target=q
 }
 m.next=.18;
 if(!target){m.target=-1;m.yaw+=.14;m.pitch=0;return true}
 m.yaw=Math.atan2(v.x,-v.z);m.pitch=Math.asin(v.y);
 if(m.target!==target.id){m.target=target.id;m.next=.42;return true}
 m.next=.32;
 const from=[o.x,o.y,o.z],to=[target.x,o.y+v.y*range,target.z];
 const field=this.wardHit(o,v,range,m.team);
 if(field){
 this.event('sentryShot',p.id,from,field.point);
 if(field.m.mirror)this.bounceShot(field,v,10,22,0,1.35);
 else this.soak(field,10,1.35);
 return true
 }
 if(target.brace>0){
 const at=[to[0]-.43*v.x,to[1]-.43*v.y,to[2]-.43*v.z];
 if(this.deflect(target,v,at)){this.event('sentryShot',p.id,from,at);return true}
 }
 this.event('sentryShot',p.id,from,to);
 p.stats.sentryHits++;
 this.hurt(p,target,10,false,null,false,[1,from,to],false,true,true);return true
 }
 disarm(owner){
 this.players[owner].held=null;this.players[owner].pellets=0;this.releaseFang(owner);
 stopUnseal(this.players[owner]);stopRig(this.players[owner]);this.removeWard(owner);
 for(let r of this.rounds)if(r.sticky&&r.owner===owner)r.spent=true;
 for(let m of this.mines)if(m.sticky&&m.owner===owner)m.life=0;
 this.rounds=this.rounds.filter(r=>!r.spent);
 this.mines=this.mines.filter(m=>m.life>0)
 }
 stick(r,v,at,hit){
 r.spent=true;
 const {b,stone,pose,normal}=hit;
 // The shield and moving base enclosure absorb a charge.
 if(!b||b.k==='flag'||b.k==='base'||b.k==='return'||b.k==='leaf'||b.k==='jamb'||b.k==='lintel'||b.k==='refuge')return;
 const f=pose&&frameOf(pose),n=f?globalVector(f,normal.x,normal.y,normal.z):normal;
 const m={x:r.x+v.x*at+n.x*.105,y:r.y+v.y*at+n.y*.105,z:r.z+v.z*at+n.z*.105,
 owner:r.owner,team:r.team,life:1,sticky:true,arm:.75,n};
 if(m.y<=lavaY)return;
 // Mounting information only matters to the authority. Snapshots carry
 // the current world-space surface normal and position.
 const mount={revision:this.revision};
 Object.defineProperty(m,'mount',{value:mount});
 if(stone){
 mount.uid=stone.uid;mount.index=stone.poses.indexOf(pose);mount.normal=normal;
 mount.delta=local(f,m.x-f.x,m.y-f.y,m.z-f.z)
 }else if(this.lifts.includes(b)){
 mount.lift=b;mount.offset=m.y-b.y
 }
 this.mines.push(m);this.players[r.owner].stats.mines++;this.event('attach',r.owner,m.x,m.y,m.z)
 }
 followCharge(m){
 const a=m.mount;
 if(a.lift){m.y=a.lift.y+a.offset;return}
 if(a.uid!=null){
 const stone=this.stone(a.uid);
 if(stone){
 const f=frameOf(stone.poses[a.index]),p=globalVector(f,a.delta.x,a.delta.y,a.delta.z);
 m.x=f.x+p.x;m.y=f.y+p.y;m.z=f.z+p.z;
 m.n=globalVector(f,a.normal.x,a.normal.y,a.normal.z);
 return
 }
 delete a.uid;a.revision=-1
 }
 if(this.revision!==a.revision){
 // A hatch may open, or the supporting layer may have disappeared.
 a.revision=this.revision;
 const depth=this.blockRay(m,{x:-m.n.x,y:-m.n.y,z:-m.n.z},.23);
 if(depth>=.23||depth<.01)m.life=0
 }
 }
 stepCharge(m){
 if(!m.life||this.players[m.owner].dead){m.life=0;return}
 this.followCharge(m);
 if(!m.life)return;
 if(m.arm>0){m.arm=Math.max(0,m.arm-dt);return}
 const enemies=[];
 let triggered=false;
 for(let q of this.players){
 if(q.dead||q.id===this.control||q.team===m.team||q.shield||dist(m,q)>6)continue;
 const dir=unit(m,{x:q.x,y:q.y+(q.crouch?.56:.91),z:q.z});
 if(dir.l>=5||this.blockRay(m,dir,dir.l)<dir.l-.02)continue;
 enemies.push([q,dir.l]);if(dir.l<2.6)triggered=true
 }
 if(!triggered)return;
 m.life=0;this.event('bang',m.x,m.y,m.z,'mine');
 for(let [q,d] of enemies)this.hurt(this.players[m.owner],q,Math.round(155-d*19))
 }
 // Positive counts are charging ticks. -1 latches this hold until release.
 // Clients can request a hold but only this simulation can finish a charge.
 chargeRocket(p,u,predict){
 if(p.heavy<0||p.load||p.cd>.000051||u.reload)return;
 if(p.mag<warhead.ammo){
 if(p.mag+p.res>=warhead.ammo)p.load=1.55;
 else{
 p.heavy=-1;
 if(!predict)this.event('emptyLauncher',p.id,warhead.ammo)
 }
 return
 }
 if(++p.heavy===warhead.ticks)this.releaseRocket(p,u,predict)
 }
 releaseRocket(p,u,predict){
 // Use only simulated charge time, including on the authoritative host.
 const ticks=p.heavy;
 p.heavy=u.heavy?-1:0;
 this.launchRound(p,u,predict,ticks)
 }
 launchRound(p,u,predict,ticks=0){
 const heavy=ticks>0;
 const type=p.launcher,rocket=type===5,sticky=type===6&&!!u.sticky;
 const price=heavy?warhead.ammo:sticky?15:rocket?6:4;
 if(p.mag<price){
 if(p.mag+p.res>=price&&!p.load)p.load=1.55;
 else if(!predict)this.event('emptyLauncher',p.id,price);
 return
 }
 p.mag-=price;p.cd=heavy?2.4:sticky?1.4:rocket?1.65:1.15;p.shield=0;recoilBody(p,u,heavy?10.5:undefined);
 if(predict)return;
 if(!sticky)p.stats[rocket?'rockets':'grenades']++;
 const v=aim(p.yaw,p.pitch),speed=heavy?warhead.speed:sticky?25:rocket?16:21;
 let round={uid:++this.roundId,owner:p.id,team:p.team,type,x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z,
 vx:v.x*speed,vy:v.y*speed+(rocket?0:3),vz:v.z*speed,life:heavy?warhead.life:rocket?7:2.35,sticky,heavy};
 if(heavy)round.chargeTicks=ticks;
 this.rounds.push(round);this.event('tube',p.id,type,u.seq||0,heavy)
 }
 detonate(r,shooter=null,direct=null,intercept=null){
 if(r.spent)return;
 r.spent=true;if(shooter&&shooter.team!==r.team)shooter.stats.intercepts++;
 const source=shooter||this.players[r.owner],rocket=r.type===5;
 const power=r.heavy?rocketPower(r.chargeTicks==null?warhead.ticks:r.chargeTicks):0;
 const reach=rocket?7.2+(warhead.radius-7.2)*power:6;
 const damage=rocket?185+(warhead.damage-185)*power:165,force=14*(1+power);
 // A single blast drains a screen once, even if an entire squad is behind it.
 const blocked=new Map();
 if(intercept)blocked.set(intercept.m,{hit:intercept,fraction:1});
 for(let m of this.sentries)if(m.team!==source.team){
 const v=unit(r,{x:m.x,y:m.y+.61,z:m.z});
 if(v.l<reach&&this.blockRay(r,v,v.l)>=v.l-.04)this.damageSentry(m,(165+(warhead.damage-165)*power)*(1-v.l/reach))
 }
 this.event('blast',r.x,r.y,r.z,r.type,shooter?shooter.id:-1,power,r.ignited?r.owner:-1);
 for(let q of this.players){
 if(q.dead||q.id===this.control||q.team===source.team&&q!==source)continue;
 const dir=unit(r,{x:q.x,y:q.y+(q.crouch?.56:1),z:q.z});
 if(dir.l>=reach||this.blockRay(r,dir,dir.l)<dir.l-.02)continue;
 const f=1-dir.l/reach;
 const field=this.wardHit(r,dir,dir.l,source.team);
 if(field){
 if(!blocked.has(field.m))blocked.set(field.m,{hit:field,fraction:1-field.t/reach});
 continue
 }
 this.hurt(source,q,Math.ceil(f*damage),false,[dir.x*10*f,dir.y*10*f,dir.z*10*f],false,[-1,[r.x,r.y,r.z],[q.x,q.y+(q.crouch?.56:1),q.z]],false,q===direct);
 const throwSpeed=power*18*Math.sqrt(f);
 this.pushBody(q,dir,force*f,throwSpeed)
 }
 for(const {hit,fraction:f} of blocked.values())this.soak(hit,Math.ceil(f*damage),force*f,power*18*Math.sqrt(f))
 }
 stepRound(r){
 if(r.spent)return;
 let rocket=r.type===5;
 if(!rocket)r.vy-=15*dt;
 let speed=Math.hypot(r.vx,r.vy,r.vz)||.001,v={x:r.vx/speed,y:r.vy/speed,z:r.vz/speed},stride=speed*dt;
 if(r.sticky){
 if(this.players[r.owner].dead){r.spent=true;return}
 const hit={},at=this.blockRay(r,v,stride+.01,false,hit);
 const field=this.wardHit(r,v,at,r.team);
 if(field){
 if(field.m.mirror)this.bounceRound(r,field,v,speed);
 else{this.soak(field,45,4.1);r.spent=true}
 return
 }
 if(at<stride+.01){this.stick(r,v,at,hit);return}
 r.x+=r.vx*dt;r.y+=r.vy*dt;r.z+=r.vz*dt;r.life-=dt;
 if(r.life<=0||r.y<=lavaY||Math.abs(r.x)>45||Math.abs(r.z)>55||r.y>vaultLimit)r.spent=true;
 return
 }
 // Sweep the nose and the four sides of the oversized casing so a
 // near miss against a hatch rim detonates on the near side of the wall.
 const radius=r.heavy?warhead.body:.13,limit=stride+radius;
 let at=this.blockRay(r,v,limit),hit=false;
 if(r.heavy){
 const h=Math.hypot(v.x,v.z),x=h?v.z/h:1,z=h?-v.x/h:0;
 const ring=radius*.89;
 for(const sign of [-1,1]){
 const k=sign*ring;
 for(const [a,b,c] of [[x,0,z],[v.y*z,v.z*x-v.x*z,-v.y*x]]){
 const mid={x:r.x+k*a,y:r.y+k*b,z:r.z+k*c};
 const d=this.blockRay(mid,v,stride+.31);
 if(d<stride+.31)at=Math.min(at,d+radius-.31)
 }
 }
 }
 for(let q of this.players){
 if(q.dead||q.id===this.control||q.team===r.team)continue;
 let h=q.crouch?1.12:1.82,w=.76+radius*2,d=ray(r,v,box(q.x,q.y+h+radius,q.z,w,h+radius*2,w),at);
 if(d<at){at=d;hit=q}
 }
 const field=this.wardHit(r,v,at,r.team);
 if(field){at=field.t;hit=false}
 let solid=at<limit,travel=solid?Math.max(0,at-radius-.01):stride;
 r.x+=travel*v.x;r.y+=travel*v.y;r.z+=travel*v.z;r.life-=dt;
 if(field){
 if(!field.m.mirror)this.detonate(r,null,null,field);
 else if(r.heavy){this.shatter(field);this.detonate(r)}
 else this.bounceRound(r,field,v,speed);
 return
 }
 if(hit&&hit.role===2&&facingGuard(hit,-v.x,-v.y,-v.z)&&!hit.shield&&this.catchShot(hit,[r.x,r.y,r.z],r)){
 r.spent=true;return
 }
 if(hit||solid&&rocket||r.life<=0||r.y<=lavaY||Math.abs(r.x)>45||Math.abs(r.z)>55||r.y>vaultLimit){this.detonate(r,null,hit);return}
 if(solid){
 // Probe the three axes at contact so a glancing bounce keeps its tangent.
 let axis=null,best=Infinity;
 for(let k of ['y','x','z'])if(Math.abs(v[k])>.001){
 let n={x:0,y:0,z:0};n[k]=Math.sign(v[k]);
 let d=this.blockRay(r,n,.24);
 if(d<.24&&d/Math.abs(v[k])<best){best=d/Math.abs(v[k]);axis=k}
 }
 for(let k of ['x','y','z'])r['v'+k]*=(!axis||k===axis)?-.57:.82
 }
 }
 // The rail penetrates the entire playable shaft. Cover affects sparks only.
 railShot(p,u,predict){
 p.rail=0;p.mag--;p.shield=0;recoilBody(p,u);
 if(predict)return;
 const o={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z},v=aim(p.yaw,p.pitch);
 p.stats.shots++;
 if(this.railLeg(p,o,v,320,0))p.stats.hits++
 }
 railLeg(p,o,v,range,depth){
 const at=t=>[o.x+v.x*t,o.y+v.y*t,o.z+v.z*t];
 for(let [k,min,max] of [['x',-46,46],['y',lavaY,vaultLimit],['z',-56,56]]){
 if(Math.abs(v[k])>1e-6)range=Math.min(range,((v[k]<0?min:max)-o[k])/v[k])
 }
 range=this.fieldRay(o,v,range);
 const field=this.wardHit(o,v,range,p.team);
 const remaining=range;
 if(field){range=field.t;if(!field.m.mirror)this.soak(field,150,13)}
 let [x,y,z]=at(range),back={x:-v.x,y:-v.y,z:-v.z},marks=[],hits=[];
 if(this.hooks.length)sever(this,o,{x,y,z},'rail');
 let entry=this.blockRay(o,v,range),exit=this.blockRay({x,y,z},back,range,true);
 if(entry<range)marks.push(at(entry));
 if(exit<range&&range-exit>entry+.1)marks.push(at(range-exit));
 for(let q of this.players)if(!q.dead&&q.team!==p.team&&q.id!==this.control){
 let b=this.rewind&&this.rewind[q.id]||q,h=b.crouch?1.16:1.85;
 let d=ray(o,v,box(b.x,b.y+h,b.z,.78,h,.78),range);
 if(d<range)hits.push([q,at(d),o.y+v.y*d>b.y+h-.39])
 }
 for(let m of this.sentries)if(m.team!==p.team&&ray(o,v,box(m.x,m.y+1.23,m.z,.86,1.23,.86),range)<range)this.damageSentry(m,150);
 for(let r of this.rounds)if(!r.spent&&roundHit(o,v,r,range)<range)this.detonate(r,p);
 const scored=hits.some(([q])=>!q.shield);
 this.event(depth?'railEcho':'rail',p.id,at(0),[x,y,z],marks,hits.map(h=>h[1]));
 for(let [q,point,head] of hits)this.bulletHit(p,q,head?225:150,head,v,at(0),point)
 if(field?.m.mirror&&depth<8){
 const bounce=this.reflect(field,v,13);
 this.railLeg(this.players[field.m.owner],bounce.o,bounce.v,remaining-range,depth+1)
 }
 return scored
 }
 fire(p,u,predict=false){
 // Round trip tolerance for the 0.1 ms cooldown in network snapshots.
 if(p.load>0||p.cd>.000051||!p.mag)return;
 if(gunType(p)===7){this.castHook(p,u,predict);return}
 if(gunType(p)>=5){this.launchRound(p,u,predict);return}
 if(gunType(p)===4){
 if(++p.rail===railTicks)this.railShot(p,u,predict);
 return
 }
 let stats=spiralStats(p.spin);
 p.mag--;p.cd=p.spiral?stats.interval:[.108,.188,.079][p.role];p.shield=0;
 recoilBody(p,u);
 if(predict)return;
 let spread=(p.spiral?(u.ads?.003:.012)+p.spin*.00011:u.ads?[.0024,.0008,.004][p.role]:[.009,.013,.012][p.role])+(u.run?.012:0)+(p.ground?0:.012),v=aim(p.yaw+(Math.random()-.5)*spread,p.pitch+(Math.random()-.5)*spread),o={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z};
 let near=this.blockRay(o,v,180),victim=null,head=false;
 for(let q of this.players)if(!q.dead&&q.team!==p.team&&q.id!==this.control){
 let b=this.rewind&&this.rewind[q.id]||q;
 let ht=b.crouch?1.16:1.85,d=ray(o,v,box(b.x,b.y+ht,b.z,.78,ht,.78),near);
 if(d<near){near=d;victim=q;head=o.y+v.y*d>b.y+ht-.39}
 }
 for(let m of this.sentries)if(m.hp>0&&m.team!==p.team){let d=ray(o,v,box(m.x,m.y+1.23,m.z,.86,1.23,.86),near);if(d<near){near=d;victim=m}}
 for(let m of this.mines)if(m.team!==p.team){let d=ray(o,v,mineBounds(m,.7),near);if(d<near){near=d;victim=m}}
 for(let r of this.rounds)if(!r.spent){
 let d=roundHit(o,v,r,near);
 if(d<near){near=d;victim=r}
 }
 const field=this.wardHit(o,v,near,p.team);
 if(field){
 const damage=p.spiral?stats.damage:Math.floor([28,43,21][p.role]*(field.t>55?.85:1));
 const force=gunForce(p,true);
 if(field.m.mirror)this.bounceShot(field,v,damage,180,0,force);
 else this.soak(field,damage,force);
 near=field.t;victim=null
 }
 let pt=[o.x+v.x*near,o.y+v.y*near,o.z+v.z*near];
 if(!victim&&!field)this.court.threat(this,p,v,near,false);
 if(victim&&victim.id!==undefined&&this.deflect(victim,v,pt)){
 this.court.clash(this,p,victim);
 p.stats.shots++;
 this.event('shot',p.id,...pt,false,u.seq||0,p.spiral?3:p.role,p.spin,o.x,o.y,o.z,false);
 return
 }
 p.stats.shots++;if(victim&&victim.id!==undefined&&!victim.shield)p.stats.hits++;
 this.event('shot',p.id,...pt,!!victim,u.seq||0,p.spiral?3:p.role,p.spin,o.x,o.y,o.z,near<179.999);
 if(victim){if(victim.uid!==undefined)this.detonate(victim,p);else if(victim.owner!==undefined&&victim.hp!==undefined)this.damageSentry(victim,p.spiral?stats.damage:[28,43,21][p.role]);else if(victim.owner!==undefined){victim.life=0;this.event('bang',victim.x,victim.y,victim.z,'mine')}
 else this.bulletHit(p,victim,p.spiral?Math.round(stats.damage*(head?1.55:1)):head?[66,91,47][p.role]:Math.floor([28,43,21][p.role]*(near>55?.85:1)),head,v,[o.x,o.y,o.z],pt)}
 }
 trap(p){
 let price=p.role===1?50:60;if(Math.abs(p.z)>42&&Math.abs(p.x)<4&&Math.abs(p.y-this.baseY)<.6||p.res+p.mag<price||!p.ground||p.lift>=0||dist(p,this.entry)<2||dist(p,this.outlet)<2||this.mines.some(m=>dist(m,p)<2)){this.event('deny',p.id);return}
 p.mag-=Math.max(0,price-p.res);p.res=Math.max(0,p.res-price);
 p.stats.mines++;this.mines.push({x:p.x,y:p.y,z:p.z,team:p.team,owner:p.id,life:65});this.event('mine',p.id)
 }


 // Build half-metre walkability maps from the same colliders as player movement.
 // One reverse search per destination serves every bot heading there.
 navigation(y){
 const N=184,coord=i=>i*.5-45.75,index=x=>Math.round((x+45.75)*2);
 const xy=k=>({x:coord(k%N),z:coord(Math.floor(k/N))});
 if(!this.maps||this.mapRev!==this.revision){this.maps=new Map();this.mapRev=this.revision}
 if(this.maps.has(y))return this.maps.get(y);
 let walk=new Uint8Array(N*N),goals=new Map(),paint=(b,pad,value)=>{
 let x0=Math.ceil(2*(b.x-b.w*.5-pad+45.75)),x1=Math.floor(2*(b.x+b.w*.5+pad+45.75));
 let z0=Math.ceil(2*(b.z-b.d*.5-pad+45.75)),z1=Math.floor(2*(b.z+b.d*.5+pad+45.75));
 for(let z=z0;z<=z1;z++)walk.fill(value,z*N+x0,z*N+x1+1)
 };
 const floor=b=>Room.cross&&Math.abs(b.y-y-Room.cross.T)<.001&&(b.k==='floor'||b.k==='seal');
 for(let b of this.floors[Math.floor(y/H)]||[])if(!b.off&&(floor(b)||b.y===y&&['ring','roof','floor','seal'].includes(b.k)))paint(b,0,1);
 for(let b of this.floors[Math.floor(y/H)]||[])if(!b.off&&!floor(b)&&b.y>y+.001&&b.y-b.h<y+1.83)paint(b,.48,0);
 // Keep a safety margin from open drop-offs. The near side of the arch is narrow.
 let copy=walk.slice();
 for(let i=0;i<copy.length;i++)if(copy[i]&&!(copy[i-1]&&copy[i+1]&&copy[i-N]&&copy[i+N])){
 let {x,z}=xy(i);
 if(Math.abs(x)>44.5||Math.abs(z)>44.5||Math.abs(x)<40.5&&Math.abs(z)<40.5)walk[i]=0
 }
 const nearest=p=>{
 let x=clamp(index(p.x),2,N-3),z=clamp(index(p.z),2,N-3),start=z*N+x;
 if(walk[start])return start;
 let best=-1,min=Infinity;
 for(let r=1;r<=16;r++){
 for(let j=Math.max(2,z-r);j<=Math.min(N-3,z+r);j++)for(let i=Math.max(2,x-r);i<=Math.min(N-3,x+r);i++){
 let k=j*N+i;if(!walk[k])continue;
 let d=(coord(i)-p.x)**2+(coord(j)-p.z)**2;if(d<min){best=k;min=d}
 }
 if(best>=0)return best
 }
 return -1
 };
 const offsets=[1,-1,N,-N,N+1,N-1,1-N,-1-N];
 const queue=new Uint16Array(N*N);
 const next=(p,target)=>{
 let start=nearest(p),end=nearest(target);
 if(end<0||start<0)return null;
 if(!goals.has(end)){
 let links=new Uint16Array(N*N),last=1;
 links[end]=end;queue[0]=end;
 for(let t=0;t<last;t++){
 let k=queue[t];
 for(let k2=0;k2<8;k2++){
 let off=offsets[k2];
 let n=k+off;
 if(!walk[n]||links[n])continue;
 if(Math.abs(off)>1&&Math.abs(off)!==N){
 let z=off>0?N:-N;if(!walk[k+z]||!walk[n-z])continue
 }
 links[n]=k;queue[last++]=n
 }}
 if(goals.size>=32)goals.delete(goals.keys().next().value);
 goals.set(end,links)
 }
 let links=goals.get(end);
 if(!links[start])return null;
 let k=start;
 for(let i=0;i<7&&k!==end;i++){
 let n=links[k],v=xy(n),clear=true;
 for(let j=1;j<=12;j++){
 let sx=index(p.x+(v.x-p.x)*j/12),sz=index(p.z+(v.z-p.z)*j/12);
 if(!walk[sz*N+sx]){clear=false;break}
 }
 if(!clear&&k!==start)break;
 k=n
 }
 return xy(k)
 };
 let map={next};this.maps.set(y,map);return map
 }
 route(p,target){
 let y=p.y<-.9?rimY:Math.round(p.y/H)*H;
 return this.navigation(y).next(p,target)
 }
 builder(p){
 // Use the same first-contact landing as human builders.
 const c=this.cursor,side=sign(p.team),seen=new Set();
 const board=this.forecast();
 const rows=Array.from({length:layers},()=>new Set());
 // The home tower is a race against the actual skyline. It can start
 // again whenever a takeover or a layer clear moves the highest roof.
 const front=(i,j)=>j*side===4.5&&Math.abs(i)<=1.5;
 let home=0,away=0,spire=0;
 for(let [i,j,h] of board.cells){
 rows[h].add(i*20+j);
 if(!front(i,j))away=Math.max(away,h+1);
 else if(h>=home){home=h+1;spire=i}
 }
 // A buried cell cannot be filled from above until its roof clears.
 // Work up to the lowest layer that is still open to vertical drops.
 let fill=0;
 for(;fill<layers;fill++){
 let buried=false;
 for(const [key,height] of board.levels)if(height>fill&&!rows[fill].has(key)){buried=true;break}
 if(!buried)break
 }
 const roof=board.highest,ours=roof&&roof.z*side>=4*S&&Math.abs(roof.x)<2*S;
 const defend=ours&&home>=Math.min(layers,Math.max(3,away+1));
 if(ours)spire=Math.floor(roof.x/S)+.5;
 // Leave the central approach open. Four flanking columns form low steps
 // around the roof while keeping the flag on top.
 const flank=(i,j)=>Math.abs(i-spire)===1&&j*side>=3.5;
 const parapet=home-1;
 let best=-Infinity,at=null;
 const turns=[0,1,3,2];
 for(let tip of [0,1,2,3])for(let roll of [0,1,2,3])for(let yaw of turns){
 const trial={shape:c.shape,x:0,z:0,r:(c.r+yaw)%4,tilt:(c.tilt+tip)%4,roll:(c.roll+roll)%4};
 const offsets=this.landing(trial,board.levels).pts;
 let minX=Math.min(...offsets.map(v=>v[0])),minZ=Math.min(...offsets.map(v=>v[1]));
 let key=offsets.map(([x,z,l])=>[x-minX,z-minZ,l].join(',')).sort().join('/');
 if(seen.has(key))continue;
 seen.add(key);
 for(let x=-4.5;x<5;x++)for(let z=-4.5;z<5;z++){
 trial.x=x;trial.z=z;
 let d=this.landing(trial,board.levels);if(!d.valid)continue;
 let top=0,capX,capZ,rise=0,ring=0,clear=0;
 let merit=-.85*(tip+roll+Math.min(yaw,4-yaw));
 const placed={};
 for(let [i,j,l] of d.pts){
 const h=d.y+l;
 // Match the last roof on a tie in room() and the queued landing preview.
 if(h+1>=top){
 top=h+1;capX=i;capZ=j
 }
 if(front(i,j))rise=Math.max(rise,h+1);
 if(home&&flank(i,j)&&h<parapet)ring++;
 placed[h]=(placed[h]||0)+1;
 merit+=h<=fill?36:-2*h;
 merit+=.14*side*j;
 for(let [u,v] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]]){
 if(rows[h].has(u*20+v))merit+=2;
 else if(Math.abs(u)>4.5||Math.abs(v)>4.5)merit+=1.75
 }
 }
 for(let h in placed)if(rows[h].size+placed[h]===100)clear++;
 // Prefer solid placements, but allow a bridge to win a layer or
 // escape a jam. A previous player's overhang remains on the board.
 if(d.gaps)merit-=30000+120*d.gaps;
 if(clear)merit+=100000*clear;
 else if(top===layers&&d.pts.some(([i,j,l])=>d.y+l===layers-1&&Math.abs(i)<=1.5&&Math.abs(j)<=1.5))continue;
 const takes=top>=Math.max(home,away)&&front(capX,capZ);
 if(!defend){
 // Prefer a new lead to a tie, a tie to a partial climb, and a
 // partial climb to preparing another support beside the spire.
 if(takes)merit+=top>away?16000:12000;
 if(rise>home)merit+=6000+900*(rise-home);
 else if(rise)merit+=400+7*rise;
 if(rise)merit-=12*Math.abs(capX);
 }else{
 if(top>=home&&!front(capX,capZ))merit-=1200;
 // Two shoulders directly below the crown, then their outward
 // returns. As a layer nears completion, stop spending stones on cover.
 if(ring&&top<home)merit+=(rows[fill].size<60?92:16)*ring;
 if(ring&&top===parapet)merit+=24;
 }
 merit-=Math.max(0,top-Math.max(4,away+1))*6;
 if(merit>best){best=merit;at={x,z,r:trial.r,tilt:trial.tilt,roll:trial.roll}}
 }
 }
 return at||{x:c.x,z:c.z,r:c.r,tilt:c.tilt,roll:c.roll}
 }
 deployBots(){
 const prior=this.runners;
 this.runners=new Set();
 for(let side of [0,1]){
 const team=this.players.filter(p=>p.team===side&&p.bot&&!p.dead&&p.id!==this.control);
 // Keep a close defender on the objective. Spread the rest across both
 // flanks instead of putting every defender on the same square.
 const cost=p=>Math.min(Math.abs(p.y-this.entry.y),Math.abs(Math.abs(p.y-this.entry.y)-H)+.55)*9+
 dist(p,this.entry)-(prior.has(p.id)?17:0)+(p.role===3?180:0);
 const defending=this.control>=0&&this.players[this.control].team===side;
 const mobile=team.filter(p=>p.role!==3);
 const count=Math.max(1,Math.ceil(mobile.length*(defending?.19:.4)));
 for(let p of (mobile.length?mobile:team).slice().sort((a,b)=>cost(a)-cost(b)).slice(0,count))this.runners.add(p.id);
 const wings=mobile.filter(p=>!this.runners.has(p.id));
 const rails=team.filter(p=>p.role===3&&!this.runners.has(p.id));
 rails.forEach((p,i)=>p.post=i);
 // Keep each flank assigned while its guard is still alive and close.
 // Replacing a casualty must not pull the other guard off the roof.
 for(let slot=0;slot<Math.min(2,wings.length);slot++){
 const spot=this.guardRoof(side,slot);
 if(!spot)break;
 const trip=p=>Math.hypot(p.x-spot.x,p.z-spot.z,p.y-spot.y)-(p.post===slot?9:0);
 let k=slot;
 for(let j=slot+1;j<wings.length;j++)if(trip(wings[j])<trip(wings[k]))k=j;
 wings.splice(slot,0,wings.splice(k,1)[0])
 }
 wings.forEach((p,i)=>p.post=i)
 }
 }
 guardRoof(team,post){
 const f=this.entry;
 if(!this.highest||Math.abs(f.z)<4*S||post>1)return null;
 if(this.control>=0?this.players[this.control].team!==team:sign(team)*f.z<0)return null;
 const center=Math.floor(f.x/S)+.5,j=Math.floor(f.z/S)+.5;
 const slots=[];
 for(const wing of [sign(team),-sign(team)]){
 const i=center+wing,y=this.height(i,j)*H;
 if(!y||y>f.y-H||y<f.y-2*H)continue;
 // The inward corner keeps the takeoff clear of the large side piers.
 slots.push({x:i*S-2.35*wing,y,z:j*S+Math.sign(j)*2.35})
 }
 return slots[post]||null
 }
 perimeter(p,level){
 // The two flanks bracket the approach. Long guns take the transverse
 // galleries for a shot across the roof instead of looking along a wall.
 const f=this.entry,along=Math.abs(f.z)>=Math.abs(f.x),slot=p.post||0;
 const hand=(slot%2?-1:1)*sign(p.team),lane=Math.floor(slot/2);
 if(p.role===3){
 const a=hand*40.8,b=Math.sign((along?f.z:f.x)||1)*(lane%2?7:21);
 return along?{x:a,z:b}:{x:b,z:a}
 }
 const off=[7,13,20,26][lane%4];
 let edge=along?f.x:f.z;
 if(!this.highest)edge=dropIn.j*S;
 const slide=(Math.floor(this.t/3.6+slot*.37)%2?1:-1)*1.65;
 const a=clamp(edge+hand*off+slide,-38,38);
 let b=Math.sign(along?f.z:f.x)*(lane%2?42.4:40.75);
 const post=along?{x:a,z:b}:{x:b,z:a};
 // Prefer an actual roof near the objective if the new ring supports a
 // connected approach. Always use a solid corner away from the open hatch.
 if(this.highest&&level===f.y&&lane<2){
 const i=Math.floor(f.x/S)+.5+(along?hand:0),j=Math.floor(f.z/S)+.5+(along?0:hand);
 if(this.height(i,j)*H===level){
 const roof={x:i*S+2.35*hand,z:j*S+2.35*hand};
 if(this.route(p,roof))return roof
 }}
 return post
 }
 // The service shafts give bots the same vertical Hunt Jump route as
 // players. Charge on the bypass, step off, launch, then steer onto the lip.
 climbBot(p){
 const h=p.ascent;
 if(this.t>h.until||p.dead||p.lift>=0||Math.abs(p.z-h.z)>2.35){
 p.ascent=null;return null
 }
 const a=h.side,dir=Math.abs(p.x),u={yaw:0,pitch:1.52};
 if(h.air){
 if(p.ground){p.ascent=null;return null}
 u.x=p.y>h.to||p.vy<=0?a:0;
 if(p.vy<-21)u.jump=true;
 return u
 }
 if(p.charge<h.charge){u.wind=true;return u}
 if(dir>42.98){u.wind=true;u.x=-a;return u}
 u.launch=true;h.air=true;return u
 }
 // From the lower gallery, runners can enter the top room and
 // Huntjump straight through its open roof. Fall back to the side shafts
 // if this roof is sealed or cut off from the gallery.
 roofApproach(p,target){
 if(!Room.cross||!this.highest)return null;
 const x=(Math.floor(target.x/S)+.5)*S,z=(Math.floor(target.z/S)+.5)*S;
 const hatch=this.gates.get([x,target.y,z].join(','));
 if(!hatch||hatch.sealed)return null;
 const pad=Math.abs(z)>=Math.abs(x)?{x,z:z+Math.sign(z)*2}:{x:x+Math.sign(x)*2,z};
 if(dist(p,pad)<.46&&p.ground){
 const need=tapTicks+Math.ceil((H+3)/maxRange*(chargeTicks-tapTicks));
 const launch=p.charge>=need&&p.jet>=huntTicks*(need-tapTicks)/(chargeTicks-tapTicks);
 if(launch)p.leaping=true;
 return {action:{yaw:Math.atan2(target.x-x,z-target.z),pitch:1.52,wind:!launch,launch}}
 }
 const path=this.route(p,pad);
 if(path)return {path};
 return null
 }
 bot(p){
 let u={yaw:p.yaw,pitch:p.pitch},side=sign(p.team);
 if(p.id===this.control){
 let c=this.cursor;
 if(p.spearCount&&this.tick%30===p.id%30){
 let origin=this.spearHeight();
 for(let q of this.players){
 if(q.dead||q.team===p.team||q.shield||Math.abs(q.x)>R||Math.abs(q.z)>R)continue;
 let time=(origin-q.y-1.6)/96,x=q.x+q.vx*time*.78,z=q.z+q.vz*time*.78;
 if(Math.abs(x)>R||Math.abs(z)>R||time<=0)continue;
 if(this.blockRay({x,y:origin,z},{x:0,y:-1,z:0},time*96)<time*96)continue;
 u.spear=[x,z];break
 }
 }
 if(c.hard)return u;
 if(!p.plan||p.plan.uid!==c.uid)p.plan={uid:c.uid,...this.builder(p)};
 let plan=p.plan;
 let rotating=c.tilt!==plan.tilt||c.roll!==plan.roll||c.r!==plan.r;
 if(this.tick%9===0){
 // Rotate in clear space before moving to the perimeter. The ordinary input
 // path retains the slow turns, swept contacts and the player's drop physics.
 if(rotating&&Math.max(Math.abs(c.x),Math.abs(c.z))<=2.5){
 u.tilt=c.tilt!==plan.tilt;u.roll=c.roll!==plan.roll;
 if(c.r!==plan.r)u.rot=(plan.r-c.r+4)%4===3?-1:1
 }else{
 u.dx=Math.sign((rotating?.5:plan.x)-c.x);u.dz=Math.sign((rotating?.5:plan.z)-c.z)
 }
 }
 u.drop=this.drops.length<maxDrops&&c.fall<9.3&&!rotating&&c.x===plan.x&&c.z===plan.z&&this.landing().valid;
 return u
 }
 if(p.ascent){
 const movement=this.climbBot(p);
 if(movement)return movement
 }
 // Redistribute the objective role when a player joins or a runner dies.
 let runner=this.runners.has(p.id);
 let target=this.entry,range=dist(p,target),dzFlag=target.y-p.y;
 let defend=this.defending(p)&&runner;
 let contest=(runner||p.leaping)&&!this.defending(p);
 let goal=null,leap=false,waiting=false;
 const perch=runner||p.role===3?null:this.guardRoof(p.team,p.post);
 if(p.ground)p.perch=null;
 if(p.lock&&p.y<1&&p.x>32){
 return {yaw:Math.PI/2,pitch:0,z:1,run:true}
 }
 let level=p.y<-.9?rimY:Math.round(p.y/H)*H;
 const above=level===target.y+H;
 if(p.lift>this.flagLift)return u;
 if(p.lift>=2&&p.lift<this.flagLift){
 p.routeLift=null;
 let lift=this.lifts[p.lift];
 if((Math.abs(dzFlag)<.12||lift.k==='express'&&Math.abs(dzFlag)<=16||!contest&&Math.abs(lift.y/H-Math.round(lift.y/H))<.001)&&Math.abs(lift.dy)<.02)goal={x:Math.sign(p.x)*44.1,z:p.z};
 else waiting=true
 }else if(Math.abs(p.z)>44.2&&Math.abs(p.x)<9.6){
 if(Math.abs(this.baseY-this.baseTarget)>.03&&p.lift>=0)waiting=true;
 else goal={x:Math.abs(p.z)>45.5?0:clamp(p.x,-2,2),z:Math.sign(p.z)*(Math.abs(p.x)>2.1?48:42.6)}
 }else if(defend&&range<3.2&&Math.abs(dzFlag)<.5){
 // A friendly runner can hold this roof, engage intruders and keep the keeper in place.
 goal=p;waiting=true
 }else if(contest&&level===target.y&&Math.abs(dzFlag)<.25&&range<2.8){
 goal=target;u.use=true
 }else{
 let dest;
 const climb=runner&&level===target.y-H&&!p.leaping&&Math.abs(p.y-level)<1&&this.roofApproach(p,target);
 if(climb&&climb.action)return climb.action;
 if(climb)goal=climb.path;
 else if(!contest&&p.res+p.mag<12&&Math.abs(p.y-this.baseY)<.1){
 dest={x:0,z:side*43.8};if(dist(p,dest)<1.3)goal={x:0,z:side*49}
 }else if(perch&&level===perch.y&&this.route(p,perch)){
 if(dist(p,perch)<1.1)waiting=true;
 else dest=perch
 }else if(perch&&(level===target.y||above)&&!p.leaping&&p.ground){
 dest={x:perch.x,z:Math.sign(perch.z)*40.78};
 if(dist(p,dest)<.94){leap=true;p.perch=perch}
 }else if(level>=0&&level<target.y&&(runner||p.role===3||level<target.y-H)&&Math.abs(p.y-level)<1&&!p.leaping){
 // Rejoin a rising battle without waiting for a full lift cycle.
 const rise=Math.min(2*H,target.y-level);
 const side=p.x<0?-1:1;
 const bay=Math.sign(p.z||1)*(Math.abs(p.z)>22?30:14);
 dest={x:44.05*side,z:bay};
 if(dist(p,dest)<.66&&p.ground&&p.lift<0){
 const charge=tapTicks+Math.ceil((rise+1.75)/maxRange*(chargeTicks-tapTicks));
 if(p.jet>=huntTicks*(charge-tapTicks)/(chargeTicks-tapTicks)){
 p.ascent={side,z:bay,charge,to:level+rise,until:this.t+4};
 p.hop=null;return this.climbBot(p)
 }
 waiting=true
 }
 }else if(level<0||level>target.y+H){
 // Commit to an actual stop. Running back to a base on a different
 // storey used to strand entire teams after the flag rose.
 if(!p.routeLift||p.routeLift.from!==level||p.routeLift.to!==target.y||p.routeLift.until<this.t){
 let route={from:level,to:target.y,until:Infinity,cost:Infinity,id:2};
 for(let i=2;i<6;i++){
 let lift=this.lifts[i],bay={x:Math.sign(lift.x)*44.1,z:lift.z};
 let trip=dist(p,bay)/6.7;
 const phase=this.t/1.82+(i-2)*16.5;
 for(let k=0;k<serviceStops.length;k++){
 if(serviceStops[k]!==level)continue;
 let wait=(k-phase)%serviceStops.length;
 if(wait*1.82+.6<trip)wait+=serviceStops.length;
 let stops=1;
 while(stops<serviceStops.length&&serviceStops[(k+stops)%serviceStops.length]!==target.y)stops++;
 let cost=(wait+stops)*1.82+.05*dist(target,bay);
 if(cost<route.cost)Object.assign(route,{cost,id:i,until:this.t+wait*1.82+1})
 }}
 p.routeLift=route
 }
 let lift=this.lifts[p.routeLift.id];
 dest={x:Math.sign(lift.x)*44.1,z:lift.z};
 if(dist(p,dest)<.75){
 if(Math.abs(lift.y-level)<.05&&Math.abs(lift.dy)<.01)goal=lift;
 else waiting=true
 }
 }else if(contest||defend){
 p.routeLift=null;
 let x=target.x,z=target.z;
 if(!this.highest)dest={x:-42.25,z:-4};
 else{
 // Prefer a connected roof. When a gap interrupts the path, find a clear jump lane.
 let walk=above?null:this.route(p,target);
 if(walk)goal=walk;
 else{
 if(!p.takeoff||p.takeoff.rev!==this.revision||p.takeoff.y!==level){
 let choices=[];
 for(let s of [-1,1])for(let t of [-38,-30,-24,-18,-12,-6,0,6,12,18,24,30,38]){
 for(let v of [{x:40.75*s,z:t},{z:40.75*s,x:t}]){
 if(this.around(v,level).some(b=>b.y>level+.01&&b.y-b.h<level+2&&overlap(v,b,.55)))continue;
 if(Math.abs(v.x)>40&&[12,30].includes(Math.abs(t)))continue;
 choices.push(v)
 }}
 for(let [a,b,l] of this.cells)if((l+1)*H===level&&dist({x:a*S,z:b*S},target)>2)choices.push({x:a*S,z:b*S});
 choices.sort((a,b)=>dist(a,target)+dist(a,p)*.07-dist(b,target)-dist(b,p)*.07);
 let best=choices.find(v=>dist(v,target)<22.8&&this.route(p,v));
 p.takeoff={rev:this.revision,y:level,point:best}
 }
 dest=p.takeoff.point;
 if(!dest)contest=false
 }
 }
 if(!goal&&dest&&dist(p,dest)<.8&&range<=23&&(Math.abs(dzFlag)<.25||above)&&p.ground)leap=true;
 }else{
 p.routeLift=null;
 dest=this.perimeter(p,level);
 if(dist(p,dest)<.7)waiting=true
 }
 if(!dest&&!goal){
 let corners=[[-42.25,42.25],[-42.25,-42.25],[42.25,-42.25],[42.25,42.25]];
 let pos=corners[p.patrol];
 if(Math.hypot(pos[0]-p.x,pos[1]-p.z)<1.7){
 p.patrol=(p.patrol+p.direction+4)%4;pos=corners[p.patrol]
 }
 dest={x:pos[0],z:pos[1]}
 }
 if(!p.brain&&!p.rail&&!contest&&!defend&&!goal&&!waiting&&p.ground&&p.lift<0&&level>=0&&Math.abs(p.y-level)<.01&&p.jet>265&&dist(p,dest)>14&&!p.hop&&(this.tick+p.id*5)%24===0)this.shortcut(p,dest,level);
 if(!goal&&!leap&&!waiting){
 let key=dest.x+','+dest.z+','+level+','+this.revision;
 if(!p.node||p.pathKey!==key||this.tick%5===p.id%5||dist(p,p.node)<.38){
 p.pathKey=key;p.node=this.route(p,dest)
 }
 goal=p.node||dest
 }
 }
 if(p.hop&&(contest||defend||leap||!p.ground||p.hop.rev!==this.revision||Math.abs(p.hop.y-p.y)>.15))p.hop=null;
 if(p.hop){
 const b=p.hop,n=dist(p,b),need=tapTicks+Math.round((chargeTicks-tapTicks)*n/maxRange);
 if(n<7||n>maxRange||p.charge>=need&&!this.clearArc(p,b))p.hop=null;
 else{
 u.yaw=Math.atan2(b.x-p.x,p.z-b.z);u.pitch=0;
 if(p.charge>=need){u.launch=true;p.hop=null}else u.wind=true;
 return u
 }
 }
 if(p.leaping&&!p.ground){
 const spot=p.perch||target,distance=dist(spot,p);
 let yaw=Math.atan2(spot.x-p.x,p.z-spot.z);
 // Brake over the pad and steer through the final eight-metre drop.
 const speed=((spot.x-p.x)*p.vx+(spot.z-p.z)*p.vz)/Math.max(distance,.1);
 return {yaw,pitch:-.5,use:!p.perch,z:p.dash?0:clamp(distance*2.7-speed,-1,1)}
 }
 if(p.ground)p.leaping=false;
 if(leap){
 let aimX=(p.perch||target).x,aimZ=(p.perch||target).z;
 if(!this.highest){
 let t=this.t+Math.sqrt(range/maxRange)*1.4+(above?.8:0);
 aimX=dropIn.i*S+1.4*Math.cos(t*.46);aimZ=dropIn.j*S+1.85*Math.sin(t*.46)
 }
 let n=Math.hypot(aimX-p.x,aimZ-p.z),need=Math.min(chargeTicks,tapTicks+Math.ceil((chargeTicks-tapTicks)*n/maxRange));
 u.yaw=Math.atan2(aimX-p.x,p.z-aimZ);u.pitch=0;
 if(p.charge>=need&&p.jet>=(need-tapTicks)*huntTicks/(chargeTicks-tapTicks)){u.launch=true;p.leaping=true}
 else u.wind=true;
 return u
 }
 goal=waiting?p:goal||p;
 let dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz),tx=dx/Math.max(.92,d),tz=dz/Math.max(.92,d);
 const marksman=p.role===3&&!runner&&!(Math.abs(p.x)<9.6&&Math.abs(p.z)>45.4);
 let prev=p.brain;
 if((this.tick+p.id)%10===0||p.seen===0){
 const eye={x:p.x,y:p.y+(p.crouch?.94:1.54),z:p.z};
 let vis=null;
 const candidates=[];
 for(const q of this.players){
 if(q.team===p.team||q.dead||q.id===this.control||q.shield)continue;
 const n=dist(q,p);
 if(n>(marksman?105:[42,60,78][this.skill]))continue;
 const guard=marksman&&dist(q,target)<=15&&Math.abs(q.y-target.y)<10;
 // Nearby attackers can interrupt a sniper. Otherwise prefer the flag
 // perimeter, including a guard across the pit, over a nearer passerby.
 candidates.push({q,guard,cost:n+(prev&&prev.id===q.id?-5:0)-(guard?72:0)-(n<9?115:0)})
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 for(let {q,guard} of candidates.slice(0,6)){
 const v=unit(eye,{x:q.x,y:q.y+(q.crouch?.79:1.28),z:q.z});
 if(marksman&&this.fieldRay(eye,v,v.l)<v.l-.05)continue;
 const echo=marksman&&p.scan>0&&v.l<=80;
 if(!echo&&this.blockRay(eye,v,v.l)<v.l-.05)continue;
 vis=q;
 if(marksman){
 // Echo lasts two seconds. Once a guard breaks contact, finish the
 // charge at the last known point rather than tracking through walls.
 p.railMark={id:q.id,x:q.x,y:q.y,z:q.z,vx:0,vy:0,vz:0,crouch:q.crouch,until:this.t+5}
 }
 break
 }
 if(!vis&&marksman&&p.rail&&p.railMark&&p.railMark.until>this.t){
 const mark=p.railMark,enemy=this.players[mark.id];
 if(!enemy.dead&&!enemy.shield&&enemy.id!==this.control)vis=mark
 }
 p.brain=vis;p.seen=1;
 if(vis&&(!prev||prev.id!==vis.id))p.delay=(.74-.17*this.skill)*(.85+Math.random()*.55)
 }
 let q=p.brain;p.delay-=dt;
 if(q&&(q.dead||q.id===this.control||q.shield))p.brain=q=null;
 // Do not dump a charge just because a guardian ducked away. The flag
 // is public. Cover its landing pad between sightings, never the spawn field.
 const watch=marksman&&Math.abs(p.z)<44.6&&range>14&&range<94&&Math.abs(dzFlag)<=H+.2;
 if(!q&&watch&&(p.rail||this.control>=0&&!this.defending(p))){
 q={x:target.x,y:target.y,z:target.z,vx:0,vy:0,vz:0}
 }
 let n=q?dist(q,p):Infinity;
 if(contest&&n>24)q=null;
 if(q){
 // Track a slightly old position, slew into aim and fire short bursts.
 let lag=[.2,.135,.075][this.skill],err=[1.55,1.08,.72][this.skill]*(.48+n*.022),angle=this.t*5+p.id*37;
 if(marksman&&n>=12){
 // Brace for the last part of a five-second charge. Moving targets
 // can still sidestep the shot, especially at long range.
 lag*=.7;err=[1.6,.96,.58][this.skill]*(.29+n*.0065);
 if(p.rail>railTicks*.78&&p.ground&&Math.abs(p.z)<44.6)tx=tz=0
 }
 let desired=Math.atan2(q.x-p.x-q.vx*lag+Math.sin(angle)*err,p.z-q.z+q.vz*lag+Math.cos(angle*1.6)*err);
 let pitch=Math.atan2(q.y-p.y-q.vy*lag+(q.crouch?.63:1.05)-(p.crouch?.94:1.58)+Math.cos(angle*1.32)*err,Math.max(.1,n));
 let turn=Math.atan2(Math.sin(desired-p.yaw),Math.cos(desired-p.yaw)),rate=.04+this.skill*.019;
 u.yaw=p.yaw+clamp(turn,-rate,rate);u.pitch=p.pitch+clamp(pitch-p.pitch,-rate,rate);
 u.fire=p.delay<=0&&Math.abs(turn)<.16&&((this.t+p.id*.37)%1.19)<(.39+.105*this.skill);
 u.ads=n>15;u.run=contest;
 if(n>23&&!contest&&p.cd>.02)u.crouch=true
 }else{u.yaw=d>.2?Math.atan2(tx,-tz):p.yaw;u.pitch=0;u.run=true;u.reload=p.mag<12}
 u.x=tx*Math.cos(u.yaw)+tz*Math.sin(u.yaw);u.z=tx*Math.sin(u.yaw)-tz*Math.cos(u.yaw);
 if(!p.watch||this.tick-p.watch.tick>=105){
 let stalled=p.watch&&!waiting&&p.lift<0&&dist(p,p.watch)<.9&&p.ground;
 p.watch={x:p.x,z:p.z,tick:this.tick};
 if(stalled){p.node=null;p.takeoff=null;p.blocked=30;p.routeLift=null}
 }
 if(p.ground&&!waiting&&d>.45&&Math.hypot(p.vx,p.vz)<.35)p.blocked++;else if(p.blocked<29)p.blocked=0;
 if(p.blocked>28){
 p.node=null;u.jump=true;p.blocked=0;
 p.patrol=(p.patrol+p.direction+4)%4
 }
 if(!p.ground&&p.vy<-20&&this.tick%3===0&&this.blockRay(p,{x:0,y:-1,z:0},-p.vy*.12)<-p.vy*.12)u.jump=true;
 if(p.role===3){
 // Hunters carry a close-range fallback while racing to the objective.
 u.spiral=contest||!!q&&n<10&&p.rail<railTicks*.8;
 if(!u.spiral){
 u.fire=!!q&&(p.delay<=0||p.rail>0);
 u.reload=!u.fire&&p.mag<2
 }
 }
 if(p.role===0){
 // Occasional splash pressure against cover. Do not send explosives
 // at a point-blank threat or into the shooter's own door frame.
 u.launcher=0;
 if(q&&u.fire&&n>11&&n<31&&p.mag>=6&&!p.cd&&p.ground&&Math.abs(p.z)<44&&
 this.t>=(p.tubeReady||0)&&(this.tick+13*p.id)%150<51){
 const grenade=n<18&&Math.abs(q.y-p.y)<3;
 const v=aim(u.yaw,u.pitch);
 if(this.blockRay({x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z},v,8)>=8){
 u.launcher=grenade?6:5;
 u.pitch+=grenade?Math.atan((7.5*n/21-3)/21):-.015;
 p.tubeReady=this.t+8
 }
 }
 }
 u.blade=p.role!==2&&!!q&&n<2.35&&Math.abs(q.y-p.y)<1.4;
 if(u.blade){u.fire=false;u.ads=false;
 if(!p.recovery&&p.delay<=0&&Math.abs(Math.atan2(Math.sin(Math.atan2(q.x-p.x,p.z-q.z)-u.yaw),Math.cos(Math.atan2(q.x-p.x,p.z-q.z)-u.yaw)))<.5){
 const sweeping=p.id%3===0&&p.role!==1;
 const allyNear=sweeping&&this.players.some(f=>f!==p&&f.team===p.team&&!f.dead&&f.id!==this.control&&Math.abs(f.y-p.y)<1.9&&dist(f,p)<3.15);
 if(sweeping&&!allyNear&&p.draw<fangTicks)u.draw=true;
 // Let the charge lapse if an ally has just stepped into a loaded arc.
 else if(!allyNear||p.draw<fangTicks){u.cut=p.role===1&&p.id%3===0?2:1;u.sxCut=u.cut===2?1:0;u.syCut=0}}}
 u.skill=!p.skillCD&&(p.role===3?marksman&&p.rail>=railTicks*.65:p.role===2?this.players.some(q=>!q.dead&&q.hp<65&&p.team===q.team&&dist(p,q)<10):!!q);
 if(p.role===1){
 let hook=this.hooks.find(h=>h.owner===p.id);
 u.launcher=hook&&n>3||q&&n>6&&n<19&&!p.cd&&p.mag>=4&&(this.tick+13*p.id)%330<46?7:0;
 if(u.launcher===7){u.ads=false;if(hook)u.fire=true}
 u.sentry=p.ground&&p.lift<0&&p.res>=45&&this.tick%185===p.id&&
 (!!q||this.defending(p)&&range<16)&&!this.sentries.some(m=>m.owner===p.id);
 }
 u.trap=p.role===1&&p.ground&&p.res>=50&&Math.abs(p.z)<19&&this.tick%180===p.id&&!this.mines.some(m=>m.owner===p.id);
 if(this.rounds.length&&!u.blade&&!p.strike&&!p.load&&p.mag&&!p.rail)this.defendRocket(p,u);
 return u
 }
 defendRocket(p,u){
 // React only to an approaching flare in view, allowing a closing rocket
 // time to cross a room before a defender can respond.
 const eye={x:p.x,y:p.y+(p.crouch?.94:1.58),z:p.z};
 for(const r of this.rounds){
 if(!r.heavy||r.spent||r.team===p.team)continue;
 const lag=.57+.085*((p.id*5+r.uid)%8)-.09*this.skill;
 if(warhead.life-r.life<lag)continue;
 const v=unit(eye,r);
 if(v.l>31||v.l<2||v.x*r.vx+v.y*r.vy+v.z*r.vz>-warhead.speed*.78)continue;
 const turn=Math.atan2(v.x,-v.z)-p.yaw,delta=Math.atan2(Math.sin(turn),Math.cos(turn));
 if(Math.abs(delta)>1.12||this.blockRay(eye,v,v.l)<v.l-.2)continue;
 const target=Math.asin(v.y),rate=.036+.012*this.skill;
 const yaw=p.yaw+clamp(delta,-rate,rate);
 const side=u.x||0,forward=u.z||0,angle=yaw-u.yaw;
 u.x=side*Math.cos(angle)-forward*Math.sin(angle);
 u.z=side*Math.sin(angle)+forward*Math.cos(angle);
 u.yaw=yaw;u.pitch=p.pitch+clamp(target-p.pitch,-rate,rate);
 u.launcher=0;u.spiral=p.role===3;u.ads=true;u.reload=false;
 u.fire=Math.abs(delta)<.048&&Math.abs(target-p.pitch)<.048;
 return
 }
 }
 weaponTimers(p){
 p.cd=Math.max(0,p.cd-dt);
 if(p.load>0){p.load=Math.max(0,p.load-dt);if(!p.load){let r=Math.min(p.res,30-p.mag);p.mag+=r;p.res-=r}}
 }
 trigger(p,u,predict=false){
 const lodged=this.fangs.some(f=>f.owner===p.id);
 if(lodged){
 if(u.blade!==undefined)p.blade=!!u.blade;
 p.draw=p.strike=p.brace=0;
 if(p.blade){
 if(p.recovery)p.recovery--;
 if(u.cut){this.releaseFang(p.id,predict);p.recovery=0;p.cd=0}
 return
 }
 }
 if(bladeInput(p,u)&&!predict){
 this.court.threat(this,p,aim(p.yaw,p.pitch),3.6,true);
 this.event('cut',p.id,p.cut)
 }
 if(p.role===2&&p.blade){
 p.spin=0;
 if(!predict&&u.cut&&!p.cd)this.throwShots(p);
 return
 }
 if(!p.strike&&u.launcher!==undefined)p.launcher=p.role===1&&u.launcher===7?7:p.role===0&&(u.launcher===5||u.launcher===6)?u.launcher:0;
 if(!p.strike&&u.spiral!==undefined)p.spiral=!!u.spiral;
 if(!u.fire||p.blade||gunType(p)!==7)p.releaseReel=false;
 if(!predict&&this.hooks.length){
 let active=this.hooks.find(h=>h.owner===p.id);
 if(active)active.reel=!p.blade&&gunType(p)===7&&!!u.fire
 }
 if(gunType(p)!==4||p.blade||!u.fire||p.load||!p.mag||u.reload)p.rail=0;
 if(!p.spiral||p.blade||!u.fire||p.load||!p.mag||u.reload)p.spin=0;
 if(!p.blade&&(!p.mag||u.reload)&&p.mag<30&&p.res&&!p.load){p.load=1.55;if(!predict)this.event('load',p.id)}
 if(!p.blade&&gunType(p)===5&&u.heavy){
 if(p.heavy>0&&(u.reload||p.load||p.mag<warhead.ammo))p.heavy=0;
 this.chargeRocket(p,u,predict);
 return
 }
 if(p.heavy>0&&!p.blade&&gunType(p)===5&&!p.load&&!u.reload){
 // A missing network command is neither a release nor another charging tick.
 if(u.launcher===undefined&&u.heavy===undefined)return;
 this.releaseRocket(p,u,predict);
 return
 }
 p.heavy=0;
 if(!p.blade&&gunType(p)===6&&u.sticky){
 if(!p.load&&p.cd<=.000051)this.launchRound(p,u,predict);
 return
 }
 if(!p.blade&&u.fire){
 this.rewind=u.rewind||null;this.fire(p,u,predict);this.rewind=null;
 if(p.spiral&&!p.load&&p.mag)p.spin=Math.min(90,p.spin+1)
 }
 }
 predict(p,u){
 // Replay against the same timed lift positions as the host. A snapshot
 // resets deckTime before unacknowledged inputs are applied again.
 this.moveDecks(this.deckTime+dt);
 updateBrace(p,u,this.fangs.some(f=>f.owner===p.id));
 p.jet=Math.min(huntTicks,p.jet+1);
 this.weaponTimers(p);this.move(p,u,true);
 if(u.hatch||p.unseal)this.toggleHatch(p,u,true);
 if(u.rig||p.rigTicks)this.rigBomb(p,u,true);
 let mag=p.mag;
 this.trigger(p,u,true);
 return p.mag<mag
 }
 step(inputs={}){
 if(this.over)return;
 this.pushes=[];if(this.control>=0)this.players[this.control].stats.control++;
 this.tick=(this.tick||0)+1;this.t=this.tick*dt;this.time=matchDuration-this.t;this.updateLifts();this.syncFangs();
 this.court.tick(this,inputs);
 if(this.tick%30===1)this.deployBots();
 for(let p of this.players)if(!p.dead)p.jet=Math.min(huntTicks,p.jet+1);
 for(const c of this.drops)this.advanceStone(c);
 const steering=this.tower&&this.tower.time<this.tower.limit;
 if(this.tower){
 const keeper=this.players[this.control],u=keeper&&!keeper.bot?inputs[this.control]||{}:{};
 this.stepTower(u);
 if(steering){
 if(this.cursor)this.previousPoses.set(this.cursor,this.cursor.poses);
 if(keeper&&(u.exit||this.t>=this.end))this.exit();
 else if(keeper&&u.spear)this.throwSpear(keeper,u.spear)
 }
 }
 if(!steering){
 if(this.cursor){
 let p=this.players[this.control>=0?this.control:this.cursor.owner];
 this.command(p,this.control<0?{}:p.bot?this.bot(p):inputs[p.id]||{});
 if(this.cursor&&this.cursor.hard)this.dispatch(p)
 }}
 for(let p of this.players)if(!p.dead&&p.id!==this.control)updateBrace(p,p.bot?null:inputs[p.id],this.fangs.some(f=>f.owner===p.id));
 // Apply the latest look before any shooter resolves a hit this tick,
 // including shooters that precede the Medic in player order.
 for(const m of this.wards)if(m.carried){
 const p=this.players[m.owner],u=inputs[m.owner];
 carryWard(m,p,u&&Number.isFinite(u.yaw)&&Number.isFinite(u.pitch)?u:p)
 }
 for(let p of this.players){
 if(p.dead){
 // Carry the fallen view a short distance through the same wall checks.
 const v=this.verdict;
 if(v?.loser===p.id&&!v.result){
 // A judged body follows decks, stones and gravity with no player control.
 // Never root a kneel in thin air after a mid-jump hit or a layer clear.
 if(!v.drowned){
 this.move(p,{yaw:p.yaw,pitch:p.pitch,crouch:p.crouch},true);
 if(!p.ground)v.kneelAt=null;
 else if(v.kneelAt==null)v.kneelAt=this.t;
 if(p.y<=lavaY+.05){p.y=lavaY;v.drowned=true}
 }
 }else if(p.dead>2.96&&this.exile?.id!==p.id&&(p.kx||p.kz))this.move(p,{yaw:p.yaw,pitch:p.pitch,crouch:p.crouch},true);
 if(!this.court.wait(this,p,dt))this.spawn(p);continue
 }
 if(this.control===p.id)continue;
 let u=p.bot?this.bot(p):inputs[p.id]||{yaw:p.yaw,pitch:p.pitch};
 if(p.bot&&this.wards.length)this.vaultWard(p,u);
 for(let k of ['shield','boost','hurt','lock','skillCD','scan','guard'])p[k]=Math.max(0,p[k]-dt);
 if(!p.hurt)p.hp=Math.min(100,p.hp+dt*6);
 this.weaponTimers(p);
 this.move(p,u);if(p.dead)continue;
 if(p.y<=lavaY+.05){this.hurt(p,p,200,false,null,false,null,true);continue}
 if(!p.lock&&!this.defending(p)&&dist(p,this.entry)<1.72&&p.y>=this.entry.y-.08&&p.y<this.entry.y+1.55&&(u.use||u.jump||p.lift===this.flagLift||(!p.ground&&p.vy<0&&p.y<this.entry.y+.45))){this.enter(p);continue}
 if(u.skill&&!p.skillCD){
 p.skillCD=18;
 if(p.role===0)p.guard=4;
 if(p.role===1)p.scan=8;
 if(p.role===3)p.scan=2;
 if(p.role===2)for(let q of this.players)if(!q.dead&&q.team===p.team&&Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<11){if(q!==p)p.stats.healed+=Math.min(50,100-q.hp);q.hp=Math.min(100,q.hp+50)}
 this.event('skill',p.id,p.role)
 }
 if(u.sentry)this.plantSentry(p);else if(u.trap)this.trap(p);
 if(u.hatch||p.unseal)this.toggleHatch(p,u);
 if(p.wardCD>0)p.wardCD=Math.max(0,p.wardCD-dt);
 if(p.held&&(p.held.life-=dt)<=0){
 const r=p.held;p.held=null;
 Object.assign(r,{x:p.x,y:p.y+.92,z:p.z});
 this.detonate(r,null,p);
 if(p.dead)continue
 }
 if(p.role===2){
 const ward=this.wards.find(m=>m.owner===p.id&&!m.mirror);
 if(ward?.carried)carryWard(ward,p);
 if(u.rig||p.bot&&!ward&&p.brain&&p.lift<0&&!p.shield)this.toggleWard(p);
 if(u.mirror)this.toggleWard(p,true);
 }else if(u.rig||p.rigTicks)this.rigBomb(p,u);
 if(p.lift>=0||!p.ground||Math.hypot(p.x-p.sx,p.z-p.sz)>1.15||
 this.sheltered(p)){
 p.still=0;p.sx=p.x;p.sz=p.z
 }else if((p.still+=dt)>=5){
 let miss=!p.warned;p.warned=true;
 let x=p.x,z=p.z;
 if(miss)for(let k of [0,.9,-.9,1.8,-1.8,Math.PI]){
 let a=p.yaw+k,spot={x:p.x+2.25*Math.sin(a),z:p.z-2.25*Math.cos(a)};
 let list=this.near(spot).filter(b=>overlap(spot,b,0));
 if(list.some(b=>Math.abs(p.y-b.y)<.2)&&!list.some(b=>b.y>p.y+.3)){
 x=spot.x;z=spot.z;break
 }}
 if(miss&&x===p.x&&z===p.z)x+=p.x>0?-2.25:2.25;
 this.spears.push({serial:++this.roundId,x,y:p.y,z,wait:.51,id:p.id,miss});p.still=0
 }
 if(p.lift<2&&p.lift>=0&&this.ammo[p.lift]<=this.t&&(p.res+p.mag<86)){
 p.res=90-p.mag;this.ammo[p.lift]=this.t+3;this.event('ammo',p.id)
 }
 this.trigger(p,u);
 }
 // A lethal barb can detach another line inside stepHook. Iterate the
 // original list but only remove entries from the current, live list.
 for(const h of this.hooks)if(!this.stepHook(h))this.hooks=this.hooks.filter(k=>k!==h);
 if(this.sentries.length)this.sentries=this.sentries.filter(m=>this.stepSentry(m));
 for(let r of this.rounds)this.stepRound(r);
 this.rounds=this.rounds.filter(r=>!r.spent);
 for(let {q,v,force,throwSpeed} of this.pushes)if(q.id!==this.control)applyPush(q,v,force,throwSpeed);
 this.pushes=null;
 blades(this);
 if(this.tower?.locked)this.landTower();
 for(const c of this.drops.slice())if(c.locked&&!this.over)this.settle(c);
 this.stepBombs();this.syncFangs();
 for(let s of this.spears){
 if(s.parried){this.rebound(s);continue}
 if(s.owner!==undefined){this.stepSpear(s);continue}
 let before=s.wait;s.wait-=dt;
 if(before>0&&s.wait<=0){
 if(this.sheltered(s)){s.wait=-4;continue}
 const victims=s.miss?[]:this.players.filter(q=>!q.dead&&q.id!==this.control&&dist(q,s)<1.65&&Math.abs(q.y-s.y)<2.1);
 const top=victims.reduce((h,q)=>Math.max(h,q.y+(q.crouch?1.12:1.82)),s.y);
 const field=!s.miss&&this.wardHit({x:s.x,y:s.y+42,z:s.z},{x:0,y:-1,z:0},s.y+42-top,-1);
 if(field){
 this.soak(field,200,12);s.wait=-4;
 this.event('bang',...field.point,'spear',s.serial,false);continue
 }
 if(victims.some(q=>this.parrySky(s,q)))continue;
 // A near miss can land over an open hatch. Only a solid contact rings.
 const seated=!victims.length&&this.blockRay({x:s.x,y:s.y+.2,z:s.z},{x:0,y:-1,z:0},.42)<.42;
 this.event('bang',s.x,s.y,s.z,'spear',s.serial,seated);
 for(let q of victims){
 this.hurt(q,q,200);
 if(q.dead&&s.victim==null){s.victim=q.id;this.event('impale',q.id,null,s.serial)}
 }
 }}
 this.spears=this.spears.filter(s=>s.wait>(s.victim==null?-2:-3.07));
 if(this.tick%390===0)this.rain();
 for(let i of this.items){
 i.life-=dt;
 if(i.down){let y=i.y;i.y-=dt*8;
 for(let b of this.around(i))if(!b.off&&overlap(i,b,0)&&y>=b.y&&i.y<=b.y){i.y=b.y;i.down=false}
 if(i.y<lavaY)i.life=0
 }else for(let p of this.players)if(!p.dead&&p.id!==this.control&&Math.abs(p.y-i.y)<1.3&&dist(p,i)<1.5){
 if(!i.kind)p.hp=100;else if(i.kind===1)p.shield=6;else p.boost=12;
 i.life=0;this.event('loot',p.id,i.kind);break
 }}
 this.items=this.items.filter(i=>i.life>0);
 for(let m of this.mines){
 if(m.sticky){this.stepCharge(m);continue}
 m.life-=dt;if(m.life<=0||m.life>64)continue;
 if(this.players.some(p=>!p.dead&&p.id!==this.control&&p.team!==m.team&&dist(p,m)<2.6&&Math.abs(p.y-m.y)<2)){
 m.life=0;this.event('bang',m.x,m.y,m.z,'mine');
 for(let q of this.players)if(q.team!==m.team&&Math.abs(q.y-m.y)<2.7&&dist(q,m)<5){
 let dir=unit(m,q);
 if(this.fieldRay(m,dir,dir.l)>=dir.l-.01)this.hurt(this.players[m.owner],q,Math.round(155-dist(q,m)*19))
 }
 }}
 this.mines=this.mines.filter(m=>m.life>0);
 if(this.time<=0||Math.max(...this.score)>=this.goal)this.over=true
 }
}
World.token=0;
return {respawnTime,replaySeconds,reverseSeconds,unsealTicks,crucible,inFire,aegis,carryWard,wardBasis,crownY,crownRadius,vaultLimit,wallLimit,wallSide,warhead,missile,missileLength,rocketPower,maxDrops,fangTicks,fangMotion,updateBrace,facingGuard,bladeContacts,fullSweep,sweepStart,sweepEnd,fangYaw,ropePath,spearFlex,gunForce,frameOf,local,globalVector,deepestContact,H,S,R,railSeconds,railTicks,railRadius,gunType,dropIn,dropOut,reserved,lavaY,rimY,bladeDuration,bladePose,bladeInput,palette,huntTicks,spiralStats,chargeTicks,tapTicks,maxRange,launchPlan,movingBoxes,Room,World,aim,clamp,dist,actor,dt,box,ray,overlap,elevator}
})();
if(typeof module!=='undefined')module.exports=Sim;


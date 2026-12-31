'use strict';
// Same joint coordinates for live actors and local, cosmetic death physics.
// 0 pelvis, 1 neck, 2 skull, then pairs of shoulders, elbows, wrists,
// hips, knees and ankles. Galerta bodies have seven extra flexible chains.
function CombatRig(T,Sim){
 const V=T.Vector3,step=1/90,clamp=Sim.clamp;
 function pose(p,t){
 const fang=p.blade&&p.role!==1?Sim.fangMotion(p):null;
 const heading=fang?Sim.fangYaw(p)-.38*fang.wind:p.yaw;
 const cs=Math.cos(heading),sn=Math.sin(heading),squid=p.form===2,low=p.crouch;
 const joints=[],speed=Math.min(1,Math.hypot(p.vx,p.vz)/5),phase=p.step*(p.wall?Math.PI/3.2:1.48);
 const dip=low?.63:p.dash?.22:0,breath=.012*Math.sin(3*t+p.id)+.018*Math.cos(phase*2)*speed;
 const lean=(low?.19:speed*.078)+(fang?.23*fang.drive-.085*fang.wind+.09*fang.sweep:0),hover=squid?.043*Math.sin(t*3+p.id):0;
 const place=(x,y,z)=>new V(p.x+cs*x+sn*z,p.y+y,p.z+sn*x-cs*z);
 // Brace the feet on the wall, lean the shoulders toward open space.
 // The normal stays in world space even when the runner looks sideways.
 const nx=Math.abs(p.wallFace)===1?Math.sign(p.wallFace):0;
 const nz=Math.abs(p.wallFace)===2?Math.sign(p.wallFace):0;
 const body=(x,y,z)=>{
 let v=place(x,y-dip+breath+hover,z+lean*(y-.88));
 if(fang)v.y-=.064*fang.wind+.085*fang.drive+.055*fang.sweep;
 if(p.wall){v.x+=nx*y*.207;v.z+=nz*y*.207}
 return v
 };
 joints.push(body(0,.886,0),body(0,1.435,0),body(0,1.645,.015));
 for(let k=0;k<2;k++){
 const s=2*k-1,g=Math.sin(phase)*s*speed,up=Math.max(0,Math.cos(phase)*s)*speed;
 let shoulder=s*(squid?.265:p.form?.231:.245);
 joints[k+3]=body(shoulder,1.39,0);
 joints[k+5]=body(s*.312,1.107+.065*Math.sin(p.pitch),.13);
 let range=k?.34:.59;
 joints[k+7]=body(.137,1.28+Math.sin(p.pitch)*range,range*Math.cos(p.pitch));
 if(p.blade){
 let {a,b}=Sim.bladePose(p),v=new V(a.x,a.y,a.z);
 joints[k+7]=k?v:v.lerp(new V(b.x,b.y,b.z),-.145);
 if(fang){
 // Bend out from the grip when it is tucked in. Straighten on extension.
 const arm=joints[k+7].clone().sub(joints[k+3]);
 const reach=arm.length(),bend=Math.sqrt(Math.max(.001,.364**2-.25*reach*reach));
 const axis=arm.normalize(),out=new V(cs*s,-1,sn*s);
 out.addScaledVector(axis,-axis.dot(out)).normalize();
 joints[k+5]=joints[k+3].clone().addScaledVector(arm,reach*.5).addScaledVector(out,bend)
 }else joints[k+5].lerp(joints[k+7],.28)
 }
 joints[k+9]=body(s*.12,.873,0);
 let airborne=p.dash||!p.ground,split=airborne?(k?.25:-.23):g*.29;
 if(fang&&!airborne)split+=s*(.12*fang.wind+.17*fang.drive+.13*fang.brace);
 let ankle=place(s*(low?.237:.178),.095+(airborne?(k?.21:.069):up*.132),split-(low?.16:.024));
 if(p.wall){
 const across=-.084+.25*up,reach=g*.33;
 ankle.set(p.x+nx*across+Math.sign(p.vx)*reach*Math.abs(nz),
 p.y+.24+.14*up+s*.095,p.z+nz*across+Math.sign(p.vz)*reach*Math.abs(nx))
 }
 let hip=joints[k+9],knee=ankle.clone().lerp(hip,.5);
 let bend=Math.sqrt(Math.max(.004,.409**2-.25*ankle.distanceToSquared(hip)));
 knee.x+=sn*bend+cs*s*(low?.131:.015);knee.z-=cs*bend-sn*s*(low?.131:.015);
 joints[k+11]=knee;joints[k+13]=ankle
 }
 if(squid)for(let i=0;i<7;i++){
 let a=i*2*Math.PI/7;
 for(let j=0;j<4;j++){
 let shift=.085*Math.sin(3.6*t+1.6*i-j*.82),r=.193+.055*Math.sin(i+j);
 joints.push(place(r*Math.cos(a)+shift,(1.28-j*.36)*(low?.48:1)+hover,r*Math.sin(a)-speed*.11*j+shift))
 }}
 return joints
 }
 // Sever the actual anatomical tree. A second copy of each crossing
 // point closes the distal segment without a spring back to its parent.
 // Removing the extra bend/brace constraints matters as much as the bone.
 function cleave(j,links,impact){
 const origin=new V(...impact[1]),edge=new V(...impact[3]).sub(origin);
 const length=edge.length(),travel=new V(...impact[4]);
 const normal=edge.clone().cross(travel).normalize();
 if(length<.001||normal.lengthSq()<.5)return null;
 if(normal.y<0)normal.negate();
 edge.normalize();
 const count=j.length,group=[0],cuts={},height=v=>normal.dot(v)-normal.dot(origin);
 function bone(a,b,rigid=false){
 group[b]=group[a];
 if(rigid)return;
 const u=height(j[a]),v=height(j[b]);
 if((u>=0)===(v>=0))return;
 const f=clamp(u/(u-v),.08,.92),at=j[a].clone().lerp(j[b],f);
 const distance=edge.dot(at)-edge.dot(origin);
 if(distance<-.38||distance>length+.24)return;
 const left=j.length,right=left+1;
 j.push(at,at.clone());
 group[b]=b;group[left]=group[a];group[right]=b;
 cuts[b]={left,right,f};
 const tether=(x,y)=>{const rest=j[x].distanceTo(j[y]);links.push({a:x,b:y,rest,min:rest,k:1})};
 tether(a,left);tether(b,right);
 if(b===1){
 // Retain two rigid torso frames, one around the hips and one around the shoulders.
 for(let i=0;i<2;i++){tether(9+i,left);tether(3+i,right)}
 }
 }
 bone(0,1);bone(1,2);
 for(let i=0;i<2;i++){
 bone(1,3+i,true);bone(3+i,5+i);bone(5+i,7+i);
 bone(0,9+i,true);bone(9+i,11+i);bone(11+i,13+i)
 }
 for(let i=15;i<count;i+=4){
 bone(1,i,true);
 for(let a=i;a<i+3;a++)bone(a,a+1)
 }
 for(let i=links.length-1;i>=0;i--){
 const {a,b}=links[i];
 if(group[a]!==group[b])links.splice(i,1)
 }
 return {cuts,group,normal,travel,count}
 }
 function death(q,event,t){
 let [x,y,z,yaw,pitch,stride,crouch,vx,vy,vz,form,role,push,crushed]=event[4];
 const slice=event[6]&&event[6][0]===-3?event[6]:null;
 const launch=slice&&slice[5];
 if(launch)t=launch.t;
 let p={...q,...launch,x,y,z,yaw,pitch,step:stride,crouch,vx,vy,vz,form,role,shield:0,guard:0};
 let j=pose(p,t),links=[];
 const link=(a,b,k=1,rest=j[a].distanceTo(j[b]),min=rest)=>links.push({a,b,k,rest,min});
 for(let a of [0,1,3,4,9,10])for(let b of [0,1,3,4,9,10])if(a<b)link(a,b);
 link(1,2);link(0,2,.56);link(3,2,.48);link(4,2,.48);
 for(let i=0;i<2;i++){
 link(3+i,5+i,1,.337);link(5+i,7+i,1,.306);link(3+i,7+i,.65,.632,.247);
 link(9+i,11+i,1,.414);link(11+i,13+i,1,.406);link(9+i,13+i,.68,.812,.385);
 link(5+i,0,.37,.79,.292);link(7+i,1,.43,.93,.256);
 link(11+i,1,.55,1.03,.674);link(13+i,0,.72,.93,.38)
 }
 link(11,12,.54,.75,.19);link(13,14,.46,1.21,.17);
 for(let i=15;i<j.length;i+=4){
 link(i,1);link(i,0);link(i,3,.75);link(i,4,.75);
 for(let a=i;a<i+3;a++)link(a,a+1);
 link(i,i+2,.28,.8,.29);link(i+1,i+3,.28,.8,.26)
 }
 const split=slice?cleave(j,links,slice):null;
 const normal=new V(...(push||[0,0,0])),head=event[3],side=q.id%2?-1:1;
 if(normal.length()<.1)normal.set(-Math.sin(yaw)*2,crushed?-7:.3,Math.cos(yaw)*2);
 const prev=j.map((v,i)=>{
 let amount=(i===2&&head?1.26:i===1||i===3||i===4?.94:i>=9?.32:.58);
 let velocity=new V(vx,vy,vz).addScaledVector(normal,amount);
 velocity.y+=crushed?0:Math.min(3.6,normal.length()*.34);
 velocity.x+=Math.sin(i*3.4+q.id)*.7+side*(i===2?1.64:0);
 velocity.z+=Math.cos(i*2.7)*.91;
 if(split){
 const group=split.group[i];
 // The leading side carries more of the blade's momentum.
 velocity.addScaledVector(split.travel,group?2.45:-.65);
 velocity.addScaledVector(split.normal,group===1||group===2?1.8:group?-.74:-.38)
 }
 return v.clone().addScaledVector(velocity.clampLength(0,27),-step)
 });
 return {p,j,prev,links,split,age:0,acc:0,riders:[],crushed,burn:0,phase:q.id*2.39+t*.46}
 }
 const delta=new V(),v=new V();
 function contact(d,i,b,r){
 if(b.off)return;
 let a=d.j[i],o=d.prev[i];
 let x=a.x-b.x,y=a.y-b.y+b.h*.5,z=a.z-b.z;
 let dx=b.w*.5+r-Math.abs(x),dy=b.h*.5+r-Math.abs(y),dz=b.d*.5+r-Math.abs(z);
 if(Math.min(dx,dy,dz)<=0)return;
 if(dy<=dx&&dy<=dz){
 a.y+=Math.sign(y||1)*dy;
 if(y>0){
 if(b.dy!==undefined)d.riders[i]=b;
 o.x+=(a.x-o.x)*.18;o.z+=(a.z-o.z)*.18
 }
 o.y=a.y+(a.y-o.y)*.105
 }else if(dx<dz){a.x+=Math.sign(x||1)*dx;o.x=a.x}
 else{a.z+=Math.sign(z||1)*dz;o.z=a.z}
 }
 // The crust displacement follows the two waves in the lava vertex shader.
 // Joint-specific springs keep the chest high, let wrists trail in the
 // melt, and gradually lose lift as the shell burns away.
 function floatJoint(d,i,a,t){
 const phase=d.phase,age=d.burn;
 const wave=.055*Math.sin(a.x*1.1+t*.65)*Math.sin(-a.z*.63+t*.36)+.039*Math.sin(a.x*.47-a.z*.3-t*.5);
 const lift=i===1?.142:i===2?.165:i===0?.077:i>14?.008:i<5?.112:.042;
 const sink=Math.max(0,age-5.8);
 const target=Sim.lavaY+wave+lift+.033*Math.sin(t*3.1+i*1.4+phase)-.26*sink*sink;
 const depth=target-a.y;
 if(depth<-.21)return;
 const wet=clamp(1+depth/.21,0,1);
 // Damping is applied to Verlet displacement, once per fixed tick.
 v.y+=wet*(step*step*(21+98*depth)-.18*v.y);
 v.x+=wet*(step*.24*Math.sin(phase+t*.46+a.z*.41)-v.x)*.04;
 v.z+=wet*(step*.19*Math.cos(.57*t+a.x*.74+phase)-v.z)*.04
 }
 function advance(d,w,dt,frames){
 d.acc+=Math.min(.1,dt);d.age+=dt;
 if(d.burn>8||d.crushed&&d.age>.8)return false;
 if(!d.burn&&d.age>3.1&&(d.age>14||d.j[1].y>d.prev[1].y-.055))return false;
 const {j,prev}=d;
 for(let i=0;i<j.length;i++){
 let lift=d.riders[i];if(!lift)continue;
 let dy=lift.y-lift.lastBodyY;
 if(Number.isFinite(dy)&&Math.abs(dy)<1.9){j[i].y+=dy;prev[i].y+=dy}
 }
 while(d.acc>=step){
 d.acc-=step;
 if(!d.burn&&j.some(a=>a.y<Sim.lavaY+.075&&Math.max(Math.abs(a.x),Math.abs(a.z))<40.2)){
 // When boots enter first, the sudden drag rolls the torso onto its back.
 for(let i=0;i<j.length;i++){
 const a=j[i],twist=(a.y-j[0].y)*1.94;
 prev[i].x+=step*twist*Math.sin(d.p.yaw);
 prev[i].z-=step*twist*Math.cos(d.p.yaw);
 prev[i].y=Math.min(prev[i].y,a.y+step*3.9)
 }
 d.burn=step
 }else if(d.burn)d.burn+=step;
 for(let i=0;i<j.length;i++){
 v.subVectors(j[i],prev[i]).multiplyScalar(.994).clampLength(0,.235);
 v.y-=21*step*step;
 if(d.burn)floatJoint(d,i,j[i],w.t-d.acc);
 prev[i].copy(j[i]);j[i].add(v);d.riders[i]=null
 }
 for(let turn=0;turn<5;turn++){
 for(let {a,b,k,rest,min} of d.links){
 delta.subVectors(j[b],j[a]);const n=delta.length()||.00001;
 const stretch=(n-clamp(n,min,rest))*.5*k/n;
 j[a].addScaledVector(delta,stretch);j[b].addScaledVector(delta,-stretch)
 }
 if(turn!==1&&turn!==4)continue;
 for(let i=0;i<j.length;i++){
 let a=j[i],r=i>14?.039:i===2?.143:i===1?.193:i===0?.139:.081;
 let list=w.bands[Math.floor(a.x/8)*32+Math.floor(a.z/8)+Math.floor(a.y/8)*1024];
 if(list)for(let b of list)contact(d,i,b,r);
 for(let b of w.lifts)contact(d,i,b,r);
 if(Math.abs(a.z)>44)for(let b of w.doors[a.z<0?1:0].walls)contact(d,i,b,r);
 if(frames.length&&turn===4){
 let h=Sim.deepestContact({x:a.x,y:a.y-.16,z:a.z,compact:1},.32,frames);
 if(h)a.addScaledVector(h,h.depth)
 }
 }
 }
 }
 return true
 }
 return {pose,death,advance}
}
if(typeof module!=='undefined')module.exports=CombatRig;

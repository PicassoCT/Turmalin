'use strict';
// Times use the simulation clock. Only the host (or a solo world) runs the
// court. Clients receive the question and its counts, never another player's
// view samples or their individual vote.
const ArenaVerdict=(()=>{
 const interval=180,windowSeconds=6,penalty=60,reach=8,gap=2.1,bonusPoints=2,hasteSeconds=6;
 const windup=.35,protection=3,showSeconds=1.35;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 const key=(a,b)=>Math.min(a,b)*128+Math.max(a,b);
 function close(a,b){
  const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;
  return x*x+y*y+z*z<=reach*reach
 }
 function open(v,t){return v&&v.result===0&&t<v.until}
 // A sustained pan, impact kick or tiny tremor is not a shake or nod.
 // Match travel in opposite directions and compare the two axes. A stronger
 // countergesture can change a ballot until the window closes.
 class Motion{
  constructor(){this.left=this.right=this.up=this.down=this.choice=0}
  add(x,y){
   if(!Number.isFinite(x)||!Number.isFinite(y))return;
   const scale=.32/Math.max(.32,Math.abs(x),Math.abs(y));
   x*=scale;y*=scale;
   if(x<0)this.left-=x;else this.right+=x;
   if(y<0)this.up-=y;else this.down+=y;
   const h=Math.min(this.left,this.right),v=Math.min(this.up,this.down);
   if(h>=.11&&h>1.25*v)this.choice=1;
   if(v>=.11&&v>1.25*h)this.choice=-1
  }
 }
 class Court{
  constructor(){
   this.pairs=new Map();this.ballots=new Map();this.serial=0;
   this.last=-Infinity;this.target=5
  }
  required(now){
   // Ease the bar in a quiet arena, retaining a minimum sustained exchange.
   const late=Math.max(0,now-Math.max(0,this.last)-interval*.65);
   return Math.max(3,this.target-late/55)
  }
  forget(id){
   for(const [k,d] of this.pairs)if(d.a===id||d.b===id)this.pairs.delete(k);
  }
  clash(w,a,b){this.contest(w,a,b);this.contest(w,b,a)}
  contest(w,a,b){
   if(w.noVerdicts||a.dead||b.dead||a.team===b.team||a.bot&&b.bot||
      a.id===w.control||b.id===w.control||!close(a,b))return;
   const k=key(a.id,b.id),now=w.t;
   let d=this.pairs.get(k);
   if(!d||now-d.last>gap){
    d={a:a.id,b:b.id,start:now,aa:-Infinity,bb:-Infinity,na:0,nb:0};
    this.pairs.set(k,d)
   }
   d.last=now;
   if(d.a===a.id){if(d.aa!==now)d.na++;d.aa=now}
   else{if(d.bb!==now)d.nb++;d.bb=now}
  }
  // An aimed miss or parried swing can keep a fight alive. Credit only
  // the closest opponent inside the attack cone, before the first wall.
  threat(w,p,dir,length,blade){
   if(w.noVerdicts||p.dead)return;
   let opponent,range=Math.min(length+.55,blade?3.6:reach);
   for(const q of w.players){
    if(q.team===p.team||q.dead||q.id===w.control||p.bot&&q.bot||q.shield)continue;
    const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,r2=dx*dx+dy*dy+dz*dz;
    if(r2>=range*range)continue;
    const r=Math.sqrt(r2);
    if(dx*dir.x+dy*dir.y+dz*dir.z<r*(blade?.36:.92))continue;
    opponent=q;range=r
   }
   if(!opponent||range<.001)return;
   const v={x:(opponent.x-p.x)/range,y:(opponent.y-p.y)/range,z:(opponent.z-p.z)/range};
   if(w.blockRay({x:p.x,y:p.y+.92,z:p.z},v,range)>=range-.05)this.contest(w,p,opponent)
  }
  fallen(w,killer,victim,direct){
   const d=this.pairs.get(key(killer.id,victim.id)),now=w.t;
   this.forget(victim.id);
   if(!direct||!d||w.noVerdicts||w.over||w.time<=windowSeconds||killer.dead||
      d.na<2||d.nb<2||now-Math.min(d.aa,d.bb)>gap||!close(killer,victim))return;
   const duration=now-d.start,elapsed=now-Math.max(0,this.last);
   if(duration<this.required(now))return;
   // Frequent contenders during the lockout raise the duration required
   // for the next hearing. Late calls bring it down again.
   if(now-this.last<interval){
    this.target=Math.min(10,this.target+.35*(1-elapsed/interval));return
   }
   this.target=clamp(this.target+(1-elapsed/interval)*1.5,3.5,10);
   this.last=now;this.ballots.clear();
   // The duel has already been won. Mercy never takes back the reward.
   killer.stats.duels++;killer.boost+=hasteSeconds;w.score[killer.team]+=bonusPoints;
   const dx=killer.x-victim.x,dz=killer.z-victim.z;
   const facing=Math.hypot(dx,dz)>.01?Math.atan2(dx,-dz):victim.yaw;
   victim.dash=victim.slide=0;victim.guide=null;
   if(victim.ground)victim.vx=victim.vz=victim.kx=victim.kz=0;
   w.verdict={id:++this.serial,loser:victim.id,winner:killer.id,name:victim.name,
    champion:killer.name,duration,facing,kneelAt:victim.ground?now:null,
    form:victim.form,role:victim.role,victorForm:killer.form,victorRole:killer.role,
    until:now+windowSeconds,life:0,death:0,result:0};
   w.event('verdict',0)
  }
  finish(w,v){
   const a=w.players[v.winner],b=w.players[v.loser],start=w.t;
   // Snapshot both ends before mercy respawns the loser or the victor
   // moves on. The sword is a projection. Never inject a player attack.
   const r=v.rite={start,x:b.x,y:b.y,z:b.z,yaw:v.facing};
   if(v.result>0)return;
   w.exile={id:b.id,until:start+penalty};
   const present=!a.dead&&a.id!==w.control&&!v.departed;
   if(present){
    const dir={x:Math.sin(a.yaw),y:0,z:-Math.cos(a.yaw)};
    const space=w.blockRay({x:a.x,y:a.y+.87,z:a.z},dir,2.1);
    const reach=clamp(space-.41,0,1.63);
    r.x=a.x+dir.x*reach;r.y=a.y;r.z=a.z+dir.z*reach;r.yaw=a.yaw+Math.PI;
    r.guardUntil=start+windup+protection;
    r.reach=reach;
    w.event('summon',b.x,b.y+.68,b.z);
    Object.assign(b,{x:r.x,y:r.y,z:r.z,yaw:r.yaw,lift:-1})
   }
   // A fallen or departed champion can still deliver the blow in effigy.
   w.event('sentence',r.x,r.y+1,r.z)
  }
  tick(w,inputs){
   const now=w.t;
   for(const [k,d] of this.pairs){
    const a=w.players[d.a],b=w.players[d.b];
    if(now-d.last>gap||a.dead||b.dead||a.id===w.control||b.id===w.control||!close(a,b))this.pairs.delete(k)
   }
   const v=w.verdict;
   if(!v)return;
   if(v.result){
    const r=v.rite;
    if(v.result<0&&!r.struck&&now+1e-8>=r.start+windup){
     r.struck=true;
     w.event('slash',r.x,r.y+1.05,r.z,v.form,[-Math.cos(r.yaw),-.47,-Math.sin(r.yaw)],false,2)
    }
    if(now+1e-8>=r.start+windup+protection)w.verdict=null;
    return
   }
   v.life=v.death=0;
   for(const p of w.players){
    if(p.bot)continue;
    const look=inputs[p.id]?.look;
    let motion=this.ballots.get(p.id);
    if(now<v.until&&look?.[0]===v.id){
     if(!motion){motion=new Motion();this.ballots.set(p.id,motion)}
     motion.add(look[1],look[2])
    }
    if(motion?.choice===1)v.life++;
    else if(motion?.choice===-1)v.death++
   }
   if(now+1e-8<v.until)return;
   this.ballots.clear();v.result=v.death>v.life?-1:1;
   this.finish(w,v);
   w.event('verdict',v.result)
  }
  // Hold the final respawn tick until judgement,
  // then either return normally or keep the same slot out for 60 seconds.
  wait(w,p,dt){
   if(w.exile?.id===p.id){
    p.dead=Math.max(0,w.exile.until-w.t);
    if(p.dead>1e-8)return true;
    w.exile=null;return false
   }
   p.dead=Math.max(0,p.dead-dt);
   if(w.verdict?.loser===p.id&&!w.verdict.result)p.dead=Math.max(dt,p.dead);
   return p.dead>1e-8
  }
 }
 return {Court,Motion,open,windowSeconds,penalty,interval,bonusPoints,hasteSeconds,windup,protection,showSeconds}
})();
if(typeof module!=='undefined')module.exports=ArenaVerdict;

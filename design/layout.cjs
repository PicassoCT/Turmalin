const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas'),fs=require('fs'),S=require('../Turmalin/dist/sim.js');
const root=__dirname+'/visual-review/';
GlobalFonts.registerFromPath(__dirname+'/../Turmalin/dist/cond.ttf','Ops');
const W=2180,H=1510,c=createCanvas(W,H),g=c.getContext('2d'),sim=new S.World(2);
const amber='#ff9f4f',white='#eaf0ee',pale='#9ab4c1',blue='#55e2ff',red='#ff674a',line='#3b525f',bg='#0b131b';
function rect(x,y,w,h,t){g.fillStyle=t;g.fillRect(x,y,w,h)}
function rule(x,y,u,v,t=line,size=2){g.strokeStyle=t;g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
function label(x,y,t,k=25,col=white,align='left'){g.font=k+'px Ops';g.textAlign=align;g.fillStyle=col;g.fillText(t,x,y)}
function pin(x,y,col){rect(x-6,y-6,12,12,col);rect(x-3,y-3,6,6,bg)}
async function draw(){
rect(0,0,W,H,bg);rect(70,53,64,6,amber);label(154,65,'T U R M A L I N     /     A R E N A    0 7',25,amber);
label(67,154,'THE SHAFT',87);label(2110,99,'10 × 10 × 32',56,white,'right');label(2110,148,'80 M WIDE      /      256 M HIGH      /      8 M CUBES',26,pale,'right');
rule(70,190,2110,190);label(70,244,'01    /    CUTAWAY',31);label(1115,244,'02    /    KICKOFF PLAN',31);
rect(70,281,987,984,'#111923');let img=await loadImage(root+'section-game.jpg');
g.drawImage(img,326,0,882,864,70,281,987,984);
let sx=70+(768-326)*987/882;
rule(sx,546,777,546,amber);rule(777,546,843,480,amber);pin(sx,546,amber);
label(854,454,'LEVEL 32',30,amber);label(854,488,'STONE ENTRY',22);label(854,516,'248–256 M',21,pale);
rule(114,664,254,664);rule(254,664,334,741);pin(334,741,pale);
label(110,612,'GALLERIES',28);label(110,645,'8 M INTERVALS',21,pale);
rule(662,979,892,1008);pin(662,979,pale);label(915,1000,'0 M',27);label(915,1031,'FLOOR',20,pale);
rule(456,985,310,1112,amber);pin(456,985,amber);
label(117,1109,'LAVA',30,amber);label(117,1141,'−2.8 M',24,pale);
label(110,1228,'PERSPECTIVE VIEW     /     FRONT WALLS HIDDEN',20,pale);
const cx=1609,cy=766,k=8.08,X=x=>cx+x*k,Y=z=>cy+z*k;
function body(b,t){rect(X(b.x-b.w*.5),Y(b.z-b.d*.5),b.w*k,b.d*k,t)}
for(let b of sim.boxes)if(b.y===0&&b.k==='ring')body(b,'#374c58');
for(let b of sim.boxes)if(b.k==='bastion'&&Math.abs(b.y-b.h)<.001)body(b,'#94aec0');
for(let i=-5;i<5;i++)for(let j=-5;j<5;j++)rect(X(i*8)+1,Y(j*8)+1,k*8-2,k*8-2,(i+j)%2?'#1e2d38':'#1a2831');
for(let b of sim.lifts.slice(0,sim.flagLift)){
 let col=b.k==='base'?b.team?red:blue:b.k==='express'?blue:amber;
 body(b,col);
 if(b.k==='base')label(cx,Y(b.z)+9,b.team?'EMBER':'TIDE',28,bg,'center');
 else {let x=X(b.x),y=Y(b.z);rule(x-7,y+3,x,y-4,bg,3);rule(x,y-4,x+7,y+3,bg,3)}
}
for(let s of [-1,1]){
 let x=X(49*s);
 rule(x,Y(-40),x,Y(40),line,19);
 for(let j=-36;j<=36;j+=8)rect(x-4,Y(j)-22,8,44,'#778993');
 g.save();g.translate(X(53*s),cy);g.rotate(s*Math.PI/2);label(0,7,'GLASS    /    BANQUET GALLERY',22,pale,'center');g.restore()
}
const center=(x,y)=>{g.beginPath();g.moveTo(x,y-18);g.lineTo(x+14,y);g.lineTo(x,y+18);g.lineTo(x-14,y);g.closePath();g.fill()};
for(let [x,z,col,t,sign] of [[sim.entry.x,sim.entry.z,amber,'DROPIN',1],[sim.outlet.x,sim.outlet.z,blue,'DROPOUT',-1]]){
 g.fillStyle=col;center(X(x),Y(z));
 rect(X(x)+sign*26-(sign<0?114:0),Y(z)-17,114,34,bg);label(X(x)+sign*83,Y(z)+8,t,22,col,'center')
}
g.strokeStyle=amber;g.lineWidth=2;g.setLineDash([6,6]);g.strokeRect(cx-64,cy-64,128,128);g.setLineDash([]);
label(cx,cy-2,'TOP',23,amber,'center');label(cx,cy+24,'SPAWN',23,amber,'center');
label(cx,300,'BASE LIFT    /    8 M ABOVE DROPIN',21,pale,'center');
label(cx,1248,'RECOVERY DECK BELOW EACH BASE',21,pale,'center');
rule(70,1300,2110,1300);
let items=[['01   /   DROPIN','Take the drifting flag to build.','Later it moves to the highest roof.',amber],['02   /   DROPOUT','Starts over lava. Build beneath','the flag for a safe return.',blue],['03   /   LIFTS','Four amber lifts stop at each deck.','Four cyan lifts skip three decks.',white],['04   /   SCORING','A stone costs 10. A full layer pays','2,000. Blocking the spawn loses.',white]];
items.forEach(([a,b,d,col],i)=>{let x=71+i*524;label(x,1360,a,28,col);label(x,1407,b,25,pale);label(x,1444,d,25,pale)});
fs.writeFileSync(root+'shaft-layout.png',c.toBuffer('image/png'))
}
draw()

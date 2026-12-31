// The four panels of Turmalin. Run with Node and @napi-rs/canvas.
// Each texture is drawn from paths at bake time. The game uses a single
// colour atlas with overbright lamps and a matching tangent-space normal map.
const {createCanvas,Path2D}=require('@napi-rs/canvas'), fs=require('fs'),path=require('path');
const W=1536,S=W/1024,atlas=createCanvas(W,W),g=atlas.getContext('2d');
let seed=93715;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const metal='#524b59',shadow='#0e0a17',trim='#aa8580',ink='#110c1b';
g.scale(S,S);g.lineJoin='round';g.lineCap='round';
function rect(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
function stroke(d,c,w){g.lineWidth=w;g.strokeStyle=c;g.stroke(typeof d==='string'?new Path2D(d):d)}
function fill(d,c){g.fillStyle=c;g.fill(new Path2D(d))}
function ring(x,y,r,c,w){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
function edge(x,y,w,h,b=0){
 rect('#0c0912',x-3,y-3,w+6,h+6);rect(b?trim:'#8c8190',x,y,w,h);
 rect(b?'#5c413a':'#2e2839',x+2,y+2,w-4,h-4);
 rect(b?'#301e1a':'#15121d',x+5,y+5,w-10,h-10);
 rect(b?'#856454':metal,x+6,y+6,w-12,h-12)
}
function mirror(fn){for(let i=0;i<2;i++){g.save();if(i){g.translate(512,0);g.scale(-1,1)}fn();g.restore()}}
function sides(fn){for(let i=0;i<4;i++){g.save();g.translate(256,256);g.rotate(i*Math.PI/2);g.translate(-256,-256);fn(i);g.restore()}}
function lamp(y,n=83){
 rect(shadow,244-n,y-6,24+2*n,29);rect('#746777',247-n,y-3,18+2*n,23);
 rect('#151119',248-n,y-2,16+2*n,19);
 mirror(()=>{g.save();g.shadowBlur=29;g.shadowColor='#ede3ff';rect('#fff',250-n,y,n,14);rect('#fff',250-n,y,n,14);g.restore()})
}
function frame(){
 sides(i=>{
 rect('#0a0811',0,0,512,55);rect('#817884',0,4,512,44);rect('#312d3a',0,6,512,39);
 rect('#181220',31,11,450,30);rect('#534857',31,12,450,1.3);
 for(let x of [78,422]){rect('#4e4656',x,9,12,35);rect('#807685',x,9,1,35)}
 rect('#938593',0,46,512,2);if(i===0||i===3)lamp(17,77);
 else for(let j=112;j<406;j+=8){rect('#2a2432',j,21,5,12);rect('#15101a',j,22,4,10)}
 });
 sides(()=>{edge(3,3,44,44);rect('#2f2226',10,10,30,30);ring(25,25,8,'#725049',2);ring(25,25,3,shadow,5)})
}
function cracks(){
 for(let j=0;j<82;j++){
 let x=rnd()*512,y=rnd()*512,a=rnd()*6.28,d='M'+x+' '+y;
 for(let i=0;i<6+rnd()*14;i++){a+=rnd()*1.7-.85;let f=3+9*rnd();x+=f*Math.cos(a);y+=f*Math.sin(a);d+=' L'+x+' '+y}
 g.save();g.translate(0,1.15);stroke(d,'#dcd5c844',1.35);g.restore();stroke(d,'#040209aa',.5+rnd()*.95)
 }
}
function lattice(){
 rect('#efeaf7',0,0,512,512);
 sides(i=>{
 g.beginPath();g.rect(0,0,256,256);g.clip();
 g.translate(108,105);g.rotate([.2,-.18,.06,.36][i]);g.translate(-100,-100);
 for(let j=0;j<4;j++){
 g.save();g.translate(rnd()*52-10,rnd()*54);g.rotate((j%2?1:-1)*.86);
 for(let k=0;k<6;k++){
 let x=(j%2?45:-122)+k*10,y=64+50*j;
 let p='M'+x+' -270 v'+(270+y-k*6)+' l'+(54-k*4)+' '+(54-k*4)+' v170';
 stroke(p,ink,k===0?6:1.9)
 }
 g.restore()
 }
 for(let j=0;j<12;j++){
 let x=rnd()*209,y=rnd()*200;
 g.save();g.translate(x,y);g.rotate(j%2?.79:-.79);
 let width=j<4?8:3;
 stroke('M-260 0H-15 L-7 -7 H12 L19 0 H250',ink,width);
 if(j<7){for(let k=0;k<16;k++)rect(ink,k*6+28,-5,2.1,10)}
 else {rect('#faf5ff',-6,-6,16,12);ring(2,0,j===4?15:9,ink,3)}
 g.restore()
 }
 for(let j=0;j<4;j++){ring(228,17,56+j*7,ink,j===0?4:1.6)}
 g.save();
 g.translate(153,148);
 g.rotate(.95+i*.91);
 for(let j=0;j<9;j++){
 stroke('M-100 '+(j*7-70)+' h52 l35 35 h86 l36 36 h72',ink,j===0?4.5:2.6);
 ring(76,j*7-34,2,ink,2)
 }
 g.restore();
 g.rotate(.22*i);
 for(let j=0;j<6;j++){
 let x=28+j*8;
 stroke('M'+x+' 0v100l40 40v50l20 20v40',ink,2.1);
 rect(ink,x-2,184-j*3,45,2)
 }
 });
 sides(()=>{
 fill('M241 0H271V188L328 238L313 256H200L184 238L241 188Z',ink);
 g.save();
 g.translate(61,74);
 for(let j=0;j<7;j++){
 let a=j*6;
 stroke('M'+a+' 0 l12 32 41 41v23l30 32',ink,2.1);
 ring(53+a,91,3,ink,1.8);
 }
 g.restore();
 stroke('M0 0L256 256',ink,12);stroke('M0 18L230 248',ink,3);
 });
 frame()
}
function mould(d,size,bronze=false){
 for(let [w,c] of [[1.45,'#0b070eb0'],[1.1,'#130d17'],[.93,bronze?'#a17a65':'#988a91'],[.79,'#433344'],[.58,'#211926'],[.34,'#51404c'],[.14,bronze?'#d8a485':'#aa9299']])stroke(d,c,w*size)
}
function hose(x,y,a,b,c,d,e,f,r){
 const p='M'+[x,y]+'C'+[a,b,c,d,e,f];
 stroke(p,shadow,r+12);stroke(p,'#796878',r+6);stroke(p,'#130f19',r+3);
 for(let i=0;i<32;i++){
 let t=i/32,u=1-t,X=x*u**3+3*a*t*u*u+3*c*t*t*u+e*t**3,Y=y*u**3+3*b*t*u*u+3*d*t*t*u+f*t**3;
 g.save();g.translate(X,Y);g.rotate(Math.atan2((b-y)*u*u+2*(d-b)*u*t+(f-d)*t*t,(a-x)*u*u+2*(c-a)*u*t+(e-c)*t*t));
 let q='M0 -'+r/2+' Q6 0 0 '+r/2;
 stroke(q,'#473643',6);stroke(q,'#97818a',2);stroke('M2 -4L2 2','#c3a69e',1.5);g.restore()
 }
}
function star(x,y,r){
 g.save();g.translate(x,y);g.scale(r/42,r/42);
 const p='M0 -63 Q-3 -4 -36 0 Q-3 5 0 62 Q3 5 36 0 Q3 -4 0 -63Z';
 stroke(p,shadow,7);fill(p,'#ab8984');fill('M0 -46 L0 0 H-23 Q-3 -3 0 -46 M0 46V0H23Q3 3 0 46','#362636');g.restore()
}
function arch(){
 rect('#433b49',0,0,512,512);cracks();
 mirror(()=>{
 hose(45,180,102,71,172,196,239,62,25);
 hose(20,252,95,452,113,330,173,448,31);
 mould('M25 219 C94 18 174 221 247 23',18);
 mould('M-5 159 C90 28 168 174 242 24',13,true);
 mould('M254 11 C257 286 158 126 145 370',19);
 mould('M260 290 C192 300 181 354 160 457',13,true);
 mould('M16 114 C114 416 89 255 173 415 Q197 442 218 475',21);
 mould('M-22 174 C94 437 97 310 126 457',14);
 mould('M-4 340 C41 422 53 375 105 471',12,true);
 mould('M94 336 Q94 223 160 219',6);star(136,226,22);
 mould('M259 353 Q201 356 179 404',6);
 });star(256,294,39);
 frame()
}
function decking(){
 rect('#494552',0,0,512,512);cracks();
 edge(89,89,334,334,1);
 rect('#130f18',100,100,312,312);
 sides(()=>{
 edge(105,105,145,145);rect('#403b45',112,112,131,131);
 stroke('M110 146H166L183 129V110 M110 221H135L157 244',shadow,1.3);
 rect('#705043',254,105,4,151);
 });
 ring(256,256,15,shadow,7);ring(256,256,13,trim,3);ring(256,256,7,'#332331',8);
 frame()
}
function jamb(){
 lattice();
 mirror(()=>{
 fill('M0 0H121 Q64 87 121 220L144 256L121 292 Q64 425 121 512H0Z','#282331');
 for(let i=0;i<2;i++){
 g.save();if(i){g.translate(0,512);g.scale(1,-1)}
 hose(87,8,42,82,76,190,115,256,17);
 mould('M131 -6 Q44 84 147 256',14,true);
 mould('M94 -6 Q8 84 94 256',11);
 g.restore()
 }
 });
 frame()
}
for(let [i,draw] of [lattice,arch,decking,jamb].entries()){
 g.save();g.translate(512*(i%2),512*(i>>1));g.beginPath();g.rect(0,0,512,512);g.clip();draw();g.restore()
}
g.resetTransform();
// Surface pitting and oxidation at different lengths. Keep emitters clean.
let img=g.getImageData(0,0,W,W),p=img.data,height=new Float32Array(W*W),noise=new Float32Array(512*512);
for(let i=0;i<noise.length;i++)noise[i]=rnd()-.5;
function n(x,y,s){
 let u=x/s,v=y/s,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 const t=(i,j)=>noise[(i&511)+512*(j&511)];
 return (1-b)*((1-a)*t(i,j)+a*t(i+1,j))+b*((1-a)*t(i,j+1)+a*t(i+1,j+1))
}
for(let j=0;j<height.length;j++){
 let i=j*4,x=j%W,y=(j/W)|0,l=p[i+1],m=l>174?.13:1;
 let grain=(rnd()-.5)*31+n(x,y,2)*25+n(x,y,5)*16+n(x,y,11)*16+n(x,y,38)*23+n(x,y,95)*29;
 let wear=(l>92&&l<180?14:0)*rnd();
 // Baked spill fades into the recesses. Keep the material channel
 // below the emitter threshold so only the lens itself lights up.
 let a=x%(W/2)/S,b=y%(W/2)/S;
 let dx=Math.max(0,Math.abs(a-256)-81),dy=Math.max(0,Math.abs(b-256)-81);
 let halo=Math.max(0,1-Math.min(Math.hypot(dx,b-24),Math.hypot(dy,a-24))/62);
 let k=(grain*Math.min(1,l/48)+wear)*m;
 if(l<150){p[i]+=halo*halo*48;p[i+1]+=halo*halo*13;p[i+2]+=halo*halo*66}
 p[i]+=k;p[i+1]+=k;p[i+2]+=k; height[j]=Math.min(116,l)*.016+k*.009
}
g.putImageData(img,0,0);
function write(name,quality){fs.writeFileSync(path.resolve(__dirname,name),atlas.toBuffer('image/jpeg',quality))}
write('../../Turmalin/dist/vault.jpg',94);
let base=g.createImageData(W,W),glow=g.createImageData(W,W);
for(let j=0;j<height.length;j++){
 let i=j*4,u=height[j-1]-height[j+1]||0,v=height[j+W]-height[j-W]||0,w=127/Math.hypot(u,v,1);
 let a=Math.max(0,Math.min(1,(p[i+1]-165)/65));
 for(let d=0;d<3;d++){
 base.data[i+d]=p[i+d]*(1-a)*[.88,.75,.98][d];
 glow.data[i+d]=a*[232,164,255][d]+(1-a)*p[i+d]*[.59,.48,.69][d];
 }
 base.data[i+3]=glow.data[i+3]=255;
 p[i]=128+u*w;p[i+1]=128+v*w;p[i+2]=128+w
}
g.putImageData(img,0,0);write('../../Turmalin/dist/vault-normal.jpg',90);
g.putImageData(base,0,0);write('Vault-metal.jpg',93);
g.putImageData(glow,0,0);write('Vault-light.jpg',94);

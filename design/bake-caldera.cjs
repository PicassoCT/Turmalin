// Rebuild with Node and @napi-rs/canvas. All output maps are game assets,
// independent of the concept painting. UV origin here is the top left.
const {createCanvas,Path2D}=require('@napi-rs/canvas'),fs=require('fs');
let seed=92912;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const perm=Float32Array.from({length:65536},rand);
function cell(x,y,n,o=0){return perm[((x&(n-1))*1723+(y&(n-1))*127+o)&65535]}
function noise(x,y,n,o=0){
 let i=Math.floor(x*n),j=Math.floor(y*n),u=x*n-i,v=y*n-j;
 u=u*u*(3-2*u);v=v*v*(3-2*v);
 return (1-v)*((1-u)*cell(i,j,n,o)+u*cell(i+1,j,n,o))+v*((1-u)*cell(i,j+1,n,o)+u*cell(i+1,j+1,n,o))
}
function seams(x,y,n){
 let d=10,e=10; x*=n;y*=n;
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
 let i=Math.floor(x)+a,j=Math.floor(y)+b;
 let X=i+.08+cell(i,j,n,53)*.84-x,Y=j+.08+cell(i,j,n,29)*.84-y;let r=X*X+Y*Y;
 if(r<d){e=d;d=r}else if(r<e)e=r
 }
 return Math.sqrt(e)-Math.sqrt(d)
}
function save(c,name,quality=95){
 fs.writeFileSync(__dirname+'/../Turmalin/dist/'+name+'.jpg',c.toBuffer('image/jpeg',quality))
}
{
 const W=1024,c=createCanvas(W,W),g=c.getContext('2d'),image=g.createImageData(W,W),p=image.data;
 for(let k=0;k<W*W;k++){
 const x=k%W/W,y=Math.floor(k/W)/W;
 let u=x+.19*(noise(x,y,4,647)-.5)+.03*(noise(x,y,16,885)-.5);
 let v=y+.16*(noise(x,y,4,983)-.5)+.04*(noise(x,y,16,775)-.5);
 let a=0,b=0,w=1,t=0;
 for(let n=4;n<=512;n*=2){
 a+=(noise(x,y,n,97)-.5)*w;b+=(noise(u,v,n,397)-.5)*w;
 w*=.63
 }
 p[4*k]=128+172*a;p[4*k+1]=128+166*b;p[4*k+2]=255*Math.min(1,seams(u,v,8)*1.46);p[4*k+3]=255
 }
 g.putImageData(image,0,0);save(c,'caldera',98)
}
const W=1536,c=createCanvas(W,W),g=c.getContext('2d');
const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
function line(d,col,w){g.lineJoin='round';g.lineCap='round';g.strokeStyle=col;g.lineWidth=w;g.stroke(new Path2D(d))}
function shape(d,col){g.fillStyle=col;g.fill(new Path2D(d))}
function mirror(fn){g.save();fn();g.translate(512,0);g.scale(-1,1);fn();g.restore()}
function inlay(d,w,gold){
 for(let [r,col] of [[1.38,'#110f13'],[1.13,gold?'#ae8057':'#9a9190'],[.99,gold?'#694b32':'#514c4d'],[.67,'#241e22'],[.48,gold?'#966b49':'#777075'],[.22,gold?'#db995b':'#30282a']])line(d,col,w*r)
}
function chip(x,y,span){
 let d='M'+x+' '+y,a=rand()*6.28;
 for(let j=0;j<span;j++){a+=rand()*1.7-.85;let f=4+rand()*12;x+=Math.cos(a)*f;y+=Math.sin(a)*f;d+='L'+x+' '+y}
 g.save();g.translate(1,1);line(d,'#d0bfa968',2.2);g.restore();line(d,'#100d10be',1+rand()*2.2)
}
rect(0,0,W,W,'#514c4d');
// A continuous carved lancet, nested veins and a split bronze spine.
g.save();g.beginPath();g.rect(0,0,512,1536);g.clip();
mirror(()=>{
 for(let x of [6,41,66,100])inlay('M'+x+' 0V1536',x===41?33:12,x===66);
 for(let y=0;y<1536;y+=128){
 rect(12,y,80,3,'#15141c');rect(14,y+3,72,2,'#76665d');
 inlay('M24 '+(y+12)+'v100',7,false)
 }
 shape('M256 185Q79 335 122 639Q134 838 192 891Q240 961 256 1235Z','#1b191e');
 for(let i=0;i<4;i++){
 let x=100+22*i;
 inlay('M256 '+(122+i*61)+'Q'+x+' '+(231+i*57)+' '+x+' 585 C'+x+' 866 229 842 256 '+(1197-i*55),19,i===1||i===3)
 }
 inlay('M99 24C110 191 235 156 256 370 M97 749 C113 955 250 998 256 1463 M100 950Q105 1234 256 1372',17,false);
 inlay('M145 0 Q148 83 256 144 M99 1223 Q119 1394 215 1454 L215 1536',12,true);
 for(let i=0;i<9;i++)inlay('M'+(114+i*10)+' '+(1462+i*6)+' L'+(111+i*10)+' '+(1362+i*8),4,false)
});
inlay('M256 372V848',35,true);
line('M256 408V802','#e97c2b',6);
inlay('M256 1055L210 1210L256 1342L302 1210Z',14,true);
shape('M256 1134L237 1214L256 1290L275 1214Z','#161418');
line('M256 1174V1244','#d76215',8);
g.restore();
// Four courses of chipped flagstones, channeled border and bronze expansion joint.
g.save();g.translate(512,0);g.beginPath();g.rect(0,0,1024,1024);g.clip();
rect(0,0,1024,1024,'#0e0e14');
function paver(x,y,w,h){
 let cut=6+rand()*10;
 const path='M'+(x+cut)+' '+y+'H'+(x+w-cut)+'l'+cut+' '+cut+'V'+(y+h-cut)+'l-'+cut+' '+cut+'H'+(x+cut)+'l-'+cut+' -'+cut+'V'+(y+cut)+'Z';
 line(path,'#2d292b',9);shape(path,['#524f51','#49474b','#5b5656','#615d5e','#575456'][Math.floor(rand()*5)]);
 line(path,'#928883',4);
 for(let i=0;i<14;i++){let px=x+rand()*w,py=rand()<.5?y:y+h;chip(px,py,rand()*4)}
}
for(let j=0;j<4;j++)for(let i=-1;i<3;i++)paver(6+512*i+247*(j%2),166+174*j,500,162);
for(let f of [0,1]){
 g.save();if(f){g.translate(0,1024);g.scale(1,-1)}
 for(let i=0;i<4;i++)paver(i*256+6,3,244,98);
 inlay('M0 120H1024',18,true);inlay('M0 145H1024',11,false);
 for(let x=0;x<1024;x+=128)inlay('M'+x+' 106l24 32h32',8,true);
 g.restore()
}
g.restore();
// Recessed arcades on the lower walls.
g.save();g.translate(512,1024);
for(let j=0;j<2;j++){
 rect(0,0,512,512,'#444045');
 shape('M65 512V248Q65 130 256 28Q447 130 447 248V512Z','#17151a');
 mirror(()=>{
 for(let i=0;i<5;i++){
 let x=18+18*i;
 inlay('M'+x+' 512V248 Q'+x+' '+(98+i*17)+' 256 '+(8+i*21),14,i===2)
 }
 inlay('M123 512V313Q126 168 256 157',8,false)
 });
 inlay('M256 48V242',12,true);
 inlay('M0 451H512',18,false);
 for(let x=0;x<512;x+=20)rect(x,474,12,35,'#252128');
 g.translate(512,0)
}
g.restore();
for(let j=0;j<1600;j++)chip(rand()*W,rand()*W,rand()*13);
let image=g.getImageData(0,0,W,W),p=image.data,h=new Float32Array(W*W);
for(let k=0;k<h.length;k++){
 let x=(k%W)/W,y=(k/W|0)/W;
 let relief=0,rough=0;
 for(let n=16;n<=2048;n*=2){
 let f=noise(x,y,n,n*3)-.5;
 relief+=f*(n<128?27:18);rough+=f*(n<256?1:.45)
 }
 let cut=Math.max(0,1-24*seams(x+.004*noise(x,y,128),y+.004*noise(x,y,128),16));
 let m=Math.max(.15,p[k*4+1]/85),patina=relief-28*cut+(rand()-.5)*25;
 h[k]=p[k*4+1]*.015+(rough*.42-cut*.58+patina*.004)*m;
 for(let j=0;j<3;j++)p[k*4+j]+=patina*m
}
g.putImageData(image,0,0);save(c,'pier',94);
for(let k=0;k<h.length;k++){
 let u=h[k-1]-h[k+1]||0,v=h[k+W]-h[k-W]||0,f=127/Math.hypot(u,v,1);
 p[4*k]=128+u*f;p[4*k+1]=128+v*f;p[4*k+2]=128+f
}
g.putImageData(image,0,0);save(c,'pier-normal',90)

'use strict';
function circuitTile(){
const circuit=document.createElement('canvas');circuit.width=circuit.height=384;
const pen=circuit.getContext('2d');
pen.fillStyle='#e7f2ff';pen.fillRect(0,0,384,384);
pen.strokeStyle='#18202a';pen.lineCap='square';
function trace(width,...p){pen.lineWidth=width;pen.beginPath();for(let i=0;i<p.length;i+=2)pen.lineTo(p[i],p[i+1]);pen.stroke()}
for(let a=0;a<4;a++){
 pen.save();pen.translate(192,192);pen.rotate(a*Math.PI*.5);
 trace(14,0,0,190,190);trace(9,0,0,0,190);
 for(let i=0;i<6;i++)trace(3,i*9+9,158,i*9+9,83+i*9,70+i*9,22+i*9,176,22+i*9);
 for(let i=0;i<6;i++){
 let x=101+i*13;trace(4,x,6,x,109,x+18,127,x+18,192);
 trace(2,70,100+9*i,185,100+9*i)
 }
 for(let [x,y,r] of [[48,170,23],[72,75,12],[146,117,6],[91,14,9]]){
 pen.lineWidth=5;pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fill();pen.stroke()
 }
 trace(13,0,61,72,0);trace(7,84,192,192,84);pen.restore()
}
return circuit
}

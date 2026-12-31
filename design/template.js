'use strict';
const fs=require('fs'),T=require('../Turmalin/dist/three.min.js'),Room=require('./default.js');
const geo=new T.BoxGeometry(1,1,1).toNonIndexed(),positions=geo.attributes.position,normals=geo.attributes.normal;
const bin=Buffer.concat([Buffer.from(positions.array.buffer),Buffer.from(normals.array.buffer)]);
const nodes=[];
for(let [k,x,top,z,w,h,d] of Room.boxes){
 const translation=[x,top-h/2,z],scale=[w,h,d],name=k+'_'+nodes.length;
 nodes.push({name,mesh:0,translation,scale},{name:'COL_'+name,mesh:1,translation,scale})
}
const doc={asset:{version:'2.0',generator:'Turmalin blockout'},scene:0,scenes:[{nodes:nodes.map((_,i)=>i)}],nodes,
 meshes:[0,1].map(material=>({primitives:[{attributes:{POSITION:0,NORMAL:1},material}]})),
 materials:[{name:'Replace_me',pbrMetallicRoughness:{baseColorFactor:[.22,.31,.38,1]}},{name:'Collision',alphaMode:'BLEND',pbrMetallicRoughness:{baseColorFactor:[.5,.1,.1,0]}}],
 accessors:[{bufferView:0,componentType:5126,count:36,type:'VEC3',min:[-.5,-.5,-.5],max:[.5,.5,.5]},{bufferView:1,componentType:5126,count:36,type:'VEC3'}],
 bufferViews:[0,1].map(i=>({buffer:0,byteOffset:i*432,byteLength:432,target:34962})),buffers:[{byteLength:bin.length}]};
let json=JSON.stringify(doc);json=json.padEnd(Math.ceil(json.length/4)*4,' ');
function word(n){let a=Buffer.alloc(4);a.writeUInt32LE(n);return a}
let glb=Buffer.concat([Buffer.from('glTF'),word(2),word(28+json.length+bin.length),word(json.length),Buffer.from('JSON'),Buffer.from(json),word(bin.length),Buffer.from('BIN\0'),bin]);
fs.writeFileSync(__dirname+'/Room-template.glb',glb);

'use strict';
const assert=require('node:assert/strict');
const T=require('../Turmalin/dist/three.min.js');
const {CubeAOData,CubeShellAO}=require('../Turmalin/dist/cubeao.js');
const src=require('../Turmalin/dist/room.js').parts.TM_Shell;
const bake=CubeShellAO(T,src);
assert(bake,'Current shell must match bake signature');
const {size,tile,pad,keys}=CubeAOData;
assert.equal(size,2048);assert.equal(keys.length,30);
const pixels=bake.map.image.data;
assert.equal(pixels.length,size*size);
let min=255,max=0,dark=0;
for(const a of pixels){min=Math.min(min,a);max=Math.max(max,a);if(a<220)dark++}
assert(min>=72&&min<180&&max===255&&dark>5000);
assert.equal(bake.map.channel,1);
const [vertices,sets]=src;
const p=[];
for(const [,ids] of sets)for(const i of ids)p.push(vertices[i*3]/10000,vertices[i*3+1]/10000+4,vertices[i*3+2]/10000);
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();
assert(bake.assign(geo,4),'All actual shell vertices must map to their charts');
const uv=geo.attributes.uv1;
assert.equal(uv.count,geo.attributes.position.count);
const used=new Set();
for(let i=0;i<uv.count;i+=3){
 const chart=Math.floor(uv.getX(i)*8)+8*Math.floor(uv.getY(i)*8);used.add(chart);
 for(let j=i;j<i+3;j++){
  const x=uv.getX(j)*size,y=uv.getY(j)*size;
  assert.equal(Math.floor(x/tile)+8*Math.floor(y/tile),chart,'Triangle spans two charts');
  assert(x%tile>=pad-.001&&x%tile<=tile-pad+.001);
  assert(y%tile>=pad-.001&&y%tile<=tile-pad+.001);
 }
}
assert.equal(used.size,30);
// A mesh edit must invalidate the baked data instead of silently reusing it.
const wrong=[vertices.slice(),sets];wrong[0][0]++;
assert.equal(CubeShellAO(T,wrong),null);
const mat=new T.MeshStandardMaterial({aoMap:bake.map});
const inst=new T.InstancedMesh(geo,mat,50),flying=new T.Mesh(geo,mat.clone());
assert.equal(inst.material.aoMap,flying.material.aoMap);
assert.equal(inst.geometry,flying.geometry);
bake.dispose();mat.dispose();flying.material.dispose();geo.dispose();inst.dispose();
console.log('Pass: 2048² shared chamber AO; 30 charts; '+dark+' shaded texels; range '+min+'–'+max+'; all corners mapped; changed geometry rejected');

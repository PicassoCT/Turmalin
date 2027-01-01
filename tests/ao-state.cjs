'use strict';
const assert=require('node:assert/strict');
const T=require('../Turmalin/dist/three.min.js');
const ArenaAO=require('../Turmalin/dist/ao.js');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1,.1,100);
scene.background=new T.Color(0x243440);
const opaque=new T.MeshStandardMaterial(),phong=new T.MeshPhongMaterial(),glass=new T.MeshStandardMaterial({transparent:true}),emitter=new T.MeshBasicMaterial();
const geo=new T.BoxGeometry();
const solid=new T.InstancedMesh(geo,opaque,2),lit=new T.Mesh(geo,phong),transparent=new T.Mesh(geo,glass),basic=new T.Mesh(geo,emitter);
scene.add(solid,lit,transparent,basic);
const target={name:'previous'};let current=target,depthDraws=0,postDraws=0,fail=false;
const renderer={capabilities:{isWebGL2:true},getRenderTarget:()=>current,setRenderTarget:t=>current=t,clear(){},render(s,c){
 if(s===scene){
  assert(s.overrideMaterial.isMeshDepthMaterial);
  assert.equal(s.background,null);assert.equal(transparent.layers.mask,0);assert.equal(basic.layers.mask,0);
  assert.equal(solid.layers.mask,1);depthDraws++;
  if(fail)throw Error('test failure');
 }else{assert(s.children[0].material.isShaderMaterial);postDraws++}
}};
assert.equal(ArenaAO(T,renderer,false),null);
const ao=ArenaAO(T,renderer,true);
let existing=false;
opaque.onBeforeCompile=s=>{existing=true;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n// retained custom shader')};
ao.prepare(scene,camera,1920,1080,true);
assert.equal(depthDraws,1);assert.equal(postDraws,1);assert.equal(current,target);
assert.equal(scene.overrideMaterial,null);assert(scene.background.isColor);assert.equal(transparent.layers.mask,1);
for(const [m,source] of [[opaque,T.ShaderLib.standard],[phong,T.ShaderLib.phong]]){
 const shader={fragmentShader:source.fragmentShader,vertexShader:source.vertexShader,uniforms:{}};
 m.onBeforeCompile(shader,renderer);
 assert(shader.fragmentShader.includes('arenaContact()'));
 assert(shader.fragmentShader.includes('reflectedLight.indirectDiffuse*='));
 assert(shader.uniforms.arenaStrength.value>0);
 ao.finish();assert.equal(shader.uniforms.arenaStrength.value,0);
 // prepare again so both exercise the active path
 ao.prepare(scene,camera,1920,1080,true);
}
assert(existing);
ao.finish();
ao.prepare(scene,camera,1920,1080,false);assert.equal(depthDraws,3);
fail=true;assert.throws(()=>ao.prepare(scene,camera,1920,1080,true),/test failure/);
assert.equal(current,target);assert.equal(scene.overrideMaterial,null);assert.equal(transparent.layers.mask,1);
ao.dispose();geo.dispose();
console.log('Pass: SSAO off switch, PBR + Phong injection, custom shader preservation, target/layer restoration and failure handling');

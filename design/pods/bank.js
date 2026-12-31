'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const [mode,dir]=process.argv.slice(2);
if(!['pack','unpack'].includes(mode)||!dir)throw Error('Use bank.js pack|unpack <folder>');
const file=path.resolve(__dirname,'../../Turmalin/dist/podbank.js');
const header='// Turmalin elevator pods. Mono 16 kHz PCM16LE. See design/pods.\nconst PodBank = ';
const bank=vm.runInNewContext(fs.readFileSync(file,'utf8')+'\nPodBank');
const opts=['-v','error','-nostdin'],pcm=['-f','s16le','-ar','16000','-ac','1'];
if(mode==='unpack')fs.mkdirSync(dir,{recursive:true});
for(const k of Object.keys(bank)){
 const wav=path.join(dir,k+'.wav');
 if(mode==='unpack'){
  execFileSync('ffmpeg',[...opts,'-n',...pcm,'-i','-',wav],{input:Buffer.from(bank[k],'base64')});
 }else{
  const b=execFileSync('ffmpeg',[...opts,'-i',wav,...pcm,'-'],{maxBuffer:16000000});
  if(!b.length||(k!=='bed'&&b.length>320000))throw Error('Invalid duration for '+k);
  bank[k]=b.toString('base64')
 }
}
if(mode==='pack')fs.writeFileSync(file,header+JSON.stringify(bank,null,2)+';\n');

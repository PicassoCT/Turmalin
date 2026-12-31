'use strict';
// Match the mono PCM format used by the pod and Herald banks. SoX supplies
// the antialias filter. Keep the 48 kHz sources untouched.
const path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const dir=path.resolve(__dirname,'../snippets/tutorial'),bank={};
const files=fs.readdirSync(dir).filter(f=>/^\d\d-[a-z]+\.wav$/.test(f)).sort();
if(files.length!==13)throw Error('Expected the thirteen Cradle guide takes');
for(const f of files){
 const bytes=execFileSync('sox',['--single-threaded','-D',path.join(dir,f),'-c','1','-b','16','-e','signed-integer','-L','-r','16000','-t','raw','-','rate','-h','16000']);
 if(!bytes.length||bytes.length%2)throw Error('Invalid take '+f);
 bank[f.slice(0,-4)]=bytes.toString('base64')
}
fs.writeFileSync(path.resolve(__dirname,'../../../Turmalin/dist/guidebank.js'),
 '// Original Cradle guide. Mono 16 kHz PCM16LE. See design/audio/tutorial.\nconst GuideBank = '+JSON.stringify(bank,null,2)+';\n');

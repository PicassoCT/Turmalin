'use strict';
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'Turmalin','dist');
const file=path=>fs.readFileSync(dist+'/'+path,'utf8');
const asset=(path,type)=>'data:'+type+';base64,'+fs.readFileSync(dist+'/'+path).toString('base64');
const css=file('style.css').replace('cond.ttf',asset('cond.ttf','font/ttf')).replace('abyss.jpg',asset('abyss.jpg','image/jpeg'));
const doc=file('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
 .replace(/<script src="([a-z.]+)"><\/script>/g,(_,src)=>'<script>'+file(src).replace(/'mother\.mp3'/g,()=>"'"+asset('mother.mp3','audio/mpeg')+"'").replace(/'((?:idol|basalt|vault|caldera|pier|relic|oculus|drowned|chronicle|jungle)(?:-normal|-mr)?)\.jpg'/g,(_,name)=>"'"+asset(name+'.jpg','image/jpeg')+"'").replace(/<\/script/gi,'<\\/script')+'</script>')
 .replace('</body>',()=>'<!--\n'+file('Three.txt')+'\n'+file('Font.txt')+'\n'+file('Sound.txt')+'\n--></body>');
const local=root+'/boughtModels/work/local-art.js';
const art=fs.existsSync(local)&&!process.argv.includes('--public')?fs.readFileSync(local,'utf8'):'';
const filename=process.argv.includes('--public')?'Turmalin-public.html':'Turmalin.html';
const target=process.argv.slice(2).find(arg=>arg!=='--public')||path.join(root,'exports','builds',filename);
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,art?doc.replace('<script>',()=>'<script>'+art+'</script><script>'):doc);

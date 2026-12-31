'use strict';
// Pack the comparison with the actual menu artwork, font, mark and controls.
// Only inert markup goes into the two scaled preview frames.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),dist=path.join(root,'Turmalin/dist');
const load=(name,dir=dist)=>fs.readFileSync(path.join(dir,name),'utf8');
const data=(name,mime,dir=__dirname)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(dir,name)).toString('base64');
const game=load('game.js');
const icons=Object.fromEntries(Array.from(game.matchAll(/^ (\w+):'(<[^'\n]+)'/gm),match=>[match[1],match[2]]));
const head=game.match(/const icon=k=>'(.*?)'\+icons/)[1];
const icon=name=>{
 if(!icons[name])throw Error('Missing icon '+name);
 return head+icons[name]+'</svg>'
};
const markup=load('index.html').match(/<main id="home">[\s\S]*?<\/main>/)[0]
 .replace(/data-icon="(\w+)">/g,(s,key)=>s+icon(key))
 .replace('aria-label="Toggle sound">',s=>s+icon('on'));
const css=load('style.css').replace('cond.ttf',data('cond.ttf','font/ttf',dist))
 .replace('url(abyss.jpg)','none');
const overlay='<!doctype html><meta charset="utf-8"><style>'+css+'body{background:transparent}</style>'+markup;
const art={previous:data('Sentinel.jpg','image/jpeg'),study:data('First-Clash.png','image/png'),first:data('Abyss-v1.png','image/png'),chosen:data('Abyss.png','image/png')};
const doc=load('index.html',__dirname)
 .replace(/ src="(?:Sentinel.jpg|Abyss.png)"/g,'')
 .replace(/const art=\{[^\n]+/,()=> 'const art='+JSON.stringify(art)+';')
 .replace('const overlay=null;',()=> 'const overlay='+JSON.stringify(overlay)+';')
 .replace('</body>',()=> '<!--\n'+load('Font.txt')+'\n--></body>');
const out=path.join(root,'exports/viewers/Turmalin-Title-Comparison.html');
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,doc);
console.log(out)

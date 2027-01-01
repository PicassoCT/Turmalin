'use strict';
// Run the ordinary browser renderer at fixed viewpoints, without a HUD.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),version=require('../Turmalin/package.json').version;
const ref=path.join(root,'exports/builds/Turmalin-'+version+'.html');
const shots={
 Oblique:[42.5,0,6.7,1.14,.22,67],
 Atlach:[43.34,0,4,Math.PI/2,.27,61],
 Court:[-43.9,0,-4,-Math.PI/2,.255,61],
 Rift:[44.32,4.68,4,Math.PI/2,.22,45],
 Shaft:[44.22,8,4,2.005,.285,19],
 Sea:[44.22,8,4,Math.PI/2,-.102,36],
 Drowned:[44.22,8,4,Math.PI/2,.063,48],
 Inverted:[0,279,26,0,.53,74],
 Roof:[40.25,264,0,-Math.PI/2,1.05,78],
 Lookout:[0,283.65,-27.55,Math.PI,.17,31,true],
 Sill:[0,283.65,27.55,0,1.10,59],
 Gate:[0,274,20,Math.PI,1.07,72],
 Oculus:[4,255,1,-1.45,1.49,72]
};
function gallery(prior){
 const captions={
 Drowned:['The drowned district','Climb one gallery to see the shell cathedral and its broken aqueducts through the breach in the east wall.'],
 Sea:['The inner sea','Look below the cathedral. The aqueducts and distant towers reflect in the water beyond the ruined quay.'],
 Shaft:['The other shaft','Beyond the cathedral, watch the gap above the leaning spire. The distant machinery still drops stones behind the tower.'],
 Oculus:['The inverted city','Look up from the top of the playing field. The pupil of the vault hangs below the streets.'],
 Sill:['The lidless vault','From the narrow sill, look up toward the centre of the shaft. The bronze ribs frame the eye.'],
 Gate:['The hanging arch','Look up during a Huntjump to see the bronze inlay and jade pendants.'],
 Inverted:['The four gates','Only the narrow stone sills are within reach. The gates have no parapets or rooms to hide in.'],
 Roof:['From the last gallery','Stand on the inner edge at the middle of a wall. Face inward, aim 61° up and release a fully charged Huntjump.'],
 Lookout:['Across the shaft','The underside of an occupied ledge lights up in team colours. Sky spears can still reach it.'],
 Oblique:['Behind the glass','Look along the rim of a window. Three layers of glass separate the gallery from the banquet.'],
 Atlach:['The last toast','Look through the east glass at the start of a match. Behind the raised cup the cavern wall has split.'],
 Rift:['The breach','Beyond the banquet, lanterns mark the broken spans above the flooded streets.'],
 Court:['The host','Across the shaft the tentacled host still holds his cup. Dried tendons and cobwebs keep him company.']
 };
 const frame=(v,k)=>fs.readFileSync(path.join(root,'screenshots','Turmalin-'+v+'-'+k+'.jpg'),'base64');
 const keys=prior?['Drowned','Oculus','Rift','Inverted','Roof','Lookout']:Object.keys(captions);
 const slides=keys.map((key,i)=>{
 const [title,body]=captions[key];
 const before=prior?`<img class="before" src="data:image/jpeg;base64,${frame(prior,key)}" alt="${title} before">
 <i></i><input aria-label="Reveal the older view from the left" type="range" min="0" max="100" value="28">`:'';
 return `<figure ${i?'hidden':''}><div class="frame"><img src="data:image/jpeg;base64,${frame(version,key)}" alt="${title}">${before}</div>
 <figcaption><h1>${title}</h1><p>${body}</p></figcaption></figure>`
 }).join('');
 const out=path.join(root,'exports/viewers/Turmalin-'+version+(prior?'-Cities':'-Gallery')+'.html');
 fs.mkdirSync(path.dirname(out),{recursive:true});
 fs.writeFileSync(out,`<!doctype html><html lang="en"><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1"><title>Turmalin · The inverted city</title>
 <style>
 *{box-sizing:border-box}body{margin:0;min-height:100vh;background:#080e11;color:#e3ddcf;font:16px/1.5 system-ui;display:grid;place-items:center}
 main{width:min(94vw,117vh,1120px);padding:16px 0}header,nav,figcaption{display:flex;align-items:center;gap:14px}
 header{justify-content:space-between;margin-bottom:12px;color:#c2a77e;font:12px monospace;letter-spacing:.18em}
 button{cursor:pointer;background:#152329;border:1px solid #335152;color:#a6e2d5;font:22px/1.4 system-ui;width:46px}
 button:hover,button:focus{border-color:#e4ba83;color:white}figure{margin:0}img{width:100%;display:block}
 figcaption{padding:18px 0 0;align-items:baseline}h1{font:normal clamp(22px,3vw,34px) Georgia;min-width:34%;margin:0}
 p{margin:0;color:#a2b9ba;max-width:62ch}span{color:#8eaaa8}
 .frame{position:relative;--split:28%}
 .before,.frame i,.frame input{position:absolute;inset:0}
 .before{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
 .frame i{left:var(--split);width:2px;background:#ffe5b4;box-shadow:0 0 6px #000b}
 .frame i:after{content:'↔';position:absolute;left:1px;top:50%;transform:translate(-50%,-50%);background:#101f22;color:#ffe5b4;border:1px solid;text-align:center;border-radius:50%;width:32px;line-height:32px}
 .frame input{cursor:ew-resize;opacity:0;width:100%;height:100%;margin:0}
 .frame:focus-within{outline:2px solid #ffdc92}
 aside{display:flex;justify-content:space-between;font:12px monospace;letter-spacing:.08em;color:#a6e2d5;margin-bottom:8px}
 @media(max-width:730px){figcaption{display:block}p{margin-top:8px}header{letter-spacing:.08em}nav{gap:7px}}
 </style><main><header>TURMALIN · ${version}<nav><button aria-label="Previous view">←</button><span></span><button aria-label="Next view">→</button></nav></header>
 ${prior?`<aside><b>${prior}</b>DRAG TO COMPARE<b>${version}</b></aside>`:''}
 <section aria-live="polite">${slides}</section></main>
 <script>
 const slides=document.querySelectorAll('figure'),buttons=document.querySelectorAll('button');let i=0;
 function show(n){
 i=(n+slides.length)%slides.length;
 slides.forEach((s,j)=>s.hidden=i!==j);
 document.querySelector('span').textContent=(i+1)+' / '+slides.length
 }
 buttons[0].onclick=()=>show(i-1);buttons[1].onclick=()=>show(i+1);
 for(const slider of document.querySelectorAll('input')){
 slider.oninput=()=>slider.parentNode.style.setProperty('--split',slider.value+'%')
 }
 document.onkeydown=e=>{if(e.target.tagName==='INPUT')return;if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)};
 show(0)
 </script></html>`);
 console.log(out)
}
(async()=>{
 if(process.argv[2]==='--compare'){
 const prior=process.argv[3]||'';
 if(!/^\d+\.\d+\.\d+$/.test(prior))throw Error('Provide a previous version such as 0.5.21');
 return gallery(prior)
 }
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 let errors=0;
 try{
 const w=Number(process.env.WIDTH)||1088;
 const page=await browser.newPage({viewport:{width:w,height:Math.round(w*9/16)}});
 page.on('pageerror',e=>{errors++;console.error(e.message.slice(0,800))});
 page.on('console',e=>{if(e.type()==='error'){errors++;console.error(e.text().slice(0,1400))}});
 await page.goto(pathToFileURL(ref).href);
 await page.evaluate(async()=>{
 const canvas=document.createElement('canvas'),world=new Sim.World(2);
 const settings={fov:66,quality:1,hideWeapon:true,pbr:true,normals:true,motion:false,adaptive:false};
 const ready=new Promise(r=>THREE.DefaultLoadingManager.onLoad=r);
 const view=Arena(canvas,world,settings);
 await ready;
 window.captureBay=([x,y,z,yaw,pitch,fov,occupied])=>{
 const p=world.players[0];
 Object.assign(world.players[1],{dead:occupied?0:10,x:0,y:Sim.crownY,z:Sim.crownRadius,team:1,ground:true,yaw:0,pitch:0,shield:0,lift:-1});
 Object.assign(p,{x,y,z,yaw,pitch,shield:0,lift:-1,blade:false,role:0});
 settings.fov=fov;world.t=2.37;
 view.frame(p,.016,{x:0,ads:false});
 return canvas.toDataURL('image/jpeg',.94).split(',')[1]
 }
 });
 for(const key of (process.argv.length>2?process.argv.slice(2):Object.keys(shots))){
 const img=await page.evaluate(a=>window.captureBay(a),shots[key]);
 const file=path.join(root,'screenshots','Turmalin-'+version+'-'+key+'.jpg');
 fs.writeFileSync(file,Buffer.from(img,'base64'));console.log(file);
 if(errors)break
 }
 if(errors)process.exitCode=1;
 else if(process.argv.length===2)gallery()
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})

const fs=require('fs'),path=require('path');
const home=__dirname,dist=path.join(home,'../../Turmalin/dist');
let html=fs.readFileSync(path.join(home,'viewer.html'),'utf8').replace(/<script src="([a-z.]+)"><\/script>/g,(_,name)=>{
 let p=['gltf.js','three.min.js','circuit.js'].includes(name)?dist:home;
 return '<script>'+fs.readFileSync(path.join(p,name),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>'
}).replace('@@DATA@@',fs.readFileSync(path.join(home,'Turmalin-Vault.glb')).toString('base64')).replace('</html>',()=> '<!--'+fs.readFileSync(path.join(dist,'Three.txt'),'utf8')+'--></html>');
const target=process.argv[2]||path.resolve(home,'../../exports/viewers/Turmalin-Cube.html');
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,html);

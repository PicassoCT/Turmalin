from pathlib import Path
import base64,json,sys
root=Path(__file__).parent/'lineup/cube'
s=(root/'index.html').read_text()
files={p.name:'data:image/'+('jpeg' if p.suffix=='.jpg' else 'png')+';base64,'+base64.b64encode(p.read_bytes()).decode() for p in root.glob('*') if p.suffix in {'.png','.jpg'} and p.name!='compare.jpg'}
s=s.replace('const files={}', 'const files='+json.dumps(files)).replace("el('live').querySelector('img').src=el('open').href=files[image]||image;", """el('live').querySelector('img').src=files[image];
if(el('open').href.startsWith('blob:'))URL.revokeObjectURL(el('open').href);
el('open').href=URL.createObjectURL(new Blob([Uint8Array.from(atob(files[image].split(',')[1]),x=>x.charCodeAt(0))],{type:'image/jpeg'}));""")
target=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'exports'/'viewers'/'Turmalin-Cube-Comparison.html'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(s)

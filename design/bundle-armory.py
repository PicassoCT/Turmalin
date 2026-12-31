"""Pack the comparison, studio plates and gameplay clips for offline review."""
from pathlib import Path
import base64,json,sys
root=Path(__file__).parent/'lineup'
s=(root/'index.html').read_text()
assets={str(p.relative_to(root)):base64.b64encode(p.read_bytes()).decode('ascii')
        for folder in (root,root/'previous') for p in folder.iterdir()
        if p.suffix in {'.png','.jpg','.mp4'}}
html,js=s.split('<script>')
html=html.replace(' src="',' data-file="').replace(' poster="',' data-poster="')
js=js.replace('{/*BUNDLE*/}',json.dumps(assets,separators=(',',':')))
target=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'exports'/'viewers'/'Turmalin-Armory.html'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(html+'<script>'+js)

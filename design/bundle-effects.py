"""Pack the weapon comparison, clips and licenses into an offline HTML file."""
import base64
import json
from pathlib import Path
import sys
root=Path(__file__).resolve().parent
folder=root/'visual-review'/'arsenal'
kinds={'.png':'image/png','.mp4':'video/mp4','.jpg':'image/jpeg','.md':'text/plain','.txt':'text/plain'}
doc=(folder/'index.html').read_text()
def encode(p):
    return base64.b64encode(p.read_bytes()).decode('ascii')
data={p.name:[kinds[p.suffix],encode(p)] for p in folder.iterdir() if p.suffix in kinds}
for name in ['Sound.txt','Font.txt']:
    data['../../../Turmalin/dist/'+name]=['text/plain',encode(root.parent/'Turmalin'/'dist'/name)]
doc=doc.replace('url(../../../Turmalin/dist/cond.ttf)','url(data:font/ttf;base64,'+encode(root.parent/'Turmalin'/'dist'/'cond.ttf')+')')
doc=doc.replace('{/*BUNDLE*/}',json.dumps(data,separators=(',',':')))
target=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'exports'/'viewers'/'Turmalin-Weapon-Effects.html'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(doc)

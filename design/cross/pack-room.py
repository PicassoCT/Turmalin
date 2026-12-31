"""Pack the static Max COLLADA export into the browser room module.
Local vertex streams stay in authoring units. Ignore the FBX root conversion.
"""
import json,pathlib,sys,xml.etree.ElementTree as ET
here=pathlib.Path(__file__).resolve().parent
src=pathlib.Path(sys.argv[1])
doc=ET.parse(src)
for e in doc.iter():e.tag=e.tag.split('}')[-1]
parts={}
for obj in doc.findall('.//geometry'):
 name=obj.attrib['id'].split('-lib')[0]
 if name!='TM_Shell' and not name.startswith('TM_Relic_'):continue
 mesh=obj.find('mesh')
 v=list(map(float,mesh.find('source/float_array').text.split()))
 pts=[(x,z,-y) for x,y,z in zip(v[::3],v[1::3],v[2::3])]
 if name=='TM_Shell':assert all(abs(min(row)+4)<1e-4 and abs(max(row)-4)<1e-4 for row in zip(*pts))
 else:assert max(abs(i) for i in v)<1.9
 groups=[]
 for mat,tris in enumerate(mesh.findall('triangles')):
  if not int(tris.get('count')):continue
  inputs=tris.findall('input');stride=1+max(int(c.get('offset')) for c in inputs)
  at=next(int(i.get('offset')) for i in inputs if i.get('semantic')=='VERTEX')
  indices=list(map(int,tris.find('p').text.split()))[at::stride]
  assert len(indices)==int(tris.get('count'))*3 and max(indices)<len(pts)
  groups.append([mat,indices])
 parts[name]=[[int(round(f*10000)) for p in pts for f in p],groups]
assert set(parts)==set(['TM_Shell']+['TM_Relic_'+str(k) for k in range(4)])
code=(here/'layout.js').read_text().split("if(typeof module")[0]
code+="const RoomAsset={version:'cross-02',glb:null,boxes:[],cross:Cross};\n"
code+="if(typeof module!=='undefined')module.exports=RoomAsset;\n"
code+="RoomAsset.parts="+json.dumps(parts,separators=(',',':'))+";\n"
(here.parents[1]/'Turmalin'/'dist'/'room.js').write_text(code)
(here/'default.js').write_text(code)
print([(k,len(v[0])//3) for k,v in parts.items()])

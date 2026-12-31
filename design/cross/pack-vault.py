"""Append UV-mapped vault relief plates to the authoring GLB, leaving all pivots intact."""
import itertools, json, struct
from pathlib import Path
here=Path(__file__).resolve().parent
src=(here/'Turmalin.glb').read_bytes()
length,kind=struct.unpack_from('<I4s',src,12)
assert kind==b'JSON'
doc=json.loads(src[20:20+length])
buf=bytearray(src[28+length:])
def pad():
    buf.extend(bytes(-len(buf)%4))
def store(data):
    pad()
    view={'buffer':0,'byteOffset':len(buf),'byteLength':len(data)}
    buf.extend(data)
    doc['bufferViews'].append(view)
    return len(doc['bufferViews'])-1
def attribute(data):
    width=len(data[0])
    rows=b''.join(struct.pack('<%df'%width,*p) for p in data)
    desc={'bufferView':store(rows),'componentType':5126,'count':len(data),'type':'VEC'+str(width)}
    if width==3:
        desc.update(min=list(map(min,zip(*data))),max=list(map(max,zip(*data))))
    doc['accessors'].append(desc)
    return len(doc['accessors'])-1

doc['images']=[]
doc['textures']=[]
for i,asset in enumerate(('Vault-metal.jpg','Vault-light.jpg','../../Turmalin/dist/vault-normal.jpg')):
    doc['images'].append({'name':Path(asset).stem,'bufferView':store((here/asset).read_bytes()),'mimeType':'image/jpeg'})
    doc['textures'].append({'source':i})
mat=len(doc['materials'])
doc['materials'].append({'name':'Turmalin / Violet vault','doubleSided':True,
    'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':.43,'roughnessFactor':.48},
    'normalTexture':{'index':2,'scale':.51},
    'emissiveTexture':{'index':1},'emissiveFactor':[1,1,1]})
# Neutralise the old gold and jade edging. Leave the floating relic intact.
base=len(doc['materials'])
for name,rgb in [('Gunmetal',[.034,.022,.042]),('Deep bronze',[.107,.057,.044])]:
    doc['materials'].append({'name':name,'pbrMetallicRoughness':{'baseColorFactor':rgb+[1],'metallicFactor':.5,'roughnessFactor':.49}})
for node in doc['nodes']:
    pos=[];uv=[];normal=[]
    def panel(n,pt,w,h,sign,tile,slide=None,direction=0):
        u=2 if n==0 else 0
        v=2 if n==1 else 1
        seq=[(0,0),(1,0),(1,1),(1,1),(0,1),(0,0)]
        if (sign<0)==(n==2):
            seq.reverse()
        for x,y in seq:
            point=pt[:]
            point[u]+=(x-.5)*w
            point[v]+=(y-.5)*h
            if u==slide: x=x*.5+(.5 if direction>0 else 0)
            if v==slide: y=y*.5+(.5 if direction>0 else 0)
            pos.append(point)
            uv.append(((tile%2+.003+x*.994)/2,(tile//2+.003+(1-y)*.994)/2))
            normal.append([sign if i==n else 0 for i in range(3)])
    ex=node.get('extras',{})
    if node['name']=='TM_Inlays':
        for n in range(3):
            for d,u,v in itertools.product([-1,1],repeat=3):
                pt=[0,0,0]
                pt[(n+1)%3]=u*2.479
                pt[(n+2)%3]=v*2.479
                for depth,sign in [(3.568,-d),(4.005,d)]:
                    a=pt[:];a[n]=d*depth;a[1]+=4
                    panel(n,a,2.284,2.284,sign,0)
    elif ex.get('hatch'):
        n=['West','East','Base','Crown','North','South'].index(ex['face'])//2
        x,y,z=ex['open_offset']
        vec=[x,z,-y]
        slide=next(i for i,v in enumerate(vec) if v)
        horizontal=slide==(2 if n==0 else 0)
        center=ex['hatch']=='Center'
        tile=2 if center or n==1 else 1 if horizontal else 3
        span=2.664 if center else 2.286
        w,h=(1.332,span) if horizontal else (span,1.332)
        for sign in [-1,1]:
            pt=[0,0,0];pt[n]=sign*(.046 if center else .055)
            panel(n,pt,w,h,sign,tile,slide,vec[slide])
    else:
        continue
    for part in doc['meshes'][node['mesh']]['primitives']:
        part['material']=base+int(part['material']==2)
    attributes={'POSITION':attribute(pos),'TEXCOORD_0':attribute(uv),'NORMAL':attribute(normal)}
    doc['meshes'][node['mesh']]['primitives'].append({'attributes':attributes,'material':mat})
pad()
doc['buffers'][0]['byteLength']=len(buf)
data=json.dumps(doc,separators=(',',':')).encode()
data+=b' '*(-len(data)%4)
out=struct.pack('<4sIII4s',b'glTF',2,28+len(buf)+len(data),len(data),b'JSON')+data+struct.pack('<I4s',len(buf),b'BIN\0')+buf
(here/'Turmalin-Vault.glb').write_bytes(out)

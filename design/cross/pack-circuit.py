"""Append UV-mapped circuit inlays to the authoring GLB, leaving all pivots intact."""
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
doc['images']=[{'name':'Circuit','bufferView':store((here/'Circuit.png').read_bytes()),'mimeType':'image/png'}]
doc['textures']=[{'source':0}]
mat=len(doc['materials'])
doc['materials'].append({'name':'Turmalin circuit','doubleSided':True,
    'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':.18,'roughnessFactor':.42},
    'emissiveTexture':{'index':0},'emissiveFactor':[.48,.67,.85]})
for node in doc['nodes']:
    pos=[];uv=[];normal=[]
    def panel(n,pt,w,h,sign):
        u=2 if n==0 else 0
        v=2 if n==1 else 1
        seq=[(0,0),(1,0),(1,1),(1,1),(0,1),(0,0)]
        if (sign<0)==(n==2):
            seq.reverse()
        for x,y in seq:
            point=pt[:]
            point[u]+=(x-.5)*w
            point[v]+=(y-.5)*h
            pos.append(point);uv.append((x,1-y))
            normal.append([sign if i==n else 0 for i in range(3)])
    ex=node.get('extras',{})
    if node['name']=='TM_Inlays':
        for n in range(3):
            for d,u,v in itertools.product([-1,1],repeat=3):
                pt=[0,0,0]
                pt[(n+1)%3]=u*2.479
                pt[(n+2)%3]=v*2.479
                for depth,size,sign in [(3.568,1.66,-d),(4.005,2.075,d)]:
                    a=pt[:];a[n]=d*depth;a[1]+=4
                    panel(n,a,size,size,sign)
    elif ex.get('hatch') in ['Left','Right','Upper','Lower']:
        n=['West','East','Base','Crown','North','South'].index(ex['face'])//2
        x,y,z=ex['open_offset']
        wide=[x,z,-y][2 if n==0 else 0]==0
        for sign in [-1,1]:
            pt=[0,0,0];pt[n]=sign*.057
            panel(n,pt,1.68 if wide else 1,1 if wide else 1.68,sign)
    else:
        continue
    attributes={'POSITION':attribute(pos),'TEXCOORD_0':attribute(uv),'NORMAL':attribute(normal)}
    doc['meshes'][node['mesh']]['primitives'].append({'attributes':attributes,'material':mat})
pad()
doc['buffers'][0]['byteLength']=len(buf)
data=json.dumps(doc,separators=(',',':')).encode()
data+=b' '*(-len(data)%4)
out=struct.pack('<4sIII4s',b'glTF',2,28+len(buf)+len(data),len(data),b'JSON')+data+struct.pack('<I4s',len(buf),b'BIN\0')+buf
(here/'Turmalin-Circuit.glb').write_bytes(out)

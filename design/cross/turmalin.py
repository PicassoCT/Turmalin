"""Fixed 8 m cross room operation for Bridgehead. Max 2018 / Python 2.7."""
from __future__ import print_function
import os,math
HERE=os.path.dirname(os.path.abspath(__file__))
DATA=os.path.join(HERE,'Turmalin.dat')
FACES=('West','East','Base','Crown','North','South')
MODES=('build','walk','guard','closed','upgrade','seal','reopen','relic','plain')
ADDITIONS=os.path.join(HERE,'Additions.dat')

def check(ok,why):
    if not ok: raise ValueError(why)

def recipe(extra=False):
    parts={}
    with open(ADDITIONS if extra else DATA,'r') as src:
        count=16 if extra else 50
        check(src.readline().strip()==('TURMALIN_2' if extra else 'TURMALIN_1') and int(src.readline())==count,'Invalid data')
        for k in range(count):
            label=src.readline().strip()
            home,delta=[tuple(map(float,src.readline().split())) for j in range(2)]
            nv,nf=map(int,src.readline().split())
            check(len(home)==len(delta)==3 and max(map(abs,home+delta))<=4,'Invalid local coordinates')
            check(0<nv<=20000 and 0<nf<=35000,'Invalid mesh size')
            for j in range(nv+nf):
                check(src.readline(),'Incomplete mesh')
            parts[label]=(home,delta,nv)
    expected=set(['TM_Shell','TM_Inlays']+['TM_%s_%s_%s'%(f,a,b) for f in FACES
                 for a in ('Upper','Lower','Left','Right') for b in ('A','B')])
    if extra:expected=set(['TM_Relic_'+str(k) for k in range(4)]+['TM_%s_Center_%s'%(f,b) for f in FACES for b in ('A','B')])
    check(set(parts)==expected,'Wrong cube part names')
    return parts

def transform(point,rows):
    return tuple(rows[3][k]+sum(point[j]*rows[j][k] for j in range(3)) for k in range(3))

def vec(p):
    return (p.x,p.y,p.z)

def same(a,b):
    return max(abs(u-v) for u,v in zip(a,b))<.001

def targets(parts,rows,mode,face):
    # The wall rotates with the assembly. Select the two arms aligned with gravity.
    for row in rows[:3]:
        check(abs(sum(v*v for v in row)-1)<1e-4 and max(map(abs,row))>.999999,'Use a cube aligned to the grid')
    result={}
    for name,(home,travel,nv) in parts.items():
        fields=name.split('_')
        if len(fields)!=4 or (face!='all' and face!=fields[1]):continue
        height=transform(home,rows)[2]-rows[3][2]
        opened=1.5<abs(height)<3.4 and (mode=='walk' or (mode=='guard' and height>0))
        end=tuple(h+d for h,d in zip(home,travel))
        result[name]=(transform(home,rows),transform(end,rows),opened)
    return result

def prepare(rt,nodes,params):
    mode=params.get('mode');face=params.get('face','all')
    check(mode in MODES and face in FACES+('all',),'Invalid cube preset or face')
    parts=recipe()
    plan=dict(mode=mode,face=face,parts=parts,nodes=nodes,targets={})
    if mode=='build':
        check(face=='all','Build the complete cube')
        check(not set(n.lower() for n in nodes).intersection(n.lower() for n in parts),'Cube already exists or names are in use')
        return plan
    check(set(parts)<=set(nodes),'Build the complete cube first')
    root=nodes['TM_Shell']
    for name in parts:
        obj=nodes[name]
        check(str(rt.getUserProp(obj,'TurmalinBuild'))=='1','Foreign node '+name)
        if name!='TM_Shell':check(obj.parent==root,'Reparented node '+name)
    tm=root.transform
    rows=list(map(vec,[tm.row1,tm.row2,tm.row3,tm.row4]))
    plan['rows']=rows
    if mode=='upgrade':
        extra=recipe(True)
        check(face=='all' and not set(n.lower() for n in nodes).intersection(n.lower() for n in extra),'Existing center hatches or incomplete upgrade')
        plan['extra']=extra
        return plan
    if mode in ('seal','reopen','relic','plain'):
        extra=recipe(True)
        for k in extra:
            check(k in nodes and nodes[k].parent==root and str(rt.getUserProp(nodes[k],'TurmalinBuild'))=='1','Missing or foreign part. Upgrade first.')
        if mode in ('relic','plain'):
            check(face=='all','The machine occupies the room center')
            plan['visibility']=[k for k in extra if k.startswith('TM_Relic_')]
        else:
            for k,(home,travel,nv) in extra.items():
                if '_Center_' not in k or (face!='all' and k.split('_')[1]!=face):continue
                shut=tuple(a-b for a,b in zip(home,travel))
                plan['targets'][k]=(transform(shut,rows),transform(home,rows),mode=='reopen')
    else:plan['targets']=targets(parts,rows,mode,face)
    for name,(a,b,opened) in plan['targets'].items():
        at=vec(nodes[name].transform.row4)
        check(same(at,a) or same(at,b),'Custom position on '+name)
    return plan

def apply(rt,plan):
    if plan['mode'] in ('build','upgrade'):
        extend=plan['mode']=='upgrade'
        original=list(rt.selection)
        rt.fileIn(os.path.join(HERE,'TurmalinCore.ms'))
        check(rt.mosaicTMBuild(ADDITIONS if extend else DATA)==True,'Native constructor failed')
        nodes=dict((n.name,n) for n in rt.objects)
        for name,(home,delta,nv) in plan.get('extra',plan['parts']).items():
            node=nodes[name]
            check(int(rt.polyop.getNumVerts(node.baseObject))==nv,'Vertex count mismatch on '+name)
            check(same(vec(node.transform.row4),transform(home,plan['rows']) if extend else tuple(a+b for a,b in zip(home,(10,0,4)))),'Incorrect position on '+name)
        rt.clearSelection()
        for item in original:rt.selectMore(item)
    elif 'visibility' in plan:
        for name in plan['visibility']:
            obj=plan['nodes'][name]
            obj.isHidden=plan['mode']=='plain'
            check(bool(obj.isHidden)==(plan['mode']=='plain'),'Relic visibility failed')
    else:
        for name,(a,b,opened) in plan['targets'].items():
            obj=plan['nodes'][name]
            point=b if opened else a
            obj.pos=rt.Point3(*point)
            check(same(vec(obj.transform.row4),point),'Failed to move '+name)
    if hasattr(rt,'viewport'):
        # Frame the assembly with space for the Bridgehead rollout to the left.
        origin=next(obj for obj in rt.objects if obj.name=='TM_Shell').transform.row4
        rt.viewport.ZoomToBounds(False,rt.Point3(origin.x-10,origin.y-5,origin.z-5),
                                 rt.Point3(origin.x+5,origin.y+5,origin.z+5))
    rt.redrawViews()
    return dict(cube=plan['mode'],face=plan['face'],hatches=30 if ('extra' in plan or 'TM_Relic_0' in plan['nodes']) else 24,
                opened=sorted(set(n.rsplit('_',1)[0] for n,(_,__,op) in plan['targets'].items() if op)))

def verify(before,after,plan):
    previous=dict((r['name'],r) for r in before['nodes'])
    current=dict((r['name'],r) for r in after['nodes'])
    expected=set(previous)|set(plan['parts'])|set(plan.get('extra',{}))
    check(len(current)==len(after['nodes'])==len(expected) and set(current)==expected,'Unexpected scene nodes')
    check(before['path']==after['path'] and sorted(before['selection'])==sorted(after['selection']),'Working scene or selection changed')
    for name,row in previous.items():
        if name not in plan['targets'] and name not in plan.get('visibility',[]):check(row==current[name],'Existing node changed: '+name)
    for name in plan['parts']:
        if name!='TM_Shell':check(current[name]['parent']=='TM_Shell','Wrong cube hierarchy')

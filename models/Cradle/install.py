"""Install one fixed, empty-scene-only operation in the local Max 2018 Bridgehead."""
from pathlib import Path
import shutil
home=Path(__file__).resolve().parent
scripts=Path.home()/'MosaicDev/Tools/maxscripts'
worker=scripts/'model_generation/turmalin'
client=scripts/'automation/bridgehead/bridge.py'
dest=worker/'cradle'
(dest/'maps').mkdir(parents=True,exist_ok=True)
for name in ['Cradle.ms','Cradle.nodes','Cradle.dat']:
    shutil.copyfile(home/name,dest/name)
for name in ['idol','basalt','relic']:
    for suffix in ['.jpg','-normal.jpg']:
        file=home.parents[1]/'Turmalin/dist'/(name+suffix)
        if not (dest/'maps'/file.name).exists():shutil.copyfile(file,dest/'maps'/file.name)

def update(file,changes):
    old=file.read_text()
    if "'cradle'" in old:return
    new=old
    for target,change in changes:
        if new.count(target)!=1:raise RuntimeError('Check Bridgehead version in '+str(file))
        new=new.replace(target,change)
    compile(new,str(file),'exec')
    file.write_text(new)

prep="""    if mode=='cradle':
        check(not nodes and face=='all','The Cradle requires an empty scene')
        folder=os.path.join(HERE,'cradle','')
        with open(os.path.join(folder,'Cradle.nodes')) as src:
            parts=dict(line.split() for line in src)
        check(1<=len(parts)<=1000 and all(n.startswith('TM_Cradle_') for n in parts),'Bad cradle inventory')
        return dict(mode=mode,parts=parts,nodes=nodes,targets={},folder=folder)
"""
apply="""    if plan['mode']=='cradle':
        rt.fileIn(os.path.join(plan['folder'],'Cradle.ms'))
        count=int(rt.tmCradleBuild(plan['folder']))
        check(count==len(plan['parts']),'Missing cradle components')
        rt.viewport.ZoomToBounds(False,rt.Point3(-10,-5,-1),rt.Point3(10,5,11))
        return dict(cradle=count)
"""
verify="""    if plan['mode']=='cradle':
        for name,finish in plan['parts'].items():
            row=current[name]
            check(row['material']=='TC_'+finish and 'Cradle live Surface' in row['modifiers'],'Invalid cradle surface '+name)
        return
"""
update(worker/'turmalin.py',[
    ("MODES=tuple(CAGES)+(","MODES=tuple(CAGES)+('cradle',"),
    ("    if mode=='orient':",prep+"    if mode=='orient':"),
    ("def apply(rt,plan):\n","def apply(rt,plan):\n"+apply),
    ("    if plan['mode'] in CAGES or plan['mode']=='orient':",verify+"    if plan['mode'] in CAGES or plan['mode']=='orient':")
])
update(client,[("choices=['build','closed'","choices=['cradle','build','closed'")])

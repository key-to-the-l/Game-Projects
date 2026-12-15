"""Build the lived-in July 2000 home. X east, +Z south, metres; north-west corner is 0,0."""
import re,json,math
from pathlib import Path
from collections import defaultdict
import numpy as np
import build_flat as kit
from art_geometry import Model,rot
from art_prints import prints
from summer_prints import album
from home_plan import N,W,FLOORS,PAGES,DESK_TURNS,enclose
Q=math.pi/2
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'three'/'summer00';OUT.mkdir(exist_ok=True)
nodes=[];ext={};models=defaultdict(Model); imgs=prints();imgs.update(album())
from period_prints import finish_textures
imgs.update(finish_textures())
from summer_night import finish_assets,room_floor,print_surface,sofa_cover,install_collisions
night,night_images=finish_assets();imgs.update(night_images)
V=kit.v; B=kit.res
def node(name,kind,body=''):
    nodes.append(f'[node name="{name}" type="{kind}" parent="."]\n'+body)
def solid(name,p,d):
    n='Solid_'+name;node(n,'StaticBody3D','position = '+V(p))
    nodes.append(f'[node name="Shape" type="CollisionShape3D" parent="{n}"]\nshape = '+B('BoxShape3D','size = '+V(d)))
def marker(n,x,z,y=0):node(n,'Marker3D','position = '+V((x,y,z)))
def inst(n,path,p,yaw=0,parent='.'):
    key='a'+str(len(ext)) if path not in ext else ext[path];ext[path]=key
    nodes.append(f'[node name="{n}" parent="{parent}" instance=ExtResource("{key}")]\nposition = '+V(p)+'\nrotation = '+V((0,yaw,0)))
def surface_box(n,p,d,c,block=False):
    node(n,'MeshInstance3D','position = '+V(p)+'\nmesh = '+B('BoxMesh','size = '+V(d)+'\nmaterial = '+kit.mat(c)))
    if block:solid(n,p,d)
def prop(n,p,d,c,mat='timber',block=False,rad=None):
    m=models['pieces'];m.node=n;m.box(p,d,c,mat,rad)
    if block:solid(n,p,d)
    return m
def pos(n):return np.array(kit.records[n][1])*[1,0,1]
# Reuse the original rigged furniture as whole rigid units; keep mesh, collision, hand and sound targets together.
groups={
 'tv':('TelevisionStand',(7.02,0,7.39),-math.pi/2,r'Television|Bezel|TubePicture|ChannelKnob|SpeakerSlat|LaceRunner|Aerial'),
 'sofa':('SofaSeat',(3.85,0,7.35),-math.pi/2,r'Sofa|Cushion|ThrowPillow'),
 'cook':('Countertop',(W+.47,0,-3.01),Q,r'Counter|Splash|Tile\d|Hob|Grate|Flame|Pan|FriedEgg|Yolk|StoveKnob|ServePlate|EggCarton|RawEgg|ShellSaucer|SpatulaRest|Dish\d'),
 'ice':('Fridge',(W+.48,0,.04),0,r'Fridge'),

 'game':('GameTable',(9.48,0,8.45),0,r'GameTable|GameShell|GameBezel|GamePicture|Console$|Cartridge|Pad'),
 'bed':('Mattress',(-.025,0,8.45),-Q,r'BedFrame|Mattress$|Headboard|Quilt$|Pillow|Nightstand|Alarm'),
 'dining':('DiningTop',(3.80,0,-2.40),Q,r'DiningTop|DiningLeg|DiningSeat|DiningBack|DiningStem|FruitBowl|Orange')}
for i,(x,z) in enumerate(PAGES):
    groups['study'+str(i)]=('Page'+str(i),(x,0,z),DESK_TURNS[i]*Q,rf'^(?:BookCover{i}$|Page{i}$|Ink{i}_|Chair(?:Seat|Back|Leg){i}(?:_|$))')
belongs={n:k for k,(_,_,_,rx) in groups.items() for n in kit.records if re.match(rx,n)}
def place(k,p):
    anchor,dest,ang,_=groups[k];return np.array(dest)+rot(y=ang)@(np.array(p)-pos(anchor))
input_nodes=kit.nodes.copy(); batches=kit.dress_flat.make(kit.records,input_nodes,belongs)
for i,raw in enumerate(input_nodes):
    found=re.match(r'\[node name="([^"]+)" type="MeshInstance3D"',raw)
    if not found or found[1] not in belongs:continue
    n=found[1];group=belongs[n];ang=groups[group][2];rec=kit.records[n];p=place(group,rec[1])
    raw=re.sub(r'position = Vector3\([^)]+\)','position = '+V(p),raw)
    if ang:
        if 'rotation = ' in raw:
            raw=re.sub(r'rotation = Vector3\(([^)]+)\)',lambda m:'rotation = '+V(np.fromstring(m[1],sep=',')+[0,ang,0]),raw)
        else:raw+='\nrotation = '+V((0,ang,0))
    nodes.append(raw)
    if i+1<len(input_nodes) and 'type="StaticBody3D"' in input_nodes[i+1]:
        solid(n,p,np.abs(rot(y=ang))@rec[2])
for k,m in batches.items():
    file='summer00/'+k+'.glb'
    if k.startswith('part_'):parent=k[5:].replace('minus','-');p=(0,0,0);ang=0
    else:
        anchor,p,ang,_=groups[k];parent='.'
        for materials in m.groups.values():
            for parts in materials.values():
                for verts,_,_,_ in parts:verts-=pos(anchor)
    if k in ('tv','game','dining','bed'):
        for key,materials in m.groups.items():
            for mat,col in list(materials):
                if mat=='timber' and any(n in key for n in ['Stand','Drawer','GameTable','Dining','BedFrame','Headboard','Nightstand']):
                    materials[('beech','ac6c49' if 'Drawer' in key else '995d40')].extend(materials.pop((mat,col)))
    if k=='sofa':sofa_cover(m,p,ang)
    if k=='tv':
        for nm,mm in m.groups.items():
            if nm.startswith('Fit_TelevisionStand'):
                for kind,c in list(mm):
                    if kind in ('beech','timber'):mm[kind,'916c49'].extend(mm.pop((kind,c)))
    m.save(ROOT/'three'/file,imgs,pack_tints=True);inst('Dress_'+k,file,p,ang,parent)
inst('CRT98','art_samples/crt98.glb',place('tv',np.array(kit.records['TelevisionShell'][1])-[0,.28,0]),groups['tv'][2])
def item(key,group,p):
    q=place(group,p);marker('Aim_'+key,q[0],q[2],q[1])
from scale_plan import transform
for key,g,frm,p in [('tv','tv','crt',(-1.22,1.35,-1.62)),('ice','ice','fridge',(-9.1,1.56,-1.45)),('game','game','game',(2.38,.82,.57))]:item(key,g,transform(frm,p))
marker('Aim_desk',PAGES[0][0],PAGES[0][1],.735)
pan=transform('pan',(-6.15,1.22,-2.82));item('pan','cook',(pan[0],.975,pan[2]))
H=2.8;T=.14; plaster=[];skirts=[];walls=[]
def floor(n,x0,z0,x1,z1,key):
    # Continuous backing for every floor; a printed top has real-world scale and no open joints.
    surface_box('Base'+n,((x0+x1)/2,-.054,(z0+z1)/2),(x1-x0,.104,z1-z0),'b7a38a')
    m=models['floors'];m.node=n;p=[(x0,0,z1),(x1,0,z1),(x1,0,z0),(x0,0,z0)]
    if n=='Lounge':room_floor(m,x0,z0,x1,z1)
    else:m.mesh(p,[(0,1,2),(0,2,3)],'ffffff','img:'+key,uv=[(x,z) for x,_,z in p])
    surface_box('Roof'+n,((x0+x1)/2,H+.06,(z0+z1)/2),(x1-x0,.12,z1-z0),'f4f2e9')
for args in FLOORS:floor(*args)
def wall(n,axis,f,a,b,openings=(),paint='eeeae1'):
    def xyz(t,y,off=0):return (t,y,f+off) if axis=='x' else (f+off,y,t)
    def dims(long,h,d):return (long,h,d) if axis=='x' else (d,h,long)
    def piece(tag,start,end,lo,hi,col,th=T):
        if end-start<=.0001 or hi<=lo:return
        p=xyz((start+end)/2,(lo+hi)/2);d=dims(end-start,hi-lo,th)
        surface_box(n+tag,p,d,col,True);nodes[-3]+='\nlayers = 0\ncast_shadow = 0'
        plaster.append((p,d))
        if lo==0:skirts.append((xyz((start+end)/2,.049),dims(end-start,.098,T+.020)))
    cursor=a
    def full(tag,start,end):
        if end-start<.001:return
        piece(tag,start,end,0,H,paint)
    for j,(c,w,kind) in enumerate(openings):
        lo,hi=c-w/2,c+w/2;full(str(j),cursor,lo);cursor=hi
        sill=0 if kind in ['door','baldoor','arch'] else (.44 if kind=='view' else 1.02)
        top=2.34 if kind=='door' else 2.35
        piece('Header'+str(j),lo,hi,top,H,paint)
        if sill:piece('Apron'+str(j),lo,hi,0,sill,paint)
        trim='975335' if kind in ('door','baldoor','arch') else 'b6b5a1'; thick=.045
        for s in [-1,1]:
            low=sill+.0215 if sill else 0.
            prop(n+'Jamb'+str(j)+str(s),xyz(c+s*(w/2-thick/2),(top-.044+low)/2),dims(thick,top-.044-low,T+.043),trim,mat='beech' if kind in ('door','baldoor') else 'timber',block=True,rad=.001)
        prop(n+'Casing'+str(j),xyz(c,top-.022),dims(w,.044,T+.043),trim,mat='beech' if kind in ('door','baldoor') else 'timber',block=True,rad=.001)
        if kind in ('door','baldoor'):
            # Bedroom leaves park at 90 degrees inside the rooms, clear of the hall.
            side,turn={'West':(-1,-1),'CookSouth':(1,-1),'ParentNorth':(1,1),
                       'SouthBedDoor':(-1,1),'RoomDoors':([ -1,1,-1 ][j],-1) if n=='RoomDoors' else (1,-1),
                       'BalconyDoors':(-1,-1)}[n]
            t=c+side*(w/2-.066); length=w-.115; span=turn*length
            def leaf(tag,along,height,wid,ht,th,color,shift=0,material='timber'):
                prop(n+'Leaf'+str(j)+tag,xyz(t+shift,height,along*span),
                     dims(th,ht,wid),color,('enamel' if steel else 'beech') if material=='timber' else material)
            steel=n=='West'; balcony=kind=='baldoor'
            face='744536' if steel else ('a36848' if balcony else 'bb7950')
            if balcony:
                for frac in [.025,.975]:leaf('Rail'+str(frac),frac,1.155,.044,2.28,.037,face)
                for y in [.046,1.01,2.264]:leaf('Tie'+str(y),.50,y,length*.95-.044,.062,.037,face)
                leaf('Panel',.5,.528,length*.95-.044,.902,.026,'aa704e')
                glass=models['pieces'];glass.node=n+'Leaf'+str(j)+'Etched'
                # The sash and printed glass move together around the existing hinge.
                glass.decal(xyz(t,1.637,.5*span),(0,0,-(length*.95-.045)),(0,1.187,0),'etched00')
            else:
                leaf('Board',.5,1.151,length,2.272,.041,face)
                for s in [-1,1]:
                    for k,(y,h) in enumerate([(.53,.68),(1.51,.78)]):
                        leaf('Field'+str(s)+str(k),.5,y,length-.20,h,.013,
                             '87503c' if steel else 'ae6945',s*.027)
            for s in [-1,1]:
                leaf('Plate'+str(s),.865,.97,.055,.145,.015,'968965',s*.031,'iron')
                leaf('Grip'+str(s),.825,.99,.13,.023,.046,'ad9a70',s*.057,'iron')
            if steel:
                prop('DoorSpy',xyz(t+.027,1.58,.50*span),dims(.017,.028,.028),'a59b7e','iron')
            ht=2.28 if balcony else 2.272
            solid(n+'Leaf'+str(j),xyz(t,.015+ht/2,.5*span),dims(.038 if balcony else .041,ht,length))
        if sill:
            prop(n+'Sill'+str(j),xyz(c,sill),dims(w+.052,.043,T+.12),'c5bbaa')
            rail=top-.28
            for k in range(1,3):
                for suffix,y0,y1 in [('Low',sill+.0215,rail-.0125),('High',rail+.0125,top-.044)]:
                    prop(n+'Stile'+str(j)+str(k)+suffix,xyz(lo+w*k/3,(y0+y1)/2),dims(.024,y1-y0,.041),'a9aeaa','iron')
            prop(n+'Vent'+str(j),xyz(c,rail),dims(w-2*thick,.025,.044),'b7bcb4','iron')
            solid(n+'Glass'+str(j),xyz(c,(sill+top)/2),dims(w,top-sill,.025))
    full('End',cursor,b)
enclose(lambda *args:walls.append(args),solid,surface_box,marker)
for n,axis,f,a,b,*opts in walls:
    # Carry the horizontal wall through the full thickness of its corner post.
    if axis=='x':
        for _,other,x,z0,z1,*_ in walls:
            if other=='z' and z0-.071<=f<=z1+.071:
                if abs(x-a)<.001:a-=T/2
                if abs(x-b)<.001:b+=T/2
    wall(n,axis,f,a,b,*opts)
# Do not feed glass, doors, railings or decorative panels into occlusion culling.
# Each quad is inset on every edge of a solid piece, leaving actual openings clear.
# Optional measured experiment, not shipped by default: software wall culling
# cost more frame time than it saved in the Compatibility renderer on this route.
import sys
if '--wall-occluder' in sys.argv:
    occ_verts=[];occ_tris=[]
    for point,extent in plaster:
        x,y,z=point;dx,dy,dz=extent
        if dy<.28 or max(dx,dz)<.25:continue
        up=np.array([0,dy*.5-.018,0]);span=np.array([dx*.5-.018,0,0]) if dx>=dz else np.array([0,0,dz*.5-.018])
        start=len(occ_verts)
        occ_verts.extend(np.asarray(point)+sx*span+sy*up for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)])
        occ_tris.extend(start+i for i in [0,1,2,0,2,3,2,1,0,3,2,0])
    occluder=B('ArrayOccluder3D','vertices = PackedVector3Array('+','.join(f'{v:.4f}' for p in occ_verts for v in p)+')\nindices = PackedInt32Array('+','.join(map(str,occ_tris))+')')
    node('OpaquePartitions','OccluderInstance3D','occluder = '+occluder)
from wall_shell import skin
shell=models['building'];shell.node='Plaster';skin(shell,plaster,'eeeae1','cloth')
landing_returns=[((W-1.93,1.4,z),(3.72,2.8,.12)) for z in [1.55,6.65]]
shell.node='Skirting';skin(shell,skirts,'844f37','timber',plaster+landing_returns)
from summer_rooms import dress
start_dress=len(nodes)
dress(models,prop,surface_box,solid,marker,node,imgs)
# Source pivot, destination pivot, quarter turns. Every component of a furnishing
# shares the same transform, including photos, printed fabric, handles and colliders.
mounts=[
 ('GrannyBed(?:Base|Cover|Head)?',(9.08,1.44),(9.24,-3.73),1),
 ('BlueBed(?:Base|Cover|Head)?',(13.68,1.71),(14.03,-1.87),1),
 ('BrotherBed(?:Base|Cover|Head)?',(9.88,11.20),(11.31,12.88),1),
 ('GrannyStool|EnamelMug',(10.33,.49),(8.40,-4.78),1),
 ('ParentsNorth',(0,0),(-.91,7.38),1),('SisterSouth',(0,0),(8.40,-2.69),1),
 ('ElderNorth',(0,0),(14.88,-2.87),-1),('ElderSouth',(0,0),(14.88,-.88),-1),
 ('YoungNorth',(0,0),(12.16,11.86),-1),('YoungSouth',(0,0),(12.16,13.89),-1),
 ('SouthWardrobe',(8.15,12.07),(11.47,5.89),2),
 ('ParentsFlowers',(.42,9.47),(-.025,8.45),-1),
 ('ChinaCupboard|Thermos',(4.63,-1.83),(3.30,-5.72),0),
 ('DiningPothos',(5.33,-1.62),(5.12,-5.52),0),
 ('Extractor',(1.53,-1.69),(W+.515,-3.01),1),('SpiceLedge',(1.53,-1.69),(W+.47,-3.01),1),
 ('Oilcloth|Tableware',(4.22,1.82),(3.80,-2.40),1),
 ('SinkStand',(-.89,1.26),(.78,N+.40),-1),
 ('Toilet00|Lavatory',(6.06,.39),(7.70,-3.31),2),
 ('Vanity',(7.803,2.65),(7.790,2.17),0),('Mirror|SilveredGlass',(7.803,2.65),(7.803,2.17),0),
 ('ShoeCupboard|Landline',(0,0),(0,-1.42),0),
 ('CassetteShelf|CassetteRadio',(0,0),(1,0),0),
 ('TelevisionDoily',(0,0),(.47,.60),0),
 ('SofaLace[0-2]|SofaCrochet[0-2]|SofaSeatMat',(0,0),(0,.60),0),
 ('TeaTable|TVGuide|RemoteRest',(0,0),(.26,.60),0),
 ('TeaNorth(?:Back)?',(0,0),(.26,.22),0),
 ('TeaSouth(?:Back)?',(0,0),(.26,1.36),0),
 ('SummerFan|Fan',(0,0),(0,-2.22),0),
 ('LoungeCurtains',(0,0),(0,2.47),0),('LaundryPole|SpiderPlant',(0,0),(0,2.40),0),
 ('GrannyCurtains|SchoolCurtains|ShowerTray|Shower00',(0,0),(0,-3.90),0),
 ('(?:Lamp|Fill)(?:Kitchen|Dining|Bath|Granny|School)',(0,0),(0,-1.95),0)]
def fit(name):
    for rx,src,dst,q in mounts:
        if re.fullmatch(rx,name):
            R=rot(y=q*Q);p=np.array([dst[0],0,dst[1]])-R@np.array([src[0],0,src[1]])
            return R,p
    return None
def fit_models(collection,match):
  for model in collection:
    for name,materials in model.groups.items():
        where=match(name)
        if where:
            R,delta=where
            for parts in materials.values():
                for verts,norm,_,_ in parts:verts[:]=verts@R.T+delta;norm[:]=norm@R.T
def fit_nodes(start,match):
  for i in range(start,len(nodes)):
    name=re.match(r'\[node name="([^"]+)"',nodes[i])[1].removeprefix('Solid_')
    where=match(name)
    if where:
        R,delta=where
        nodes[i]=re.sub(r'position = Vector3\(([^)]+)\)',lambda m:'position = '+V(R@np.fromstring(m[1],sep=',')+delta),nodes[i])
        if 'StaticBody3D' in nodes[i]:
            ref=re.search(r'SubResource\("([^"]+)"\)',nodes[i+1])[1]
            data=next(v for v in kit.sub if 'id="'+ref+'"' in v)
            dims=np.fromstring(re.search(r'size = Vector3\(([^)]+)',data)[1],sep=',')
            nodes[i+1]=nodes[i+1].split('shape = ')[0]+'shape = '+B('BoxShape3D','size = '+V(abs(R)@dims))
fit_models(models.values(),fit);fit_nodes(start_dress,fit)
from period_fittings import finish_home
finish_home(models,solid)
models['summer_night']=night;install_collisions(solid)
print_surface(shell.groups['Plaster'],'nightWall',lambda v:v,wall=True)
for asset,name in [('household','TeaNorth'),('household','TeaSouth'),('period','HiFiCabinet')]:
    mm=models[asset].groups[name]
    for kind,c in list(mm):
        if kind in ('cloth','beech','timber'):mm[kind,'a79a64' if kind=='cloth' else '916c49'].extend(mm.pop((kind,c)))
from study_rooms import write_stations
stations=len(nodes)
write_stations(models,solid,marker,node,imgs,PAGES)
def desk_fit(name):
    if name.startswith(('RoomName','RoomPlaque')) or not name[-1:].isdigit():return None
    j=int(name[-1]);x,z=PAGES[j];p=np.array([x,0,z]);R=rot(y=DESK_TURNS[j]*Q)
    return R,p-R@p
fit_models([models['stations']],desk_fit);fit_nodes(stations,desk_fit)
for j,(x,z) in enumerate(PAGES):
    node('HomeworkLight'+str(j),'OmniLight3D','position = '+V((x+(-.23 if j==0 else .23),1.91,z))+'\nlight_color = Color(1,0.90,0.74,1)\nlight_energy = 0.57\nomni_range = 2.65')
from corner_shop import fit_shop
fit_shop(models,imgs,solid,marker,node)
# Keep the table, its shelf, the tray and the objects on it on one footprint.
for name in ('TeaTable','TVGuide'):
    for parts in models['household'].groups[name].values():
        for verts,normal,_,_ in parts:
            verts[:,0]=5.46+(verts[:,0]-5.46)*.82
            normal[:,0]/=.82
            normal[:]/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-9)
for parts in night.groups['PalmFan'].values():
    for verts,_,_,_ in parts:verts[:,0]+=.26
for k,m in models.items():
    m.save(OUT/(k+'.glb'),imgs,pack_tints=True);inst('Decor_'+k,'summer00/'+k+'.glb',(0,0,0))
ex='\n'.join(f'[ext_resource type="PackedScene" path="res://three/{path}" id="{rid}"]' for path,rid in ext.items())
(ROOT/'three/Home2000.tscn').write_text(kit.header+'\n'+ex+'\n\n'+'\n\n'.join(kit.sub)+'\n\n[node name="Home2000" type="Node3D"]\n\n'+'\n\n'.join(nodes)+'\n',encoding='utf8')
(OUT/'installed.json').write_text(json.dumps({'anchors':sorted(belongs),'instances':['Dress_'+k for k in batches]+['Decor_'+k for k in models]+['CRT98']},indent=1),encoding='utf8')
print('Home2000:',len(nodes),'scene nodes;',len(belongs),'furniture anchors;',len(ext),'mesh kits')

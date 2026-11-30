"""Author the editable Godot apartment. No external art assets or plugins."""
from pathlib import Path
from math import sin,cos,pi
import json
import scale_plan as plan
import dress_flat
from art_geometry import rot as basis
from scale_plan import REF, X, Y, Z, transform
group="room"
def use(name):
 global group
 group=name
def size(u):return tuple(a*b for a,b in zip(u,plan.groups[group][2]))
out=Path(__file__).resolve().parents[1]/"three/Apartment.tscn"
sub=[]; nodes=[]; cache={}; count=0; records={}
def v(a):return 'Vector3('+', '.join('%.5f'%float(x) for x in a)+')'
def color(h):
 h=h.strip('#')
 return 'Color('+', '.join('%.5f'%(int(h[i:i+2],16)/255) for i in (0,2,4))+', 1)'
def res(t,body):
 key=(t,body)
 if key not in cache:
  name=t+str(len(cache));cache[key]=name;sub.append(f'[sub_resource type="{t}" id="{name}"]\n'+body)
 return 'SubResource("'+cache[key]+'")'
def node(t,name,props='',parent='.'):
 global count
 count+=1
 nodes.append(f'[node name="{name}" type="{t}" parent="{parent}"]\n'+props)
def mat(c):
 if c=='floor':return res('ShaderMaterial','shader = ExtResource("floor")')
 if c=='tube':return res('ShaderMaterial','shader = ExtResource("tube")')
 return res('StandardMaterial3D','albedo_color = '+color(c)+'\nroughness = 0.88')
def box(n,x,y,z,w,h,d,c,block=False,rot=0):
 x,y,z=transform(group,(x,y,z));w,h,d=size((w,h,d))
 records[n]=('box',(x,y,z),(w,h,d),c,basis(y=rot),None)
 mesh=res('QuadMesh',f'size = Vector2({w},{h})\nmaterial = '+mat(c)) if c=='tube' else res('BoxMesh','size = '+v((w,h,d))+'\nmaterial = '+mat(c))
 node('MeshInstance3D',n,'position = '+v((x,y,z))+'\nrotation = '+v((0,rot,0))+'\nmesh = '+mesh)
 if block:
  assert rot==0
  name='Solid'+str(count)
  node('StaticBody3D',name,'position = '+v((x,y,z))+'\ncollision_layer = 1')
  node('CollisionShape3D','Shape','shape = '+res('BoxShape3D','size = '+v((w,h,d))),name)
def cyl(n,x,y,z,r,h,c,r2=None,rot=(0,0,0),sides=16):
 x,y,z=transform(group,(x,y,z))
 sx,sy,sz=size((1,1,1));records[n]=('cyl',(x,y,z),(2*r*sx,h*sy,2*r*sz),c,basis(*rot),(r*sx,(r if r2 is None else r2)*sx,sides))
 mesh=res('CylinderMesh',f'top_radius = {r}\nbottom_radius = {r if r2==None else r2}\nheight = {h}\nradial_segments = {sides}\nrings = 1\nmaterial = '+mat(c))
 node('MeshInstance3D',n,'position = '+v((x,y,z))+'\nrotation = '+v(rot)+'\nscale = '+v(size((1,1,1)))+'\nmesh = '+mesh)
def ring(n,x,y,z,inner,outer,c):
 x,y,z=transform(group,(x,y,z))
 records[n]=('ring',(x,y,z),(2*outer,outer-inner,2*outer),c,None,None)
 mesh=res('TorusMesh',f'inner_radius = {inner}\nouter_radius = {outer}\nrings = 28\nring_segments = 10\nmaterial = '+mat(c))
 node('MeshInstance3D',n,'position = '+v((x,y,z))+'\nmesh = '+mesh)
def ball(n,x,y,z,s,c):
 x,y,z=transform(group,(x,y,z));s=size(s)
 records[n]=('ball',(x,y,z),s,c,None,None)
 mesh=res('SphereMesh','radius = 0.5\nheight = 1.0\nradial_segments = 16\nrings = 8\nmaterial = '+mat(c))
 node('MeshInstance3D',n,'position = '+v((x,y,z))+'\nscale = '+v(s)+'\nmesh = '+mesh)
font=res('SystemFont','font_names = PackedStringArray("Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC","sans-serif")\nfont_weight = 700')
def label(n,x,y,z,txt,sz,c,rot=0):
 x,y,z=transform(group,(x,y,z));sz*=min(plan.groups[group][2])
 node('Label3D',n,'position = '+v((x,y,z))+'\nrotation = '+v((0,rot,0))+f'\ntext = {json.dumps(txt,ensure_ascii=False)}\nfont = {font}\nfont_size = 56\npixel_size = {sz/56}\noutline_size = 0\nmodulate = '+color(c))
cream='e8e6d5'; green='9dbbb0'; pine='38685e'; dark='314a44'; wood='9b674a'; walnut='6c4939'; red='bc5642'; honey='e4ac56'; blue='679999'
def face(n,axis,sign):
 _,p,d,*_=records[n]
 return p[axis]+sign*d[axis]/2
TOP=3.61*Y                 # common finished ceiling plane, in metres
def wall(n,x,z,w,d,h=3.61):
 box(n,x,h/2,z,w,h,d,cream,True)
 box(n+'Paint',x,.57,z,w+.018,1.14,d+.018,green)
 box(n+'Rail',x,1.14,z,w+.042,.075,d+.042,pine)
 box(n+'Skirt',x,.0875,z,w+.04,.175,d+.04,wood)
box('Parquet',-.5,-.11,0,20.3,.22,11.9,'floor')
box('Ceiling',-.5,3.73,0,20.4,.24,11.9,'f2dfb9')
wall('LeftWall',-10.6,0,.18,11.8);wall('RightWall',9.6,0,.18,11.8)
# South wall with the open doorway into the hall of the south wing (clear 1.12 x 2.12 m).
_fz=5.91; _fd=1.05/X  # door centre x in room units, at x=+1.05 m
_fw=1.12/X; _fj=.07/X
for name,a,b in [('FrontWall',-10.7,_fd-_fw/2-_fj),('FrontWallEast',_fd+_fw/2+_fj,9.7)]: wall(name,(a+b)/2,_fz,b-a,.18)
_fh=2.12/Y
box('HallLintel',_fd,(_fh+3.61)/2,_fz,_fw+2*_fj,3.61-_fh,.20,green,True)
for i,xx in enumerate([_fd-_fw/2-_fj/2,_fd+_fw/2+_fj/2]):box('HallDoorpost'+str(i),xx,_fh/2,_fz,_fj,_fh,.25,wood,True)
# Big window with genuine opening and a view of the compound outside.
wall('RearKitchen',-6.15,-5.86,8.98,.18)
wall('RearStudy',6.43,-5.86,6.42,.18)
box('WindowBase',.78,.52,-5.86,4.92,1.04,.20,green,True)
box('WindowLintel',.78,(3.20+3.61)/2,-5.86,4.92,3.61-3.20,.20,cream,True)
box('Sill',.78,1.07,-5.77,5.08,.13,.38,wood)
for i,x in enumerate([-1.69,-.04,1.6,3.24]):box('WindowStile'+str(i),x,2.17,-5.79,.09,2.22,.14,cream)
box('WindowCross',.78,2.71,-5.78,5,.066,.12,cream)
for i,x in enumerate([-1.75,3.24]):
 for j in range(5):
  xx=x+(j-2)*.125
  box(f'Curtain{i}_{j}',xx,2.15,-5.59+(j%2)*.08,.15,2.45,.14,['c9815d','d99970'][j%2])
box('CurtainRod',.72,3.44,-5.61,5.8,.07,.07,walnut)
for i in range(8):
 x=-8+i*2.4; h=3.2+i*3%4*.6
 box('Building'+str(i),x,h*.5-1,-13-i%2,2.17,h,2,['a4b7a8','cdac88','acb9b0'][i%3])
 for j in range(4):
  box(f'FarWindow{i}_{j}',x-.51+(j%2)*.81,1.25+(j//2)*.68,-11.98-i%2,.39,.36,.05,'65867e')
for i in range(5):ball('Tree'+str(i),-3+i*1.8,.92+sin(i)*.3,-8.6-.3*(i%2),(2.0,2.4,1.9),['779a70','86a77b'][i%2])
# Walls, door frames and a low rail define passing places without invisible doors.
# Adapt the measured single door leaf to a 1.12 x 2.12 m clear opening.
door_z=1.30
clear_w,clear_h=1.12,2.12
jamb=.075/Z
lo=door_z-clear_w/(2*Z);hi=door_z+clear_w/(2*Z)
for name,start,end in [('KitchenPartition',-5.835,lo-jamb),('KitchenReturn',hi+jamb,5.92)]:
 wall(name,-4.1,(start+end)/2,.17,end-start)
head=clear_h/Y
box('KitchenLintel',-4.1,(head+3.61)/2,door_z,.20,3.61-head,hi-lo+2*jamb,green,True)
for i,z in enumerate([lo-jamb/2,hi+jamb/2]):box('KitchenDoorpost'+str(i),-4.1,head/2,z,.25,head,jamb,wood,True)
wall('StudyWing',4.65,-4.28,.17,3.12)
wall('StudyReturn',4.65,4.76,.17,2.18)
use('metres')
# Partition along z=1.20 m with two 0.86 m doorways: bedroom (west) and bathroom (east).
def mwall(n,x0,z0,x1,z1,t=.12):
 box(n,(x0+x1)/2,TOP/2,(z0+z1)/2,max(t,x1-x0),TOP,max(t,z1-z0),cream,True)
 box(n+'Paint',(x0+x1)/2,.46,(z0+z1)/2,max(t,x1-x0)+.012,.93,max(t,z1-z0)+.012,green)
 box(n+'Skirt',(x0+x1)/2,.07,(z0+z1)/2,max(t,x1-x0)+.03,.14,max(t,z1-z0)+.03,wood)
ez=1.20
mwall('WingNorthA',face('StudyReturn',0,-1),ez,4.62,ez)
mwall('WingNorthB',5.48,ez,7.28,ez)
mwall('WingNorthC',8.14,ez,8.76,ez)
mwall('BedWest',4.28,ez+.06,4.28,face('StudyReturn',2,-1))
mwall('BathWall',7.05,ez+.06,7.05,face('FrontWallEast',2,-1))
for n,xx in [('BedLintel',5.05),('BathLintel',7.71)]:box(n,xx,(2.05+TOP)/2,ez,.86,TOP-2.05,.12,cream,True)
# Bedroom: double bed 1.50 x 2.00, mattress top 0.50, pillows at the south wall.
bx,bz=5.75,4.20
box('BedFrame',bx,.17,bz,1.58,.34,2.08,walnut,True)
box('Mattress',bx,.42,bz,1.50,.16,2.00,'efe6d2',True)
box('Headboard',bx,.55,bz+1.08,1.59,1.10,.08,walnut,True)
box('Quilt',bx,.505,bz-.25,1.52,.03,1.30,'d9a86c')
for i in [-1,1]:box('Pillow'+str(i),bx+i*.36,.54,bz+.78,.58,.12,.36,'f7f1e4')
box('Nightstand',bx+1.07,.27,bz+.82,.44,.54,.40,wood,True)
cyl('Alarm',bx+1.07,.60,bz+.82,.06,.10,red)
box('BedRug',bx-.95,.008,bz-.30,.60,.016,1.40,'b98b6b')
# Bathroom: shower tray with curtain, washbasin, towel rail.
box('ShowerTray',8.25,.04,4.85,.90,.08,.90,'dfe9e6',True)
rx=face('RightWall',0,-1)
box('ShowerWallTile',rx-.012,1.02,4.85,.024,2.04,1.04,'c6dcd8')
cyl('ShowerHead',rx-.166,1.93,4.86,.067,.034,'b7c3c0',rot=(0,0,1.91))
box('BathCurtainRod',(rx+7.79)/2,2.05,4.40,rx-7.79,.022,.022,'a2aca9')
for j in range(6):box('ShowerCurtain'+str(j),7.87+j*.156,1.20,4.40,.161,1.64,.02,['a7cfd3','c3e2e3'][j%2])
box('Basin',rx-.202,.82,1.90,.404,.14,.55,'f2f4ef',True)
box('BasinVanity',rx-.183,.375,1.90,.366,.75,.50,'8ca79c',True)
box('MirrorFrame',rx-.014,1.46,1.90,.028,.51,.49,'627770')
box('MirrorGlass',rx-.031,1.46,1.90,.008,.481,.461,'aec5c7')
cyl('BasinTap',rx-.057,.91,1.90,.020,.043,'a2aca9')
box('BathMat',7.95,.007,3.80,.70,.014,.45,'86b6b1')
box('TowelRail',8.70,1.25,2.60,.03,.03,.70,'a2aca9')
box('Towel',8.68,1.05,2.60,.02,.40,.42,'e7c37f')
box('Toilet',7.46,.22,3.60,.58,.44,.42,'e3e8de',True)
box('ToiletTank',face('BathWall',0,1)+.095,.63,3.60,.19,.45,.40,'dce4d9',True)
# ---- South wing, in metres. Sized from three/reference_scenes.json: the flat plus its public
# corridor is as deep as the reference classroom block, hall and corridor are as wide as its
# side corridor, the children's room is one dormitory room deep, the east rooms match the
# block's small rooms. The real front door sits at the south end of the hall.
_ref=json.loads((Path(__file__).resolve().parents[1]/'three/reference_scenes.json').read_text(encoding='utf8'))['measurements']
CW=_ref['classroom_block']['corridor_width']
W_in,E_in=(-10.6+.09)*X,(9.6-.09)*X
S0=(5.91+.09)*Z                      # south face of the living-room wall
S_in=(-5.86+.09)*Z+_ref['classroom_block']['interior_depth']   # far wall of the public corridor
ze=S_in-CW-.06                       # centre line of the wall with the front door
fx=1.05
hx0,hx1=fx-CW/2,fx+CW/2
kz=S0+_ref['dormitory']['room_xz'][1]
def dwall(n,fixed,a,b,gaps,along,head=2.05,t=.12):
 cuts=[a]+[c for g,w in gaps for c in (g-w/2,g+w/2)]+[b]
 for k in range(0,len(cuts),2):
  s,e=cuts[k],cuts[k+1]
  if along=='z':mwall(f'{n}{k//2}',fixed,s,fixed,e,t)
  else:mwall(f'{n}{k//2}',s,fixed,e,fixed,t)
 for j,(g,w) in enumerate(gaps):
  if along=='z':box(f'{n}Lintel{j}',fixed,(head+TOP)/2,g,t,TOP-head,w,cream,True)
  else:box(f'{n}Lintel{j}',g,(head+TOP)/2,fixed,w,TOP-head,t,cream,True)
def lamp(n,x,z,energy=.5,reach=6.5,col='Color(1, 0.93, 0.8, 1)'):
 node('OmniLight3D',n,'position = '+v((x,2.55,z))+'\nlight_color = '+col+f'\nlight_energy = {energy}\nomni_range = {reach}')
 cyl(n+'Shade',x,TOP-.03,z,.22,.06,'fff4dc')
_cx,_cz=(W_in+E_in)/2,(S0-.05+S_in+.17)/2
floor_join=face('Parquet',2,1)
box('WingFloor',_cx,-.09,(floor_join+S_in+.17)/2,E_in-W_in+.34,.18,S_in+.17-floor_join,'floor')
# Join coplanar slabs at one common edge; overlapping floors can shimmer in the doorway.
for_slab=face('Ceiling',2,1)
slab_end=S_in+.17
box('WingCeiling',_cx,TOP+.0975,(for_slab+slab_end)/2,E_in-W_in+.34,.195,slab_end-for_slab,'f2dfb9')
mwall('WingWest',W_in-.083,S0-.05,W_in-.083,S_in+.17,.166)
mwall('WingEast',E_in+.083,S0-.05,E_in+.083,S_in+.17,.166)
mwall('CorridorSouth',W_in-.166,S_in+.06,E_in+.166,S_in+.06)
_dz=(kz+.12+ze-.06)/2
dwall('HallWest',hx0-.06,S0,ze-.06,[(S0+3.95,.90),(_dz,2.40)],'z')
_L=(ze-.06-S0-.24)/3
_rooms=[(S0,S0+_L),(S0+_L+.12,S0+2*_L+.12),(S0+2*_L+.24,ze-.06)]
dwall('HallEast',hx1+.06,S0,ze-.06,[((a+b)/2,.90) for a,b in _rooms],'z')
dwall('KidsSplit',kz+.06,W_in,hx0-.12,[],'x')
for j in range(2):dwall('EastSplit'+'AB'[j],_rooms[j][1]+.06,hx1+.12,E_in,[],'x')
# Front door: clear 0.92 x 2.05 m, leaf hung open against the hall wall, shoes and keys.
mwall('EntryWall0',W_in,ze,fx-.53,ze);mwall('EntryWall1',fx+.53,ze,E_in,ze)
box('FrontLintel',fx,(2.05+TOP)/2,ze,1.06,TOP-2.05,.14,green,True)
for i,xx in enumerate([fx-.495,fx+.495]):box('FrontDoorpost'+str(i),xx,2.05/2,ze,.07,2.05,.25,wood,True)
box('FrontDoorLeaf',fx-.44,1.02,ze-.50,.04,2.03,.88,'8a5a3c')
box('ShoeRack',fx+1.05,.20,ze-.24,.80,.40,.30,wood,True)
for i in range(3):box('Shoe'+str(i),fx+.80+i*.25,.43,ze-.24,.10,.07,.26,['3e4b48','b65d4a','4f6f8a'][i])
box('KeyHook',fx-.70,1.45,ze-.075,.18,.04,.03,walnut)
# Hall: runner, coats, family photos, umbrella stand, shoe bench.
box('HallRunner',fx,.006,(S0+ze)/2,1.30,.012,ze-S0-1.6,'b4775a')
cyl('CoatStand',hx1-.30,.85,ze-.45,.025,1.70,walnut)
photo_lo,photo_hi=(face('HallWest1',2,s) for s in (-1,1))
for i in range(3):box(f'FamilyPhoto{i}',face('HallWest1',0,1)+.012,1.57+.055*(i%2),photo_lo+(photo_hi-photo_lo)*(i+1)/4,.024,.42,.32,['d9c39a','c9a27a','e0caa0'][i])
cyl('UmbrellaStand',hx0+.25,.25,ze-.35,.12,.50,'6f8f9a')
box('ShoeBench',hx0+.25,.22,ze-1.3,.38,.44,1.0,wood,True)
lamp('HallLamp',fx,S0+3.0);lamp('HallLamp2',fx,ze-2.5)
# Children's room (dormitory-room size): bunk bed, desk at the window, toy chest, wardrobe.
bx,bz=W_in+.53,S0+1.20
box('BunkBase',bx,.15,bz,.98,.30,2.06,'7d9bb5',True)
box('BunkMattressLow',bx,.38,bz,.90,.16,1.96,'f0e4cf')
box('BunkQuiltLow',bx,.47,bz-.25,.92,.03,1.30,'e3a25e')
box('BunkPillowLow',bx,.50,bz+.72,.55,.10,.32,'f7f1e4')
for i,(a,b) in enumerate([(-1,-1),(1,-1),(-1,1),(1,1)]):box(f'BunkPost{i}',bx+a*.46,.875,bz+b*1.0,.06,1.75,.06,'6b88a2')
box('BunkUpper',bx,1.25,bz,.98,.12,2.06,'7d9bb5')
box('BunkMattressHigh',bx,1.39,bz,.90,.16,1.96,'f0e4cf')
box('BunkQuiltHigh',bx,1.485,bz-.25,.92,.03,1.30,'7fb0c9')
box('BunkPillowHigh',bx,1.52,bz+.72,.55,.10,.32,'f7f1e4')
box('BunkRail',bx+.46,1.62,bz+.10,.04,.20,1.30,'6b88a2')
for i,zoff in enumerate([-.52,.72]):box('GuardUpright'+str(i),bx+.46,1.48,bz+zoff,.045,.36,.042,'6b88a2')
for i in range(2):box(f'LadderRail{i}',bx+.50,.875,bz-.85+i*.34,.04,1.75,.04,'6b88a2')
for k in range(3):box(f'LadderRung{k}',bx+.50,.45+k*.30,bz-.68,.04,.03,.34,'6b88a2')
_kd=S0+3.40
box('KidDesk',W_in+.33,.56,_kd,.60,.04,1.10,'d8b07a',True)
for i,(a,b) in enumerate([(-1,-1),(1,-1),(-1,1),(1,1)]):box(f'KidDeskLeg{i}',W_in+.33+a*.26,.27,_kd+b*.50,.04,.54,.04,'b08a5a')
box('KidStool',W_in+.85,.16,_kd,.32,.32,.32,'e3a25e',True)
box('Workbook',W_in+.33,face('KidDesk',1,1)+.0075,_kd-.2,.21,.015,.30,'e9e0c8')
box('KidWindow',W_in+.01,1.55,_kd,.02,1.10,1.50,'bfdce4')
box('KidWindowSill',W_in+.08,.98,_kd,.14,.04,1.60,cream)
box('ToyChest',hx0-.54,.22,S0+.45,.70,.44,.45,'c45d4a',True)
ball('ToyBall',hx0-1.4,.11,S0+2.6,(.22,.22,.22),'e8c547')
box('Wardrobe',hx0-.44,1.0,S0+2.30,.60,2.0,1.20,'a98a6a',True)
box('KidsRug',-5.2,.006,S0+2.6,2.4,.012,1.8,'9cc5b7')
box('StarPoster',-5.4,1.7,kz-.01,.60,.80,.02,'2f4f7a')
lamp('KidsLamp',-5.4,S0+2.4)
# Dining room: table for four, sideboard, water dispenser, clock.
_dx=-5.4
box('DiningTop',_dx,.735,_dz,1.60,.04,.90,wood,True)
for i,(a,b) in enumerate([(-1,-1),(1,-1),(-1,1),(1,1)]):box(f'DiningLeg{i}',_dx+a*.74,.36,_dz+b*.39,.05,.72,.05,walnut)
for i,(a,b) in enumerate([(-1,-1),(1,-1),(-1,1),(1,1)]):
 box(f'DiningSeat{i}',_dx+a*.42,.40,_dz+b*.70,.42,.04,.42,'c98f5a',True)
 box(f'DiningBack{i}',_dx+a*.42,.67,_dz+b*.89,.42,.50,.04,'a86f44')
 box(f'DiningStem{i}',_dx+a*.42,.19,_dz+b*.70,.30,.38,.30,'8a5a3c')
box('DiningSideboard',W_in+.25,.42,_dz,.45,.84,1.80,wood,True)
cyl('FruitBowl',_dx,.786,_dz,.16,.06,'e9e0c8',r2=.10)
for i in range(3):ball(f'Orange{i}',_dx-.067+i*.067,.836,_dz+(i%2)*.055,(.08,.08,.08),'e8892c')
box('WaterDispenser',W_in+.22,.55,kz+.55,.32,1.10,.32,'e9eef0',True)
cyl('WaterBottle',W_in+.22,1.30,kz+.55,.13,.42,'9cc8e0')
box('DiningWindow',W_in+.01,1.55,_dz+1.9,.02,1.10,1.50,'bfdce4')
cyl('WallClock',_dx,2.2,ze-.075,.16,.03,'f4efe2',rot=(pi/2,0,0))
lamp('DiningLamp',_dx,_dz,.55)
# East rooms off the hall: storeroom, laundry, guest room.
ex0=hx1+.12; ecx=(ex0+E_in)/2
_a,_b=_rooms[0]; _c=(_a+_b)/2
box('StoreShelf',E_in-.23,1.0,_c,.45,2.0,2.4,wood,True)
for k in range(3):
 for j in range(3):box(f'StoreBox{k}_{j}',E_in-.25,.27+k*.55+.0165+.15,_c-.8+j*.8,.36,.30,.55,['c9a77a','b98f62','d8bb88'][(k+j)%3])
box('Cartons',ecx-.3,.30,_a+.45,.80,.60,.60,'c9a77a',True)
box('Suitcase',ecx+.6,.35,_a+.35,.45,.70,.25,'4f6f8a',True)
cyl('MopBucket',ex0+.35,.17,_b-.35,.16,.34,'5d8fb0')
lamp('StoreLamp',ecx,_c,.35,4.5)
_a,_b=_rooms[1]; _c=(_a+_b)/2
box('WashMachine',E_in-.33,.425,_c-.6,.60,.85,.60,'eef1ee',True)
cyl('Porthole',E_in-.64,.50,_c-.6,.17,.02,'9fb7c2',rot=(0,0,pi/2))
box('UtilitySink',E_in-.30,.80,_c+.55,.50,.20,.60,'dfe6e3',True)
box('SinkStand',E_in-.30,.35,_c+.55,.40,.70,.50,'c8d0cc')
cyl('LaundryBasket',ecx-.6,.22,_a+.40,.22,.44,'c79b5e')
for i,xx in enumerate([E_in-2.10,E_in-.50]):
 box(f'DryingBar{i}',xx,2.15,_c-.10,.036,.038,1.90,'8b9993')
 for j,zz in enumerate([_c-.98,_c+.78]):box(f'DryingDrop{i}_{j}',xx,(TOP+2.15)/2,zz,.017,TOP-2.15,.017,'8b9993')
for j in range(4):box(f'ClothesLine{j}',E_in-1.3,2.15,_c-1.0+j*.6,1.6,.015,.015,'d0d6d2')
for j,cc in enumerate(['e98f74','7fb0c9','f2d47c']):box(f'Laundry{j}',E_in-.9-j*.45,1.943,_c-.4,.36,.40,.02,cc)
lamp('LaundryLamp',ecx,_c,.45,4.5)
_a,_b=_rooms[2]; _c=(_a+_b)/2
gx=E_in-1.03
box('GuestBed',gx,.17,_c+.35,2.06,.34,1.28,walnut,True)
box('GuestMattress',gx,.42,_c+.35,2.0,.16,1.20,'efe6d2',True)
box('GuestQuilt',gx-.25,.505,_c+.35,1.30,.03,1.22,'b7c9a0')
box('GuestPillow',E_in-.25,.54,_c+.35,.36,.12,.70,'f7f1e4')
box('GuestWardrobe',ex0+.32,1.0,_b-.65,.60,2.0,1.10,'a98a6a',True)
box('GuestWindow',E_in-.01,1.55,_c-1.0,.02,1.10,1.30,'bfdce4')
lamp('GuestLamp',ecx,_c,.45,4.5)
# Public corridor outside the front door: lift, neighbour's door, stair door.
_cc=(ze+.06+S_in)/2
box('CorridorTiles',_cx,.004,_cc,E_in-W_in,.008,S_in-ze-.06,'c9ccc3')
lx=-5.0
box('LiftFrame',lx,1.15,S_in-.03,1.50,2.30,.06,'8f9b98')
for i in [0,1]:box(f'LiftDoor{i}',lx+(i-.5)*.60,1.05,S_in-.07,.58,2.10,.03,'b9c4c1')
box('LiftButtons',lx+1.0,1.15,S_in-.016,.10,.20,.032,'59625f')
box('LiftPlaque',lx,2.42,S_in-.012,1.04,.23,.024,'dfd6b5')
label('LiftSign',lx,2.42,S_in-.025,'电梯  12F',.14,'3d4a47',pi)
box('NeighborDoor',5.0,1.025,S_in-.025,.92,2.05,.05,'7a4e36')
box('NeighborPlaque',5.0,2.25,S_in-.012,.44,.19,.024,walnut)
label('NeighborNo',5.0,2.25,S_in-.025,'1202',.12,'f4e1b8',pi)
box('NeighborMat',5.0,.006,S_in-.45,.80,.012,.50,'8a6d5a')
box('HomePlaque',fx,2.30,ze+.082,.44,.19,.024,'d8c39b')
label('HomeNo',fx,2.30,ze+.095,'1201',.12,'6c4939')
box('HomeMat',fx,.006,ze+.45,.80,.012,.50,'b65d4a')
box('FireDoor',E_in-.025,1.025,_cc,.05,2.05,1.0,'4d8a68')
box('ExitPlaque',E_in-.012,2.35,_cc,.024,.23,1.02,'dce4cb')
label('ExitSign',E_in-.025,2.35,_cc,'安全出口  楼梯',.12,'2f8a55',-pi/2)
box('FireHose',W_in+.11,.60,S_in-.45,.22,1.0,.60,red,True)
box('CorridorWindow',W_in+.01,1.60,_cc,.02,1.20,1.80,'bfdce4')
for i,xx in enumerate([-4.5,4.5]):lamp(f'CorridorLamp{i}',xx,_cc,.45,6.0,'Color(0.92, 0.97, 1, 1)')
# Place frames by the actual unbroken wall segment; centre measured along the wall.
def mounted(n,wall,axis,sign,along,y,w,h):
 tangent=2-axis
 assert face(wall,tangent,-1)+.02<=along-w/2 and along+w/2<=face(wall,tangent,1)-.02,(n,wall)
 pos=[0,y,0];pos[tangent]=along;pos[axis]=face(wall,axis,sign)+sign*.014
 dims=[w,h,w];dims[axis]=.028
 box(n,*pos,*dims,walnut)
mounted('GardenBedroom','FrontWallEast',2,-1,5.74,1.78,.89,.46)
mounted('GardenGuest','EntryWall1',2,-1,gx,1.52,.72,.42)
mounted('SpaceKids','FrontWall',2,1,-7.68,1.55,.48,.64)
mounted('GardenDining','KidsSplit0',2,1,-5.52,1.66,.89,.46)
mounted('NoticeLanding','CorridorSouth',2,-1,-3.02,1.54,.85,.65)
mounted('NoticeHall','HallEast1',0,-1,10.38,1.59,.50,.66)
use('room')
box('BalconyTiles',-7.46,.009,4.27,5.98,.018,3.08,'b5c7ac')
for j in range(10):box('BalconyBar'+str(j),-10.1+j*.58,.53,5.42,.048,1.04,.06,pine)
box('BalconyRail',-7.47,1.06,5.42,5.84,.09,.10,pine,True)
# Television, speaker, drawers, channel display, VHF aerial and lace doily.
def cabinet(n,x,z,w,h,d):
 box(n,x,h*.5+.12,z,w,h,d,wood,True)
 for j in range(2):
  xx=x+(j-.5)*w*.46
  box(n+'Drawer'+str(j),xx,h*.5+.12,z+d/2+.016,w*.44,h*.7,.045,'b77d51')
  box(n+'Pull'+str(j),xx,h*.62+.12,z+d/2+.055,.21,.042,.06,walnut)
 for i in [-1,1]:box(n+'Foot'+str(i),x+i*w*.38,.09,z,.12,.18,d*.78,walnut)
use('stand')
cabinet('TelevisionStand',-1.1,-2.2,2.58,.61,.94)
box('LaceRunner',-1.08,.75,-2.17,2.22,.035,1.00,'f5e4bc')
use('crt')
box('TelevisionShell',-1.1,1.32,-2.13,1.91,1.20,.82,walnut,True)
box('Bezel',-1.23,1.34,-1.704,1.46,.97,.08,'313e39')
box('TubePicture',-1.23,1.34,-1.655,1.33,.84,.032,'tube')
for i in range(2):cyl('ChannelKnob'+str(i),-.32,1.54-i*.25,-1.674,.087,.10,'d0b27b',rot=(pi/2,0,0))
for i in range(5):box('SpeakerSlat'+str(i),-.32,.96+i*.039,-1.695,.175,.015,.035,'3f3831')
for i in [-1,1]:cyl('Aerial'+str(i),-1.08+i*.16,2.18,-2.18,.014,.66,'535c51',rot=(0,0,-i*.48))
# Sofa set and patterned rug.
use('room')
box('LivingRug',.22,.019,1.10,6.56,.035,4.40,'ae6854')
box('RugBorder',.22,.04,1.1,6.32,.012,4.17,'e5bd80')
box('RugField',.22,.052,1.1,6.09,.012,3.98,'618d82')
for i in range(18):
 for j in [0,1]:box(f'RugStitch{i}_{j}',-2.62+i*.336,.061,-.72+j*3.67,.15,.006,.15,'d8bb88',rot=pi/4)
use('sofa')
box('SofaSeat',-1.12,.42,1.31,2.94,.52,.79,'679683',True)
use('back')
box('SofaBack',-1.12,.79,1.76,2.97,.97,.27,'4d786b',True)
use('sofa')
for i in [-1,1]:
 box('SofaArm'+str(i),-1.12+i*1.48,.62,1.33,.24,.69,1.02,'558c79',True)
 box('Cushion'+str(i),-1.12+i*.67,.72,1.31,1.23,.13,.71,'91b59b',True)
use('back')
ball('ThrowPillow',-2.0,1.0,1.54,(.53,.51,.25),'d5a755')
# Tiny co-op screen and cartridge unit.
use('table')
cabinet('GameTable',2.40,.075,1.66,.44,.77)
use('game')
box('GameShell',2.42,1.02,-.02,1.15,.88,.62,'c59c6a',True)
box('GameBezel',2.42,1.05,.309,1.02,.73,.07,dark)
box('GamePicture',2.42,1.05,.357,.91,.61,.035,'tube')
box('Console',2.38,.66,.51,.67,.18,.33,'e2d6a7')
box('Cartridge',2.38,.82,.48,.28,.21,.075,red)
use('metres')
for i in [-1,1]:
 xx,_,zz=transform('game',(2.38+i*.57,.63,.48))
 box('Pad'+str(i),xx,.45+plan.PAD[1]/2,zz,*plan.PAD,dark)
# Kitchen worktop with egg, blue enamel crockery, tiled backsplash and steel sink.
use('cook')
cabinet('Counter',-6.44,-2.96,3.15,.91,1.00)
box('Countertop',-6.44,1.07,-2.96,3.27,.12,1.13,'eee0bc',True)
use('metres')
sx,_,sz=records['Countertop'][1];sw=records['Countertop'][2][0]-.034
sz=face('Countertop',2,-1)+.047;sy=face('Countertop',1,1);sh=.87
box('SplashCore',sx,sy+sh/2-.005,sz,sw,sh+.01,.064,'c9c8b3',True)
box('SplashBack',sx,sy+sh/2-.002,sz-.033,sw,.874,.007,'94a59b')
for i in range(13):
 for j in range(5):box(f'Tile{i}_{j}',sx+((i+.5)/13-.5)*sw,sy+(j+.5)*sh/5,sz+.034,sw/13-.003,sh/5-.003,.008,['dce5d4','b6cdc2'][(i+j)%5==0])
box('SplashCap',sx,sy+sh,sz,sw+.024,.014,.082,'728c85')
for i,s in enumerate([-1,1]):box('SplashEnd'+str(i),sx+s*(sw/2+.006),sy+(sh-.007)/2,sz,.012,sh-.007,.081,'728c85')
box('SplashSeal',sx,sy+.003,sz+.039,sw,.014,.023,'b9b8a5')
use('cook')
box('Hob',-6.16,1.155,-2.86,.94,.045,.74,dark)
# Stove set in metres around the burner, laid out for a right-handed cook:
# pan handle to the left, egg carton, shell saucer, spatula rest and plate to the right.
use('metres')
px,_,pz=transform('pan',(-6.15,1.22,-2.82))
top=.938
for i in range(4):box('Grate'+str(i),px,top+.006,pz,.30,.012,.016,'262b29',rot=i*pi/4)
ring('Flame',px,top+.004,pz,.062,.082,'5aa7e6')
cyl('Pan',px,top+.020,pz,.135,.016,'2b312f',sides=24)
ring('PanRim',px,top+.034,pz,.128,.168,'3c453d')
box('PanHandle',px-.2845,top+.040,pz,.186,.020,.030,walnut)
ball('FriedEgg',px,top+.035,pz,(.125,.014,.115),'fff3d6')
ball('Yolk',px-.006,top+.044,pz-.004,(.044,.024,.044),'f1ab31')
for i,s_ in enumerate([-1,1]):cyl('StoveKnob'+str(i),px+s_*.27,top+.009,pz+.19,.019,.018,'d8d2bd')
cyl('ServePlate',px+.57,.909,pz+.15,.115,.018,'f6f2e6',.075,sides=24)
box('EggCarton',px+.52,.920,pz-.14,.160,.040,.108,'c9b99a')
for i in range(6):ball('RawEgg'+str(i),px+.52+(i%3-1)*.050,.952,pz-.14+(i//3-.5)*.050,(.043,.056,.043),'e9c9a2')
cyl('ShellSaucer',px+.72,.907,pz-.03,.055,.014,'f1ead8',.040)
box('SpatulaRest',px+.385,.906,pz+.07,.060,.012,.045,'8d9b92')
dx,_,dz=transform('cook',(-7.49,1.16,-2.79))
for i in range(4):cyl('Dish'+str(i),dx,.909+i*.019,dz,.115,.018,'d4e3d0',.075,sides=24)
use('fridge')
box('Fridge',-9.11,1.09,-2.15,1.31,2.16,1.11,'a8cbb7',True)
use('metres')
fp,fd=records['Fridge'][1:3];base=face('Fridge',1,-1)
for i,(a,b) in enumerate([(-1,-1),(-1,1),(1,-1),(1,1)]):
 cyl('FridgeFoot'+str(i),fp[0]+a*.25,base/2,fp[2]+b*.25,.031,base,'535e58')
use('fridge')
for i,(yy,hh) in enumerate([(1.82,.64),(.79,1.33)]):
 box('FridgeDoor'+str(i),-9.11,yy,-1.565,1.28,hh,.13,'c3d9bd')
 box('FridgePull'+str(i),-8.65,yy,-1.47,.064,hh*.39,.07,walnut)
box('FridgeNote',-9.26,1.72,-1.486,.35,.35,.03,'f2dc96')
label('IceNote',-9.26,1.72,-1.465,'冰  棍',.076,pine)
# Study and exercise books.
use('desk')
box('DeskTop',6.82,.96,-1.40,3.13,.13,1.13,wood,True)
for i in [-1,1]:box('DeskSide'+str(i),6.82+i*1.38,.47,-1.40,.18,.94,1.0,walnut,True)
# Three desk places sized as individual classroom modules; books and chairs
# have their own dimensions, rather than inheriting the desk's nonuniform scale.
use('metres')
bw,bh,bd=REF['open_book'];cw,_,cd=REF['chair']['seat_xyz'];ch=REF['chair']['seat_top_y']
for j in range(3):
 xx=6.82*X+(j-1)*.80;zz=-1.4*Z+.05;h=.70
 box('BookCover'+str(j),xx,h+bh/2,zz,bw,bh,bd,['4e8173','b76d4f','c39151'][j])
 box('Page'+str(j),xx,h+bh+.001,zz,bw-.016,.002,bd-.015,'f8eaca')
 for k in range(3):box(f'Ink{j}_{k}',xx,h+bh+.003,zz-.07+k*.045,bw*.6,.001,.009,'9a9983')
 cz=-.72
 box('ChairSeat'+str(j),xx,ch-.022,cz,cw,.044,cd,'a77951',True)
 for side in [-1,1]:
  box(f'ChairLeg{j}_{side}',xx+side*cw*.39,ch/2,cz,.035,ch,cd*.76,pine,True)
 top=REF['chair']['back_top']
 box('ChairBack'+str(j),xx,(ch+top)/2,cz+cd/2-.023,cw,top-ch,.046,'ad8056',True)
use('room')
box('Shelf',8.85,1.30,-3.9,1.12,2.6,.63,wood,True)
for j in range(3):
 box('ShelfHole'+str(j),8.85,.55+j*.74,-3.555,.95,.57,.05,walnut)
 for i in range(5):
  hh=.30+(i*3+j)%4*.055
  board_y=1.30+2.6*[-.48,-.19,.095][j]+.0125/Y
  box(f'Spine{j}_{i}',8.47+i*.165,board_y+hh/2,-3.84,.13,hh,.35,[red,pine,honey,blue][(i+2*j)%4])
# Wall art and curtains on the living room's rear wall.
def poster(n,x,z,w,h,title,small):
 z=face('RearStudy' if n=='StudyPrint' else 'RearKitchen',2,1)/Z+.040
 box(n+'Frame',x,2.11,z,w+.09,h+.09,.08,walnut)
 box(n+'Print',x,2.11,z+.049,w,h,.022,'edcc8e')
 cyl(n+'Sun',x+w*.19,2.30,z+.073,w*.13,.02,red,rot=(pi/2,0,0))
 label(n+'Title',x,2.13-h*.14,z+.061,title,w*.165,pine)
 label(n+'Small',x,2.13-h*.33,z+.061,small,w*.060,walnut)
poster('Art',-2.86,-5.72,1.48,1.86,'夏 日','S U M M E R   C L U B')
poster('StudyPrint',6.16,-5.72,1.63,1.92,'好好学习','暑 假 作 业   ·   一 九 九 八')
poster('KitchenCalendar',-6.22,-5.7,1.09,1.50,'23','七 月   /   星 期 四')
# Low cabinet with houseplant and enamel thermos.
cabinet('Sideboard',2.40,-4.64,2.37,.91,.65)
def plant(n,x,y,z,s):
 cyl(n+'Pot',x,y+.22*s,z,.28*s,.44*s,'b57551',.19*s)
 for j in range(7):
  a=j*2.4
  ball(n+'Leaf'+str(j),x+cos(a)*.21*s,y+(.53+j%3*.13)*s,z+sin(a)*.19*s,(.32*s,.39*s,.27*s),['60835c','789d68','4e765b'][j%3])
ctop=face('Sideboard',1,1)/Y
plant('Fern',3.10,ctop,-4.66,.82);plant('BalconyFern',-8.9,face('BalconyTiles',1,1)/Y,4.55,1.55)
cyl('Thermos',1.87,ctop+.32,-4.62,.15,.64,red)
cyl('ThermosLid',1.87,ctop+.685,-4.62,.143,.10,'e7c689')
for x,z in [(-.3,-.8),(-7,-.1),(6.6,-.6)]:
 q=str(count);cyl('PendantWire'+q,x,3.39,z,.013,.54,walnut)
 cyl('PendantShade'+q,x,3.05,z,.14,.26,'c7a46b',.48)
 cyl('PendantGlow'+q,x,2.92,z,.415,.009,'ffe8b8')
# Room marker cards on furniture, not screen-space labels through walls.
use('table')
label('ConsoleName',2.42,.43,.49,'双  人  卡  带',.085,'f7deb0')
use('stand')
label('LoungeName',-1.1,.43,-1.685,'春　风　牌',.092,'f4dbb2')
use('desk')
label('DeskName',6.82,.95,-.818,'暑　假　作　业',.083,'fff0bf')
header='[gd_scene format=3]\n\n[ext_resource type="Shader" path="res://three/floor.gdshader" id="floor"]\n[ext_resource type="Shader" path="res://three/tube.gdshader" id="tube"]'
if __name__=='__main__':
 header+=dress_flat.make(records,nodes)
 out.write_text(header+'\n\n'+'\n\n'.join(sub)+'\n\n[node name="Apartment" type="Node3D"]\n\n'+'\n\n'.join(nodes)+'\n',encoding='utf8')
 plan.write_metrics()
 print('Apartment:',count,'editable nodes;',len(cache),'shared resources')

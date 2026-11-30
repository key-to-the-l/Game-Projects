"""Read whole-scene level metrics from the reference game. Numbers only: collider
bounds of walls, floors and settings. No mesh, texture, animation or audio is exported.
Usage: python measure_scenes.py GAME_DATA [--out FILE]
"""
import argparse, collections, json
from pathlib import Path
import numpy as np, UnityPy
from measure_reference import Tree, aabb, fmt

NAMES={'Jiaoshi1':'教室','JietiClass':'阶梯教室','TiYu':'体育课','DiannaoClass':'电脑课','YewanClass':'晚自习',
 'ChuanSongDai':'传送带课','HuoGuo':'火锅','Toilet':'厕所','Sushe':'宿舍','KaoChang':'考场'}
def solids(t,prefix=''):
 for i,d in t.comps('BoxCollider'):
  if d['m_IsTrigger'] or not d['m_Enabled']:continue
  p=t.path(i)
  if p.startswith(prefix):
   l,h=aabb(t.world(i),d['m_Center'],d['m_Size']);yield p,l,h
def span(v):
 L=np.min([l for _,l,_ in v],0);H=np.max([h for _,_,h in v],0);return L,H
def wall(v,token,axis,lo,hi,near):
 """Face coordinate of the wall slab named token whose span along the other axis covers lo..hi."""
 other=2-axis
 c=[(l,h) for p,l,h in v if p.split('/')[-1]==token and (h-l)[1]>2.2 and l[other]<=hi and h[other]>=lo]
 faces=[float(x[axis]) for l,h in c for x in (l,h)]
 return min(faces,key=lambda f:abs(f-near))
def measure(data):
 t=Tree(UnityPy.load(str(data/'level5')).assets[0])
 out={'modules':{}}
 for key,name in NAMES.items():
  v=[r for r in solids(t,'ClassRoom/'+key+'/') if '/offWall' not in r[0]]
  L,H=span(v)
  lift=[r for r in v if '/DianTi/' in r[0]]
  out['modules'][key]={'name':name,'collider_footprint_xz':fmt(np.array([H[0]-L[0],H[2]-L[2]])),'height':round(float(H[1]-L[1]),3),'lift_xz':fmt(np.array([span(lift)[1][0]-span(lift)[0][0],span(lift)[1][2]-span(lift)[0][2]])) if lift else None}
 # Classroom block: classroom, side corridor, stair hall, lift. Faces picked by wall name and position.
 v=list(solids(t,'ClassRoom/Jiaoshi1/'))
 room_w=wall(v,'wall01',0,-3.6,-0.8,-3.95)
 corr_w=wall(v,'Wall_01_01 (1)',0,-6.3,-2.3,-8.22)
 hall=[wall(v,'Wall_01_01',0,-14.3,-6.4,-9.33),wall(v,'Wall_01_01',0,-14.3,-6.4,-3.43),wall(v,'wall01',2,-8.3,-4.4,-14.29)]
 shaft=[(l,h) for p,l,h in v if p.endswith('pCube2')]
 sl,sh=np.min([l for l,h in shaft],0),np.max([h for l,h in shaft],0)
 ceiling=min(float(l[1]) for p,l,h in v if 'Ceiling' in p and (h-l)[0]>3)
 out['classroom_block']={'corridor_width':round(room_w-corr_w,3),'stair_hall_xz':[round(hall[1]-hall[0],3),round(-6.34-hall[2],3)],
  'lift_shaft_xz':fmt(np.array([sh[0]-sl[0],sh[2]-sl[2]])),'interior_depth':round(float(sh[2])-hall[2],3),'ceiling_underside_y':round(ceiling,3)}
 # Dormitory: central corridor with rooms either side.
 v=list(solids(t,'ClassRoom/Sushe/'))
 cw=wall(v,'Wall_01_01 (17)',0,168.9,172.3,-4.18);ce=wall(v,'Wall_01_01 (7)',0,168.5,172.3,0.01)
 rw=wall(v,'Wall_01_01 (19)',0,165.9,165.9,-12.24)
 z1=wall(v,'Wall_01_01 (18)',2,-8.5,-4.3,170.64);z2=wall(v,'Wall_01_01 (13)',2,-8.5,-4.3,175.42)
 out['dormitory']={'corridor_width':round(ce-cw,3),'room_xz':[round(cw-rw,3),round(z2-z1,3)],'rooms':6}
 # PE hall.
 v=list(solids(t,'ClassRoom/TiYu/'))
 gx=[wall(v,'Wall_01_01 (1)',0,45.2,51.5,-4.68),wall(v,'Wall_01_01 (5)',0,45.3,54.9,23.5)]
 gz=[wall(v,'Wall_01_01 (2)',2,-4.7,4.9,45.32),wall(v,'Wall_01_01 (9)',2,-5.6,4.0,88.39)]
 out['pe_hall_xz']=[round(gx[1]-gx[0],3),round(gz[1]-gz[0],3)]
 # Per-mode furniture settings (levels 6-32): footprint of everything placed in the room.
 out['settings']={}
 for n in range(6,33):
  s=Tree(UnityPy.load(str(data/f'level{n}')).assets[0]);v=list(solids(s))
  if not v:continue
  L,H=span(v);kinds=collections.Counter(p.split('/')[1].split(' (')[0] for p,_,_ in v if '/' in p)
  out['settings'][f'level{n}']={'footprint_xz':fmt(np.array([H[0]-L[0],H[2]-L[2]])),'main':kinds.most_common(1)[0][0]}
 return out
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('data');a.add_argument('--out')
 o=a.parse_args();res={'source':'Worst Class Ever, AppID 5175310, Build 26775687; collider bounds only','measurements':measure(Path(o.data))}
 txt=json.dumps(res,ensure_ascii=False,indent=1)
 if o.out:Path(o.out).write_text(txt+'\n',encoding='utf8')
 print(txt)

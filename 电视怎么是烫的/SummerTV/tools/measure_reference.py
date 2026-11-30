"""Read numeric authoring metrics only. Usage: python measure_reference.py GAME_DATA [--out FILE].
Requires UnityPy and numpy. No texture, mesh, or animation is exported.
"""
import argparse, json, re
from pathlib import Path
from functools import lru_cache
import UnityPy, numpy as np

def xyz(v):return np.array([v[k] for k in 'xyz'],dtype=float)
def trs(t):
 x,y,z,w=[t['m_LocalRotation'][k] for k in 'xyzw'];M=np.eye(4);M[:3,:3]=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])@np.diag(xyz(t['m_LocalScale']));M[:3,3]=xyz(t['m_LocalPosition']);return M
class Tree:
 def __init__(self,file):
  self.O=file.objects;self.go={};self.ts={};self.got={}
  for i,o in self.O.items():
   if o.type.name=='GameObject':self.go[i]=o.peek_name()
   elif o.type.name in ('Transform','RectTransform'):
    t=o.read_typetree();self.ts[i]=t;self.got[t['m_GameObject']['m_PathID']]=i
 def name(self,i):return self.go[self.ts[i]['m_GameObject']['m_PathID']]
 @lru_cache(None)
 def world(self,i):
  t=self.ts[i];f=t['m_Father']['m_PathID'];return (self.world(f) if f else np.eye(4))@trs(t)
 @lru_cache(None)
 def path(self,i):
  f=self.ts[i]['m_Father']['m_PathID'];return (self.path(f)+'/' if f else '')+self.name(i)
 def comps(self,*kinds):
  for o in self.O.values():
   if o.type.name in kinds:
    d=o.read_typetree();i=self.got[d['m_GameObject']['m_PathID']];yield i,d
def aabb(M,center,dim):
 c=(M@np.array([*xyz(center),1]))[:3];h=abs(M[:3,:3])@xyz(dim)/2;return c-h,c+h
def fmt(a):return np.round(a,3).tolist()

def measure(data):
 def file(k):
  p=next((data/'StreamingAssets').glob(k[1:]+'*.unity3d')) if k.startswith('@') else data/k
  return UnityPy.load(str(p)).assets[0]
 def ident(t,p):return next(i for i in t.ts if t.path(i)==p)
 def y(t,p):return round(float(t.world(ident(t,p))[1,3]),4)
 def bounds(t,rec):
  i,d=rec
  return aabb(t.world(i),d['m_Center'],d['m_Size'])
 def dim(t,rec):
  a,b=bounds(t,rec);return fmt(b-a)
 def coll(t,p):return next(rec for rec in t.comps('BoxCollider') if t.path(rec[0])==p)
 def height(t,rec):return round(float(bounds(t,rec)[1][1]),4)
 a=Tree(file('@b67b3dad'))
 out={}
 for tag,root,k,visual,eye,cam in [
  ('child','Model_Student','@4af6ff27',['Body1','Cloth1','Hair1','Hand1'],'role00/Role00/Root/gupen/spine1/spine2/neck/head/eye.L','role00/CameraTarget_Stand'),
  ('adult','Model_Teacher','@b9c59306',['Body','hand'],'Teacher1/Teacher01/Root/gupen/spine1/spine2/neck/head/Face/Eye.L','CameraTarget')]:
  i,cc=next((i,d) for i,d in a.comps('CapsuleCollider') if a.path(i)==root and not d['m_IsTrigger'])
  assert np.allclose(np.linalg.norm(a.world(i)[:3,:3],axis=0),[1,1,1])
  models=file(k); lo=[]; hi=[]
  for i,d in a.comps('SkinnedMeshRenderer'):
   if a.path(i).startswith(root+'/') and a.name(i) in visual:
    m=models.objects[d['m_Mesh']['m_PathID']].read_typetree()['m_LocalAABB']
    l,h=aabb(a.world(i),m['m_Center'],{v:2*f for v,f in m['m_Extent'].items()});lo.append(l[1]);hi.append(h[1])
  assert len(hi)==len(visual)
  out[tag]={'capsule_height':round(cc['m_Height'],4),'radius':round(cc['m_Radius'],4),'model_floor_y':round(float(min(lo)),4),'model_top_y':round(float(max(hi)),4),'eye_bone_y':y(a,root+'/'+eye),'camera_y':y(a,root+'/'+cam)}
 out['child']['crawl_camera_y']=y(a,'Model_Student/role00/CameraTarget_Crawl')
 out['player_camera_target_y']=y(a,'Model_Player/Head/CameraTarget')
 room=Tree(file('level5')); walls='ClassRoom/Jiaoshi1/HideRoot/Wall/'
 sampled=[(room.path(i),*bounds(room,(i,d))) for i,d in room.comps('BoxCollider') if room.path(i).startswith(walls) and d['m_Enabled'] and not d['m_IsTrigger']]
 def face(token,axis,side,expected):
  return min((float((l,h)[side][axis]) for p,l,h in sampled if p.endswith(token)),key=lambda v:abs(v-expected))
 x0=face('Wall_01_01 (7)',0,1,-3.95);x1=face('Wall_01_02',0,0,3.95)
 z0=face('Wall_01_01',2,1,-4.95);z1=face('Wall_01_01 (10)',2,0,5.95)
 ceil=next(float(l[1]) for p,l,h in sampled if p==walls+'Ceiling_parts_01_01')
 door_sizes=[fmt(h-l) for p,l,h in sampled if p==walls+'Door_01_02/door_01/door01_R']
 out['room']={'inner_xz':fmt(np.array([x1-x0,z1-z0])),'inner_faces':[x0,x1,z0,z1],'ceiling_underside_y':round(ceil,4),'door_leaf_xyz':door_sizes}
 layout=Tree(file('level6'))
 ds=[(i,d) for i,d in layout.comps('BoxCollider') if layout.name(i)=='school_desk' and layout.path(i).startswith('Setting1/')]
 bb=[bounds(layout,rec) for rec in ds]; centers=[(l+h)/2 for l,h in bb]
 line=sorted(c[2] for c in centers if abs(c[0]-2.8)<.015)
 out['class_layout']={'desk_count':len(ds),'desk_xyz_median':fmt(np.median([h-l for l,h in bb],axis=0)),'row_z_centres_at_x2_8':fmt(line),'row_pitch':round(float(np.median(np.diff(line))),4)}
 furniture=Tree(file('@529d1224'));cc=[(i,d) for i,d in furniture.comps('BoxCollider') if furniture.path(i)=='School_desk_chair_01_M/school_chair']
 seat=min(cc,key=lambda c:height(furniture,c))
 out['chair']={'seat_xyz':dim(furniture,seat),'seat_top_y':height(furniture,seat),'back_top':max(height(furniture,c) for c in cc)}
 for name,path in [('open_book','TestBook/Normal/Book/Book_Big'),('lesson_book','Teachers_book_01_01/JiaoAn_Normal')]:
  rec=next((i,d) for i,d in layout.comps('BoxCollider') if layout.path(i).endswith('/'+path))
  out[name]=dim(layout,rec)
 tv=Tree(file('@c45b934d'));out['bus_tv_collision_xyz']=dim(tv,coll(tv,'Tv'))
 manifest=data.parent.parent.parent/'appmanifest_5175310.acf'
 return {'appid':5175310,'build':re.search(r'"buildid"\s+"(\d+)"',manifest.read_text()).group(1),'units':'Unity authoring units (project maps 1:1 to metres)','measurements':out}
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('data',type=Path);ap.add_argument('--out',type=Path);args=ap.parse_args()
 result=json.dumps(measure(args.data),indent=2,ensure_ascii=False)+'\n'
 if args.out:args.out.write_text(result,encoding='utf-8')
 else:print(result)

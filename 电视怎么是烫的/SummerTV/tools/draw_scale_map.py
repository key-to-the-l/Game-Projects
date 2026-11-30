"""Draw the level sheet from editable box meshes in the generated Apartment.tscn."""
import re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
blocks=(root/'three/Apartment.tscn').read_text(encoding='utf8').split('\n\n')
def triple(block,key):
 return [float(s) for s in re.search(key+r' = Vector3\(([^)]+)',block)[1].split(',')]
meshes={}; boxes={}
for block in blocks:
 m=re.match(r'\[sub_resource type="BoxMesh" id="([^"]+)"',block)
 if m: meshes[m[1]]=triple(block,'size')
 m=re.match(r'\[node name="([^"]+)" type="MeshInstance3D"',block)
 if m:
  ref=re.search(r'mesh = SubResource\("([^"]+)"',block)[1]
  if ref in meshes:
   x,y,z=triple(block,'position');w,h,d=meshes[ref]
   boxes[m[1]]=(x-w/2,z-d/2,x+w/2,z+d/2)
ox,oy,sc=545,250,30
def X(x):return ox+x*sc
def Y(y):return oy+y*sc
svg=['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 1120" width="1060" height="1120">
<style>text{font:15px "Microsoft YaHei",sans-serif;fill:#253f39}.title{font-size:27px;font-weight:700}.micro{font-size:13px;fill:#536862}.dim{font-size:15px;font-weight:700;fill:#006f64}.zone{font-size:19px;font-weight:700}</style>
<rect width="1060" height="1120" fill="#f9f7ee"/>
<defs><pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse" x="5" y="10"><path d="M30 0H0V30" fill="none" stroke="#cfd5c6" stroke-width="1"/></pattern></defs>''']
def txt(x,y,s,cls='',anchor='start'):
 svg.append(f'<text x="{x:.2f}" y="{y:.2f}" class="{cls}" text-anchor="{anchor}">{s}</text>')
def rect(x1,z1,x2,z2,col,stroke='none'):
 svg.append(f'<rect x="{X(x1):.2f}" y="{Y(z1):.2f}" width="{(x2-x1)*sc:.2f}" height="{(z2-z1)*sc:.2f}" fill="{col}" stroke="{stroke}"/>')
def line(x1,y1,x2,y2,col):
 svg.append(f'<path d="M{x1:.2f},{y1:.2f} L{x2:.2f},{y2:.2f}" fill="none" stroke="{col}" stroke-width="1.4"/>')
def dim(a,b,y,title):
 x1,x2=X(a),X(b);clr='#00796c'
 line(x1,y,x2,y,clr);line(x1,y-5,x1,y+5,clr);line(x2,y-5,x2,y+5,clr)
 txt((x1+x2)/2,y-6,title,'dim','middle')
b=boxes;w=b['LeftWall'][2];e=b['RightWall'][0];s=b['CorridorSouth'][1];n=b['RearStudy'][3]
lk=b['KitchenPartition'][2];rk=b['StudyWing'][0]
txt(65,50,'暑假公寓  /  关卡尺度图','title')
txt(66,78,'俯视 · 墙内净尺寸 · 每格 1 米','micro')
txt(961,67,'电视怎么是烫的？     /     LEVEL 01','micro','end')
rect(w,n,e,s,'#eeeeDF')
rect(lk,n,rk,s,'#e1ebdd');rect(w,n,e,s,'url(#grid)')
rect(*b['BalconyTiles'],'#d4e6da')
for name in ('LeftWall RightWall FrontWall RearKitchen RearStudy WindowBase KitchenPartition KitchenReturn StudyWing StudyReturn KitchenDoorpost0 KitchenDoorpost1 BalconyRail FrontWallEast WingNorthA WingNorthB WingNorthC BathWall BedWest FrontDoorpost0 FrontDoorpost1').split():
 rect(*b[name],'#42564c')
for name in ('Countertop Fridge Sideboard TelevisionStand SofaSeat SofaBack SofaArm1 SofaArm-1 GameTable DeskTop ChairSeat0 ChairSeat1 ChairSeat2 Shelf BedFrame Nightstand ShowerTray Basin ShoeRack').split():
 rect(*b[name],'#bfa77f','#8f775b')
for name in ('TelevisionShell GameShell BookCover0 BookCover1 BookCover2').split():
 rect(*b[name],'#7d978e','#5c736a')
def lab(x,z,s,cls=''):txt(X(x),Y(z),s,cls,'middle')
for x,z,s1 in [(-6.7,-4.2,'厨房'),(-.1,-4.0,'客厅'),(6.4,-3.35,'作业区'),(-6.9,4.4,'阳台'),(5.75,2.2,'卧室'),(7.95,2.7,'卫生间')]:lab(x,z,s1,'zone')
for x,z,s1 in [(-6.0,-1.95,'灶台'),(-8.35,-1.20,'冰箱'),(-1.02,-1.37,'电视'),(-1,2.1,'沙发'),(2.25,.85,'双人卡带'),(6.32,.05,'三人书桌'),(5.75,4.3,'床'),(8.25,4.9,'淋浴'),(1.05,5.05,'过道门'),(1.05,b['FrontDoorpost0'][1]-.3,'入户门'),(-5.0,s-.35,'电梯'),(8.0,b['FireDoor'][1]+.5,'楼梯'),(-8.9,6.9,'上下铺'),(-5.4,b['DiningTop'][1]-.2,'餐桌'),(8.2,b['WashMachine'][1]-.15,'洗衣机')]:lab(x,z,s1,'micro')
import re as _re
rect(w,b['EntryWall0'][3],e,s,'#e4e7df')
for name in [k for k in b if _re.fullmatch(r'(HallWest|HallEast|KidsSplit|EastSplit[AB]|EntryWall)\d+|WingWest|WingEast|CorridorSouth|HallDoorpost[01]',k)]:
 rect(*b[name],'#42564c')
for name in 'BunkBase KidDesk ToyChest Wardrobe DiningTop DiningSideboard WaterDispenser StoreShelf Cartons Suitcase WashMachine UtilitySink GuestBed GuestWardrobe ShoeBench FireHose LiftFrame'.split():
 rect(*b[name],'#bfa77f','#8f775b')
for x,z,s1 in [(-5.4,8.2,'儿童房'),(-5.4,15.6,'餐厅'),(1.05,11.4,'过道'),(6.0,7.6,'储物间'),(5.6,11.4,'洗衣房'),(5.0,14.4,'客房'),(-1.6,19.5,'楼道')]:lab(x,z,s1,'zone')
dim(b['HallWest0'][2],b['HallEast0'][0],Y(12.3),f'过道 {b["HallEast0"][0]-b["HallWest0"][2]:.2f} m')
dim(w,e,Y(20.9),f'楼道 {s-b["EntryWall0"][3]:.2f} m 宽')
dim(w,e,70,f'整套 {e-w:.2f} m')
dim(lk,rk,Y(4.25),f'客厅 {rk-lk:.2f} m')
xx=X(e)+25
line(xx,Y(n),xx,Y(s),'#00796c');line(xx-5,Y(n),xx+5,Y(n),'#00796c');line(xx-5,Y(s),xx+5,Y(s),'#00796c')
svg.append(f'<g transform="translate({xx+20:.2f},{(Y(n)+Y(s))/2:.2f}) rotate(90)">')
txt(0,0,f'{s-n:.2f} m','dim','middle');svg.append('</g>')
zmid=(b['KitchenDoorpost0'][3]+b['KitchenDoorpost1'][1])/2
line(X(lk)-2,Y(zmid),X(lk)-35,Y(zmid)+18,'#00796c')
txt(X(lk)-40,Y(zmid)+24,'门净宽 1.12','dim','end')
cmid=(b['Sideboard'][2]+rk)/2
line(X(cmid),Y(-4.3),X(cmid)+26,Y(-4.65),'#00796c')
txt(X(cmid)+30,Y(-4.65),'柜旁 0.90','dim')
txt(66,1095,'中央客厅取参考教室的净宽、净深；厨房、作业区、卧室、卫生间和阳台按家庭玩法布置。','micro')
svg.append('</svg>')
(root/'docs/公寓尺度图.svg').write_text('\n'.join(svg),encoding='utf8')

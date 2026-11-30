"""Classify measured contacts using pairs of named parts, never whole rooms.
New crossing pairs and same-facing coplanar overlaps are review failures."""
import json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
report=json.loads((root/'.testlogs/mesh-contacts.json').read_text())
rules=[]
def allow(reason,a,b):rules.append((reason,re.compile(a+'$'),re.compile(b+'$')))
allow('物品放置／插接',r'Fit_Pad-?1|Fit_Console',r'Fit_GameTable')
allow('插入卡槽',r'Fit_Console',r'Fit_Cartridge')
allow('蛋托托住鸡蛋',r'RawEgg[0-5]',r'Fit_EggCarton')
allow('冰箱拉手固定',r'Fit_FridgeDoor[01]',r'Fit_FridgePull[01]')
allow('床面受压',r'Fit_Mattress',r'Fit_Quilt|Fit_Pillow-?1')
for bed in ['GrannyBed','BlueBed','BrotherBed']:allow('枕头接触床面',bed,bed+'Cover')
allow('桌腿入榫',r'Fit_DiningTop',r'Fit_DiningLeg[0-3]')
allow('椅脚着地',r'Fit_DiningStem[0-3]',r'Dining')
for j in range(4):allow('椅架接合','Fit_DiningSeat'+str(j),'Fit_Dining(?:Stem|Back)'+str(j))
for j in range(3):allow('椅架接合','Fit_ChairSeat'+str(j),f'Fit_Chair(?:Leg{j}_-?1|Back{j})')
for n in ['Fit_TelevisionStand','Fit_GameTable','Fit_Counter']:
    allow('柜体、抽屉与底脚',n,n+'(?:Drawer[01]|Foot-?1)')
    for i in '01':allow('抽屉拉手',n+'Drawer'+i,n+'Pull'+i)
allow('灶柜承托台面','Fit_Counter','Fit_Countertop')
allow('天线根部相接','Fit_Aerial-1','Fit_Aerial1')
allow('沙发软包接合','Fit_Sofa(?:Seat|Back)','Fit_(?:Sofa(?:Back|Arm-?1)|Cushion-?1|ThrowPillow)')
allow('显像管边框','Fit_GameShell','Fit_GameBezel')
for a,b in [('RearCover','Cabinet'),('Cabinet','Face'),('Face','Bezel|ChannelDial|VolumeDial|PowerKey'),('Bezel','ScreenGlass')]:allow('电视壳体／面板装配',a,b)
allow('防溅板压在台面上','Fit_Countertop','Fit_Splash(?:Core|Back|End[01]|Seal)')
allow('防溅板包边与瓷砖','Fit_Splash(?:Core|Back|End[01])',r'Fit_(?:Tile\d+_\d|Splash(?:Cap|End[01]|Seal|Back))')
allow('瓷砖上下收边',r'Fit_Tile\d+_\d','Fit_Splash(?:Seal|Cap)')
allow('墙架固定在砖面','SpiceLedge',r'Fit_Tile\d+_\d|Fit_SplashCore')
allow('锅底落在支架上','Fit_Grate[0-3]','FryingPan')
allow('天花交墙',r'Roof\w+','Plaster|Landing(?:West|N|S)')
allow('门窗套／窗台与墙面收口',r'.+(?:Jamb\d-?1|Casing\d|Sill\d)','Plaster|Skirting')
allow('墙架、窗帘杆固定','Plaster',r'CassetteShelf|(?:Parents|School|Granny|Lounge)Curtains')
allow('收音机及书落在架上','CassetteShelf','CassetteRadio')
allow('猫眼固定',r'WestLeaf0(?:Board|Field\d+)','DoorSpy')
for leaf in ['WestLeaf0','CookSouthLeaf0','RoomDoorsLeaf0','RoomDoorsLeaf1','RoomDoorsLeaf2','ParentNorthLeaf0','SouthBedDoorLeaf0','BalconyDoorsLeaf0']:
    for side in ['-1','1']:allow('门把固定在底板',leaf+'Plate'+side,leaf+'Grip'+side)
allow('阳台门框榫接','BalconyDoorsLeaf0Tie.+','BalconyDoorsLeaf0(?:Rail.+|Panel)')
allow('遥控器按键装配','RemoteShell','RemotePower|RemoteKey[0-7]')
allow('雪糕包住木棍','FrozenBar','WoodenStick')
allow('锅铲柄和铲头装配','SpatulaNeck','SpatulaGrip|SpatulaBlade')
allow('木夹夹在晾衣杆上','SchoolLaundry','LaundryPole')
def match(row):
    if 'coplanar' in row:return None
    a,b=(row[k].rsplit('/',1)[-1] for k in ['a','b'])
    for u,v,axis in [('Fit_Countertop','KitchenCorner',2),('Fit_Countertop','FridgeSideCounter',2),
                        ('KitchenCorner','SinkLeftReturn',0),('SinkStand','SinkLeftReturn',0),('SinkStand','SinkRightReturn',0)]:
        if {a,b}=={u,v} and abs(row['overlap'][axis])<.00005:return '相邻台面端面对接（误差小于 0.05 mm）'
    for why,u,v in rules:
        if (u.fullmatch(a) and v.fullmatch(b)) or (u.fullmatch(b) and v.fullmatch(a)):return why
    return None
unknown=[]
for row in report['results']:
    row['reason']=match(row)
    if not row['reason']:unknown.append(row)
if unknown:
    for row in unknown:print(row)
    sys.exit(1)
report['unreviewed']=0
(root/'docs/2000/model-contacts.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
print('Reviewed',len(report['results']),'joined or supported pairs; no unexplained intersections or coplanar pairs.')

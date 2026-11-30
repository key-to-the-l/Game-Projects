"""Publish the actual Godot viewport captures as a stand-alone, offline photo album."""
import json
from standing_plan import coords,publish as standing_plan
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import os
root=Path(__file__).resolve().parents[1]; source=root/'.testlogs/home00-ref'; dest=root/'docs/2000'
dest.mkdir(parents=True,exist_ok=True)
shots=[
 ('00-plan','户型全景','上北下南，西侧入户。客厅夹在两间南卧之间，向南通阳台。'),
 ('01-entry','进门先换鞋','防盗门往楼道里开，电话搁在玄关的矮柜上。'),
 ('02-living','暑假的客厅','显像管电视对着沙发，茶几上摊着节目报。两张单椅分列茶几南北。'),
 ('03-child','蹲在电视前','孩子的眼高只有 0.946 米。这个位置能看到旋钮，也能瞥见过道。'),
 ('04-sofa','沙发那面墙','沙发铺着竹席，家庭照片挂在靠背上方。'),
 ('05-kitchen','厨房里的锅','水槽、调味架、煤气灶和抽油烟机沿两面墙布置。'),
 ('06-school','大宝的房间','蓝格子床和三好学生奖状，西墙的桌上是古诗作业和大宝自己的台式机。'),
 ('07-parents','父母房','木床上铺着花被面，床边留出躺下和起身的位置。'),
 ('08-granny','姐姐的房间','姥姥留下的牡丹被面还在用。姐姐的书桌设在东墙，摊着买冰棍的找零题。'),
 ('09-brother','小宝的房间','西墙书桌上有跳绳口算本和电脑；双人卡带机另放在屋子中间。'),
 ('10-bath','卫生间','瓷砖、脸盆和浴帘围成狭长的湿区。隔壁卧室不能触发洗澡。'),
 ('11-balcony','晾衣阳台','穿过客厅就是校裤、条纹袜、短袖和毛巾晾在杆上。窗下养着吊兰、薄荷、凤仙花和万寿菊。'),
 ('12-dining','午饭摆在这里','碗筷已经摆好，餐柜上是暖水瓶和摞起来的瓷碗。'),
 ('13-telephone','鞋柜上的座机','十二键、卷线和浅绿色听筒。'),
 ('14-calendar','撕到七月的挂历','庚辰龙年，七月一日是星期六。'),
 ('15-sewing','脚踏缝纫机','木台板下连着踏板，台面上能辨出机头和针脚。'),
 ('16-cartridges','南卧里的卡带机','两个孩子要一起拿起手柄；墙边的小架上还有磁带收音机。'),
 ('17-playing-tv','孩子偷看动画','真实游戏画面：电视亮起，左上角开始累计观看进度。'),
 ('18-homework','坐下写作业','真实游戏画面：左手压纸，右手写字，移动或按 E 可以起身。'),
 ('19-cooking','家长在煎蛋','真实游戏画面：锅柄、锅铲和炉火都在玩家伸手可及的位置。'),
 ('20-computer','姐姐的写字台','桌左是自己的作业本，桌右是显像管、键盘和有线鼠标。对准屏幕或键盘按 E 玩《暑假公路》；右下角的实体键单独开关电源。'),
 ('21-youngest-bed','小宝的床','书桌之外还有一张铺竹席的木床；旁边的游戏桌可供两个孩子玩卡带。'),
 ('22-mum-door','妈妈站在厨房门下','双脚在门槛线上，使用正交镜头对比头顶与横框。'),('23-dad-door','爸爸站在同一门框下','同一门、同一镜头，门扇已完全打开。'),
 ('24-door-joint','门口的墙角','靠近小宝房门看门套、墙皮与木踢脚线的收口。'),
 ('26-armchairs','茶几两边都能坐','两个孩子坐在南北扶手椅上，桌沿前各留 84 厘米。'),
 ('27-shared-road','姐姐在小宝房玩电脑','显像管上是正在进行的《暑假公路》；姐姐已经越过第一关。'),
 ('28-period-living','晚饭后的电视柜','老木地板上铺着编织席，落地灯照着沙发，录音机、影碟机和电视沿东侧摆放。'),
 ('29-period-entry','红棕色防盗门','木工包套、漆面压花钢门与水磨石地坪。'),
 ('30-glass-table','压在玻璃下的全家福','父母和三个孩子的合照在托板上，节目报、茶杯与遥控器在玻璃上。'),
 ('31-marriage','爸妈的影楼婚照','父母年轻时的结婚照挂在主卧床头，面孔来自游戏里的家人。'),
 ('32-cut-glass','阳台门的印花玻璃','淡绿磨砂底上的小花纹随门一起转动。'),
 ('33-media','看碟的那一角','显像管顶部搭着白钩花巾，后盖留出散热，旁柜是有双声道话筒插孔的 VCD 机。'),
 ('34-summer-night','晚饭后，抢电视','方案 C 的正式关卡：从走廊看向竹帘、格纹沙发和亮着的显像管。'),
 ('25-bed-joint','姐姐房的床头','枕头朝西，床架止于床头板内侧；两只床头柜在床的南北两边。')]
for key,_,_ in shots:
    with Image.open(source/(key+'.png')) as im:
        if im.size!=(1280,720):raise ValueError((key,im.size))
        im.convert('RGB').save(dest/(key+'.jpg'),quality=92,subsampling=0,optimize=True)
standing_plan(source,dest,root/'.testlogs/room-capacity.json')
# Preserve each image's own proportions. Only crop unused sky from the Godot
# photograph; the reference is a layout guide, not a scale drawing for the game.
if (dest/'reference-plan.png').exists():
    paper=Image.new('RGB',(1640,1030),'#f5efe4');p=ImageDraw.Draw(paper)
    font=lambda sz:ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/'msyh.ttc'),sz)
    p.text((32,19),'图三与可玩关卡  /  家具位置与朝向',font=font(36),fill='#213e36')
    p.text((34,82),'图三 · 上北下南',font=font(23),fill='#365f52');p.text((854,82),'Godot 默认关卡 · 同方向去顶实拍',font=font(23),fill='#365f52')
    ref=Image.open(dest/'reference-plan.png').convert('RGB');ref.thumbnail((780,630))
    game=Image.open(source/'00-plan.png').convert('RGB')
    limits=coords(-5.26,-6.29,*game.size)+coords(15.39,15.10,*game.size)
    game=game.crop(tuple(round(c) for c in limits));game.thumbnail((736,652))
    paper.paste(ref,(32+(780-ref.width)//2,118+(650-ref.height)//2));paper.paste(game,(842+(754-game.width)//2,118+(650-game.height)//2))
    p.line((820,80,820,770),fill='#c0b6a4',width=2)
    p.text((36,794),'床头方向：主卧、姐姐朝西；大宝、小宝朝东。大宝书桌贴西墙，椅子在东侧。',font=font(23),fill='#234437')
    p.text((36,849),'厨卫与客餐厅：北窗水槽、西墙灶台；六人餐桌南北向；沙发朝东，隔茶几对电视。',font=font(23),fill='#234437')
    p.text((36,909),'保留的玩法：姐姐东墙、小宝西墙各增设学习位。两图比例各自独立，不作尺寸比较。',font=font(21),fill='#5e6759')
    paper.save(dest/'layout-comparison.jpg',quality=95,subsampling=0)
# Same camera, scale and threshold; do not resize the portraits independently.
sheet=Image.new('RGB',(1120,780),'#f4ede0');draw=ImageDraw.Draw(sheet)
font=lambda size:ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/'msyh.ttc'),size)
draw.text((28,14),'爸妈站在厨房门槛上',font=font(32),fill='#23483d')
draw.text((30,64),'同一位置、同一正交镜头。门框净高 2.296 米；家长跑动时头顶约 2.125 米。',font=font(20),fill='#375a4b')
for j,(name,label) in enumerate([('22-mum-door','妈妈'),('23-dad-door','爸爸')]):
    im=Image.open(source/(name+'.png')).crop((340,20,940,714)).resize((528,611),Image.Resampling.LANCZOS)
    sheet.paste(im,(24+j*544,112))
    draw.text((34+j*544,733),label,font=font(22),fill='#23483d')
sheet.save(dest/'door-clearance.jpg',quality=95,subsampling=0)
rooms=[('玄关',1,.60,4.15),('餐厅',12,4.27,.75),('厨房',5,.85,.65),('卫生间',10,6.89,.75),('姐姐房',8,9.64,.75),('大宝房',6,12.80,.75),('父母房',7,.99,8.10),('客厅',2,5.34,7.37),('小宝房',9,9.46,8.96),('阳台',11,5.65,13.41)]
data=json.dumps(shots,ensure_ascii=False)
pins=''.join(f'<button class="pin" style="left:{coords(x,z,1280,720)[0]/1280*100:.2f}%;top:{coords(x,z,1280,720)[1]/720*100:.2f}%" data-pick="{i}">{n}</button>' for n,i,x,z in rooms)
choices=''.join(f'<button data-pick="{i}">{name}</button>' for i,(_,name,_) in enumerate(shots))
page='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>二〇〇〇年七月 · 暑假在家</title><style>
:root{color-scheme:light;--pine:#284d43;--ink:#293b31;--rule:#c3b8a1}*{box-sizing:border-box}body{margin:0;background:#f1e9d7;color:var(--ink);font:16px/1.6 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1096px;margin:auto;padding:clamp(14px,4vw,50px)}header{border-top:5px double var(--pine);padding:20px 0 15px;border-bottom:1px solid var(--rule)}small,b{letter-spacing:.09em;color:#8d5439}h1{font-family:SimSun,serif;font-size:clamp(28px,5vw,56px);letter-spacing:.06em;margin:2px 0;line-height:1.2}h2{font:700 23px SimSun,serif;margin:8px 0}p{margin:5px 0}section{margin:27px 0}figure{margin:0}img,video{display:block;width:100%;height:auto}video{background:#243b34}button,a{font:inherit}button{cursor:pointer;background:#faf7ef;border:1px solid var(--rule);color:var(--ink);border-radius:3px;padding:4px 10px}button:hover,button:focus-visible,button[aria-current=true]{background:var(--pine);color:#fff3d9}a{color:var(--pine)}.plan{position:relative;border:1px solid var(--rule)}.pin{position:absolute;transform:translate(-50%,-50%);font-size:clamp(9px,1.6vw,15px);line-height:1.5;padding:1px .33em;background:#23483de8;color:#fff5dc;border-color:#fff8df77}.pin:hover{background:#8c4e37}.bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 0}.bar span{font-variant-numeric:tabular-nums}.choices{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0}.choices button{font-size:14px}#viewer{scroll-margin-top:12px}#viewer img{border:1px solid var(--rule)}footer{border-top:1px solid var(--rule);padding:18px 0;font-size:14px}@media(max-width:520px){.pin{padding:0 2px}.bar button{font-size:13px}}
</style><main><header><small>家庭相册　／　2000.07</small><h1>暑假在家</h1><p>《电视怎么是烫的？》扩建住宅 · 三个孩子，三间自己的房间</p></header>
<section><h2>从西门进来</h2><p>北在上，南阳台在下。<a href="layout-comparison.jpg">与图三并排对照</a>，或点房名看屋内实景，也可以<a href="capacity.jpg">看十二个空间的十人站位图</a>，或<a href="door-clearance.jpg">对照爸妈与门框的实际大小</a>。</p><div class="plan"><img src="00-plan.jpg" alt="住宅去顶俯视：西侧入户，南侧阳台">PINS</div></section>
<section id="viewer"><div class="bar"><button id="prev" aria-label="上一张">← 上一张</button><span id="idx"></span><button id="next" aria-label="下一张">下一张 →</button></div>
<figure><a id="large" href="02-living.jpg"><img id="shot" src="02-living.jpg" alt="客厅"></a><figcaption aria-live="polite"><h2 id="name"></h2><p id="note"></p></figcaption></figure><nav class="choices" aria-label="照片">CHOICES</nav></section>
AFTERNOON
VIDEO
<footer>实测主体墙中线跨度 16.45 × 21.00 米；层高 2.80 米。房间比例、门位和动线按参考图改编。大图和录像均来自游戏，不含效果图。</footer></main>
<script>const shots=DATA;let i=2;const el=id=>document.getElementById(id);function show(n){i=(n+shots.length)%shots.length;const [k,t,s]=shots[i];el('shot').src=k+'.jpg';el('shot').alt=t;el('large').href=k+'.jpg';el('name').textContent=t;el('note').textContent=s;el('idx').textContent=(i+1)+' / '+shots.length;document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-current',Number(b.dataset.pick)===i));}document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{show(Number(b.dataset.pick));el('viewer').scrollIntoView({block:'start'})});el('prev').onclick=()=>show(i-1);el('next').onclick=()=>show(i+1);document.addEventListener('keydown',e=>{if(e.target.tagName==='VIDEO')return;if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)});show(2);</script></html>'''
video='<section><h2>旧户型录像 · 电视怎么是烫的？</h2><p>先看孩子偷玩，再跟家长绕到电视背面，摸余温、凭证据指认。</p><video controls preload="metadata" playsinline poster="17-playing-tv.jpg" src="summer2000.mp4"></video></section>' if (dest/'summer2000.mp4').exists() else ''
(dest/'index.html').write_text(page.replace('AFTERNOON', '<section><h2>旧户型录像 · 放学后的房间</h2><p>电视里在放《纸燕子》。推开学生房的门，坐下来补完一首古诗，再到蓝格子床上午睡。</p><video controls preload="metadata" playsinline poster="summer-cartoon.jpg" src="after-school.mp4"></video><p><a href="summer-writing.jpg">落笔</a> · <a href="summer-poem.jpg">写完的练习本</a> · <a href="summer-nap.jpg">学生房午睡</a></p></section>' if (dest/'after-school.mp4').exists() else '').replace('PINS',pins).replace('CHOICES',choices).replace('DATA',data).replace('VIDEO\n',video+'\n'),encoding='utf8')
print('Published',len(shots),'Godot captures; video:',bool(video))

"""Offline review board for the three optional interiors, made from the Godot camera captures."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json,os
root=Path(__file__).resolve().parents[1];src=root/'.testlogs/living-studies';dst=root/'docs/客厅风格提案';dst.mkdir(exist_ok=True)
looks=[
 ('courtyard','A','家属院的暑假','绿漆墙裙 · 靛蓝碎花 · 碎石水磨石','电视旁摆着竹编暖壶和蓝边搪瓷杯，窗下折叠桌留给孩子做功课。看沙发那面墙：几代人的小照片压在同一个玻璃相框里。',['#839682','#364f67','#d8cfb5','#a76a50']),
 ('newhome','B','搬新家的第一年','红榉木护墙 · 枣红牡丹 · 香槟金','组合柜的上层摆瓷器，下层是成排的精装书；爸妈把影楼婚照放到沙发正上方。三头吊灯和带花边的地毯，是这次装修最舍得花钱的两样。',['#9c5939','#8d3943','#cfb184','#e0c99e']),
 ('summer','C','晚饭后，抢电视','竹帘 · 老木地板 · 灯罩的橘光','窗外是凉蓝色的天，沙发边只开一盏褶罩灯。茶几上留着切好的西瓜，电视柜旁的双喇叭录音机下面，还排着一格磁带。',['#45566a','#b4915d','#64704f','#cf9273'])]
views=[('room','进门看全屋'),('television','电视柜一角'),('sofa','回头看沙发')]
for name in ['original']+[x[0] for x in looks]:
    for v,_ in views:
        with Image.open(src/f'{name}-{v}.png') as im:
            assert im.width>=1280 and abs(im.width/im.height-16/9)<.001
            im.convert('RGB').save(dst/f'{name}-{v}.jpg',quality=94,subsampling=0,optimize=True)
fontdir=Path(os.environ['WINDIR'])/'Fonts'
def font(s,k='msyh.ttc'):return ImageFont.truetype(str(fontdir/k),s)
def text(x,y,s,f,col):d.text((x,y),s,font=f,fill=col)
# Designed for zoom as well as a quick glance: every room gets an untrimmed render.
sheet=Image.new('RGB',(1472,1516),'#f5efe3');d=ImageDraw.Draw(sheet)
text(43,21,'电视怎么是烫的？   /   美术试景',font(18),'#506052')
text(42,48,'三间记忆里的客厅',font(43,'simkai.ttf'),'#2d382d');text(859,66,'同一户型、同一机位   ｜   2000 年前后的普通人家',font(20),'#6c695c')
d.line((44,113,1428,113),fill='#a9a38f',width=2)
for i,(key,letter,title,tags,desc,col) in enumerate(looks):
    top=132+i*450
    im=Image.open(dst/f'{key}-room.jpg');sheet.paste(im.resize((760,428),Image.Resampling.LANCZOS),(44,top))
    text(832,top+8,'方案  '+letter,font(18,'msyhbd.ttc'),col[0])
    text(831,top+43,title,font(38,'simkai.ttf'),'#2e362d')
    text(832,top+105,tags,font(22),'#514d42')
    for j,c in enumerate(col):d.rounded_rectangle((833+j*44,top+161,869+j*44,top+175),3,fill=c)
    for j,(v,label) in enumerate(views[1:]):
        img=Image.open(dst/f'{key}-{v}.jpg');img.thumbnail((283,160),Image.Resampling.LANCZOS)
        xx=833+j*306;sheet.paste(img,(xx,top+211));text(xx,top+380,label,font(17),'#665e51')
    d.line((44,top+437,1428,top+437),fill='#cfc6b3')
text(44,1487,'Godot 实机风格样板   /   色彩与陈设预览',font(15),'#676758')
sheet.save(dst/'三案对照.jpg',quality=94,subsampling=0,optimize=True)
html='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>三间记忆里的客厅</title><style>
*{box-sizing:border-box}body{background:#f6f1e7;color:#283d34;font:16px/1.6 system-ui,"Microsoft YaHei",sans-serif;margin:0}main{max-width:1530px;padding:clamp(16px,3vw,48px);margin:auto}header{border-top:4px solid #486254;padding:16px 0 19px;border-bottom:1px solid #b3ad9c}small,.tags{color:#71695b}h1,h2{font-family:KaiTi,STKaiti,serif;font-weight:500}h1{font-size:clamp(32px,4vw,55px);margin:6px 0}p{margin:4px 0 12px}nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:16px 0}button,a{font:inherit}button{color:inherit;cursor:pointer;background:#fbf8f0;border:1px solid #b9b3a4;border-radius:5px;padding:5px 13px}button[aria-pressed=true]{background:#355346;color:#fff;border-color:#355346}.gallery{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(12px,1.65vw,28px)}article{min-width:0}article .pic{display:block;padding:0;border:0;border-radius:0;width:100%;background:#dad3bf}img{display:block;width:100%;height:auto}.label{font-size:14px;color:#697460;letter-spacing:.06em;margin:12px 0 0}h2{margin:0 0 1px;font-size:clamp(25px,2.2vw,36px)}.tags{font-size:14px}.bar{display:flex;gap:5px;margin:9px 0 12px}.bar i{display:block;width:30px;height:7px}article p{font-size:15px}.foot{margin-top:22px;border-top:1px solid #c8c0af;padding:11px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap}.foot a{color:#375144}dialog{width:min(1420px,96vw);max-height:95vh;overflow:auto;border:0;background:#f6f1e7;padding:12px;color:#283d34}dialog::backdrop{background:#10150de6}dialog img{max-height:72vh;object-fit:contain;background:#1c221c}dialog nav{padding:8px 0 0}#dlabel{margin-right:auto;font-weight:600}dialog a{color:inherit}@media(max-width:800px){.gallery{grid-template-columns:1fr}article{border-bottom:1px solid #d5cfbe;padding-bottom:10px}nav{padding:12px 0}article .label{margin-top:6px}dialog{width:98vw;padding:7px}dialog button{padding:4px 7px}}
</style><main><header><small>电视怎么是烫的？　 /　 美术试景　 01—03</small><h1>三间记忆里的客厅</h1><p>同一套房，三种过日子的方式。切换机位可同时比较三套；点照片放大，可来回对照原版。</p></header>
<nav id="views" aria-label="同步切换机位"></nav><section class="gallery" id="gallery"></section><div class="foot"><a href="三案对照.jpg">打开整张对照图 ↗</a><button id="base">看改版前</button><small>关卡内实机样板 · 方案 C 已采用 · 此处保留选型时的样板</small></div></main>
<dialog id="detail"><img id="hero" alt=""><nav><span id="dlabel"></span><button id="prior">上一套</button><button id="next">下一套</button><button id="toggle">对照原版</button><a id="full" target="_blank" rel="noopener">原尺寸 ↗</a><button id="close">关闭</button></nav></dialog><script>
const data=LOOKS,views=VIEWS;let mode=0,choice=0,base=false;
const el=id=>document.getElementById(id), photo=(k)=>k+'-'+views[mode][0]+'.jpg';
function grid(){el('views').innerHTML=views.map(([_,v],i)=>'<button data-v="'+i+'" aria-pressed="'+(i===mode)+'">'+v+'</button>').join('');
el('gallery').innerHTML=data.map(([k,a,title,tags,desc,colors],i)=>'<article><button class="pic" data-i="'+i+'" aria-label="放大方案 '+a+'"><img src="'+photo(k)+'" width="1280" height="720" alt="'+title+'：'+views[mode][1]+'"></button><div class="label">方案 '+a+'</div><h2>'+title+'</h2><div class="tags">'+tags+'</div><div class="bar">'+colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</div><p>'+desc+'</p></article>').join('')}
function current(){const [k,a,title]=data[choice],src=photo(base?'original':k);el('hero').src=src;el('dlabel').textContent=(base?'改版前':a+' / '+title)+' · '+views[mode][1];el('hero').alt=el('dlabel').textContent;el('full').href=src;el('toggle').textContent=base?'返回风格图':'对照原版'}
function show(i,b){choice=i;base=b;current();el('detail').showModal()}function move(step){choice=(choice+step+3)%3;base=false;current()}
el('views').onclick=e=>{if(e.target.dataset.v!==undefined){mode=Number(e.target.dataset.v);grid()}};el('gallery').onclick=e=>{let b=e.target.closest('[data-i]');if(b)show(Number(b.dataset.i),false)};
el('close').onclick=()=>el('detail').close();el('base').onclick=()=>show(0,true);el('prior').onclick=()=>move(-1);el('next').onclick=()=>move(1);el('toggle').onclick=()=>{base=!base;current()};
document.addEventListener('keydown',e=>{if(el('detail').open){if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}});grid();
</script></html>'''
(dst/'index.html').write_text(html.replace('LOOKS',json.dumps(looks,ensure_ascii=False)).replace('VIEWS',json.dumps(views,ensure_ascii=False)),'utf8')
print('12 checked viewport photographs, contact sheet and offline comparative viewer:',dst)


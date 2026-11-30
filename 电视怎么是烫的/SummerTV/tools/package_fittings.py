"""Package the matched Godot inspection captures, without resizing the originals."""
from pathlib import Path
from shutil import copyfile
from PIL import Image, ImageDraw, ImageFont
from html import escape

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs'/'fittings'
SHOTS=[
 ('01-hall','过道｜餐厅门洞','从过道看三张家庭照和两侧门口。三幅画的完整外框都落在同一段实墙上。'),
 ('02-bath-door','卫生间｜门外正视','保持相同眼高。旧版能从门外看到镜子的背面；新版从门口能直接看到浴帘和地面。'),
 ('03-hob-low','厨房｜灶面低角度','看锅后面的下沿和砖缝。挡板从台面接起，调料架与挂勺架分别有支架和固定点。'),
 ('04-hob-rear','厨房｜挡板背面','绕到灶后看背板、两端包边和台面交线。砖缝后是一整块不透明基层。'),
 ('05-basin','卫生间｜盆柜侧视','洗手盆由落地柜承托，龙头装在盆沿；镜面朝向房内，毛巾杆两端有回墙支座。'),
 ('06-shower','卫生间｜淋浴区','浴帘杆一端入墙，另一端吊在顶棚；帘布挂在环上。洗护用品放在后墙带托架的置物板上。'),
 ('07-photos','过道｜画框斜视','沿墙看框厚与门边余量。院子合照、海边暑假和入学照是三张独立的相片。'),
 ('08-ceiling','南北翼｜过门看墙顶','从门边仰看交接处；房间墙身和门楣收到同一顶棚高度，门洞保留。'),
 ('09-store','储物间｜箱底与层板','逐层看九只纸箱；层板承托四角，三瓶杂物移到顶板。'),
 ('10-laundry','洗衣间｜从地面看晾衣架','四条绳跨在两根横杆间，四处吊杆接顶；三件衣物夹在同一条绳上。'),
 ('11-dining','餐厅｜挂钟','钟面前方有圆形表圈，侧面有钟壳，背面与餐厅实墙相接。'),
 ('12-landing','公共楼道｜公告板与电梯','公告板和层号牌有实体背板；楼道墙面使用和室内相同的墙体构造。'),
 ('13-guest','客房｜床边挂画','原本埋在墙里的画移到了客房这侧，床边能看到整幅画。'),
 ('14-kids','儿童房｜上铺护栏与挂画','护栏有两根立撑接回上铺床架；床头侧墙的航天画已贴回墙面。'),
 ('15-bedroom','主卧｜床头','从入口看床头画和床头柜；挂画以床头实际墙面定位。'),
 ('16-study','书房｜书架','十五本书按实际层板高度摆放，书底落在板内。'),
 ('17-living','客厅｜窗、窗帘与墙画','支架固定在窗洞两侧实墙；帘布用挂环连接窗帘杆。窗洞仍然保留。'),
 ('18-balcony','阳台｜栏杆与花盆','花盆放在阳台砖面上，盆里的叶片有枝茎承托。'),
 ('19-utility','洗衣间｜水池与洗衣机','洗衣机圆门接回机壳；水池后沿承托龙头，侧角留出洗涤用品的落点。'),
]
def main():
    OUT.mkdir(exist_ok=True,parents=True)
    nav=[]; sections=[]
    for i,(key,title,caption) in enumerate(SHOTS):
        imgs=[]
        for stage,label in [('before','修改前'),('after','修改后')]:
            path=f'{stage}/{key}.png';src=ROOT/'.testlogs'/('fittings-'+stage)/(key+'.png')
            with Image.open(src) as im: assert im.size==(1280,720),(src,im.size)
            (OUT/stage).mkdir(exist_ok=True);copyfile(src,OUT/path)
            imgs.append(f'<figure><figcaption>{label}</figcaption><a href="{path}"><img loading="lazy" width="1280" height="720" alt="{escape(title)} · {label}" src="{path}"></a></figure>')
        nav.append(f'<a href="#s{i}">{i+1:02} {escape(title.split("｜")[0])}</a>')
        sections.append(f'<section id="s{i}"><h2>{i+1:02}　{escape(title)}</h2><p>{caption}</p><div class="pair">{"".join(imgs)}</div></section>')
    css="""*{box-sizing:border-box}body{background:#f7f4ed;color:#273f38;font:16px/1.6 system-ui,'Microsoft YaHei',sans-serif;margin:0}main{max-width:1500px;margin:auto;padding:24px clamp(12px,3vw,44px)}h1{font-size:clamp(25px,4vw,43px);margin:4px 0}h2{font-size:21px;margin:0}section{padding:22px 0;border-top:1px solid #c7cfc6;scroll-margin:16px}p{margin:4px 0 12px}nav{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0}nav a{border:1px solid #b4c6ba;background:#fff;padding:3px 8px;border-radius:3px}a{color:#235b49}figure{margin:0;min-width:0}figcaption{font-size:13px;font-weight:600}img{width:100%;height:auto;display:block;border-radius:3px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:640px){.pair{grid-template-columns:1fr}}"""
    html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>公寓建模 · 实机复检</title><style>'+css+'</style><main><small>电视怎么是烫的？　 /　 Godot 实机</small><h1>公寓建模 · 同机位复检</h1><p>19 个固定机位，修改前后使用同一镜头、灯光和分辨率。点图可打开 1280 × 720 原图；为便于查看家具，巡检镜头隐藏了角色。</p><nav>'+''.join(nav)+'</nav>'+''.join(sections)+'</main></html>'
    (OUT/'index.html').write_text(html,encoding='utf8')
    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',22)
    rows=[0,1,3];sheet=Image.new('RGB',(1280,len(rows)*403),(247,244,237));d=ImageDraw.Draw(sheet)
    for row,i in enumerate(rows):
        key,title,_=SHOTS[i];y=row*403
        for j,(stage,label) in enumerate([('before','修改前'),('after','修改后')]):
            d.text((j*640+12,y+5),title+'  ·  '+label,font=font,fill=(39,63,56))
            with Image.open(OUT/stage/(key+'.png')) as img:sheet.paste(img.convert('RGB').resize((640,360),Image.Resampling.LANCZOS),(j*640,y+38))
    sheet.save(OUT/'compare.jpg',quality=92)
    print(f'{len(SHOTS)} matched pairs packaged with full-size originals.')
if __name__=='__main__':main()

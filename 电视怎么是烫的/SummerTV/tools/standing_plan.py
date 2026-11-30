"""Overlay the measured standing circles on the orthographic Godot photograph, in metres."""
from pathlib import Path
import os, json
from PIL import Image,ImageDraw,ImageFont

CENTER=(4.65,4.40);HEIGHT=22.4  # top-down Camera3D in tests/review_2000.gd
ROOMS=[
 ('Kitchen','厨房'),('Dining','餐厅'),('Bath','卫生间'),('Sister','姐姐房'),('Elder','大宝房'),
 ('Entry','玄关'),('Hall','走廊'),('Landing','入户平台'),('Parents','父母主卧'),('Lounge','客厅'),
 ('Youngest','小宝房'),('Balcony','阳台')]

def coords(x,z,w,h):
    return (w/2+(x-CENTER[0])*h/HEIGHT,h/2+(z-CENTER[1])*h/HEIGHT)

def publish(source,dest,report):
    photo=Image.open(source/'00-plan.png').convert('RGB');w,h=photo.size
    data=json.loads(report.read_text('utf8'));dia=data['diameter']
    if len(data['rooms'])!=12 or any(len(s['points'])!=10 for s in data['rooms'].values()):
        raise ValueError('capacity report incomplete')
    file=dest/'capacity.json'
    file.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    # Crop sky only; the original projection is unchanged.
    l,t,r,b=coords(-5.44,-6.48,w,h)+coords(15.58,15.28,w,h)
    crop=(int(l),int(t),int(r+1),int(b+1));margin=26
    circles=Image.new('RGBA',photo.size);marks=ImageDraw.Draw(circles)
    rad=dia*.5*h/HEIGHT
    for key,_ in ROOMS:
        for x,z in data['rooms'][key]['points']:
            px,py=coords(x,z,w,h);box=(px-rad,py-rad,px+rad,py+rad)
            marks.ellipse(box,fill=(24,93,85,110),outline=(255,255,233,254),width=2)
            marks.ellipse((px-2,py-2,px+2,py+2),fill=(255,248,225,255))
    furnished=Image.alpha_composite(photo.convert('RGBA'),circles).convert('RGB').crop(crop)
    mw,mh=furnished.size;paper='#f5efe3';ink='#263f36';jade='#246457'
    img=Image.new('RGB',(mw+340+margin*3,mh+148),paper);draw=ImageDraw.Draw(img)
    def font(sz,bold=False):return ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/('msyhbd.ttc' if bold else 'msyh.ttc')),sz)
    draw.text((margin,15),'暑假在家  /  住宅站位实测',font=font(32,True),fill=ink)
    draw.text((margin,63),'Godot 去顶俯视  ·  北 ↑     外墙中线 16.45 × 21.00 米     层高 2.80 米',font=font(18),fill=jade)
    img.paste(furnished,(margin,104));col=mw+margin*2
    draw.text((col,110),'每个空间至少十人',font=font(26,True),fill=ink)
    draw.text((col,153),'空间                 铺地面积       站位',font=font(16),fill=jade)
    for j,(key,name) in enumerate(ROOMS):
        y=195+j*36;room=data['rooms'][key]
        draw.text((col,y),name,font=font(18),fill=ink)
        draw.text((col+120,y),f"{room['area']:.2f} m²",font=font(17),fill=ink)
        draw.text((col+250,y),'10',font=font(19,True),fill=jade)
        draw.line((col,y+29,col+302,y+29),fill='#cec7b6')
    y=195+len(ROOMS)*36+14
    for j,line in enumerate([f'成人直径 {dia:.2f} 米，中心间隔 ≥ {data["separation"]:.3f} 米。','避开家具和门扇摆幅，由入户平台可达。','显示每个空间的一组解，不代表人数上限。']):
        draw.text((col,y+j*25),line,font=font(15),fill=ink)
    draw.text((margin,114+mh),'铺地面积按墙中线分区，包含墙体占地。入户平台不计入住宅主体面积。',font=font(15),fill=jade)
    img.save(dest/'capacity.jpg',quality=94,subsampling=0,optimize=True)

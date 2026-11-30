"""Original printed props and distant scenery; no screenshots are used as textures."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
from io import BytesIO
from math import sin,cos,pi
import os,random
def prints():
    out={};rng=random.Random(1998)
    fontdir=Path(os.getenv('WINDIR','C:/Windows'))/'Fonts'
    def font(s,b=False):
        for file in [fontdir/('msyhbd.ttc' if b else 'msyh.ttc'),Path('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc')]:
            if file.exists():return ImageFont.truetype(str(file),s)
        return ImageFont.load_default(size=s)
    def sheet(key,size,bg,paint):
        im=Image.new('RGB',size,bg);d=ImageDraw.Draw(im);paint(d,*size)
        fp=BytesIO();im.save(fp,format='PNG',optimize=True);out[key]=fp.getvalue()
    def spread(d,w,h):
        d.rectangle((255,0,259,h),fill='#d5c6a3')
        for i in [0,1]:
            x=i*256+18
            d.text((x,12),'暑假作业   /   数学' if i==0 else '练习二   ·   观察与思考',font=font(16,True),fill='#3f685f')
            d.line((x,43,x+217,43),fill='#83a59a',width=2)
            for j,t in enumerate(['01  在图中标出点 A 和点 B','02  计算下列各题','     36 ÷ 4 =      7 × 8 =']):
                d.text((x,55+j*24),t,font=font(12),fill='#526763')
            if i==0:
                d.line((x+26,150,x+26,245,x+208,245),fill='#6c9a9d',width=3)
                d.line((x+30,228,x+90,205,x+168,157),fill='#b07251',width=3)
                for k in range(5):d.line((x+30+k*34,242,x+30+k*34,249),fill='#6c9a9d',width=2)
            else:
                d.line((x+32,231,x+158,162,x+192,231,x+32,231),fill='#719a97',width=3)
                for j in range(3):d.line((x,265+j*18,x+202,265+j*18),fill='#c5cbbd')
    sheet('homework',(512,320),'#f8efd6',spread)
    def sky(d,w,h):
        for y in range(h):d.line((0,y,w,y),fill=(139+y//5,190+y//8,203+y//9))
        d.ellipse((360,20,419,79),fill='#f7db95')
        for j in range(13):
            x=j*51-36;y=rng.randrange(94,161);wid=rng.randrange(48,75)
            d.rectangle((x,y,x+wid,h),fill=rng.choice(['#b7b8a2','#c3b496','#9bb6ae']))
            d.polygon([(x-4,y),(x+wid+4,y),(x+wid-3,y-9),(x+4,y-9)],fill='#788f8b')
            for i in range(3):
                for k in range(5):d.rectangle((x+8+16*i,y+12+24*k,x+15+16*i,y+24+24*k),fill='#809da0')
        for j in range(22):
            x=rng.randrange(w);y=rng.randrange(188,248);r=rng.randrange(23,50)
            d.ellipse((x-r,y-r,x+r,y+r),fill=rng.choice(['#719376','#82a484','#98b18c']))
    sheet('compound',(512,256),'#b8d4cf',sky)
    def poster(d,w,h):
        d.rectangle((13,13,w-14,h-14),outline='#e9c98e',width=2)
        for _ in range(66):
            x=rng.randrange(w);y=rng.randrange(240);d.ellipse((x,y,x+2,y+2),fill='#e3d2ab')
        d.ellipse((149,48,224,123),fill='#edc081')
        d.arc((118,73,246,107),0,180,fill='#e99365',width=5)
        d.polygon([(59,193),(104,77),(111,170),(76,205)],fill='#f9e7ba')
        d.polygon([(60,192),(53,220),(79,203)],fill='#ef9260')
        d.ellipse((85,133,98,146),fill='#5f8591')
        d.text((28,237),'少年航天',font=font(39,True),fill='#f7dfab')
        d.text((31,304),'SPACE CLUB  /  1998',font=font(14),fill='#a8cbbf')
    sheet('space',(256,355),'#2f5062',poster)
    def photo(d,w,h):
        sky(d,w,h)
        for j,(x,y,c) in enumerate([(130,115,'#547e80'),(208,104,'#bd8064'),(172,162,'#c9a35d')]):
            d.ellipse((x-34,y+22,x+34,y+112),fill=c);d.ellipse((x-20,y-18,x+20,y+30),fill='#dfb291')
            d.pieslice((x-22,y-22,x+21,y+10),180,360,fill='#54483b')
    sheet('family',(320,230),'#d4c69c',photo)
    def album(d,w,h,event):
        # Portrait prints in the hall: courtyard, summer by the sea, first day at school.
        if event==0:sky(d,w,h)
        elif event==1:
            d.rectangle((0,110,w,205),fill='#86b5b2');d.rectangle((0,205,w,h),fill='#dbc096')
            d.ellipse((173,30,209,66),fill='#edc48f')
            for i in range(9):d.arc((i*32-24,177,i*32+24,189),5,170,fill='#e4e1c4',width=3)
        else:
            d.rectangle((10,48,w-12,199),fill='#be997a')
            for i in range(4):
                for j in range(2):d.rectangle((22+i*50,68+j*57,55+i*50,105+j*57),fill='#7e9993')
            d.rectangle((0,195,w,h),fill='#a9b397')
        for x,y,r,c in [[(79,132,23,'#567b75'),(155,123,25,'#ad7665'),(121,187,19,'#bf9653')],
                         [(68,168,23,'#67868b'),(134,193,19,'#b87860')],
                         [(143,143,24,'#797e91'),(89,187,20,'#9c7952')]][event]:
            d.rounded_rectangle((x-r-8,y+r,x+r+8,y+4*r),radius=r//2,fill=c)
            d.ellipse((x-r,y-r,x+r,y+r),fill='#ddb290');d.pieslice((x-r-1,y-r-3,x+r+1,y+r//2),180,365,fill='#574b40')
        d.rectangle((3,3,w-4,h-4),outline='#e9dfc6',width=7)
        d.text((w-93,h-30),['96. 5. 1','97. 8. 8','98. 9. 1'][event],font=font(15),fill='#edd7a2')
    for idx in range(3):sheet('photo'+str(idx),(240,312),'#bdd4ce',lambda d,w,h,i=idx:album(d,w,h,i))
    def dial(d,w,h):
        d.ellipse((6,6,w-6,h-6),fill='#f2edd7',outline='#566e65',width=7)
        for k in range(12):
            a=k*pi/6
            d.line((128+sin(a)*98,128-cos(a)*98,128+sin(a)*108,128-cos(a)*108),fill='#3d514c',width=4)
        d.line((128,128,171,104),fill='#475750',width=8);d.line((128,128,101,59),fill='#475750',width=5)
        d.ellipse((122,122,134,134),fill='#a45a46')
    sheet('clock',(256,256),'#749188',dial)
    def plaid(d,w,h):
        for y in range(0,h,16):
            d.rectangle((0,y,w,y+3),fill='#adbebb')
        for x in range(0,w,16):d.rectangle((x,0,x+2,h),fill='#b4c9bf')
        for y in range(8,h,32):d.line((0,y,w,y),fill='#d3aa79',width=2)
    sheet('plaid',(128,128),'#e3ddc3',plaid)
    def garden(d,w,h):
        d.rectangle((7,7,w-8,h-8),outline='#a58b61',width=2)
        d.ellipse((281,22,325,66),fill='#cf9474')
        for off,col in [(0,'#9cb7a8'),(31,'#748f83'),(63,'#58776d')]:
            pts=[(k*8,106+off+int(20*sin(k*.18+off)+12*sin(k*.31+off))) for k in range(49)]
            d.polygon(pts+[(w,h),(0,h)],fill=col)
        d.text((23,17),'山 居',font=font(23),fill='#52675d')
    sheet('garden',(384,212),'#e9dec0',garden)
    def notice(d,w,h):
        d.rectangle((9,9,w-10,h-10),outline='#c8ae79',width=4)
        d.text((27,20),'七月  ·  居民园地',font=font(23,True),fill='#f6e3b6')
        for j,(xx,yy,ww,hh,title) in enumerate([(27,76,163,135,'停水通知'),(208,64,130,99,'温馨提醒'),(215,181,120,52,'失物招领')]):
            d.rectangle((xx,yy,xx+ww,yy+hh),fill=['#eadfc2','#e0cdb0','#e7d9bc'][j])
            d.text((xx+9,yy+8),title,font=font(16,True),fill='#755e4b')
            for ln in range((hh-36)//12):d.line((xx+13,yy+37+ln*12,xx+ww-16-(ln%3)*9,yy+37+ln*12),fill='#9f9985',width=2)
            d.ellipse((xx+ww//2,yy+2,xx+ww//2+5,yy+7),fill='#a65c4f')
    sheet('notice',(368,256),'#476a60',notice)
    def mat(d,w,h):
        d.rounded_rectangle((9,9,w-10,h-10),radius=28,outline='#698d85',width=6)
        pal=['#c18a66','#e4cb90','#849da0','#b8bba0']
        for j in range(4):
            xx=48+j*111
            d.rectangle((xx,76,xx+59,142),fill=pal[j])
            d.polygon([(xx-6,77),(xx+28,47),(xx+66,77)],fill='#7b8a79')
            d.rectangle((xx+10,92,xx+22,111),fill='#ede1b9')
        d.rounded_rectangle((34,168,w-35,269),radius=47,outline='#839894',width=21)
        for x in range(92,435,37):d.line((x,177,x+15,177),fill='#dfd2aa',width=2)
        d.text((w//2-44,206),'小小街道',font=font(21,True),fill='#657d72')
    sheet('play_mat',(512,304),'#b9c6a5',mat)
    def tile(d,w,h,cols):
        for i in range(12):
            for j in range(12):
                d.rectangle((i*32+1,j*32+1,i*32+31,j*32+31),fill=cols[(i*7+j*3+i*j)%len(cols)])
    sheet('bath_tile',(384,384),'#b8c4bb',lambda d,w,h:tile(d,w,h,['#c5d7cd','#cbd9cf','#c2d2c9','#c9d6ce']))
    sheet('patio_tile',(384,384),'#97a397',lambda d,w,h:tile(d,w,h,['#b2bca5','#b9c1aa','#acb6a2']))
    im=Image.new('RGBA',(96,96));im.putdata([(53,45,33,int(54*max(0.,1.-((2*x/95-1)**2+(2*y/95-1)**2))**2)) for y in range(96) for x in range(96)])
    fp=BytesIO();im.save(fp,format='PNG');out['contact']=fp.getvalue()
    return out


"""Small, original repeating materials and printed ephemera for July 2000."""
from io import BytesIO
from math import cos,sin,pi
import calendar,random,os
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
def album():
    lib={};rng=random.Random(200007)
    def font(px,b=False):return ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/('msyhbd.ttc' if b else 'msyh.ttc')),px)
    def make(key,w,h,bg,draw):
        im=Image.new('RGB',(w,h),bg);draw(ImageDraw.Draw(im),w,h);b=BytesIO();im.save(b,format='PNG');lib[key]=b.getvalue()
    def flower(d,x,y,r,petal,leaf):
        for k in range(5):
            a=2*pi*k/5;xx=x+r*.58*cos(a);yy=y+r*.58*sin(a)
            d.ellipse((xx-r*.5,yy-r*.5,xx+r*.5,yy+r*.5),fill=petal)
        d.ellipse((x-r*.26,y-r*.26,x+r*.26,y+r*.26),fill='#d4b66a')
        d.ellipse((x+r*.64,y+r*.52,x+r*1.48,y+r*.91),fill=leaf)
    def tiles(d,w,h,col,joint,step):
        for y in range(0,h,step):
            for x in range(0,w,step):
                delta=rng.randrange(-4,5)
                d.rectangle((x+1,y+1,x+step-1,y+step-1),fill=tuple(c+delta for c in col))
        for j in range(0,w,step):d.line((j,0,j,h),fill=joint);d.line((0,j,w,j),fill=joint)
    for key,col,joint,sz in [('cream_tile',(222,207,177),'#aa9e88',128),('blue_tile',(185,201,196),'#839b98',64),('patio00',(169,157,134),'#7e796d',32)]:
        make(key,256,256,joint,lambda d,w,h:tiles(d,w,h,col,joint,sz))
    def wood(d,w,h):
        for y in range(0,h,36):
            for x in range(-240+(y//36%2)*106,w,240):
                c=rng.choice([(173,126,82),(185,139,89),(181,132,80),(192,146,99)])
                d.rectangle((x+1,y+1,x+239,y+35),fill=c)
                for j in range(7):
                    yy=y+rng.randrange(3,32);xx=x+rng.randrange(0,100)
                    d.arc((xx,yy-5,xx+rng.randrange(72,150),yy+4),185,350,fill=tuple(v-8 for v in c))
    make('parquet00',480,288,'#916c4c',wood)
    def cloth(d,w,h,kind):
        if kind=='red':
            for x in range(0,w,32):
                d.rectangle((x,0,x+4,h),fill='#bb7770');d.rectangle((0,x,w,x+4),fill='#be8177')
            for y in [48,144,240]:
                for x in [40,144,238]:flower(d,x,y,12,'#a95f60','#838765')
        elif kind=='blue':
            for x in range(0,w,64):
                for off,k,c in [(0,15,'#879ab0'),(21,3,'#e3dcca'),(55,2,'#b38b6c')]:
                    d.rectangle((x+off,0,x+off+k,h),fill=c);d.rectangle((0,x+off,w,x+off+k),fill=c)
        elif kind=='lace':
            for x in range(-32,w+32,32):
                for y in range(-32,h+32,32):
                    d.polygon([(x,y+16),(x+16,y),(x+32,y+16),(x+16,y+32)],outline='#ac966f',width=2)
                    if (x+y)%64==0:flower(d,x+16,y+16,8,'#fff4d4','#dfcfab')
        else:
            for y in range(0,h,8):d.line((0,y,w,y),fill='#ad8959',width=2)
            for x in range(0,w,21):d.line((x,0,x,h),fill='#d2ac76',width=2)
    for k,bg in [('red','#e2ba9f'),('blue','#b1c0cb'),('lace','#e8d9b6'),('reed','#c6a171')]:
        make(k,256,256,bg,lambda d,w,h:cloth(d,w,h,k))
    def cal(d,w,h):
        d.rectangle((0,0,w,96),fill='#98463c');d.text((28,12),'庚辰龙年',font=font(48,True),fill='#f3df95')
        d.text((31,104),'2000',font=font(69,True),fill='#924c3b');d.text((245,138),'七 月',font=font(32),fill='#564939')
        d.line((24,209,362,209),fill='#b09573',width=3)
        for j,t in enumerate('一二三四五六日'):d.text((27+49*j,222),t,font=font(21),fill='#925339')
        for row,week in enumerate(calendar.Calendar(0).monthdayscalendar(2000,7)):
            for col,num in enumerate(week):
                if num:d.text((27+49*col,265+row*33),str(num),font=font(21),fill='#a34735' if col>4 else '#4b4a42')
        d.text((25,471),'市五金交电公司  敬贺',font=font(25),fill='#75624d')
    make('calendar00',384,520,'#efe4c9',cal)
    def certificate(d,w,h):
        for k in [9,15,25]:d.rectangle((k,k,w-k,h-k),outline='#ac5b43',width=3)
        d.text((166,39),'奖　状',font=font(51,True),fill='#a64a36')
        d.text((52,114),'在本学期表现优秀，被评为',font=font(21),fill='#615445')
        d.text((116,161),'三 好 学 生',font=font(36,True),fill='#8c4635')
        d.text((253,242),'春芽小学　二〇〇〇年六月',font=font(15),fill='#665648');d.ellipse((382,217,433,268),outline='#af5245',width=4)
    make('merit00',480,296,'#ecce85',certificate)
    def tvpaper(d,w,h):
        d.text((18,14),'电视节目报',font=font(49,True),fill='#7d4437');d.line((12,87,w-12,87),fill='#6a6152',width=3)
        for j,t in enumerate(['少儿天地　 18:00','新闻联播　 19:00','电视剧场　 20:05']):d.text((21,99+36*j),t,font=font(23),fill='#59554b')
    make('guide00',320,224,'#e4d8b8',tvpaper)
    def fu(d,w,h):
        d.polygon([(w//2,3),(w-4,h//2),(w//2,h-4),(3,h//2)],outline='#e3b25c',width=5)
        d.text((41,34),'福',font=font(146,True),fill='#432e24')
    make('fu00',240,240,'#aa4736',fu)
    def quilt(d,w,h):
        for y in range(-16,h+25,56):
            for x in range(-32,w+34,72):
                xx=x+(y//56%2)*36
                d.arc((xx-4,y-17,xx+36,y+12),50,176,fill='#87907b',width=2)
                flower(d,xx,y,13,'#b77478','#899079');flower(d,xx+30,y-8,6,'#c39483','#929778')
        for y in range(6,h,10):d.line((0,y,w,y),fill='#d6bcab',width=1)
    make('peony00',288,224,'#e6d1be',quilt)
    def clock(d,w,h):
        d.ellipse((2,2,w-2,h-2),fill='#ece2c5',outline='#6d614e',width=5)
        for i in range(60):
            a=i*pi/30-pi/2
            d.line([(w/2+r*cos(a),h/2+r*sin(a)) for r in [111,102 if i%5==0 else 107]],fill='#584e42',width=2)
        for i in range(1,13):
            a=i*pi/6-pi/2;d.text((w/2+84*cos(a),h/2+84*sin(a)),str(i),anchor='mm',font=font(25,True),fill='#423c35')
        for t,ln,width,col in [(4.35,57,8,'#4d4437'),(4.1,84,4,'#50463a'),(9.55,94,2,'#a4503d')]:
            a=t*pi/6-pi/2;d.line((w/2,h/2,w/2+ln*cos(a),h/2+ln*sin(a)),fill=col,width=width)
        d.ellipse((120,120,136,136),fill='#785c40')
    make('clock00',256,256,'#8e7256',clock)
    def chart(d,w,h):
        d.rectangle((7,7,w-7,h-7),outline='#729595',width=3)
        d.text((22,16),'汉语拼音字母表',font=font(34,True),fill='#9c4f40')
        for i,row in enumerate(['ā  á  ǎ  à    ō  ó  ǒ  ò','b  p  m  f   d  t  n  l','g  k  h    j  q  x','zh  ch  sh  r','z  c  s    y  w']):
            d.text((24,72+i*36),row,font=font(23),fill='#4c6264')
    make('pinyin00',336,264,'#e7dec3',chart)
    return lib

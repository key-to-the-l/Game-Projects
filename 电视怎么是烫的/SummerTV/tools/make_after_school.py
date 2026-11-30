"""Original paper props, paper-cut cartoon frames and its small pentatonic score."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from math import sin,cos,pi
import json, wave, numpy as np
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'three'/'afternoon'; OUT.mkdir(exist_ok=True)
def font(size,face='simkai.ttf'):return ImageFont.truetype('C:/Windows/Fonts/'+face,size)
PAGES=[
 ('口算小能手','数学','小卖部的冰棍五角一根。',[('两根冰棍，一共几角？','10','角'),('付两元，应找几元？','1','元'),('八根分两人，每人几根？','4','根')]),
 ('古诗填空','语文','《静夜思》　唐 · 李白',[('床前明（　）光','月',''),('疑是地（　）霜','上',''),('举（　）望明月','头','')]),
 ('操场上的数','数学','下课铃响了，去操场跳绳。',[('小红跳六下，再跳三下。','9','下'),('十二人分三组，每组几人？','4','人'),('三人各跳五下，一共几下？','15','下')])]
ST={'1':['24 50 59'],'0':['40 20 02 07 28 48 67 62 40'],'4':['51 04 06 66','50 59'],'5':['60 10 14 34 55 57 38 18 07'],'9':['55 34 14 02 11 30 51 65 58 29'],'月':['10 14 17 09','10 60 69 49','13 53','16 56'],'上':['32 39','34 64','09 79'],'头':['21 33','04 15','50 45 37 18 09','05 75','46 78']}
paths=[]
for i,(title,subject,subtitle,rows) in enumerate(PAGES):
    im=Image.new('RGB',(1050,576),'#f7efd6'); d=ImageDraw.Draw(im)
    for x in range(1050):
        gutter=max(0,1-abs(x-525)/23); edge=max(0,1-min(x,1049-x)/10)
        c=int(22*gutter+5*edge);d.line((x,0,x,575), fill=(249-c,241-c,217-c))
    teal='#32665f';red='#ae5441';ink='#383e39'
    for x in [26,554]:
        d.text((x,22),'暑 假 作 业    /    二 年 级',font=font(23,'simhei.ttf'),fill=teal)
        d.line((x,58,x+465,58),fill=teal,width=2)
    d.text((25,77),title,font=font(61),fill=ink)
    d.text((29,157),subtitle,font=font(27),fill=ink)
    for j,(q,a,u) in enumerate(rows):
        y=226+j*91;d.text((26,y),str(j+1)+'. '+q,font=font(29),fill=ink)
    d.text((28,521),'七月十八日    星期二    晴',font=font(23),fill=teal)
    d.text((557,79),'我的练习簿',font=font(50),fill=ink)
    d.text((559,161),'读左页的题，在格中写答案。',font=font(27),fill=teal)
    segments=[]
    for j,(q,ans,unit) in enumerate(rows):
        y=243+92*j; d.text((566,y+10),'('+str(j+1)+')',font=font(35),fill=ink)
        for z,ch in enumerate(ans):
            x=675+z*61;d.rectangle((x,y,x+56,y+60),outline='#bd9880',width=2)
            for p in range(3,55,7):
                d.line((x+28,y+p,x+28,y+p+3),fill='#d8b9a2');d.line((x+p,y+30,x+p+3,y+30),fill='#d8b9a2')
            for path in ST[ch]:
                pts=[(x+9+int(p[0])*4.9,y+7+int(p[1])*4.9) for p in path.split()]
                segments.append(pts)
        d.text((675+61*len(ans)+12,y+9),unit,font=font(34),fill=ink)
    d.text((560,527),subject+'练习    ·    第 '+str(8+i)+' 页',font=font(22),fill=teal)
    im.save(OUT/f'paper{i}.png');paths.append(segments)
(OUT/'strokes.json').write_text(json.dumps(paths),encoding='utf-8')
# Paint on a 320 x 240 cel. Every shot is staged in the same courtyard.
S=2; W=320;H=240; fps=10; frames=240
outline='#463b42'
def frame(n):
    t=n/fps; shot=n//60; u=(n%60)/59; im=Image.new('RGB',(W*S,H*S),'#f1d59e');d=ImageDraw.Draw(im)
    def pts(p):return [(round(a*S),round(b*S)) for a,b in p]
    def line(p,c=outline,w=2):d.line(pts(p),fill=c,width=int(w*S),joint='curve')
    def poly(p,c):d.polygon(pts(p),fill=c);line(p+[p[0]],outline,1.4)
    def oval(x,y,rx,ry,c,edge=outline,w=1.5):
        d.ellipse((round((x-rx)*S),round((y-ry)*S),round((x+rx)*S),round((y+ry)*S)),fill=c,outline=edge,width=max(1,round(w*S)))
    for y in range(0,171,2):
        k=y/171; d.rectangle((0,y*S,W*S,(y+2)*S), fill=(int(145+96*k),int(204+20*k),int(210-26*k)))
    for x,y,k in [(39,34,.78),(210,49,.60),(298,24,.69)]:
        x+=4*sin(t*.21+x)
        for dx,dy,sz in [(-15,2,11),(-4,-4,14),(10,-1,12),(20,3,8)]:oval(x+dx*k,y+dy*k,sz*k,sz*.65*k,'#f8ecd3',None)
    # Lane, tiled eaves, a round doorway, and loose strokes of grass.
    poly([(-12,129),(51,95),(78,111),(139,77),(184,110),(228,83),(337,136)],'#8ba99b')
    poly([(-8,139),(199,128),(323,137),(324,196),(-4,205)],'#e3c894')
    for x in range(-12,335,14):
        y=139-max(0,10-abs(x-180)*.055);poly([(x,y),(x+15,y-1),(x+11,y+5),(x-4,y+6)],'#638082')
    # Tile shadows, brick courses under the limewash and a glimpse of the red gate.
    for x in range(0,336,17):
        y=144-max(0,10-abs(x-180)*.055);line([(x,y),(x+10,y-1)],'#a08d73',.8)
    for x,y in [(79,154),(88,161),(103,155),(188,175),(199,168),(11,158),(134,164),(302,156)]:
        line([(x,y),(x+14,y-1),(x+14,y+4)],'#c8aa80',.8)
    oval(47,178,24,27,'#667f78','#b6996e',4)
    poly([(31,190),(32,168),(48,162),(48,191)],'#a46751')
    for ax in [35,45]:oval(ax,176,1.1,1.1,'#e3c089',None)
    for x,y in [(91,128),(100,128),(109,127),(144,125),(153,125),(162,124)]:
        line([(x,y),(x+3,y-5),(x+8,y-5)],'#647a72',1.)

    poly([(-10,189),(118,181),(239,185),(335,173),(335,247),(-10,247)],'#b2c281')
    poly([(-5,216),(92,194),(205,192),(322,202),(330,221),(167,207),(65,216),(-5,236)],'#e8cc93')
    # Tree where the paper swallow catches.
    poly([(237,188),(246,137),(242,93),(216,67),(221,64),(248,81),(258,48),(263,48),(256,101),(280,80),(284,82),(261,118),(255,188)],'#9d7557')
    for x,y,rx,ry in [(223,56,37,20),(258,42,42,26),(282,67,37,22),(208,74,30,17)]:
        oval(x,y+1.6*sin(t*1.4+x),rx,ry,'#7fa879','#657e66');oval(x-6,y-6,rx*.69,ry*.6,'#a4bd84',None)
    for x in range(6,317,19):
        y=218+9*sin(x);line([(x-3,y),(x,y+3),(x+2,y-2)],'#788e65',1)
    for x,y in [(17,220),(26,224),(77,234),(289,216),(279,230),(312,220),(115,212)]:
        line([(x,y+3),(x+1,y-1)],'#698b63',1.);oval(x+1,y-2,2,1.5,'#f3dba0',None)
    def kid(x,y,scale,phase,reach,coat,braids=False):
        def pt(a,b):return (x+a*scale,y+b*scale)
        def ln(p,c,w):line([pt(*a) for a in p],c,w*scale)
        def el(a,b,rx,ry,c,edge=outline):oval(*pt(a,b),rx*scale,ry*scale,c,edge)
        walk=sin(phase);bob=abs(walk)*2; skin='#f3c296'; blue='#415c69'
        for side in [-1,1]:
            leg=side*walk*6;ln([(side*5,-15),(side*6+leg*.4,-8),(side*6+leg,-2)],outline,5);ln([(side*5,-15),(side*6+leg*.4,-8),(side*6+leg,-2)],skin,3.5)
            ln([(side*6+leg,-4),(side*6+leg,-1)],'#efe3c6',4)
            el(side*6+leg+1,0,4.1,2.4,'#4a6777');ln([(side*6+leg-1,1),(side*6+leg+4,1)],'#e0d8be',1)
        for side in [-1,1]:
            ex=side*(12+reach*3);ey=-20-reach*(15 if side==1 else 4)+side*walk*3-bob
            ln([(side*5,-30-bob),(side*10,-25-bob),(ex,ey)],outline,5);ln([(side*5,-30-bob),(side*10,-25-bob),(ex,ey)],skin,3.5);el(ex,ey,2.4,2.6,skin)
        poly([pt(-7,-34-bob),pt(6,-35-bob),pt(10,-15-bob),pt(-10,-14-bob)],coat)
        poly([pt(-9,-17-bob),pt(9,-17-bob),pt(8,-11-bob),pt(2,-11-bob),pt(0,-14-bob),pt(-2,-11-bob),pt(-9,-11-bob)],blue)
        for side in [-1,1]:
            poly([pt(side*5,-32-bob),pt(side*8,-32-bob),pt(side*12,-27-bob),pt(side*8,-24-bob),pt(side*5,-27-bob)],coat)
        poly([pt(-6,-33-bob),pt(-2,-27-bob),pt(0,-30-bob),pt(3,-27-bob),pt(7,-33-bob)],'#f6e6c1')
        poly([pt(-3,-31-bob),pt(0,-28-bob),pt(5,-31-bob),pt(1,-27-bob),pt(3,-22-bob),pt(0,-24-bob),pt(-1,-28-bob)],'#b54d42')
        ln([(5,-24-bob),(8,-24-bob),(8,-21-bob),(6,-21-bob)],'#936454',.8)
        el(-.7,-45-bob,12.5,14,skin);el(-12,-44-bob,2,3,skin)
        if braids:
            for s in [-1,1]:el(s*12,-37-bob,3.4,6,'#403d42');el(s*13,-33-bob,2.7,2,'#c75d4b')
        poly([pt(-12,-46-bob),pt(-12,-53-bob),pt(-7,-59-bob),pt(2,-60-bob),pt(11,-56-bob),pt(12,-51-bob),pt(5,-53-bob),pt(3,-49-bob),pt(-1,-52-bob),pt(-7,-46-bob)],'#423d40')
        blink=int(t*10)%43 in [0,1]
        for sx in [-3,6]:el(sx,-46-bob,1.25,.45 if blink else 1.7,outline,None)
        for sx in [-3,6]:
            ln([(sx-2,-49-bob),(sx+1,-50-bob)],outline,.8)
        ln([(2,-44-bob),(4,-42-bob),(2,-42-bob)],'#b47758',.7)
        ln([(1,-39-bob),(4,-38-bob),(6,-40-bob)],'#9a5949',1.3)
        el(-7,-41-bob,2.2,1.2,'#df977e',None)
        return pt(15,-20-15*reach-bob)
    if shot==0: x=45+111*u;ky=69-18*sin(u*pi);kx=119+96*u;reach=.75;phase=18*u
    elif shot==1:x=157+10*u;kx=215+9*min(u*2,1);ky=67-3*sin(u*pi*4);reach=.9;phase=2*u
    elif shot==2:x=167;kx=224+10*u;ky=66-13*max(0,(u-.55)*2);reach=1;phase=0
    else:x=167-73*u;kx=234-74*u;ky=53-27*sin(u*pi*.8);reach=.7;phase=18*u
    if shot in [2,3]:
        friendx=75+120*min(u*2,1) if shot==2 else 195-65*u
        h2=kid(friendx,191,1.04,t*4 if shot==3 or u<.5 else 0.,1,'#ddaa4b',True)
        if shot==2:line([h2,(friendx+27,128),(kx-2,ky+4+(1-min(1,u*2))*55)],'#856d47',3)
    hand=kid(x,196,1.13,phase,reach,'#cb6151')
    line([hand,((hand[0]+kx)/2,(hand[1]+ky)/2+11), (kx,ky+3)],'#6b6358',1)
    flutter=sin(t*6)*3
    poly([(kx,ky-3),(kx-20,ky-12+flutter),(kx-12,ky+4),(kx-2,ky+6),(kx-6,ky+15),(kx+1,ky+10),(kx+6,ky+14),(kx+4,ky+5),(kx+15,ky+1),(kx+20,ky-13-flutter)],'#354f61')
    poly([(kx-11,ky-4),(kx,ky+1),(kx+11,ky-4),(kx+2,ky+7),(kx-2,ky+7)],'#e39b5a')
    line([(kx,ky+9),(kx+2+flutter,ky+18),(kx+flutter,ky+23)],'#b75245',1.4)
    if shot==0 and u<.47:
        d.text((15*S,11*S),'纸燕子',fill='#4f5143',font=font(19*S),stroke_width=2,stroke_fill='#eee4be')
    if shot in (1,2):
        # Cut in on the snag and then the rescue; keep both hands, the bamboo pole
        # and the paper swallow in frame. The final wide shot reveals the open sky.
        zoom=1.37 if shot==1 else 1.18
        cx=198+2*sin(pi*u) if shot==1 else 168+6*u
        cy=116 if shot==1 else 117
        dx=W/(2*zoom);dy=H/(2*zoom)
        im=im.crop(tuple(round(v*S) for v in (cx-dx,cy-dy,cx+dx,cy+dy)))
    return im.resize((256,192),Image.Resampling.LANCZOS)
for page in range(4):
    sheet=Image.new('RGB',(256*8,192*8))
    for j in range(60):sheet.paste(frame(60*page+j),((j%8)*256,(j//8)*192))
    sheet.save(OUT/f'cel{page}.webp',quality=92,method=4)
# Plucked strings and a wood flute; one original 24-second phrase, mono, source in the CRT.
rate=22050;sound=np.zeros(rate*24)
for j,n in enumerate([0,2,4,7,4,2,0,None,2,4,7,9,7,4,2,None,4,7,9,12,9,7,4,None,7,4,2,0,2,4,0,None]):
    if n is None:continue
    f=293.665*2**(n/12);x=np.arange(int(rate*.66))/rate;at=int(j*.75*rate)
    env=(1-np.exp(-x*36))*np.exp(-x*5)*np.minimum(1,(.66-x)*12)
    sound[at:at+len(x)]+=env*(np.sin(2*pi*f*x+.055*np.sin(2*pi*5*x))+.21*np.sin(4*pi*f*x))*.18
    y=np.arange(int(rate*.45))/rate;sound[at:at+len(y)]+=.08*np.exp(-y*12)*np.sin(2*pi*f*.5*y)
with wave.open(str(OUT/'paper_swallow.wav'),'wb') as f:
    f.setparams((1,2,rate,0,'NONE',''));f.writeframes((sound*32767).astype('<i2').tobytes())
print('Three homework spreads; 240 cels in four shots; 24 s mono score.')

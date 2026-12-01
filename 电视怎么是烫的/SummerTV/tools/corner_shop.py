"""Neighbourhood counter at the far end of the existing shared landing, in metres."""
from io import BytesIO
from pathlib import Path
import os
from PIL import Image,ImageDraw,ImageFont
def fit_shop(models,imgs,solid,marker,node):
    m=models['corner_shop']
    def box(p,d,c,mat='timber'):m.box(p,d,c,mat)
    def round_form(p,rings,c,mat,n=24):m.lathe(p,[(y,r,r) for y,r in rings],c,mat,n)
    def sign(key,size,bg,fg,lines):
        im=Image.new('RGB',size,bg);dr=ImageDraw.Draw(im);w,h=size
        dr.rectangle((4,4,w-5,h-5),outline=fg,width=3);dr.rectangle((11,11,w-12,h-12),outline=fg,width=1)
        for text,y,sz,font in lines:
            ft=ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/font),sz)
            dr.text((w/2,y),text,font=ft,fill=fg,anchor='mm')
        blob=BytesIO();im.save(blob,format='PNG');imgs[key]=blob.getvalue()
    sign('laneSign',(696,112),'#efe2af','#85372c',[('槐 荫 里　便 民 部',54,65,'simkai.ttf')])
    sign('icePrice',(496,270),'#2f4e43','#f9ead0',[('今 日 冷 饮',46,42,'simkai.ttf'),('盐水冰棍　五角一支',122,43,'simkai.ttf'),('零钱放入搪瓷缸',204,32,'simkai.ttf')])
    m.node='KioskFrame'
    box((-4.99,1.48,4.1),(.09,2.36,3.0),'2e5950')
    for z in [2.59,5.61]:box((-4.79,1.37,z),(.46,2.46,.075),'795333')
    for z in [3.92,4.68]:box((-4.93,1.47,z),(.16,1.17,.045),'98774a')
    for y in [.95,1.35,1.74,2.1]:box((-4.82,y,4.10),(.36,.043,2.96),'9d764b')
    box((-4.81,2.40,4.10),(.35,.45,3.14),'773b2b')
    m.decal((-4.63,2.40,4.1),(0,0,-3.04),(0,.42,0),'laneSign')
    m.node='KioskShelfGoods'
    for j in range(10):
        z=2.84+j*.27
        for k in range(2):
            col=['b85b39','bd911e','386052','98563b','975a48'][(j+k)%5]
            round_form((-4.73,[.975,1.375][k],z),[(0,.051),(.12,.054),(.17,.029),(.22,.020),(.235,.023)],col,'enamel',12)
            round_form((-4.73,[1.12,1.52][k],z),[(0,.052),(.027,.049)],'e4ca8c','paper',12)
    for j in range(10):
        z=2.87+j*.265
        box((-4.74,1.86,z),(.12,.16,.18),['cc9a4e','905944','587569'][j%3],'paper')
    m.node='KioskCounter'
    box((-4.62,.40,4.12),(.70,.80,3.03),'748d7c','enamel')
    box((-4.60,.82,4.12),(.76,.055,3.07),'dfd9ba','enamel')
    for z in [2.73,4.12,5.49]:box((-4.257,.43,z),(.025,.65,.035),'d4c4a1','iron')
    m.decal((-4.242,.45,4.10),(0,0,-.93),(0,.51,0),'icePrice')
    round_form((-4.47,.848,3.69),[(0,.098),(.12,.094),(.13,.101)],'e7dcc3','enamel')
    round_form((-4.47,.975,3.69),[(0,.101),(.006,.101)],'324f56','enamel')
    box((-4.44,.859,4.10),(.37,.022,.59),'acc5bc','enamel')
    # Wrapped popsicles rest flat; separate meshes disappear on purchase.
    for j in range(3):
        m.node='KioskBar'+str(j);z=3.97+j*.13
        box((-4.41,.888,z),(.21,.032,.075),'e2c887','paper')
        box((-4.40,.906,z),(.035,.003,.073),'ba5443','paper')
        box((-4.278,.884,z),(.059,.008,.021),'bb8a4b')
    m.node='KioskShutter'
    for j in range(14):box((-4.51,.96+.081*j,4.1),(.046,.080,2.93),'74847d' if j%2 else '89918a','iron')
    sign('closedBoard',(260,91),'#dabe88','#793a30',[('今 日 店 休',44,40,'simkai.ttf')])
    m.decal((-4.482,1.57,4.10),(0,0,-.53),(0,.19,0),'closedBoard')
    m.node='ChangeDish'
    round_form((4.13,.760,-1.71),[(0,.083),(.010,.097),(.018,.101)],'ded7b6','enamel',24)
    for j,(x,z) in enumerate([(-.045,0),(.016,-.025),(.041,.027)]):
        m.node='ChangeCoin'+str(j);round_form((4.13+x,.779,-1.71+z),[(0,.0185),(.003,.0185)],'c5a04d','iron',16)
    solid('KioskCounter',(-4.60,.425,4.12),(.76,.85,3.07))
    marker('ChangeTarget',4.15,-1.67,.79);marker('ChangeStep',4.43,-1.33)
    marker('ShopTarget',-4.33,4.10,.91);marker('ShopStep',-3.91,4.10)
    node('KioskLamp','OmniLight3D','position = Vector3(-3.97, 2.28, 4.10)\\nlight_color = Color(1,0.84,0.59,1)\\nlight_energy = 0.65\\nomni_range = 3.1')

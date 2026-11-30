"""Three household desks. The book and chair use the original writing animation's local space."""
from io import BytesIO
from pathlib import Path
import os
import numpy as np
from art_geometry import rot
from PIL import Image,ImageDraw,ImageFont

def desktop(name,accent):
    im=Image.new('RGB',(512,384),'#397e7c');d=ImageDraw.Draw(im)
    font=lambda n:ImageFont.truetype(str(Path(os.environ['WINDIR'])/'Fonts'/'msyh.ttc'),n)
    for j,label in enumerate(['我的电脑','我的文档','回收站']):
        y=14+70*j
        if j==0:
            d.rectangle((19,y,54,y+26),fill='#dddac8',outline='#39444a',width=2)
            d.rectangle((24,y+4,49,y+20),fill='#537da2');d.rectangle((24,y+26,50,y+30),fill='#bbbeb5')
        elif j==1:
            d.rectangle((19,y+5,37,y+12),fill='#e1b456');d.rectangle((18,y+11,54,y+32),fill='#e8c577',outline='#846a43')
        else:
            d.polygon([(22,y+4),(50,y+4),(46,y+31),(26,y+31)],fill='#bed2c8',outline='#475d56')
        d.text((6,y+33),label,font=font(15),fill='white')
    d.rectangle((125,87,448,252),fill='#c9c9bd',outline='#2e4249',width=3)
    d.rectangle((130,92,442,119),fill=accent)
    d.text((140,94),'记事本',font=font(16),fill='white');d.rectangle((418,96,436,114),fill='#c9c9bd');d.text((421,92),'×',font=font(16),fill='#263137')
    d.rectangle((134,127,438,242),fill='#fffef3',outline='#8a9287')
    d.text((148,143),name+'的暑假计划',font=font(22),fill='#334744')
    d.text((149,188),'先写完作业，再去玩！',font=font(16),fill='#52615c')
    d.rectangle((0,353,511,383),fill='#c6c8bb');d.rectangle((4,357,74,380),outline='#737971',width=2)
    d.text((24,357),'开始',font=font(16),fill='#263733');d.text((450,358),'14:30',font=font(14),fill='#344541')
    out=BytesIO();im.save(out,'PNG');return out.getvalue()

def write_stations(models,solid,marker,node,imgs,pages):
    art=models['stations']
    import build_flat as kit
    # Name slips on the corridor side, mounted on plaster next to (not on) each opening.
    for j,(x,z,sign,title) in enumerate([(9.55,3.67,1,'姐姐的小屋'),(12.80,3.67,1,'大宝的小屋'),(10.18,5.43,-1,'小宝的小屋')]):
        art.node='RoomPlaque'+str(j)
        art.box((x,1.43,z+sign*.009),(.36,.135,.018),'b18e65')
        art.box((x,1.43,z+sign*.019),(.33,.11,.004),'e9dec6','paper')
        node('RoomName'+str(j),'Label3D',f'''position = {kit.v((x,1.43,z+sign*.022))}
rotation = Vector3(0,{0 if sign>0 else 3.14159265},0)
font = {kit.font}
text = "{title}"
font_size = 40
pixel_size = 0.00135
outline_size = 0
modulate = Color(0.27,0.23,0.17,1)''')
    for i,((x,z),name,wood,accent) in enumerate(zip(pages,['姐姐','大宝','小宝'],['ba815b','ac704e','be8862'],['#345d82','#546449','#895b45'])):
        def part(key):art.node=key+str(i)
        def b(dx,y,dz,w,h,d,c,mat='beech',radius=None):
            art.box((x+dx,y,z+dz),(w,h,d),c,mat,radius)
        def obstacle(key,dx,y,dz,w,h,d):
            solid(key+str(i),(x+dx,y,z+dz),(w,h,d))
        part('StudyDesk')
        b(.29,.677,-.06,1.57,.046,.79,wood);obstacle('StudyTop',.29,.677,-.06,1.57,.046,.79)
        for j,dx in enumerate([-.46,1.04]):
            b(dx,.327,-.07,.054,.654,.70,wood);obstacle('StudyEnd'+str(j),dx,.327,-.07,.054,.654,.70)
        b(.29,.49,-.405,1.48,.26,.034,wood)
        b(-.055,.60,-.06,.68,.093,.58,wood);b(-.055,.615,.236,.12,.014,.022,'a29b83','iron')
        part('Tower');b(.84,.22,-.095,.198,.44,.40,'cccab6','enamel',.012)
        obstacle('PCTower',.84,.22,-.095,.198,.44,.40)
        for yy in [.34,.285]:b(.84,yy,.109,.158,.035,.011,'acae9e','enamel')
        b(.84,.185,.110,.036,.022,.01,'788f84','enamel')
        for k in range(6):b(.84,.053+k*.012,.109,.13,.004,.009,'81877b','iron')
        part('StudyCRT')
        # Deep shell, swivel foot, bezel, phosphor glass and the physical monitor switch.
        b(.54,.723,-.20,.28,.046,.22,'bbbba9','enamel')
        b(.54,.764,-.19,.13,.047,.13,'a7ad9f','enamel')
        b(.54,.952,-.243,.335,.309,.295,'bdbfae','enamel',.037)
        b(.54,.968,-.092,.405,.337,.115,'d7d2bb','enamel',.022)
        b(.54,.982,-.031,.341,.254,.016,'68716a','enamel',.014)
        b(.54,.982,-.021,.316,.234,.014,'384945','glass',.012)
        b(.681,.828,-.029,.037,.015,.014,'879183','enamel');b(.648,.827,-.028,.009,.006,.011,'9fb08e','enamel')
        for k in range(7):b(.708,1.012,-.18-k*.021,.005,.093,.007,'8d9488','enamel')
        part('PCDesktop');key='pcdesktop'+str(i);imgs[key]=desktop(name,accent)
        art.decal((x+.54,.982,z-.013),( .303,0,0),(0,.222,0),key)
        # A real swivel stand: turn the monitor toward the shared writing/typing chair.
        pivot=np.array((x+.54,0,z-.19));turn=rot(y=-.57)
        for key in ['StudyCRT','PCDesktop']:
            for parts in art.groups[key+str(i)].values():
                for verts,norm,_,_ in parts:
                    verts[:]=(verts-pivot)@turn.T+pivot;norm[:]=norm@turn.T
        for key,dx,y,dz in [('PCSwitch',.68,.830,-.018),('ScreenCenter',.54,.982,-.013)]:
            pt=turn@(np.array([x+dx,y,z+dz])-pivot)+pivot;marker(key+str(i),pt[0],pt[2],pt[1])
        part('StudyKeyboard');b(.24,.715,.252,.404,.030,.145,'c8c5b0','enamel')
        for row in range(4):
            for col in range(13):
                if row==3 and 3<=col<=7:continue
                b(.063+col*.029,.734,.204+row*.027,.023,.011,.020,'dfdcca','enamel',.002)
        b(.203,.734,.285,.136,.011,.021,'dfdcca','enamel',.002)
        b(.855,.703,.183,.178,.006,.191,['78968b','8594a5','b19080'][i],'cloth')
        art.ball((x+.85,.727,z+.18),(.062,.045,.095),'d1d0bd')
        art.line([(x+.85,.722,z+.14),(x+.852,.707,z+.031),(x+.88,.708,z-.09),(x+.77,.708,z-.33)],.0035,'93998a')
        part('PencilCase')
        b(-.330,.721,-.20,.093,.042,.214,['97736d','698a91','b19351'][i],'enamel',.009)
        for k in range(2):
            dx=-.35+k*.019;art.rod((x+dx,.706,z+.08),(x+dx+.014,.706,z+.225),.004,'bd7851')

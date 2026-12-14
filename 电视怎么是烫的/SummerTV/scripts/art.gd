extends Node2D

const INK=Color("#263d39")
const DARK=Color("#254d48")
const MINT=Color("#b9d1ad")
const PAPER=Color("#f6edda")
const MILK=Color("#fff8e7")
const ROSE=Color("#c4634b")
const GOLD=Color("#edbd65")
const WOOD=Color("#c78e62")
const EDGE=Color("#785d47")
const KCOL=[Color("#c66355"),Color("#46818a"),Color("#ddb052")]
var font=SystemFont.new()
var bold=SystemFont.new()

func init_art():
	font.font_names=PackedStringArray(["Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC","PingFang SC","sans-serif"])
	bold.font_names=font.font_names
	bold.font_weight=700
	if OS.has_feature("web"):
		font.fallbacks=[preload("res://three/print/SummerHouseSC.otf"),preload("res://three/print/PhoneSC.ttf")];bold.fallbacks=font.fallbacks

func box(x,y,w,h,c):
	draw_rect(Rect2(x,y,w,h),c)

func frame(x,y,w,h,c,edge=INK,sw=2):
	box(x,y,w,h,c)
	draw_rect(Rect2(x,y,w,h),edge,false,sw)

func line(x,y,xx,yy,c=INK,sw=2):
	draw_line(Vector2(x,y),Vector2(xx,yy),c,sw,true)

func circ(x,y,r,c):
	draw_circle(Vector2(x,y),r,c,true,-1,true)

func txt(x,y,s,fs=16,col=INK,is_bold=false):
	draw_string(bold if is_bold else font,Vector2(x,y),str(s),HORIZONTAL_ALIGNMENT_LEFT,-1,fs,col)

func poly(points,col):
	draw_colored_polygon(PackedVector2Array(points),col)

func tag(x,y,s,bg=DARK,fg=MILK):
	var width=font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,14).x+20
	box(x,y,width,23,bg)
	txt(x+10,y+17,s,14,fg,true)

func chara(pos,kind,act,cream,selected,now):
	var x=pos.x
	var y=pos.y
	if x<0: return
	var mom=kind==3
	var dad=kind==4
	var adult=mom or dad
	var bob=sin(now*(10 if act=="walk" else 2)+x)* (2.4 if act=="walk" else 0.8)
	var h=11 if adult else 0
	var skin=Color("#f0be90")
	var hair=Color("#463c34")
	var coat=Color("#45746b") if adult else KCOL[kind]
	draw_set_transform(Vector2(x,y),0,Vector2(1,0.32))
	circ(0,0,18,Color("#a78e6a"))
	if selected: draw_arc(Vector2.ZERO,22,0,TAU,32,Color("#fff6c0"),4,true)
	draw_set_transform(Vector2.ZERO,0,Vector2.ONE)
	var step=sin(now*11)*3 if act=="walk" else 0.0
	line(x-7,y-12,x-8-step,y-1,INK,5)
	line(x+6,y-12,x+7+step,y-1,INK,5)
	y+=bob
	frame(x-12,y-34-h,24,23+h,coat,INK,1.4)
	if adult:
		box(x-6,y-26-h,15,23,Color("#f0d5a0"))
		line(x-4,y-18-h,x+7,y-18-h,EDGE,1)
	else: box(x-12,y-20,24,4,PAPER)
	var cy=y-44-h
	if mom: circ(x+11,cy-14,7,hair)
	if kind==0:
		circ(x-14,cy+2,6,hair)
		circ(x+14,cy+2,6,hair)
	circ(x,cy,15,hair)
	circ(x,cy+2,13,skin)
	poly([Vector2(x-13,cy-1),Vector2(x-12,cy-10),Vector2(x,cy-15),Vector2(x+12,cy-9),Vector2(x+13,cy-2),Vector2(x+3,cy-6),Vector2(x-3,cy-2)],hair)
	if kind==2: line(x-11,cy-8,x+11,cy-8,GOLD,4)
	circ(x-5,cy+2,1.6,INK)
	circ(x+5,cy+2,1.6,INK)
	line(x-2,cy+8,x+3,cy+8,EDGE,1)
	if cream: circ(x+5,cy+7,4,MILK)
	if act=="game":
		frame(x-9,y-22,18,8,INK)
		circ(x+5,y-19,1.6,ROSE)
	elif act=="ice":
		line(x+16,y-25,x+16,y-18,EDGE,3)
		frame(x+11,y-39,10,16,Color("#b8cf89"),EDGE,1)
	elif act=="desk":
		frame(x-12,y-25,24,11,MILK,EDGE,1)
		line(x,y-25,x,y-14,EDGE,1)
		
func house(state,role,now,menu=false):
	# Four connected spaces, illustrated at a fixed logical resolution.
	frame(35,151,877,405,Color("#cfad80"),INK,3)
	box(39,155,284,128,Color("#bbd1bc"))
	for x in range(40,324,28): line(x,155,x,282,Color("#97b7a6"),1)
	for y in range(157,283,24): line(39,y,324,y,Color("#97b7a6"),1)
	box(325,155,582,129,Color("#ead0a0"))
	for x in range(334,905,18): line(x,156,x,279,Color("#dfc294"),1)
	box(39,282,868,270,Color("#ddbb8f"))
	for yy in range(290,553,27):
		line(39,yy,907,yy,Color("#c99f73"),1)
		for xx in range(45+(yy%2)*48,908,97): line(xx,yy,xx,yy+26,Color("#c99f73"),1)
	box(39,276,868,7,WOOD)
	# Kitchen window and checked cafe curtain.
	frame(132,180,98,63,Color("#a6c6bd"),EDGE,4)
	circ(202,197,10,Color("#ffe0a1"))
	poly([Vector2(135,237),Vector2(163,213),Vector2(185,229),Vector2(207,210),Vector2(228,233),Vector2(228,239)],Color("#6f9982"))
	line(181,181,181,240,MILK,4)
	line(134,209,229,209,MILK,3)
	box(126,175,111,8,MILK)
	# Fridge, scuffed cabinets and frying pan.
	frame(65,217,55,92,Color("#d6e0c8"),INK,2)
	line(66,249,119,249,EDGE,2)
	line(110,256,110,272,EDGE,3)
	frame(76,229,15,12,Color("#f4ce84"),EDGE,1)
	circ(84,228,2,ROSE)
	frame(148,257,144,45,Color("#82a89a"),INK,2)
	frame(143,252,155,9,Color("#f5dab3"),EDGE,2)
	for xx in [156,201,246]:
		frame(xx,267,35,28,Color("#9db9a4"),EDGE,1)
		line(xx+12,271,xx+21,271,EDGE,2)
	circ(248,251,15,INK)
	line(256,249,275,240,INK,4)
	circ(246,249,9,MILK)
	circ(247,247,4,GOLD)
	if state.get("phase","cook")=="cook":
		for i in 3:
			var off=fmod(now*14+i*8,22)
			line(238+i*7,233-off,241+i*7,228-off,Color(1,1,0.9,0.68),2)
	# Walls have a doorway between the stove and the living room.
	box(318,154,10,166,EDGE)
	box(319,318,11,6,WOOD)
	# CRT on its cabinet, with twin dials, rabbit ears and lace.
	frame(374,253,124,38,WOOD,EDGE,2)
	frame(384,261,44,15,Color("#b57e57"),EDGE,1)
	frame(434,261,54,15,Color("#b57e57"),EDGE,1)
	line(402,268,411,268,PAPER,2)
	line(456,268,465,268,PAPER,2)
	line(408,205,389,182,INK,2)
	line(411,203,433,176,INK,2)
	frame(379,201,111,55,Color("#825c48"),INK,3)
	frame(387,207,73,42,Color("#7b9e86"),INK,2)
	var lit=menu or state.get("kids",[]).any(func(k): return k.act=="tv")
	if lit:
		box(389,209,69,37,Color("#aad5b6"))
		circ(410+sin(now*2)*9,224,8,GOLD)
		poly([Vector2(391,244),Vector2(416,226),Vector2(434,242),Vector2(445,231),Vector2(458,245)],Color("#548778"))
		for ys in range(211,246,5): line(389,ys,457,ys,Color(0.3,0.4,0.3,0.18),1)
	for yy in [216,233]: circ(475,yy,5,GOLD)
	box(375,199,119,4,MILK)
	# The living room rug, sofa, original cartridge console and two controllers.
	frame(353,384,335,119,Color("#c88f6a"),EDGE,2)
	frame(362,391,317,105,Color("#dbc79a"),PAPER,2)
	for xx in range(371,676,24):
		line(xx,399,xx+7,406,Color("#be986f"),2)
		line(xx+7,406,xx+14,399,Color("#be986f"),2)
	frame(390,302,129,49,Color("#67988a"),INK,2)
	frame(385,322,138,31,Color("#8cb29b"),INK,2)
	frame(385,316,12,32,MINT,EDGE,2)
	frame(512,316,12,32,MINT,EDGE,2)
	line(452,325,452,349,EDGE,2)
	box(398,353,8,6,EDGE)
	box(503,353,8,6,EDGE)
	frame(557,337,106,39,WOOD,EDGE,2)
	frame(572,333,53,18,Color("#e6d8b9"),INK,2)
	box(582,327,20,9,ROSE)
	for xx in [575,637]:
		line(601,349,xx,368,INK,1)
		frame(xx-8,365,18,8,INK)
		circ(xx+4,368,2,ROSE)
	# Calendar, clock and study nook.
	frame(572,182,42,47,MILK,EDGE)
	box(573,183,40,11,ROSE)
	txt(577,217,"23",21,ROSE,true)
	circ(678,206,20,EDGE)
	circ(678,206,17,PAPER)
	line(678,206,672,196,INK,2)
	line(678,206,686,208,INK,2)
	box(711,155,8,154,EDGE)
	frame(751,197,129,43,WOOD,EDGE,2)
	for j in 12:
		var hh=17+j*7%15
		box(759+j*9,236-hh,6,hh,[MINT,ROSE,GOLD,DARK][j%4])
	frame(740,296,147,19,WOOD,EDGE,2)
	for xx in [746,873]: box(xx,315,7,28,EDGE)
	frame(785,289,37,8,MILK,EDGE,1)
	line(802,289,802,297,EDGE,1)
	# Balcony: terrazzo, laundry, railings and potted leaves.
	box(39,431,284,121,Color("#aebead"))
	for xx in range(51,320,32):
		for yy in range(443,550,24): circ(xx+yy%7,yy,1.7,Color("#899e8e"))
	line(40,431,322,431,EDGE,4)
	line(58,458,289,444,EDGE,1)
	for j in 3:
		var xx=72+j*20
		box(xx,454-j,15,18-j*2,[PAPER,MINT,GOLD][j])
	frame(270,489,23,24,WOOD,EDGE,1)
	for j in 5: circ(273+j*4,482-absf(sin(j))*9,8,Color("#63886b"))
	line(40,536,320,536,EDGE,3)
	for xx in range(46,320,22): line(xx,537,xx,551,EDGE,2)
	tag(48,161,"01  厨房")
	tag(340,161,"02  客厅")
	tag(726,161,"03  书桌")
	tag(48,434,"04  阳台")
	var actors=[]
	for i in state.get("kids",[]).size():
		var k=state.kids[i]
		if k.pos.x>0: actors.append([k.pos,i,k.act,k.cream,role==i])
	actors.append([state.get("parent",Vector2(228,308)),4 if state.get("name","妈妈")=="爸爸" else 3,"adult",false,role==-1])
	actors.sort_custom(func(a,b): return a[0].y<b[0].y)
	for a in actors:
		chara(a[0],a[1],a[2],a[3],a[4] and not menu,now)
		var label=["姐姐","大宝","小宝","妈妈","爸爸"][a[1]]
		if a[4] and not menu: label+=" · 你"
		txt(a[0].x-16,a[0].y+18,label,13,INK,true)
	if not menu and role>=0 and state.kids[role].act=="game":
		bridge_screen(state,now)
	if not menu and role==-1:
		tag(349,520,"家长视野 · 只显示同屋孩子和阳台罚站者",Color("#eee1c5"),EDGE)

func bridge_screen(s,now):
	var pair=[]
	for i in 3:
		if s.kids[i].act=="game": pair.append(i)
	var lifted=pair.size()==2 and s.kids[pair[0]].pulse>0
	var gas=pair.size()==2 and s.kids[pair[1]].pulse>0
	frame(368,467,321,73,DARK,INK,2)
	txt(378,486,"插卡频道   /   小车过河",14,PAPER,true)
	txt(567,486,"等待搭档" if pair.size()<2 else ("桥已放平" if lifted else "桥抬起来了"),13,GOLD,true)
	box(378,495,302,35,Color("#9bc8ba"))
	box(378,515,69,15,WOOD)
	box(612,515,68,15,WOOD)
	for xx in range(451,607,17):
		var dx=fmod(now*10,7)
		line(xx+dx,526,xx+6+dx,526,MILK,1)
	var by=515 if lifted else 499
	line(445,514,526,by,EDGE,4)
	line(526,by,613,514,EDGE,4)
	var cx=400+259*clampf(s.bridge/10.0,0,1)
	var cy=507+(sin(now*22) if gas and lifted else 0.0)
	box(cx,cy-5,19,8,ROSE)
	box(cx+3,cy-10,10,6,GOLD)
	circ(cx+4,cy+4,3,INK)
	circ(cx+15,cy+4,3,INK)
	line(656,515,656,494,INK,1)
	box(657,494,10,5,ROSE)

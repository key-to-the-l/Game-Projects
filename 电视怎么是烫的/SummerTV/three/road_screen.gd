extends RefCounted
# A 128x96 framebuffer on the glass of the actual CRT. No world-space overlay.
const Racer=preload("res://three/road_game.gd")
const W=128
const H=96
const GLYPHS={"0":"75557","1":"26227","2":"71747","3":"71717","4":"55711","5":"74717","6":"74757","7":"71111","8":"75757","9":"75717","A":"25755","C":"34443","D":"65556","E":"74647","G":"34553","H":"55755","I":"72227","L":"44447","O":"75557","P":"65644","R":"65655","S":"34716","T":"72222","Y":"55222","!":"22202"," ":"00000"}
var mat:StandardMaterial3D
var desktop:Texture2D
var canvas:Image
var sky:Image
var texture:ImageTexture
var last=-2
func box(x,y,w,h,c):
	var r=Rect2i(int(x),int(y),maxi(1,int(w)),maxi(1,int(h))).intersection(Rect2i(0,0,W,H))
	if r.has_area():canvas.fill_rect(r,Color(c))
func letters(s,x,y,c,scale=1):
	for ch in s:
		var rows=GLYPHS.get(ch,"00000")
		for j in 5:
			for k in 3:
				if int(rows[j])&(4>>k):box(x+k*scale,y+j*scale,scale,scale,c)
		x+=4*scale
func _init(material):
	mat=material;desktop=mat.albedo_texture
	canvas=Image.create_empty(W,H,false,Image.FORMAT_RGB8);canvas.fill(Color("#66bacc"))
	box(0,17,W,8,"85cbd2");box(0,25,W,12,"b6dbcf")
	box(88,5,9,13,"ffdb86");box(85,8,15,7,"ffdb86")
	for xx in W:
		var peak=absf(sin(xx*.054)*10.+sin(xx*.113)*4.)
		box(xx,36-peak,1,peak+2,"659a9a")
		var hill=absf(sin(xx*.084+.6)*6.)
		box(xx,39-hill,1,hill+2,"487f76")
	box(0,39,W,57,"658f57")
	for y in range(39,H):
		var w=int(5.+(y-39)*1.31)
		box(64-w,y,2*w,1,"52616a")
	sky=canvas.duplicate();texture=ImageTexture.create_from_image(canvas)
func car(x,y,s,body,tail):
	box(x-6*s,y-2*s,3*s,3*s,"263541");box(x+3*s,y-2*s,3*s,3*s,"263541")
	box(x-5*s,y-5*s,10*s,4*s,body);box(x-3*s,y-8*s,6*s,4*s,body)
	box(x-2*s,y-7*s,4*s,2*s,"a0d9de");box(x-4*s,y-3*s,2*s,s,tail);box(x+2*s,y-3*s,2*s,s,tail)
func show_frame(code):
	if code==last:return
	last=code
	if code<0:mat.albedo_texture=desktop;return
	canvas.blit_rect(sky,Rect2i(0,0,W,H),Vector2i.ZERO)
	var phase=code&3;var lane=((code>>2)&127)/48.-1.;var t=((code>>9)&127)/72.;var score=code>>16
	for y in range(39,H):
		var u=(y-39)/57.;var w=5.+(y-39)*1.31
		var band=floori(2.7/(u+.15)-t*2.)
		if band%2==0:
			for side in [-1,1]:
				box(64+side*w,y,1.+2*u,1,"e1d6a6")
				box(64+side*w/3.,y,1.+u,1,"c4ceb9")
	for j in 3:
		if Racer.traffic(score)&(1<<j):
			var y=41.+t*t*48.;var width=4.+(y-39)*.88
			car(64+(j-1)*width,y,clampf(.36+t*1.35,.36,1.65),"e3ac52" if j!=1 else "8d99cf","ec6c50")
	car(64.+lane*43.,88,1.65,"d95b47","ffe1a2")
	box(1,1,44,9,"263e4c");letters("PASS "+str(score),3,3,"ffe4a1")
	if phase!=1:
		box(15,29,98,27,"283d50");box(16,30,96,1,"a9c69a")
		var title="ROAD 99" if phase==0 else "CRASH!"
		letters(title,64-title.length()*4,33,"ffd46c",2)
		letters("SPACE",54,47,"cce3cb")
	texture.update(canvas);mat.albedo_texture=texture
	mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_NEAREST

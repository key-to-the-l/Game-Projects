extends "res://three/cast.gd"
# All targets are in apartment metres. The local player sees the very same hands
# and props as observers; only their own face and torso are hidden.
const BITE=[1.40,2.40,3.40]
var map
var room
var pull
var shelf_food=[]
var ink=[]
var books=[]
var linens=[]
var rigs=[]
var room_pens=[]
var leaves=[]
var stove
var shop_dish;var shop_shutter;var shop_coins=[];var shop_bars=[]
var loose_remote
func remote_mesh(n):
	shape(n,"box",Vector3.ZERO,Vector3(.061,.029,.159),"484b45").name="RemoteShell"
	shape(n,"ball",Vector3(-.014,.016,-.052),Vector3(.014,.007,.014),"ad5546").name="RemotePower"
	for j in 8:
		shape(n,"box",Vector3((j%2-.5)*.023,.016,-.023+int(j/2)*.019),Vector3(.013,.005,.010),"c6bda5").name="RemoteKey"+str(j)
static func sofa_weight(k,t):
	match k.get("posture",""):
		"sat":return 1.
		"down":return smoothstep(0.,.78,t-k.seat_time)
		"up":return 1.-smoothstep(0.,.64,t-k.seat_time)
	return 0.
func setup(room_node,layout):
	room=room_node
	map=layout
	domestic=layout.home00
	build()
	if map.home00:
		var kiosk=room.get_node_or_null("Decor_corner_shop")
		if kiosk:
			shop_dish=kiosk.find_child("ChangeDish",true,false);shop_shutter=kiosk.find_child("KioskShutter",true,false)
			for j in 3:shop_coins.append(kiosk.find_child("ChangeCoin"+str(j),true,false));shop_bars.append(kiosk.find_child("KioskBar"+str(j),true,false))
			shop_stock(false,0,0)
		loose_remote=pivot(room,map.remote_rest);remote_mesh(loose_remote)
	for i in 4:
		var m=members[i]
		var rig=pivot(m.node,Vector3.ZERO)
		rig.top_level=true
		rig.global_transform=Transform3D.IDENTITY
		var arms=[]
		for j in 2:
			var upper=outfit(rig,i,"Sleeve")
			var fore=outfit(rig,i,"Fore")
			var palm=outfit(rig,i,"HandL" if j==0 else "HandR")
			var thumb=outfit(palm,i,"ThumbL" if j==0 else "ThumbR")
			arms.append([upper,fore,palm,thumb])
		var things={}
		for k in ["ice","pad","book","pen","tissue","remote","spatula","egg","shell","coin"]:
			var n=prop(rig,k,Vector3.ZERO)
			things[k]=n
			if k=="coin":shape(n,"ball",Vector3.ZERO,Vector3(.037,.005,.037),"c5a04d")
			if k=="pen": pencil(n)
			if k=="tissue": shape(n,"box",Vector3.ZERO,Vector3(.075,.054,.009),"f6f0dc")
			if k=="remote":remote_mesh(n)
			if k=="spatula": spatula_mesh(n)
			if k=="egg": shape(n,"ball",Vector3.ZERO,Vector3(.043,.056,.043),"e9c9a2")
			if k=="shell":
				for h in 2: shape(n,"ball",Vector3((h-.5)*.02,0,0),Vector3(.036,.030,.038),"e9c9a2")
			n.visible=false
		rigs.append({"arms":arms,"items":things,"root":rig,"tip":Vector3.ZERO,"mouth":Vector3.ZERO,"sh":[Vector3.ZERO,Vector3.ZERO],"slim":1.,"attn":1.,"wrote":0.})
	for i in 3:
		var linen=preload("res://three/bed_linen.gd").new();linen.setup(room,i,self);linens.append(linen)
		var book=preload("res://three/workbook.gd").new()
		book.install(room,map.pages[i],i,map.desks[i]);books.append(book);ink.append(book.marks)
		var leaf=pivot(room,map.pages[i]+Vector3(0,.005,0))
		shape(leaf,"box",Vector3(.131,0,0),Vector3(.262,.001,.286),"f6e9ca")
		leaf.basis=map.desks[i];leaf.hide()
		leaves.append(leaf)
		var pen=pivot(room,map.pages[i]+map.desks[i]*Vector3(.16,.006,.06))
		pencil(pen)
		pen.basis=map.desks[i]*Basis(Vector3.BACK,PI*.49)
		room_pens.append(pen)
	var shell=room.get_node("Fridge")
	var s=shell.mesh.size
	var c=shell.position
	shell.hide() # Keep its authoritative solid; replace the opaque box with a cabinet interior.
	for sign_x in [-1,1]:
		shape(room,"box",c+Vector3(sign_x*(s.x/2-.014),0,-.013),Vector3(.028,s.y,s.z-.026),"accaba")
	shape(room,"box",c+Vector3(0,0,-s.z/2+.0175),Vector3(s.x-.056,s.y,.035),"b9ccc3")
	for h in [.045,.56,1.03,1.535]:
		shape(room,"box",Vector3(c.x,h,c.z+.0045),Vector3(s.x-.056,.026,s.z-.061),"d8e5cf")
	for j in 3:
		var food=prop(room,"ice",Vector3(c.x+(.18 if domestic else .14)+(j-1)*.079,.5905,c.z+.192))
		food.rotation.x=PI*.5
		shelf_food.append(food)
	pull=room.get_node("FridgePull1") if room.has_node("FridgePull1") else room.find_child("FridgePull1",true,false)
func spatula_mesh(n):
	# Wooden handle, steel neck, and a blade angled so it lies flat when the handle is raised.
	dressed_prop(shape(n,"box",Vector3(0,0,-.045),Vector3(.024,.018,.17),"955e40"),"ToolGrip").name="SpatulaGrip"
	shape(n,"box",Vector3(0,-.003,-.142),Vector3(.011,.007,.034),"9baaa4").name="SpatulaNeck"
	var blade=pivot(n,Vector3(0,-.006,-.155))
	blade.rotation.x=.33
	dressed_prop(shape(blade,"box",Vector3.ZERO,Vector3.ONE,"aeb9b3"),"Turner").name="SpatulaBlade"
func pencil(n):
	dressed_prop(shape(n,"box",Vector3.ZERO,Vector3.ONE,"bb6b22"),"Pencil")
static func wave(t,a,b,c,d):
	return smoothstep(a,b,t)*(1.-smoothstep(c,d,t))
static func seated(act,t):
	return 1.0 if act in ["desk","computer"] else (smoothstep(0,.78,t) if act=="sit" else (1.-smoothstep(0,.64,t) if act=="rise" else 0.))
func segment(mesh,a,b,w):
	var dy=b-a
	var mid=(a+b)*.5
	var up=dy.normalized() if dy.length()>.0001 else Vector3.UP
	var ref=Vector3.RIGHT if absf(up.dot(Vector3.RIGHT))<.92 else Vector3.BACK
	var z=ref.cross(up).normalized()
	mesh.global_transform=Transform3D(Basis(up.cross(z)*w,up*maxf(.001,dy.length()+w*.39),z*w),mid)
func arm_to(i,j,target,pole,grip=false,flat_hand=false):
	var m=members[i]
	var nodes=rigs[i].arms[j]
	var a:Vector3=rigs[i].sh[j]
	var mult=1. if i!=3 else 1.58
	var girth:float=mult*float(rigs[i].slim)
	var L=.229*mult
	var v=target-a
	var length=clampf(v.length(),.012,2*L-.002)
	var axis=v.normalized()
	var elbow_dir=(pole-axis*axis.dot(pole)).normalized()
	var e=a+axis*length*.5+elbow_dir*sqrt(maxf(0,L*L-length*length*.25))
	var b=a+axis*length
	var dir=(b-e).normalized()
	if flat_hand: dir=dir.lerp(-m.node.global_basis.z.normalized(),.84).normalized()
	var wrist=b-dir*.024*girth
	segment(nodes[0],e,a,.113*girth)
	segment(nodes[1],wrist,e,.078*girth)
	nodes[2].position=b
	var side=m.node.global_basis.x.normalized()
	var right=(side-dir*side.dot(dir)).normalized()
	if right.length_squared()<.01: right=Vector3.UP.cross(dir).normalized()
	nodes[2].basis=Basis(right,-dir,right.cross(-dir)).scaled_local(Vector3(.069,.072,.062)*girth)
	var label="L" if j==0 else "R"
	nodes[2].mesh=model_meshes[(parent_style if i==3 else "K"+str(i))+("Grip" if grip else "Hand")+label]
	nodes[3].position=Vector3(.32 if j==0 else -.32,.08,.035)
	nodes[3].rotation.x=-.55 if grip else -.22
	return b
func shop_stock(open,change,used):
	if not shop_dish:return
	shop_dish.visible=open;shop_shutter.visible=not open
	for j in 3:
		shop_coins[j].visible=open and j<change;shop_bars[j].visible=open and j<3-used
func prepare(view):
	if view.has("errand"):shop_stock(bool(view.errand[0]),view.errand[1],view.errand[2])
	var open=0.
	var held_pads=[]
	for pen in room_pens:pen.show()
	for i in 3:
		var k=view.kids[i]
		var t=view.stamp-k.since
		books[i].draw_to(k.get("pencil",-1.))
		if k.act=="scoop" or (k.act=="ice" and not k.has("hand")):open=maxf(open,wave(t,.10,.52,.89,1.23))
		if (k.act=="game" and t>.42) or (k.act=="putpad" and t<.37): held_pads.append(k.pad)
		if not k.get("pcseat",false) and (k.act=="desk" or (k.act=="sit" and t>.54) or (k.act=="rise" and t<.18)):room_pens[k.get("station",i)].hide()
	for j in 2: room.get_node(["Pad-1","Pad1"][j]).visible=not held_pads.has(j)
	var removed=view.kids.any(func(k):return not k.has("hand") and k.act=="ice" and view.stamp-k.since>=.53)
	if loose_remote!=null and view.has("remote_at"):
		loose_remote.position=view.remote_at;loose_remote.visible=view.remote_on_floor
	var count=3 if view.stock<0 else int(view.stock)
	for j in 3: shelf_food[j].visible=j<count-int(removed)
	return open
func perform_actor(i,pos,yaw,act,cream,low,hidden,dt,t,age,evt,ea,pad,local,who="妈妈",stock=3,k={}):
	var m=members[i]
	var rig=rigs[i]
	var station_id=k.get("station",i)
	var pcseat=k.get("pcseat",false) or act=="computer"
	var w=seated(act,age)
	var base=pos
	if w>0:
		base=map.chair_path(station_id,base,w)
	var sofa=sofa_weight(k,t)
	if sofa>0:base=map.sofa_pose(k.slot,pos,sofa)
	var look:float=yaw
	var c={} if i!=3 or stove==null else stove.cook
	var cw:float=float(c.get("w",0.))
	var old_ice=act=="ice" and not k.has("hand")
	var directed=act in ["sit","rise","desk","computer","scoop","game","putpad","penalty","sleep","bath"] or old_ice or sofa>0
	if directed: yaw=PI if act=="penalty" else 0.
	elif act=="tv":
		var d=map.items.tv-pos
		yaw=atan2(-d.x,-d.z)
	elif cw>0.: yaw=lerp_angle(yaw,float(c.face),cw)
	# Pull straight from the shelf, then turn into the room as the fridge closes.
	if act in ["sit","rise","desk","computer"]:yaw=map.desks[station_id].get_euler().y-(.46 if pcseat else 0.)
	if old_ice: yaw=-.92*smoothstep(.92,1.34,age)
	if domestic and act=="scoop":yaw=1.03 # stand to the latch side, then face the shelf
	if sofa>0:
		var front=map.seat_forward(k.slot);yaw=atan2(-front.x,-front.z)
	pose(i,base,yaw,act,cream,low,hidden,dt,t,who)
	if i<3:
		var bj=k.get("bunk",-1)
		linens[i].update(map.bunks[bj] if bj>=0 else null,bed_blend(act,age),act,t,bj,m)
	if hidden:
		if i<3: leaves[i].hide()
		rig.root.hide()
		return
	rig.root.show()
	var asleep=bed_blend(act,age)>.89 or (i==3 and act=="sleep" and float(rig.get("lie",0.))>.89)
	var blink=fmod(t*1.07+float(i)*.731,3.91)<.095
	m.head.get_child(0).mesh=model_meshes[("K"+str(i) if i<3 else parent_style)+("SleepHead" if asleep or blink else "Head")]
	m.body.visible=not local
	for arm in m.arms: arm.hide()
	m.ice.hide(); m.pad.hide(); m.book.hide()
	for prop_name in rig.items: rig.items[prop_name].hide()
	m.body.rotation.z=0.
	for j in 2: m.legs[j].rotation.z=0.
	if i<3: leaves[i].hide()
	if directed: m.node.rotation.y=yaw
	# The head follows where the player is looking; the body keeps to its task.
	m.head.rotation.y=clampf(wrapf(look-m.node.rotation.y,-PI,PI),-1.25,1.25)
	if old_ice: m.head.rotation.y=lerp_angle(m.head.rotation.y,0.,smoothstep(.92,1.35,age)*.85)
	if cw>0.:
		m.body.rotation.x=-float(c.lean)*cw
		m.head.rotation.x=-.34*cw*(1.-minf(1.,absf(m.head.rotation.y)/.9))
	if act not in ["desk","sit","rise"]:
		rig.wrote=0.
		rig.attn=1.
	if w>0:
		m.body.rotation.x=-.27*w
		m.body.rotation.z=-.10*sin(PI*w)
		m.body.position.y=lerpf(-.026,.12,w)+sin(PI*w)*.072
		m.head.rotation.x=-.16*w
		for j in 2:
			var footstep=sin(PI*w)*(.5+.5*cos(TAU*w+PI*j))
			m.legs[j].rotation.z=footstep*.21*(1 if j==0 else -1)
			m.legs[j].rotation.x=1.68*w+.15*footstep
			m.knees[j].rotation.x=-1.48*w-.28*footstep
			m.ankles[j].rotation.x=.10*w
	if act=="penalty": m.head.rotation.x=-.26
	if sofa>0:
		m.body.position.y=lerpf(-.026,.083,sofa)+sin(PI*sofa)*.045
		m.body.rotation.x=.08*sofa
		for j in 2:
			m.legs[j].rotation.x=1.49*sofa;m.knees[j].rotation.x=-1.38*sofa;m.ankles[j].rotation.x=-.10*sofa
	m.node.rotation.x=0.
	if act=="sleep" and i==3:
		# Lie down on the bed and pull up the quilt; rising reverses the roll.
		var lie:float=float(rig.get("lie",0.))
		m.body.rotation=Vector3(0,0,0)
		m.node.rotation=Vector3(-PI*.5*lie,map.parent_bed.get_euler().y+PI,0)
		m.node.position=base.lerp(map.bed+map.parent_bed*Vector3(0,.06,.10),lie)
		m.last=m.node.position
		m.head.rotation=Vector3(0,.25*sin(t*.4)*lie,0)
		for j in 2:
			m.legs[j].rotation.x=0.; m.knees[j].rotation.x=0.
	var bw=bed_blend(act,age)
	if i<3 and k.get("bunk",-1)>=0 and bw>0.:
		var b=map.bunks[k.bunk]
		var edge=Vector3(b.step.x,0,b.step.y)
		var seat_pos=edge.lerp(b.center*Vector3(1,0,1),.40)+Vector3.UP*.11
		var final=b.pillow+b.axes*Vector3(0,.115,-.93)
		var sit=smoothstep(0.,.4,bw);var roll=smoothstep(.26,1.,bw)
		m.node.position=edge.lerp(seat_pos,sit).lerp(final,roll);m.last=m.node.position
		m.node.rotation=Vector3(PI*.5*roll,b.axes.get_euler().y+lerp_angle(-b.side*PI*.5,0.,roll),0)
		m.body.rotation=Vector3(.08*sin(PI*bw),0,0);m.body.position.y=.008*sin(t*1.7)*roll
		m.head.rotation=Vector3(.04*roll,.12*roll,0)
		for j in 2:
			m.legs[j].rotation.x=1.53*sit*(1.-roll)+.07*j*roll
			m.knees[j].rotation.x=-1.46*sit*(1.-roll)-.09*j*roll
			m.ankles[j].rotation.x=0.
	if act=="bath" and i==3: m.head.rotation.x=-.22
	if old_ice or act=="scoop": m.body.rotation.x=-(.59 if domestic else .17)*wave(age,.08,.32,.83,1.13)
	if act in ["take_remote","put_remote"]:
		var lean=wave(age,0,.23,.37,.59)
		m.body.rotation.x-=lean*.54
		if k.hand_point.y<.10:
			m.body.position.y-=lean*.25;m.legs[0].rotation.x+=lean*.83;m.legs[1].rotation.x+=lean*.83
	if evt in ["fan","phone","tape"] and ea<.64 and not low:
		var operate=wave(ea,.0,.18,.34,.64)
		m.body.rotation.x-=operate*(.47 if i==3 else .31)
		m.body.position.y-=operate*(.12 if i==3 else .034)
		m.head.rotation.x+=operate*.12
	var touching=wave(ea,0,.20,.46,.72) if i==3 and evt in ["touch","warm","recoil"] and ea<.72 else 0.
	if touching>0.:
		m.body.rotation.x-=touching*.31
		m.body.position.y-=touching*.12
	var rot=m.node.global_basis.orthonormalized()
	var origin=m.node.global_position
	var r=rig.items
	var rest=1. if i!=3 else 1.60
	var left=origin+rot*Vector3(-.225,.46,-.08)*rest
	var right=origin+rot*Vector3(.225,.46,-.08)*rest
	rig.slim=1.
	for j in 2:
		rig.sh[j]=m.arms[j].global_position
		if i==3: rig.sh[j]=m.body.global_transform*Vector3((j*2-1)*.20,.82,0)
	if domestic:
		for j in 2:
			var side=1 if j==1 else -1
			var down=rig.sh[j]+rot*Vector3(side*.018,-(.43 if i<3 else .69),-.045 if not low else -.09)
			if low:down=origin+rot*Vector3(side*(.23 if i==3 else .14),.42 if i==3 else .19,-.09)
			if j==0:left=down
			else:right=down
	if i==3 and local:
		# Your own arms start below and beside your eyes, as they do when you look down.
		var sy:float=map.eye_for(-1,low)-.29
		for j in 2: rig.sh[j]=origin+Vector3.UP*sy+rot*Vector3((j*2-1)*.20,0,.07-1.6*float(c.get("lean",0.))*cw)
		rig.slim=.78
		left.y=origin.y+sy-.66
		right.y=left.y
	if act in ["walk","roam","approach","escort"]:
		var sw=sin(t*10+i)*minf(.095,m.speed*.035)
		left+=rot*Vector3(0,0,sw); right-=rot*Vector3(0,0,sw)
	var mouth=m.head.to_global(Vector3(0,-.104,-.215))
	rig.mouth=mouth
	m.mouth.scale.y=.017
	var held=""
	var offset=Vector3.ZERO
	var pen_tip=Vector3.ZERO
	var pad_center=Vector3.ZERO
	var pitch_tool=0.
	if pcseat and w>0:
		var key=map.keyboard_at(station_id);var axes=map.desks[station_id]
		var press=1. if evt=="key" and ea<.15 else 0.
		left=left.lerp(key+axes*Vector3(-.10,.026-.014*press,.008),w)
		right=right.lerp(key+axes*Vector3(.081,.025-.012*(1.-press),.010),w)
	elif act in ["desk","sit","rise"]:
		var writing=act=="desk"
		rig.attn=move_toward(rig.attn,1. if absf(wrapf(look-map.desks[station_id].get_euler().y,-PI,PI))<1.2 else 0.,dt*5.)
		if k.has("pencil"):rig.wrote=maxf(0.,k.get("writing_at",k.pencil))
		elif writing:rig.wrote=minf(15.,rig.wrote+dt)
		if writing:books[station_id].draw_to(rig.wrote)
		pen_tip=books[station_id].tip+Vector3.UP*(.028*(1.-rig.attn))
		var hand_offset=map.desks[station_id]*Vector3(.020,.049,.019)
		var pen_rest=map.pages[station_id]+map.desks[station_id]*Vector3(.16,.016,.065)
		var working=1. if writing else (smoothstep(.52,.78,age) if act=="sit" else 1.-smoothstep(0,.18,age))
		pen_tip=pen_rest.lerp(pen_tip,working)
		right=right.lerp(pen_tip+hand_offset,w)
		left=left.lerp(map.pages[station_id]+map.desks[station_id]*Vector3(-.213,.017,.14),w)
		if working>.01:
			held="pen"
			offset=-hand_offset
		if evt=="wipe" and ea<.75:
			right=right.lerp(mouth+rot*Vector3(.022*cos(ea*20),0,-.014),wave(ea,0,.17,.52,.74))
			held="tissue"; offset=Vector3.ZERO
	elif old_ice or act=="scoop":
		var food=shelf_food[clampi(k.get("shelf",stock-1),0,2)].global_position
		var pickup=smoothstep(.52,.88,age)
		var carry=origin+rot*Vector3(.136,.67,-.20)
		left=left.lerp(pull.global_position,wave(age,0,.10,.78,1.12))
		right=right.lerp(food,wave(age,.28,.53,.55,.9))
		if age>=.53:
			var bite=0.
			var jaw=0.
			var eaten=0
			for b in (BITE if old_ice else []):
				bite=maxf(bite,wave(age,b-.28,b-.025,b+.05,b+.28))
				if age>b+.025: eaten+=1
				if age>b+.04 and age<b+.66: jaw=absf(sin((age-b-.04)*16.))*wave(age,b+.04,b+.12,b+.52,b+.66)
			var ice_body=r.ice.get_child(1)
			var remaining=maxf(.07,1.-eaten*.31)
			ice_body.scale.y=M.ICE_SIZE.y*remaining
			ice_body.position.y=M.ICE_SIZE.y*remaining*.5-.002
			right=food.lerp(carry,pickup).lerp(mouth+rot*Vector3(.008,-(.12*remaining-.002),-.012),bite)
			# Keep the food outside the knuckles. The fingers close around the exposed wooden stick.
			offset=rot*Vector3(-.007,.032,-.008)
			right-=offset
			m.mouth.scale.y=.017+.041*jaw+.022*bite
			m.head.rotation.x+=jaw*.025
			held="ice"
	elif act in ["game","putpad"]:
		var source=map.pads[clampi(pad,0,1)]
		var pickup=smoothstep(.42,.84,age) if act=="game" else 1.-smoothstep(.02,.37,age)
		pad_center=source.lerp(origin+rot*Vector3(0,.64,-.20),pickup)
		var grab=smoothstep(.06,.43,age) if act=="game" else 1.-smoothstep(.37,.49,age)
		left=left.lerp(pad_center+rot*Vector3(-.067,.004,.016),grab)
		right=right.lerp(pad_center+rot*Vector3(.067,.004,.016),grab)
		if (act=="game" and age>=.42) or (act=="putpad" and age<.37):
			r.pad.show(); r.pad.global_transform=Transform3D(rot,pad_center)
			var down=wave(ea,0,.045,.10,.17) if evt=="press" else 0.
			r.pad.get_child(3).position.y=.024-down*.006
			right.y-=down*.012
	elif act=="tv":
		var raise=wave(age,0,.24,.46,.83)
		right=origin+rot*Vector3(.15,.58+raise*.15,-.18-raise*.13)
		if not map.home00:held="remote"
		m.head.rotation.x+=sin(t*1.2+i)*.035
	elif bw>0.:
		left=left.lerp(origin+rot*Vector3(-.17,.44,-.16),bw)
		right=right.lerp(origin+rot*Vector3(.14,.53,-.18),bw)
	elif act=="sleep":
		var lie2:float=float(rig.get("lie",0.))
		left=left.lerp(origin+rot*Vector3(-.30,.30,.10),lie2)
		right=right.lerp(origin+rot*Vector3(.30,.30,.10),lie2)
	elif act=="bath":
		# Scrubbing hair under the shower.
		var sc:float=sin(t*7.)
		left=origin+rot*Vector3(-.16,1.92+.04*sc,.02)
		right=origin+rot*Vector3(.16,1.92-.04*sc,.02)
	elif act=="explain" or act=="teach":
		m.head.rotation.x+=sin(t*5.)*.07
		m.mouth.scale.y=.018+.025*absf(sin(t*9.))
		left=origin+rot*Vector3(-.12,.67,-.19)*rest
		right=origin+rot*Vector3(.22,.82+wave(age,0,.32,.94,1.28)*.29,-.18)*rest
		if act=="explain":
			r.book.show(); r.book.global_transform=Transform3D(rot,left+rot*Vector3(.065,.03,-.055))
	elif act=="penalty":
		right=origin+rot*Vector3(.15,.44,.13)
		left=origin+rot*Vector3(-.08,.44,.16)
	var tool_dir:Vector3=rot*Vector3(0,.75,-.66)
	if i<3 and k.has("hand") and act!="scoop":
		var carry=origin+rot*(Vector3(.13,.34 if low else .68+sofa*.068,-.14) if domestic else Vector3(.15,.72+sofa*.068,-.246))
		if k.hand=="ice":
			var remain=1.-(3-k.bites)*.31
			var bar_mesh=r.ice.get_child(1)
			bar_mesh.scale.y=M.ICE_SIZE.y*remain;bar_mesh.position.y=M.ICE_SIZE.y*remain*.5-.002
			bar_mesh.visible=k.bites>0
			var lift=wave(age,0,.30,.39,.65) if act=="ice" else 0.
			var h=remain*M.ICE_SIZE.y if act!="ice" or age>.34 else M.ICE_SIZE.y*(1.-(3-k.bite_start)*.31)
			var chew=wave(age,.38,.46,.77,.93)*absf(sin((age-.38)*18.)) if act=="ice" else 0.
			offset=rot*Vector3(-.007,.032,-.008)
			right=carry.lerp(mouth+rot*Vector3(.006,-h+.002,-.011),lift)-offset
			m.mouth.scale.y=.017+.04*chew;m.head.rotation.x+=.025*chew;held="ice"
		if act in ["take_remote","put_remote"]:
			var reach=wave(age,0,.26,.36,.60)
			right=carry.lerp(k.hand_point,reach)
		elif k.hand=="remote":
			var press=wave(ea,0,.12,.28,.48) if evt=="clicker" else 0.
			right=origin+rot*(Vector3(.12,(.36 if low else .65)+sofa*.06+.085*press,-.11-.08*press) if domestic else Vector3(.17,.71+sofa*.06+.085*press,-.25-.10*press))
		if k.hand=="remote":held="remote"
		if evt=="panel" and ea<.46:
			var touch=wave(ea,0,.13,.24,.45)
			if k.hand=="":right=right.lerp(map.tv_panel,touch)
			else:left=left.lerp(map.tv_panel,touch)
	if i<3 and k.get("hand","")=="coin":
		held="coin";right=origin+rot*Vector3(.14,.65 if not low else .35,-.13)
	if act in ["take_coin","buy_ice"]:
		right=right.lerp(k.hand_point-offset,wave(age,0.,.33,.47,.79))
	if act in ["give_ice","receive_ice"]:
		right=right.lerp(k.hand_point-offset,wave(age,0.,.32,.40,.72))
	if act=="scoop":r.ice.get_child(1).show()
	if i==3 and not c.is_empty():
		# Away from the pan the spatula stays in the hand; at the pan both hands go to work.
		if c.hold and act=="walk":
			right=origin+rot*(Vector3(.27,map.eye_for(-1,low)-.49,-.08) if domestic else Vector3(.27,map.eye_for(-1,low)-.31,-.38))
			if domestic:tool_dir=(rot*Vector3(0,-.99,-.10)).normalized()
		if cw>0.:
			left=left.lerp(c.left,cw)
			right=right.lerp(c.right,cw)
			tool_dir=tool_dir.slerp(c.dir,cw)
		if c.item!="" and (cw>0. or c.hold): held=c.item
	if i==3 and evt in ["point","touch","warm","recoil"] and ea<.91:
		var dst=map.tv_heat if evt!="point" else origin+rot*Vector3(.20,1.32,-.62)
		var weight=wave(ea,0,.17,.52,.78)
		if evt=="recoil":
			var flick=wave(ea,.18,.27,.54,.86)
			dst=dst.lerp(origin+rot*Vector3(.15,1.15+.07*sin(36.*ea),-.32),flick)
			weight=wave(ea,0,.16,.62,.90)
			m.head.rotation.x+=flick*.28
			m.mouth.scale.y=.018+flick*.049
		elif evt=="warm":
			dst+=Vector3.BACK*.042*sin(ea*18.)
			weight=wave(ea,0,.18,.37,.58)
		if held=="spatula": left=left.lerp(dst,weight)
		else: right=right.lerp(dst,weight)
	if i==3 and evt=="panel" and ea<.46:left=left.lerp(map.tv_panel,wave(ea,0,.13,.24,.45))
	var handle_id=k.get("handle",-1)
	if evt=="handle" and handle_id>=0 and ea<.66:
		var hand_dst=map.doors[handle_id].handle
		if held!="":left=left.lerp(hand_dst,wave(ea,0,.15,.39,.65))
		else:right=right.lerp(hand_dst,wave(ea,0,.15,.39,.65))
	if evt in ["fan","phone","tape"] and ea<.64:
		var dst=preload("res://three/summer_calls.gd").SWITCHES[evt]
		var reach=wave(ea,.0,.18,.34,.64)
		if held!="": left=left.lerp(dst,reach)
		else: right=right.lerp(dst,reach)
	if evt in ["curtain0","curtain1"] and ea<.57:
		var lift=wave(ea,0.,.14,.30,.56)
		left=left.lerp(origin+rot*Vector3(-.22+.39*ea,.83*rest,-.34),lift)
	if evt=="whistle" and ea<.69:
		left=left.lerp(mouth+Vector3.UP*.015,wave(ea,0.,.12,.48,.69))
		m.mouth.scale.y=.027
	if evt=="talk" and ea<.75:
		m.mouth.scale.y=.018+.032*absf(sin(ea*16.))
	var uneasy=i<3 and k.get("startled",false) and not asleep
	m.cheeks.visible=uneasy or (i<3 and act=="ice" and age<.72)
	if uneasy:
		m.head.rotation.z+=sin(t*6.+i)*.09
		m.head.rotation.y+=sin(t*4.3)*.18
		m.mouth.scale.y=.034+.013*absf(sin(t*8.))
		m.mouth.scale.x=.039
	else:
		m.mouth.scale.x=.062
	if i<3 and cream and not asleep:
		m.cream.scale.y=1.+.12*sin(4.*t+i)
		if act=="roam" and k.get("hand","")=="":
			var fidget=wave(fmod(t+float(i),4.5),.05,.34,.72,1.)
			left=left.lerp(mouth+rot*Vector3(-.082,-.01,-.017),fidget)
			m.head.rotation.x-=.095*fidget
	var elbow_bias=Vector3(.78,-1,.28).lerp(Vector3(.74,.05,1.0),cw)
	if domestic and act in ["walk","roam","approach","escort"] and cw==0.:elbow_bias=Vector3(.10,-.25,1.)
	var b=arm_to(i,1,right,rot*elbow_bias,held!="" or act in ["game","putpad"],w>.8 or act=="game")
	arm_to(i,0,left,rot*(elbow_bias*Vector3(-1,1,1)),cw>.4 or act in ["game","putpad","ice"],w>.8 or act=="game")
	if cw>.7 and held=="spatula":
		tool_grasp(rig.arms[1][2],tool_dir,rot.x)
		tool_grasp(rig.arms[0][2],map.cooker.x,rot.x)
	if act=="game" and age>.54:
		var press=wave(ea,0,.045,.10,.17) if evt=="press" else 0.
		rig.arms[1][3].rotation.x=-.55+.38*press
	if held!="":
		var tool=r[held]
		tool.show()
		tool.global_transform=Transform3D(rot.rotated(rot.x,pitch_tool),b+offset)
		if held=="pen": tool.rotation.z=-.36; tool.rotation.x=.32
		elif held=="spatula": tool.global_transform=Transform3D(stove.tool_basis(tool_dir,float(c.roll)*cw),b)
		elif held in ["egg","shell"]:
			tool.global_transform=Transform3D(Basis.IDENTITY,b+Vector3(0,-.035,-.02))
			if held=="shell":
				for h in 2: tool.get_child(h).position.x=(h-.5)*(.02+.05*float(c.split))
		rig.tip=tool.global_position
	return rig.wrote if act=="desk" else age

static func bed_blend(act,age):
	match act:
		"tuck":return smoothstep(0.,1.28,age)
		"nap":return 1.
		"untuck":return 1.-smoothstep(0.,1.28,age)
	return 0.
func tool_grasp(palm,along_handle,body_right):
	var x:Vector3=along_handle.normalized()
	if x.dot(body_right)<0.: x=-x
	var z=(Vector3.DOWN-x*Vector3.DOWN.dot(x)).normalized()
	var s=palm.basis.get_scale()
	palm.basis=Basis(x,z.cross(x),z).scaled_local(s)
	# Palm lies over the handle; the four hooked fingers reach around the far side.
	palm.position+=-z*.012+palm.basis.y.normalized()*.009

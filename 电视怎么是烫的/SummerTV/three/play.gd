extends "res://scripts/main.gd"

const M=preload("res://three/metrics.gd")
const Spatial=preload("res://three/afternoon.gd")
const Space=preload("res://three/space.gd")
const Cast=preload("res://three/performance.gd")
const ActionAudio=preload("res://three/action_audio.gd")
const Stove=preload("res://three/stove.gd")
const NIGHT=Color(.071,.129,.123,.94)
const GLASS=Color(.065,.117,.110,.84)
var layout=Space.new()
var actors=Cast.new()
var cam:Camera3D
var az=.72
var tilt=-.06
var input_timer=0.0
var need_look=true
var locked_target=-1
var bump=0.0
var pace=0.0
var last_cam=Vector3.ZERO
var manual_test=false
@onready var crt_spill:OmniLight3D=get_node_or_null("../CRTSpill")
var screen_tv:ShaderMaterial
var screen_game:ShaderMaterial
var desktops=[]
var arcade_screens=[]
var stove=Stove.new()
var last_page=""
var feedback=""
var feedback_until=0.0
var tip_seen=""
var touch_stamp=-1.
var door_pivot
var foley_bus
var observed_stamp=-1.
var contact_time=0.
var look_key=""
var look_blend=0.
var control_help=false
var first_steps_until=0.
var walking_speed=0.
var recent_news=""
var news_until=0.
var hud_paper=StyleBoxFlat.new()
var lie=0.
var dim=0.
# Bits 0–2 hold the three bedroom PCs; the remaining bits carry binary room state.
const WIRE_FLAGS=["flipped","tv_on","game_on","pan_egg","burner","remote_on_floor"]
const WIRE_TOP=["parent","name","phase","egg","window","cool","question","asked","marked","stock","bridge","time","win","msg","sn","fx","tip","yaw","low","item","focus","near_parent","stamp","gesture","served","sear","stamina","rest","rest_t","leaving","shield","near_rest","doors","broadcast","handle","road","totals"]
const WIRE_KID=["pos","act","near","live","cream","score","used","penalty","prog","pulse","since","gesture","pad","intent","hand","bites","bite_start","shelf","slot","posture","seat_time","hand_point","bunk","pencil","handle"]
func send_snapshot(id):
	var s=round_data.snapshot(peers[id])
	var flags=(int(s.pc_mask)&7) | (int(s.tv_blocked)<<18)
	for j in WIRE_FLAGS.size():
		if s[WIRE_FLAGS[j]]:flags|=1<<(3+j)
	for i in 3:flags|=(int(s.kids[i].station)+(4 if s.kids[i].pcseat else 0))<<(9+3*i)
	var top=[s.remote_at,flags]
	var children=[]
	for key in WIRE_TOP: top.append(s[key])
	for kid in s.kids:
		var row=[]
		for key in WIRE_KID: row.append(kid[key])
		children.append(row)
	rpc_id(id,"snap_3d",top,children)
@rpc("authority","call_remote","unreliable_ordered",1)
func snap_3d(top:Array,children:Array):
	if mode!="client" or page!="play" or top.size()!=WIRE_TOP.size()+2 or children.size()!=3: return
	var flags=int(top[1])
	var s={"kids":[],"remote_at":top[0],"pc_mask":flags&7,"tv_blocked":bool(flags&(1<<18))}
	for j in WIRE_FLAGS.size():s[WIRE_FLAGS[j]]=(flags&(1<<(3+j)))!=0
	for j in WIRE_TOP.size(): s[WIRE_TOP[j]]=top[j+2]
	for row in children:
		if row.size()!=WIRE_KID.size(): return
		var k={}
		for j in WIRE_KID.size(): k[WIRE_KID[j]]=row[j]
		var station_bits=flags>>(9+3*s.kids.size());k.station=station_bits&3;k.pcseat=(station_bits&4)!=0
		s.kids.append(k)
	view=s

func _ready():
	super._ready()
	hud_paper.bg_color=Color("#24443eea")
	hud_paper.set_corner_radius_all(8)
	hud_paper.border_color=Color("#9dad91")
	hud_paper.set_border_width_all(1)
	audio.volume_db=-13.
	cam=get_node("../Eyes")
	var room=get_node("../Apartment")
	layout.setup(room)
	if OS.has_feature("web"):
		for sign_node in room.find_children("*","Label3D",true,false):sign_node.font=preload("res://three/print/SummerHouseSC.otf")
	door_pivot=Node3D.new()
	room.add_child(door_pivot)
	var fridge_panel=room.get_node("FridgeDoor1")
	door_pivot.position=fridge_panel.position-Vector3.RIGHT*fridge_panel.mesh.size.x/2
	room.get_node("FridgeDoor1").reparent(door_pivot)
	room.get_node("FridgePull1").reparent(door_pivot)
	add_child(actors)
	actors.setup(room,layout)
	stove.setup(room,layout,actors)
	actors.stove=stove
	foley_bus=ActionAudio.new()
	add_child(foley_bus)
	foley_bus.setup()
	screen_tv=unique_tube(room.get_node("TubePicture"))
	for j in 4:screen_tv.set_shader_parameter("cel"+str(j),load("res://three/afternoon/cel%d.webp"%j))
	var crt_glass=room.get_node("CRT98").find_child("ScreenGlass",true,false) as MeshInstance3D
	crt_glass.set_surface_override_material(0,screen_tv)
	for j in layout.computers.size():
		var screen=room.find_child("PCDesktop"+str(j),true,false) as MeshInstance3D
		screen.hide();desktops.append(screen)
		var phosphor=screen.get_active_material(0).duplicate() as StandardMaterial3D
		phosphor.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		screen.set_surface_override_material(0,phosphor)
		arcade_screens.append(preload("res://three/road_screen.gd").new(phosphor))
	screen_game=unique_tube(room.get_node("GamePicture"))
	# Interface cues are short mallet notes. Things that happen in the room are heard
	# from the room itself: the pan, footsteps, the fridge door.
	var quiet=AudioStreamWAV.new()
	quiet.data=PackedByteArray([0,0,0,0])
	for key in tones.keys(): tones[key]=quiet
	tones["ask"]=load("res://three/sound/ui_gain.wav")
	tones["caught"]=load("res://three/sound/ui_caught.wav")
	tones["wrong"]=load("res://three/sound/ui_wrong.wav")
	tones["finish"]=load("res://three/sound/ui_finish.wav")
	host_ip.position=Vector2(65,350)
	host_ip.size=Vector2(320,42)

func unique_tube(n):
	var m=n.mesh.material.duplicate()
	n.material_override=m
	return m
func new_round():
	round_data=Spatial.new()
	round_data.parent_name=adult
	round_data.parent_bot=role>=0
	if mode=="solo" and role>=0: round_data.humans[role]=true
	for id in peers: round_data.humans[peers[id]]=true
	round_data.start(layout)
	view=round_data.snapshot(role)
	page="play"
	host_ip.hide()
	enter_3d()
func enter_3d():
	confirm_leave=false
	locked_target=-1
	need_look=true
	last_sn=-1
	last_score=-1
	reward_until=0
	feedback=""
	tip_seen=""
	touch_stamp=-1.
	last_cam=Vector3.ZERO
	walking_speed=0.
	control_help=false
	first_steps_until=clock+14.
	recent_news=""
	news_until=0.
	look_key=""
	look_blend=0
	observed_stamp=-1
	foley_bus.reset()
	capture(true)
func capture(on):
	if DisplayServer.get_name()!="headless" and not manual_test:
		Input.mouse_mode=Input.MOUSE_MODE_CAPTURED if on else Input.MOUSE_MODE_VISIBLE
@rpc("authority","call_remote","reliable")
func begin_remote():
	super.begin_remote()
	enter_3d()
func peer_in(id):
	super.peer_in(id)
	if mode=="host" and page=="play" and peers.has(id):
		var k=round_data.kids[peers[id]]
		if k.act=="walk" and k.penalty<=0:
			k.act="roam"
			k.dest="roam"
func peer_out(id):
	if mode=="host" and page=="play" and peers.has(id):
		layout.routes.erase(peers[id])
		round_data.release_player(peers[id])
	super.peer_out(id)
func network_fail(msg):
	super.network_fail(msg)
	capture(false)
@rpc("any_peer","call_remote","unreliable_ordered",2)
func walk_packet(dir:Vector2,a:float,b:float,low:bool):
	var id=multiplayer.get_remote_sender_id()
	if page=="play" and mode=="host" and peers.has(id):
		round_data.input_motion(peers[id],dir,a,b,low)
func _physics_process(dt):
	if page=="play" and not view.is_empty() and view.win=="":
		if need_look and view.has("yaw"):
			az=view.yaw[role+1]
			tilt=-.62 if role<0 else -.055
			need_look=false
		if not manual_test:
			var dir=Vector2.ZERO
			var low=false
			if not confirm_leave and locked_target<0:
				dir=Vector2(float(Input.is_physical_key_pressed(KEY_D))-float(Input.is_physical_key_pressed(KEY_A)),float(Input.is_physical_key_pressed(KEY_S))-float(Input.is_physical_key_pressed(KEY_W))).limit_length()
				if role>=0 and view.kids[role].act=="computer":
					dir.x=clampf(dir.x+float(Input.is_key_pressed(KEY_RIGHT))-float(Input.is_key_pressed(KEY_LEFT)),-1.,1.);dir.y=0.
				low=Input.is_physical_key_pressed(KEY_CTRL) or Input.is_physical_key_pressed(KEY_C)
			input_timer-=dt
			if mode=="client" and input_timer<=0 and not need_look:
				input_timer=.04
				rpc_id(1,"walk_packet",dir,az,tilt,low)
			elif mode!="client": round_data.input_motion(role,dir,az,tilt,low)
	if confirm_leave and mode=="solo":
		queue_redraw()
		return
	super._physics_process(dt)
	if page=="play" and not view.is_empty() and view.win!="": capture(false)
func _process(dt):
	if cam==null: return
	var live=page=="play" and view.has("yaw")
	bump=move_toward(bump,0,dt*3)
	if not live:
		cam.position=Vector3(3.15+sin(clock*.12)*.15,1.53,3.94)
		if layout.home00: cam.position=Space.v3(layout.marks.Attract,1.39)
		cam.look_at(Vector3(5.90,1.02,8.20) if layout.home00 else layout.items.tv)
		var locations=[Vector3(-1.48,0,-.05),layout.pads[1]*Vector3(1,0,1)+Vector3.BACK*.30,layout.chairs[2]*Vector3(1,0,1)+layout.desks[2]*Vector3(.37,0,.35),layout.pot*Vector3(1,0,1)+layout.cooker.z*Spatial.STAND]
		if layout.home00: locations[0]=Space.v3(layout.marks.TVSeat,0)
		stove.update({"phase":"cook","flipped":false,"gesture":["",-10.],"pan_egg":true,"burner":true,"served":2,"sear":.5,"parent":Space.units(Vector2(locations[3].x,locations[3].z)),"yaw":[layout.cooker.get_euler().y,0.,0.,0.]},clock,dt)
		for i in 4:
			actors.perform_actor(i,locations[i],0.,["tv","game","desk","walk"][i],false,false,false,dt,clock,clock+1.,"press",fmod(clock,1.),1,false,adult)
		actors.room_pens[2].hide()
		get_node("../Apartment/Pad1").hide()
		screen_tv.set_shader_parameter("program_time",clock)
		screen_tv.set_shader_parameter("channel",1.0)
		if crt_spill:crt_spill.visible=true
		screen_game.set_shader_parameter("channel",2.0)
		screen_game.set_shader_parameter("crossing",fmod(clock*.1,1.0))
		return
	if confirm_leave and mode=="solo": return
	if observed_stamp!=view.stamp:
		observed_stamp=view.stamp
		contact_time=view.stamp
	elif view.win=="": contact_time=minf(view.stamp+.085,contact_time+dt)
	if mode=="client":
		for j in layout.doors.size():
			var leaf=layout.doors[j];var bits=int(view.doors[j])
			leaf.goal=1. if bits>=128 else 0.
			var f=float(bits%128)/127.
			leaf.set_fraction(move_toward(leaf.fraction,f,dt*2.4))
	door_pivot.rotation.y=-1.38*actors.prepare(view)
	stove.update(view,contact_time,dt)
	for r in range(-1,3):
		var k={"handle":view.handle} if r<0 else view.kids[r]
		var flat=Space.flat(view.parent if r<0 else k.pos)
		var pos=Space.v3(flat,0)
		var act=("teach" if view.question>0 else (view.rest if view.rest in ["sleep","bath"] else "walk")) if r<0 else k.act
		if r<0:
			lie=move_toward(lie,1. if view.rest=="sleep" and not view.leaving else 0.,dt*1.6)
			actors.rigs[3].lie=smoothstep(0.,1.,lie)
			if view.rest=="work" and not view.leaving: act="hidden"
			if view.parent.x<-800: act="hidden"
			if view.rest=="sleep" and lie<.02 and view.leaving: act="walk"
		var age=contact_time if r<0 else maxf(0,contact_time-k.since)
		var evt=view.gesture if r<0 else k.gesture
		var idx=3 if r<0 else r
		var ea=contact_time-float(evt[1])
		if r>=0:k.writing_at=view.kids[k.station].pencil
		var heard=actors.perform_actor(idx,pos,view.yaw[r+1],act,false if r<0 else k.cream,view.low[r+1],act=="hidden",dt,contact_time,age,evt[0],ea,k.get("pad",-1),role==r and cam.current,view.name,view.stock,k)
		if view.win=="":
			foley_bus.update_actor(idx,act,age if heard==null else heard,evt,ea,pos,actors.rigs[idx].mouth,muted,actors.members[idx].speed)
		if r==role:
			var head=pos+Vector3.UP*layout.eye_for(r,view.low[r+1])
			if r<0 and lie>0.:
				# Lying in bed: eyes on the pillow, looking up at the ceiling.
				head=head.lerp(layout.bed+layout.parent_bed*Vector3(0,.20,.78),smoothstep(0.,1.,lie))
			if r<0 and view.rest=="work" and not view.leaving:
				head=layout.door+Vector3(0,1.32,1.2)
				if layout.home00: head=Space.v3(layout.marks.OutsideEntry,1.32)
			var seated=actors.seated(act,age)
			if seated>0:
				head=layout.chair_path(k.station,pos,seated)+layout.desks[k.station]*Vector3(0,M.CHILD_EYE+.055*seated,-.12*seated)
			var bw=actors.bed_blend(act,age)
			if k.get("bunk",-1)>=0 and bw>0.:
				head=head.lerp(layout.bunks[k.bunk].pillow+Vector3.UP*.17,bw)
			if k.get("slot",-1)>=0:
				var sw=actors.sofa_weight(k,contact_time)
				head=layout.sofa_pose(k.slot,pos,sw)+Vector3.UP*(M.CHILD_EYE+.062*sw)
			if r<0 and stove.cook.w>0.:
				# Leaning over the pan brings the eyes forward with the shoulders.
				head+=Basis(Vector3.UP,stove.cook.face)*Vector3(0,-.02,-.9*stove.cook.lean)*stove.cook.w
			var doing=act
			if r<0 and view.gesture[0] in ["crack","serve"] and contact_time-float(view.gesture[1])<.9: doing=view.gesture[0]+str(view.gesture[1])
			if look_key!=doing:
				look_key=doing
				look_blend=.78 if act in ["sit","desk","computer","scoop","sitsofa","game"] else (.55 if doing!=act and stove.cook.w>.5 else 0.)
			if look_blend>0:
				var target3=layout.pages[k.station] if act in ["sit","desk","computer"] else (layout.fridge if act=="scoop" else (layout.items.tv if act=="sitsofa" else layout.items.game))
				if k.get("pcseat",false):target3=layout.screen_at(k.station)
				if act=="sitsofa" and k.slot>=3:target3=layout.sofa_cushion(k.slot)+layout.seat_forward(k.slot)*2.+Vector3.UP*.47
				if r<0: target3=stove.P+layout.cooker*Vector3(.30,0,.06) if view.gesture[0]=="serve" else stove.P+layout.cooker*Vector3(.12,0,0)
				var direction=(target3-head).normalized()
				az=lerp_angle(az,atan2(-direction.x,-direction.z),1-exp(-dt*9))
				tilt=lerpf(tilt,asin(direction.y),1-exp(-dt*9))
				look_blend-=dt
			var dist=Vector2(head.x-last_cam.x,head.z-last_cam.z).length()
			if dist<1: pace+=dist
			var walking=act in ["walk","roam","approach","escort"] and seated==0. and dist<.40
			walking_speed=lerpf(walking_speed,clampf(dist/maxf(dt,.001),0,4) if walking else 0.,1.-exp(-dt*9.))
			var desired=head+Vector3.UP*sin(pace*9)*walking_speed*.0025
			if last_cam==Vector3.ZERO or desired.distance_to(cam.position)>2.6: cam.position=desired
			else: cam.position=cam.position.lerp(desired,1-exp(-dt*(24 if mode=="client" else 42)))
			last_cam=head
			var seated_read=act=="desk" or act=="sit"
			cam.fov=lerpf(cam.fov,32. if act=="computer" else (53. if seated_read else 71.),1.-exp(-5.*dt))
			cam.rotation=Vector3(lerpf(tilt,1.12+tilt*.15,bw),az,0)
	var listener=get_viewport().get_camera_3d()
	foley_bus.house_sounds(view,layout,listener.global_position if listener!=null else cam.global_position,muted or view.win!="",dt)
	foley_bus.update_room(view,stove,muted or view.win!="",dt)
	if recent_news!=view.msg:
		recent_news=view.msg
		news_until=clock+3.2
	view["parent_at"]=Space.v3(Space.flat(view.parent),0)
	for j in desktops.size():
		var lit=(int(view.pc_mask)&(1<<j))!=0
		arcade_screens[j].show_frame(view.road[j] if lit else -1)
		if desktops[j].visible!=lit:
			desktops[j].visible=lit
			foley_bus.room_sound("button",layout.computers[j],muted)
	foley_bus.rest_sounds(view,layout,muted or view.win!="",dt)
	screen_tv.set_shader_parameter("program_time",view.broadcast)
	screen_tv.set_shader_parameter("channel",1.0 if view.tv_on else 0.0)
	if crt_spill:crt_spill.visible=view.tv_on
	screen_game.set_shader_parameter("channel",2.0 if view.game_on else 0.0)
	screen_game.set_shader_parameter("crossing",view.bridge/10.0)
	var new_touch=role<0 and view.gesture[0]=="touch" and touch_stamp!=float(view.gesture[1])
	if new_touch: touch_stamp=float(view.gesture[1])
	if view.tip!="" and (tip_seen!=view.tip or new_touch):
		tip_seen=view.tip
		message(view.tip,4)
func message(s,secs=2.3):
	feedback=s
	feedback_until=clock+secs
func perform():
	if view.win!="": return
	var id=view.item
	bump=1
	if role<0:
		if view.rest!="":
			if view.rest=="sleep": send("wake")
			else: message("洗完澡才能出来。" if view.rest=="bath" else "还在单位上班……")
			return
		if (id.begins_with("door") or id.begins_with("pc")) and (view.focus<0 or not view.kids[view.focus].live):
			send("use",id);return
		if view.near_rest!="" and view.item=="" and view.focus<0:
			send("rest",view.near_rest)
			return
		if view.question>0:
			message("先把这道题讲完。")
		elif id=="pan" and view.phase=="cook":
			send("pan")
			if view.egg<Stove.CRACK: message("蛋刚下锅，先等蛋白凝住。")
			elif not view.flipped and view.egg<6: message("第一面还没熟，再煎一会儿。")
			elif view.flipped and view.egg<14: message("第二面还差一点。")
		elif id=="pan" and view.phase=="inspect": send("pan")
		elif view.focus>=0 and view.kids[view.focus].live:
			if view.stamina<Rules.CATCH_COST: message("体力不足，先去煎蛋或休息。")
			else: send("live",str(view.focus))
		elif id=="tv":
			send("touch")
		elif id=="panel":send("panel")
		else: message("对准正在偷玩的孩子抓现行；累了就去煎蛋、睡觉、洗澡或上班。")
	else:
		var k=view.kids[role]
		if k.bunk>=0 or k.act=="computer":send("leave")
		elif k.act=="desk":
			if k.cream: send("use","desk")
			else: send("leave")
		elif k.act=="game" and (id=="game" or id==""): send("pulse")
		elif id!="": send("use",id)
		elif k.hand!="":send("in_hand")
		elif k.posture=="sat":send("leave")
		else: message("走近家具，让准星对准它。")
func accusation():
	if role!=-1 or view.focus<0 or view.question>0 or view.rest!="":
		message("靠近并对准要指认的孩子。")
		return
	if view.stamina<Rules.NAME_COST:
		message("体力不足，指认要 %d 点。"%int(Rules.NAME_COST))
		return
	if view.shield[view.focus]:
		message(Rules.NAMES[view.focus]+"还委屈着呢，等一会儿再问。")
		return
	locked_target=view.focus
	capture(false)
func click(id):
	if id.begins_with("charge_"):
		send("name",str(locked_target)+":"+id.substr(7))
		locked_target=-1
		capture(true)
		return
	if id=="back_charge":
		locked_target=-1
		capture(true)
		return
	super.click(id)
	if id in ["keep","begin","again","solo_kid","solo_parent"]: capture(true)
	elif id in ["leave","exit","lan"]: capture(false)
func _unhandled_input(ev):
	if ev is InputEventMouseMotion:
		hover=get_local_mouse_position()
		if Input.mouse_mode==Input.MOUSE_MODE_CAPTURED and page=="play" and not confirm_leave and locked_target<0:
			if ev.screen_relative.length_squared()>0: look_blend=0
			az=wrapf(az-ev.screen_relative.x*.0025,-PI,PI)
			tilt=clampf(tilt-ev.screen_relative.y*.00235,-1.35,1.30)
	if ev is InputEventMouseButton and ev.pressed and ev.button_index==MOUSE_BUTTON_LEFT:
		if Input.mouse_mode!=Input.MOUSE_MODE_CAPTURED:
			for b in controls:
				if b[0].has_point(get_local_mouse_position()):
					click(b[1])
					return
		elif page=="play" and not view.is_empty(): perform()
	if not ev is InputEventKey or not ev.pressed or ev.echo: return
	if ev.keycode==KEY_ESCAPE:
		if locked_target>=0: click("back_charge")
		elif page=="play" and not view.is_empty() and view.win=="": click("keep" if confirm_leave else "leave")
		elif page!="menu": click("exit")
		return
	if page!="play" or view.is_empty() or view.win!="" or confirm_leave: return
	if locked_target>=0:
		var k={KEY_1:"tv",KEY_2:"ice",KEY_3:"game"}
		if k.has(ev.keycode): click("charge_"+k[ev.keycode])
		return
	match ev.physical_keycode:
		KEY_F1: control_help=not control_help
		KEY_E: perform()
		KEY_F:
			if role<0: accusation()
			else:send("in_hand")
		KEY_G:
			if role>=0:send("put_remote")
		KEY_SPACE:
			if role>=0:
				send("pulse")
				bump=1
		KEY_Q:
			if role>=0:
				var k=view.kids[role]
				if k.score<Rules.GOAL:message("还差 %d 快乐，就能帮同伴拖住家长。"%[Rules.GOAL-k.score])
				elif k.used:message("这局你已经问过一次了。")
				elif view.rest!="":message("家长正在忙，等家长回来再问。")
				elif not view.near_parent:message("你已满 60。再靠近家长，按 Q 问作业。")
				elif k.act not in ["roam","tv"]:message("先放下手里的事、离开座位，再问作业。")
				else:send("ask")
		KEY_1:
			if role>=0: send("talk","我一直在写作业！")
		KEY_2:
			if role>=0: send("talk","看他的嘴角！")
		KEY_M: muted=not muted

func card(x,y,w,h):
	draw_style_box(hud_paper,Rect2(x,y,w,h))
func strip(x,y,w,h,col=GLASS):
	box(x,y,w,h,col)
	box(x,y,3,h,GOLD)
func _draw():
	controls.clear()
	targets.clear()
	var live=page=="play" and view.has("yaw")
	if not live:
		draw_menu_3d()
		return
	if view.win!="":
		box(0,0,1280,720,Color(.055,.10,.092,.72))
		strip(423,88,434,546,NIGHT)
		txt(455,133,"暑 假 观 察 记 录    /    结 算",19,GOLD,true)
		txt(453,209,"今天打成平手" if view.win=="平局" else view.win+"赢啦！",39,MILK,true)
		txt(455,249,"孩子",15,MINT);txt(524,249,"剩余快乐",15,MINT);txt(622,249,"本局获得",15,MINT);txt(720,249,"查实活动",15,MINT)
		for i in 3:
			var y=286+i*48
			txt(455,y,Rules.NAMES[i],19,MILK,true)
			txt(541,y,str(view.kids[i].score),20,MILK)
			txt(645,y,str(view.totals[i]),20,GOLD,true)
			txt(720,y,Rules.LABEL.get(view.marked[i],"未查实"),18,MILK)
		txt(455,425,"被抓只清空剩余快乐，本局获得保留。",16,MINT)
		if mode!="client":button(454,465,370,48,"再过一个暑假","again","gold")
		else:txt(510,494,"等待房主开始下一局…",18,GOLD,true)
		button(454,546,370,40,"回到封面","exit")
		return
	var t=int(view.time)
	card(18,16,220 if role<0 else 238,80)
	txt(32,43,(view.name+"  ·  查实三个孩子") if role<0 else Rules.NAMES[role]+"  ·  每人攒到 60",19,MILK,true)
	card(1090,16,172,42)
	txt(1105,44,"%02d:%02d   ·   F1 帮助"%[int(t/60.0),t%60],17,MILK,true)
	if role>=0:
		var k=view.kids[role]
		for i in 3:
			var x=32+i*60
			txt(x,68,"%s %d"%[Rules.NAMES[i],view.kids[i].score],14,GOLD if i==role else MILK)
			bar(x,78,48,4,view.kids[i].score/60.,GOLD if i==role else MINT)
		if k.penalty>0: tag(522,20,"阳台罚站 · %d 秒"%ceili(k.penalty),ROSE)
		var where={"sleep":view.name+"在卧室睡觉","bath":view.name+"在洗澡","work":view.name+"上班去了"}
		if view.rest in where and not view.leaving: tag(503,20,where[view.rest],DARK)
		elif view.stamina==0.: tag(514,20,view.name+"累得直打哈欠",DARK)
		if k.act in ["tv","ice","game"]:
			card(18,105,205,43)
			txt(32,128,{"tv":"前面挡住了，换个位置" if view.tv_blocked else "看一段动画","ice":"吃雪糕 · 还剩 %d 口"%k.bites,"game":"双人过桥  ·  空格"}[k.act],15,MILK)
			bar(32,135,175,4,view.bridge/10. if k.act=="game" else ((3-k.bites)/3. if k.act=="ice" else k.prog/6.),GOLD)
	else:
		var sp=float(view.stamina)
		txt(32,68,"体力 %d"%roundi(sp),15,MILK,true)
		bar(101,59,123,7,sp/Rules.STAMINA_MAX,ROSE if sp<Rules.LOW else GOLD)
		var marks=[]
		for i in 3: marks.append(Rules.NAMES[i]+("✓" if view.marked[i]!="" else "○"))
		txt(32,88,"  ".join(marks),13,MINT)
		var stage="厨房 · 开火，磕蛋下锅" if view.egg<Stove.CRACK else ("厨房 · 这一面好了，翻面" if not view.flipped and view.egg>=6 else ("厨房 · 煎好了，出锅" if view.egg>=14 else ("厨房 · 正在煎第二面" if view.flipped else "厨房 · 正在煎第一面")))
		if view.phase=="cook" and view.burner and Space.flat(view.parent).distance_to(Vector2(stove.P.x,stove.P.z))>1.0: stage="蛋还在锅里 · 回灶台前看着"
		var cooking=view.phase=="cook" and view.burner
		var status=stage if cooking else ("正在讲题…" if view.question>0 else ("把蛋盛进盘里…" if view.gesture[0]=="serve" and view.stamp-float(view.gesture[1])<Stove.SERVE else "巡查中 · 抓现行 -%d，指认 -%d"%[int(Rules.CATCH_COST),int(Rules.NAME_COST)]))
		var rests={"sleep":"睡觉中 · 按 E 起床","bath":"洗澡中 · %d 秒"%ceili(Rules.REST.bath.done-view.rest_t),"work":"上班中 · %d 秒后到家"%ceili(Rules.REST.work.done-view.rest_t)}
		if view.rest in rests: status=("起身中…" if view.leaving else rests[view.rest])
		card(18,105,maxf(220,bold.get_string_size(status,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x+28),42)
		txt(32,130,status,15,MILK,true)
		if cooking: bar(32,136,190,4,view.egg/14.,GOLD)
	if role<0 or view.kids[role].act not in ["sit","desk","computer","tuck","nap","untuck"]:
		circ(640,360,4.2,Color(.07,.10,.09,.8))
		circ(640,360,2.5,GOLD if view.item!="" or view.focus>=0 else MILK)
	var prompt=""
	if role<0 and view.rest=="" and view.focus>=0:
		var kid=view.kids[view.focus]
		prompt=("E  抓现行（-%d）   /   "%int(Rules.CATCH_COST) if kid.live else "")+"F  指认"+Rules.NAMES[view.focus]+"（-%d）"%int(Rules.NAME_COST)
		if kid.cream: prompt+=" · 嘴角有奶油"
		if view.shield[view.focus]: prompt=Rules.NAMES[view.focus]+"还委屈着呢"
	elif role<0 and view.rest=="sleep" and not view.leaving: prompt="E  起床"
	elif role<0 and view.near_rest!="" and view.item=="":
		prompt={"sleep":"E  上床睡一会儿（每秒 +%d）"%int(Rules.REST.sleep.rate),"bath":"E  洗个澡（%d 秒，共 +%d）"%[int(Rules.REST.bath.done),int(Rules.REST.bath.rate*Rules.REST.bath.done+Rules.REST.bath.bonus)],"work":"E  出门上班（%d 秒后回家，体力回满）"%int(Rules.REST.work.done)}[view.near_rest]
	elif role<0 and view.item=="pan" and view.phase=="inspect": prompt="E  再煎一个蛋（煎的时候回体力）"
	elif role<0 and view.item=="pan":
		# Offer the turn only once this side is done, so the prompt never covers a raw egg.
		if view.phase=="cook" and ((not view.flipped and view.egg>=6) or view.egg>=14): prompt="E  "+("出锅装盘" if view.flipped else "翻面")
	elif view.item.begins_with("door"):
		var d=layout.doors[int(view.item.substr(4))]
		prompt="E  "+("推开" if d.goal>.5 else "合上")+d.label
	elif view.item.begins_with("pc"):prompt="E  "+("关电脑" if int(view.pc_mask)&(1<<int(view.item.substr(2))) else "开电脑")
	elif view.item.begins_with("arcade"):prompt="E  坐下玩《暑假公路》" if int(view.pc_mask)&(1<<int(view.item.substr(6))) else "E  开机玩《暑假公路》"
	elif view.item.begins_with("bed"):prompt="E  上床睡一会儿"
	elif view.item!="":
		prompt="E  "+{"pan":"出锅装盘" if view.flipped else "翻面","tv":"摸电视后盖" if role<0 else ("关电视" if view.tv_on else "开电视"),"panel":"按机身电源 · "+("关电视" if view.tv_on else "开电视"),"ice":"开冰箱拿一根雪糕","game":"拿起手柄","desk":"写作业 / 擦嘴","remote":"拿遥控器","sofa":"坐到沙发上","armchair":"坐到扶手椅上"}[view.item]
	if role>=0:
		match view.kids[role].act:
			"ice": prompt="正在咀嚼"
			"scoop": prompt="开冰箱 · 取雪糕 · 关门"
			"take_remote": prompt="拿起遥控器"
			"put_remote": prompt="放下遥控器"
			"seatwalk","sitsofa": prompt="坐到扶手椅上" if view.kids[role].slot>=3 else "坐到沙发上"
			"standsofa": prompt="从座位起身"
			"computer":
				var phase=int(view.road[view.kids[role].station])&3
				prompt=["空格 起跑 · A/D 或 ← → 转向 · E 起身","主动变道通过来车 +4 快乐 · A/D 或 ← → 转向 · E 起身","撞车啦！空格 重玩 · E 起身"][clampi(phase,0,2)]
			"bedwalk": prompt="走到床侧 · 移动可取消"
			"tuck": prompt="坐上床沿，躺到枕头上"
			"nap": prompt="E / WASD 起床"
			"untuck": prompt="撑起身，双脚落地"
			"game": prompt="空格 操作手柄  ·  移动放下"
			"approach": prompt="正在走到位置 · 移动可取消"
			"sit": prompt="扶桌坐下"
			"rise": prompt="起身离座"
			"desk": prompt="E 擦嘴 · WASD 离座" if view.kids[role].cream else "E / WASD 起身离座"
		var k=view.kids[role]
		if k.act in ["roam","tv","sofa"]:
			var options=[]
			if prompt!="":options.append(prompt)
			if k.hand=="ice":options.append("F 吃一口（剩 %d 口）"%k.bites)
			if k.hand=="remote":options.append("F 对准电视开关 · G 放下遥控器")
			if k.posture=="sat":options.append("WASD 起身")
			prompt="   /   ".join(options)
	if prompt!="":
		var width=bold.get_string_size(prompt,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+32
		card(1262-width,663,width,39)
		txt(1278-width,689,prompt,17,MILK,true)
	var note=feedback if clock<feedback_until else (recent_news if clock<news_until else "")
	if note!="":
		var size=font.get_string_size(note,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x
		card(18,663,minf(779,size+28),39)
		txt(32,689,note,16,MILK)
	if role>=0 and not control_help and clock<first_steps_until and view.kids[role].act=="roam" and view.kids[role].hand=="":
		card(18,105,334,46)
		txt(32,134,"先试试：走近茶几，对准遥控器按 E。",16,MILK)
	if control_help:
		card(18,160,382,148)
		txt(32,184,"WASD 走动  ·  鼠标环顾  ·  C 蹲低",16,MILK)
		txt(32,210,"E 交互  ·  "+("F 指认孩子" if role<0 else "空格 手柄  ·  Q 问题"),16,MILK)
		txt(32,236,"M 声音  ·  Esc 菜单"+("" if role<0 else "  ·  1 / 2 喊话"),16,MILK)
		txt(32,260,"F 手中物品 · G 放下遥控器" if role>=0 else "抓现行 -8；指认 -12，说错再扣 30",14,GOLD)
		txt(32,287,"三个孩子都到 60 即获胜 · F1 收起" if role>=0 else "煎蛋、睡觉、洗澡、上班都能恢复体力 · F1 收起",14,MINT)
	if role<0:
		# Tired eyes: the screen edges darken below 20 stamina, like the teacher's blur.
		dim=move_toward(dim,clampf((Rules.LOW-float(view.stamina))/Rules.LOW,0.,1.) if view.rest=="" else 0.,get_process_delta_time()*1.5)
		if dim>0.:
			for j in 6:
				var e=float(6-j)*18.
				var col=Color(.04,.05,.05,.11*dim)
				box(0,0,1280,e,col); box(0,720-e,1280,e,col); box(0,0,e,720,col); box(1280-e,0,e,720,col)
		if view.rest=="sleep" or (view.rest=="work" and not view.leaving):
			box(0,0,1280,720,Color(.02,.03,.03,.55*lie if view.rest=="sleep" else .82))
			if view.rest=="work": txt(520,330,"在单位上班……",30,MILK,true)
	if locked_target>=0 and (view.question>0 or view.rest!=""):
		locked_target=-1
		capture(true)
	if locked_target>=0 or confirm_leave:
		box(0,0,1280,720,Color(.04,.09,.08,.63))
		strip(405,201,470,305,NIGHT)
		if confirm_leave:
			txt(441,263,"暑假暂停一下" if mode=="solo" else "离开这局游戏？",30,MILK,true)
			txt(441,306,"局域网对局仍在进行。" if mode!="solo" else "继续时从原地出发。",18,MINT)
			button(440,354,174,51,"继续玩","keep","gold")
			button(653,354,178,51,"离开房间","exit")
		else:
			txt(439,267,Rules.NAMES[locked_target]+"，你刚才在做什么？",25,MILK,true)
			txt(439,306,"指认消耗 %d 体力，说错再扣 %d。"%[int(Rules.NAME_COST),int(Rules.WRONG_COST)],17,MINT)
			for i in 3: button(433+i*144,342,128,44,["1 电视","2 雪糕","3 玩游戏"][i],"charge_"+["tv","ice","game"][i],"gold")
			button(438,421,401,37,"再观察一下","back_charge")
func draw_menu_3d():
	box(0,0,451,720,NIGHT)
	box(448,0,4,720,GOLD)
	txt(47,60,"暑 假 家 庭 观 察 手 册",19,GOLD,true)
	txt(48,88,"S U M M E R    F I E L D    N O T E S",13,MINT,true)
	if page=="menu":
		txt(43,169,"电视怎么",55,MILK,true)
		txt(43,238,"是烫的？",63,GOLD,true)
		txt(49,291,"夏夜   /   晚饭后，抢电视",23,MILK,true)
		txt(49,330,"“作业写完，才能看电视。”",19,MINT)
		button(47,367,355,52,"当孩子  ·  趁机偷玩","solo_kid","gold")
		button(47,438,355,50,"当"+adult+"  ·  查个明白","solo_parent")
		button(47,509,172,37,"换成"+("爸爸" if adult=="妈妈" else "妈妈"),"adult")
		if OS.has_feature("web"):txt(230,534,"网页单人试玩",16,MINT)
		else:button(230,509,172,37,"局域网一起玩","lan","main")
		txt(49,610,"一名家长 / 三个孩子 / 空位由电脑补上",16,MINT)
	elif page=="lan":
		txt(48,177,"和朋友一起玩",36,MILK,true)
		button(53,216,341,53,"创建房间 · 我当"+adult,"host","gold")
		txt(65,330,"房主的局域网 IPv4 地址",17,MINT)
		button(53,410,341,46,"加入房间 · 我当孩子","join")
		draw_message(status,493)
		button(53,600,341,41,"回到封面","exit")
	elif page=="lobby":
		txt(48,177,"等人到齐",38,MILK,true)
		draw_message(status,235)
		if mode=="host":
			txt(55,362,"真人孩子  %d / 3"%peers.size(),23,MILK,true)
			button(53,412,341,54,"开始  ·  空位电脑补上","begin","gold")
		button(53,600,341,41,"离开房间","exit")
	else: txt(53,250,"正在走进客厅…",26,MILK)
	txt(49,676,"2000  /  七月二十三日  /  星期日",14,GOLD)
	tag(1062,35,"实景档案   /   01",DARK)
func draw_message(s,y):
	for i in range(0,s.length(),25): txt(53,y+int(i/25)*25,s.substr(i,25),17,MINT)

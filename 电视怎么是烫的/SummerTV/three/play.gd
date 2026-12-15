extends "res://scripts/main.gd"

const M=preload("res://three/metrics.gd")
const Spatial=preload("res://three/chase.gd")
var summer_room=preload("res://three/neighborhood.gd").new()
var call_selected=false
var kid_choice=0
var home_guide=false
var hint_at = 0.
var floor_plan=false
var relay_selected=false
var errand_selected=false
const RULE_NAMES=["自由暑假","家庭接力","小卖部跑腿","暑假来电"]
var whisper_target=-2 # -2 closed, -1 picking a sibling
var guest_rule=0
var finder=preload("res://three/room_finder.gd").new()
func close_link():
	finder.close()
	if foley_bus:foley_bus.reset()
	super.close_link()
func host():
	super.host()
	if mode=="host" and page=="lobby" and not OS.has_feature("web"):
		if not finder.listen():status+="（仍可用地址加入）"

var volume_step=4
var prefs_path="user://summer-room.cfg"
func choice():
	if call_selected:return 3
	return 2 if errand_selected else (1 if relay_selected else 0)
func choose(n):
	relay_selected=n==1;errand_selected=n==2;call_selected=n==3
func apply_volume():
	AudioServer.set_bus_volume_db(0,linear_to_db(maxf(.0001,volume_step*.25)))
	AudioServer.set_bus_mute(0,muted or volume_step==0)
func restore_prefs():
	var c=ConfigFile.new()
	if prefs_path!="" and c.load(prefs_path)==OK:
		choose(clampi(int(c.get_value("room","rule",0)),0,RULE_NAMES.size()-1))
		adult="爸爸" if c.get_value("room","adult","妈妈")=="爸爸" else "妈妈"
		volume_step=clampi(int(c.get_value("audio","step",4)),0,4);muted=bool(c.get_value("audio","muted",false))
	apply_volume()
func save_prefs():
	if prefs_path=="":return
	var c=ConfigFile.new();c.set_value("room","rule",choice())
	c.set_value("room","adult",preferred_adult);c.set_value("audio","step",volume_step);c.set_value("audio","muted",muted)
	if c.save(prefs_path)!=OK:push_warning("无法保存本机房规")
var preferred_adult="妈妈"
@rpc("authority","call_remote","reliable")
func room_rule(n:int):
	guest_rule=clampi(n,0,RULE_NAMES.size()-1)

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
const WIRE_TOP=["parent","name","phase","egg","window","cool","question","asked","marked","stock","bridge","time","win","msg","sn","fx","tip","yaw","low","item","focus","near_parent","stamp","gesture","served","sear","stamina","rest","rest_t","leaving","shield","near_rest","doors","broadcast","handle","road","totals","party","errand","claim","summer","chase"]
const WIRE_KID=["pos","act","near","live","cream","score","used","penalty","prog","pulse","since","gesture","pad","intent","hand","bites","bite_start","shelf","slot","posture","seat_time","hand_point","bunk","pencil","handle"]
var wire_peak=0
func send_snapshot(id):
	var link=multiplayer.multiplayer_peer as ENetMultiplayerPeer
	if not link or not multiplayer.get_peers().has(id):return
	var channel=link.get_peer(id)
	if not channel or channel.get_state()!=ENetPacketPeer.STATE_CONNECTED:return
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
	var raw=var_to_bytes([top,children]);var packed=raw.compress(FileAccess.COMPRESSION_FASTLZ)
	wire_peak=maxi(wire_peak,packed.size()+2);rpc_id(id,"snap_3d",packed,raw.size())
@rpc("authority","call_remote","unreliable_ordered",1)
func snap_3d(packed:PackedByteArray,raw_size:int):
	if mode!="client" or page!="play" or raw_size<=0 or raw_size>8192 or packed.is_empty() or packed.size()>8192:return
	var raw=packed.decompress(raw_size,FileAccess.COMPRESSION_FASTLZ)
	if raw.size()!=raw_size:return
	var pair=bytes_to_var(raw)
	if not pair is Array or pair.size()!=2 or not pair[0] is Array or not pair[1] is Array:return
	var top=pair[0];var children=pair[1]
	if top.size()!=WIRE_TOP.size()+2 or children.size()!=3:return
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

var closing_game = false
func _notification(what):
	if what != NOTIFICATION_WM_CLOSE_REQUEST or closing_game or not is_inside_tree():return
	if get_tree().auto_accept_quit:return
	closing_game=true
	set_process(false)
	set_physics_process(false)
	close_link()
	foley_bus.reset()
	audio.stop()
	# Let the audio server consume the stop commands before unloading the WAVs.
	await get_tree().create_timer(.2,true,false,true).timeout
	get_tree().quit()

func _exit_tree():
	if foley_bus:foley_bus.reset()
	if audio:audio.stop()
	finder.close()

func _ready():
	# Children only exchange input and snapshots with the parent authority.
	# Peer-to-peer relaying would announce a disconnect to other departing peers.
	if multiplayer is SceneMultiplayer:multiplayer.server_relay=false
	super._ready()
	if not OS.has_feature("web") and not ("--script" in OS.get_cmdline_args() or "-s" in OS.get_cmdline_args()):
		get_tree().auto_accept_quit=false
	if "--script" in OS.get_cmdline_args() or "-s" in OS.get_cmdline_args():prefs_path=""
	restore_prefs();preferred_adult=adult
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
	if layout.home00:
		room.add_child(summer_room)
		summer_room.install(room,actors,get_parent())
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
	round_data.calls=call_selected
	round_data.errands=errand_selected
	round_data.relay=relay_selected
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
	home_guide=false
	floor_plan=false
	cam.fov=71.
	whisper_target=-2
	confirm_leave=false
	locked_target=-1
	need_look=true
	last_sn=-1
	last_score=-1
	reward_until=0
	feedback=""
	tip_seen=""
	last_cam=Vector3.ZERO
	walking_speed=0.
	control_help=false
	first_steps_until=clock+14.
	hint_at=clock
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
	if mode=="host" and peers.has(id):rpc_id(id,"room_rule",choice())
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
func set_room_paused(paused):
	for voice in foley_bus.get_children():
		if voice is AudioStreamPlayer3D:voice.stream_paused=paused
	audio.stream_paused=paused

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
			if not confirm_leave and locked_target<0 and not floor_plan:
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
	if finder.server or finder.client:finder.poll(peers.size(),choice(),adult,page=="play")
	if cam==null: return
	var live=page=="play" and view.has("yaw")
	if live:layout.curtain_mask=view.chase[3]
	else:layout.curtain_mask=0
	bump=move_toward(bump,0,dt*3)
	if not live:
		cam.position=Vector3(3.15+sin(clock*.12)*.15,1.53,3.94)
		if layout.home00: cam.position=Vector3(4.15+sin(clock*.26)*.082,1.25,5.09)
		cam.look_at(Vector3(6.86,1.03,7.94) if layout.home00 else layout.items.tv)
		cam.fov=54.
		var locations=[Vector3(-1.48,0,-.05),layout.pads[1]*Vector3(1,0,1)+Vector3.BACK*.30,layout.chairs[2]*Vector3(1,0,1)+layout.desks[2]*Vector3(.37,0,.35),layout.pot*Vector3(1,0,1)+layout.cooker.z*Spatial.STAND]
		if layout.home00: locations[0]=Vector3(5.94,0,7.92)
		stove.update({"phase":"cook","flipped":false,"gesture":["",-10.],"pan_egg":true,"burner":true,"served":2,"sear":.5,"parent":Space.units(Vector2(locations[3].x,locations[3].z)),"yaw":[layout.cooker.get_euler().y,0.,0.,0.]},clock,dt)
		for i in 4:
			actors.perform_actor(i,locations[i],-1.06 if i==0 else 0.,["tv","game","desk","walk"][i],false,false,false,dt,clock,clock+1.,"press",fmod(clock,1.),1,false,adult)
		actors.room_pens[2].hide()
		get_node("../Apartment/Pad1").hide()
		if actors.loose_remote:
			actors.loose_remote.position=layout.remote_rest
			actors.loose_remote.show()
		screen_tv.set_shader_parameter("program_time",clock)
		screen_tv.set_shader_parameter("channel",1.0)
		if crt_spill:crt_spill.visible=true
		screen_game.set_shader_parameter("channel",2.0)
		screen_game.set_shader_parameter("crossing",fmod(clock*.1,1.0))
		if layout.home00:
			summer_room.curtains([],clock,dt,foley_bus,muted)
			summer_room.update([],clock,dt,true)
			foley_bus.ear_at=cam.position
			foley_bus.summer_sounds([],dt,muted or DisplayServer.get_name()=="headless",true)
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
		if r>=0:
			k.writing_at=view.kids[k.station].pencil
			k["startled"]=view.chase[0]==r or (view.shield[r] and k.penalty<=0)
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
			cam.fov=lerpf(cam.fov,32. if act=="computer" else (53. if seated_read else (77. if view.chase[7] else 71.)),1.-exp(-5.*dt))
			var jolt=actors.wave(ea,.20,.27,.31,.61) if r<0 and evt[0]=="recoil" else 0.
			cam.rotation=Vector3(lerpf(tilt,1.12+tilt*.15,bw)+jolt*.062,az,jolt*.026)
	if layout.home00 and view.has("summer"):
		summer_room.curtains(view.chase,contact_time,dt,foley_bus,muted or view.win!="")
		summer_room.update(view.summer,contact_time,dt if view.win=="" else 0.,false)
		foley_bus.summer_sounds(view.summer,dt,muted or view.win!="")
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
	if view.tip=="":tip_seen=""
	if view.tip!="" and tip_seen!=view.tip:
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
		if view.chase[0]>=0 and view.focus==view.chase[0]:
			send("tag");return
		if id.begins_with("curtain") or (view.focus<0 and (id.begins_with("door") or id.begins_with("pc") or Spatial.SWITCHES.has(id))):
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
		elif view.focus>=0:
			if view.chase[0]>=0:send("tag")
			elif view.stamina<Rules.CATCH_COST: message("体力不足，先去煎蛋或休息。")
			else: send("live",str(view.focus))
		elif id=="tv":
			send("touch")
		elif id=="panel":send("panel")
		else: message("对准正在偷玩的孩子抓现行；累了就去煎蛋、睡觉、洗澡或上班。")
	else:
		var k=view.kids[role]
		if k.bunk>=0 or k.act=="computer":send("leave")
		elif k.act=="desk":send("leave")
		elif k.act=="game":send("leave_pad")
		elif id!="": send("use",id)
		elif k.posture=="sat":send("leave")
		elif k.hand!="":return
		else: message("走近家具，让准星对准它。")
func accusation():
	if view.chase[0]>=0:return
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
	if id=="kid_choice":kid_choice=(kid_choice+1)%3;return
	if id=="guide":home_guide=not home_guide;return
	if id=="call_mode":choose(3);save_prefs();return
	if id=="solo_kid":play_solo(kid_choice);return
	if id=="exit":
		foley_bus.reset()
		home_guide=false
		floor_plan=false
	if id in ["leave","keep","exit"]:
		set_room_paused(id=="leave" and mode=="solo")
	if id=="discover" and page=="lan" and not OS.has_feature("web"):
		if not finder.scan():status="未能查找房间，可输入地址加入。"
		return
	if id.begins_with("found@") and page=="lan":
		var ip=id.trim_prefix("found@")
		if finder.addresses.has(ip) and finder.addresses[ip][0]<3:host_ip.text=ip;join_room()
		return
	if id=="house_rule":
		if page=="menu" or (page=="lobby" and mode=="host"):
			choose((choice()+1)%RULE_NAMES.size());save_prefs()
			if page=="lobby":
				for id2 in peers:rpc_id(id2,"room_rule",choice())
		return
	if id in ["vol_minus","vol_plus","mute"]:
		if id=="mute":muted=not muted
		else:volume_step=clampi(volume_step+(1 if id=="vol_plus" else -1),0,4);muted=false
		apply_volume();save_prefs();return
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
	if id=="adult":preferred_adult=adult;save_prefs()
	elif id=="exit":adult=preferred_adult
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
		elif page=="play" and not view.is_empty() and not floor_plan: perform()
	if not ev is InputEventKey or not ev.pressed or ev.echo: return
	if whisper_target!=-2 and page=="play" and not view.is_empty():
		if ev.keycode in [KEY_ESCAPE,KEY_T]:whisper_target=-2;return
		var digit=[KEY_1,KEY_2,KEY_3].find(ev.keycode)
		if digit>=0:
			if not view.claim[3]:whisper_target=-2;message("家长现在听不到。");return
			if whisper_target==-1:
				if digit!=role:whisper_target=digit
			else:send("whisper",str(whisper_target)+":"+str(digit));whisper_target=-2
			return
	if ev.keycode==KEY_ESCAPE:
		if home_guide:home_guide=false;return
		if floor_plan:floor_plan=false;return
		if locked_target>=0: click("back_charge")
		elif page=="play" and not view.is_empty() and view.win=="": click("keep" if confirm_leave else "leave")
		elif page!="menu": click("exit")
		return
	if page!="play" or view.is_empty() or view.win!="" or confirm_leave: return
	if floor_plan and ev.physical_keycode not in [KEY_F1,KEY_F2,KEY_M]:return
	if locked_target>=0:
		var k={KEY_1:"tv",KEY_2:"ice",KEY_3:"game"}
		if k.has(ev.keycode): click("charge_"+k[ev.keycode])
		return
	match ev.physical_keycode:
		KEY_T:
			if role>=0:
				if view.claim[3]:whisper_target=-1
				else:message("到醒着的家长身边说，等上一条线索查完。")
		KEY_R:
			if role>=0:send("pass_ice")
		KEY_F1:
			control_help=not control_help
			floor_plan=false
		KEY_F2:
			floor_plan=not floor_plan
			control_help=false
		KEY_V:
			if role>=0:
				if view.summer[11]>0: message("等 %d 秒再吹口哨。"%view.summer[11])
				elif view.summer[11]==-1:send("warn")
				else:message("看到附近的家长才能报信。")
		KEY_SHIFT: send("burst")
		KEY_E: perform()
		KEY_F:
			if role<0: accusation()
			elif view.kids[role].act=="desk":send("use","desk")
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
				elif k.act not in ["roam","tv"]:message("先离开座位，再问作业。")
				else:send("ask")
		KEY_1:
			if role>=0: send("talk","我一直在写作业！")
		KEY_2:
			if role>=0: send("talk","我来打掩护！")
		KEY_M: click("mute")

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
		if page=="menu":
			draw_summer_menu()
			return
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
		txt(455,425,"甩开家长 %d 次     帮忙解围 %d 次"%[view.chase[9],view.chase[8]],16,MINT)
		if view.summer[0]:txt(455,450,"电话约定 %d 次   家长接听 %d 次"%[view.summer[8],view.summer[9]],15,GOLD)
		if view.party[0]:txt(455,450,"本局完成 %d 次三人接力"%view.party[5],15,GOLD)
		if view.errand[0]:txt(455,450,"本局替同伴买了 %d 根冰棍"%view.errand[3],15,GOLD)
		if not view.summer[0] and not view.party[0] and not view.errand[0]:txt(455,450,"家长抓对 %d 次，冤枉了 %d 次"%[view.summer[13],view.summer[12]],15,GOLD)
		if mode!="client":button(454,465,370,48,"再过一个暑假","again","gold")
		else:txt(510,494,"等待房主开始下一局…",18,GOLD,true)
		button(454,546,370,40,"回到封面","exit")
		return
	var t=int(view.time)
	draw_summer_hud()
	card(18,16,220 if role<0 else 238,80)
	txt(32,43,(view.name+"  ·  抓到 %d 回"%view.summer[13]) if role<0 else Rules.NAMES[role]+"  ·  每人攒到 60",19,MILK,true)
	card(995,16,267,42)
	txt(1011,44,"%02d:%02d"%[int(t/60.0),t%60],20,ROSE if t<31 else GOLD,true)
	txt(1092,43,"F1 帮助    F2 户型图",16,MILK,true)
	if role>=0:
		var k=view.kids[role]
		for i in 3:
			var x=32+i*65
			txt(x,68,"%s %d"%[Rules.NAMES[i],view.kids[i].score],14,GOLD if i==role else MILK)
			bar(x,78,48,4,view.kids[i].score/60.,GOLD if i==role else MINT)
		if k.penalty>0: tag(522,20,"罚站 · %d 秒"%ceili(k.penalty),ROSE)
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
	if role<0 and view.chase[0]>=0 and view.focus==view.chase[0]:
		prompt="E  拉住"+Rules.NAMES[view.focus]
	elif view.item.begins_with("curtain"):
		var j=int(view.item.right(1))
		prompt="E  掀开门帘" if view.chase[3]&(1<<j) else "E  放下门帘"
	elif view.item=="assist":prompt="E  帮忙求情"
	elif role<0 and view.rest=="" and view.focus>=0:
		prompt="E  抓现行     F  指认"+Rules.NAMES[view.focus]
		if view.chase[0]>=0:prompt="E  拉住"+Rules.NAMES[view.focus] if view.chase[0]==view.focus else ""
		if view.shield[view.focus]: prompt=Rules.NAMES[view.focus]+"还委屈着呢"
	elif role<0 and view.rest=="sleep" and not view.leaving: prompt="E  起床"
	elif role<0 and view.near_rest!="" and view.item=="":
		prompt={"sleep":"E  上床睡一会儿（每秒 +%d）"%int(Rules.REST.sleep.rate),"bath":"E  洗个澡（%d 秒，共 +%d）"%[int(Rules.REST.bath.done),int(Rules.REST.bath.rate*Rules.REST.bath.done+Rules.REST.bath.bonus)],"work":"E  出门上班（%d 秒后回家，体力回满）"%int(Rules.REST.work.done)}[view.near_rest]
	elif role<0 and view.item=="pan" and view.phase=="inspect": prompt="E  再煎一个蛋（煎的时候回体力）"
	elif role<0 and view.item=="pan":
		# Offer the turn only once this side is done, so the prompt never covers a raw egg.
		if view.phase=="cook" and ((not view.flipped and view.egg>=6) or view.egg>=14): prompt="E  "+("出锅装盘" if view.flipped else "翻面")
	elif Spatial.SWITCHES.has(view.item):
		var options={"phone":"接玄关电话","fan":"关风扇" if view.summer[5] else "开风扇","tape":"按停录音机" if view.summer[6]>0 else "放磁带"}
		if role<0:
			options.phone="接电话，恢复 15 体力"
			options.fan="关闭风扇" if view.summer[5] else "开风扇"
			options.tape="停止放音" if view.summer[6]>0 else "放磁带"
		prompt="E  "+options[view.item]
		if view.item=="tape" and view.summer[6]==0 and view.summer[7]>0:prompt="磁带倒带中 · %d 秒"%view.summer[7]
	elif view.item.begins_with("door"):
		var d=layout.doors[int(view.item.substr(4))]
		prompt="E  "+("推开" if d.goal>.5 else "合上")+d.label
	elif view.item.begins_with("pc"):prompt="E  "+("关电脑" if int(view.pc_mask)&(1<<int(view.item.substr(2))) else "开电脑")
	elif view.item.begins_with("arcade"):prompt="E  坐下玩《暑假公路》" if int(view.pc_mask)&(1<<int(view.item.substr(6))) else "E  开机玩《暑假公路》"
	elif view.item.begins_with("bed"):prompt="E  上床睡一会儿"
	elif view.item!="":
		prompt="E  "+{"pan":"出锅装盘" if view.flipped else "翻面","tv":"摸散热口" if role<0 else "按机身开关","panel":"按机身电源 · "+("关电视" if view.tv_on else "开电视"),"ice":"开冰箱拿一根雪糕","game":"拿起手柄","desk":"坐下写作业","remote":"拿遥控器","sofa":"坐到沙发上","armchair":"坐到扶手椅上","change":"从碟里拿五角钱","kiosk":"付五角，买一根冰棍"}[view.item]
	if role>=0:
		match view.kids[role].act:
			"ice": prompt="正在咀嚼"
			"take_coin","coinwalk":prompt="伸手拿五角钱"
			"buy_ice","shopwalk":prompt="投钱，拿冰棍"
			"give_ice": prompt="递出雪糕"
			"receive_ice": prompt="接过雪糕"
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
			"game": prompt="空格 操作手柄  ·  E 放下"
			"approach": prompt="正在走到位置 · 移动可取消"
			"sit": prompt="扶桌坐下"
			"rise": prompt="起身离座"
			"desk": prompt="E 离座  ·  F 用纸巾"
		var k=view.kids[role]
		if k.act in ["roam","tv","sofa"]:
			var options=[]
			if prompt!="":options.append(prompt)
			var pass_hint=int(view.party[6]);var other=int(view.party[7])
			if pass_hint==1:options.append("R 递给"+Rules.NAMES[other])
			elif pass_hint==2:options.append(Rules.NAMES[other]+"递来雪糕 · R 接过")
			elif pass_hint==3:options.append("等"+Rules.NAMES[other]+"接过")
			if k.hand=="ice":options.append("F 吃一口（剩 %d 口）"%k.bites)
			if k.hand=="remote":options.append("F 遥控开关   G 放下")
			if k.posture=="sat":options.append("WASD 起身")
			prompt="   /   ".join(options)
	if prompt!="":
		var width=bold.get_string_size(prompt,HORIZONTAL_ALIGNMENT_LEFT,-1,17).x+32
		card(1262-width,663,width,39)
		txt(1278-width,689,prompt,17,MILK,true)
	if role>=0 and view.claim[3] and not confirm_leave and not control_help and not floor_plan:
		card(18,319,241,37);txt(32,344,"T　跟家长说句悄悄话",15,GOLD,true)
	if whisper_target!=-2:
		if not view.claim[3]:whisper_target=-2
		else:
			card(350,441,580,80)
			var who=[]
			for j in 3:
				if j!=role:who.append(str(j+1)+" "+Rules.NAMES[j])
			txt(375,470,"你想说谁？　"+"　".join(who) if whisper_target==-1 else "你说%s刚才：　1 看电视　2 吃冰棍　3 玩游戏"%Rules.NAMES[whisper_target],19,MILK,true)
			txt(375,500,"可以说真话，也可以打掩护。T / Esc 取消",15,MINT)
	if role<0 and view.claim[0]>=0 and locked_target<0 and not confirm_leave and not control_help:
		card(18,158,397,63)
		txt(32,182,Rules.NAMES[view.claim[0]]+"悄悄说："+Rules.NAMES[view.claim[1]]+"刚才"+["看电视","吃冰棍","玩游戏"][view.claim[2]],17,GOLD,true)
		txt(32,205,"只是说法；你得自己去看，或者凭线索指认。",15,MILK)
	var note=feedback if clock<feedback_until else (recent_news if clock<news_until else "")
	if note!="" and not floor_plan:
		var size=font.get_string_size(note,HORIZONTAL_ALIGNMENT_LEFT,-1,16).x
		card(18,663,minf(779,size+28),39)
		txt(32,689,note,16,MILK)
	if role>=0 and view.party[0] and not control_help:
		card(18,159,325,60)
		var writer=int(view.party[1])
		txt(32,181,("接力成功 %d 次"%view.party[5]) if writer<0 and view.party[5]>0 else ("家庭接力 · 写作业打掩护" if writer<0 else "%s打掩护 · 剩 %d 秒"%[Rules.NAMES[writer],view.party[2]]),15,GOLD,true)
		var info="写作业 3 秒，给另两人开窗口"
		if writer>=0:
			var tv=int(view.party[3]);var game=int(view.party[4])
			if tv!=0 and tv==game:
				var waiting=7 & ~(tv | (1<<writer))
				info="还要另一位："+Rules.NAMES[roundi(log(waiting)/log(2.))]+"看动画或玩游戏" if waiting in [1,2,4] else "再换一位同伴接力"
			else:
				var on_tv=Rules.NAMES[view.party[9]]+"看动画";var on_game=Rules.NAMES[view.party[10]]+"去超车"
				for i in 3:
					if tv&(1<<i):on_tv=Rules.NAMES[i]+"看过了"
					if game&(1<<i):on_game=Rules.NAMES[i]+"玩过了"
				info=on_tv+"  /  "+on_game
		elif int(view.party[8])>0:info="歇口气，%d 秒后可以再打掩护"%view.party[8]
		txt(32,204,info,14,MILK)
	elif role>=0 and view.errand[0] and not control_help:
		card(18,159,306,63);txt(32,182,"小卖部跑腿 · 已分享 %d 根"%view.errand[3],16,GOLD,true)
		var todo="餐桌找零碟 · 还剩 %d 枚五角"%view.errand[1]
		if view.kids[role].hand=="coin":todo="从入户门出去，到楼道尽头的柜台按 E"
		elif view.kids[role].hand=="ice":todo="自己吃，或靠近同伴按 R 递给对方"
		elif view.errand[1]==0:todo="零钱用完了，电视和游戏机仍能玩"
		txt(32,205,todo,14,MILK)
	elif role>=0 and not control_help and view.kids[role].score>=Rules.GOAL and not view.kids[role].used and not confirm_leave:
		card(18,159,275,42);txt(32,185,"你已满快乐 · 靠近家长按 Q 帮同伴",15,GOLD,true)
	if role>=0 and not view.errand[0] and not control_help and clock<first_steps_until and view.kids[role].act=="roam" and view.kids[role].hand=="":
		card(18,105,334,46)
		var hint="走近茶几，对准遥控器按 E。"
		if view.summer[0]:hint="电话在玄关鞋柜上。按 F2 看路线。"
		elif clock-hint_at>7.:hint="靠近电视正面，按 E 也能开机。"
		txt(32,134,hint,16,MILK)
	if control_help:
		card(18,160,422,181)
		txt(32,318,"Shift 冲刺　V 示警　E 拉门帘或帮同伴解围" if role>=0 else "Shift 冲刺　E 拉门帘或追上拉住孩子",15,GOLD)
		txt(32,184,"WASD 走动  ·  鼠标环顾  ·  C 蹲低",16,MILK)
		txt(32,210,"E 交互  ·  "+("F 指认孩子" if role<0 else "空格 手柄  ·  Q 问题"),16,MILK)
		txt(32,236,"M 声音  ·  Esc 菜单"+("" if role<0 else "  ·  T 悄悄话  ·  1 / 2 喊话"),16,MILK)
		txt(32,260,"F 手中物品 · G 放遥控器 · R 递／接雪糕" if role>=0 else "抓现行 -8；指认 -12，说错再扣 30",14,GOLD)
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
	if floor_plan and not confirm_leave and locked_target<0 and whisper_target==-2:draw_floor_plan()
	if locked_target>=0 or confirm_leave:
		box(0,0,1280,720,Color(.04,.09,.08,.63))
		strip(405,201,470,305,NIGHT)
		if confirm_leave:
			txt(441,263,"暑假暂停一下" if mode=="solo" else "离开这局游戏？",30,MILK,true)
			txt(441,306,"局域网对局仍在进行。" if mode!="solo" else "继续时从原地出发。",18,MINT)
			button(440,354,174,51,"继续玩","keep","gold")
			button(653,354,178,51,"离开房间","exit")
			button(440,421,185,39,fullscreen_caption(),"fullscreen","main")
			button(635,421,36,39,"−","vol_minus");button(676,421,113,39,"静音" if muted else "音量 %d%%"%(volume_step*25),"mute");button(794,421,37,39,"+","vol_plus")
		else:
			txt(439,267,Rules.NAMES[locked_target]+"，你刚才在做什么？",25,MILK,true)
			txt(439,306,"指认后要追上他。猜错会扣体力。",17,MINT)
			for i in 3: button(433+i*144,342,128,44,["1 电视","2 雪糕","3 玩游戏"][i],"charge_"+["tv","ice","game"][i],"gold")
			button(438,421,401,37,"再观察一下","back_charge")
func draw_menu_3d():
	box(0,0,451,720,NIGHT)
	box(448,0,4,720,GOLD)
	txt(47,60,"暑 假 家 庭 观 察 手 册",19,GOLD,true)
	txt(48,88,"S U M M E R    F I E L D    N O T E S",13,MINT,true)
	if page=="lan":
		txt(48,177,"和朋友一起玩",36,MILK,true)
		button(53,216,341,53,"创建房间 · 我当"+adult,"host","gold")
		txt(65,330,"房主的局域网 IPv4 地址",17,MINT)
		button(53,410,341,46,"加入房间 · 我当孩子","join")
		button(53,467,341,33,"正在找同网房间…" if finder.client else "查找同一局域网的房间","discover","main")
		if not finder.addresses.is_empty():
			var idx=0
			for ip in finder.addresses:
				var row=finder.addresses[ip];var caption=("%s · %s · %d/3"%["爸爸" if row[2] else "妈妈",RULE_NAMES[row[1]],row[0]])+(" · 已满" if row[0]>=3 else (" · 中途加入" if row[3] else " · 加入"))
				button(53,505+idx*29,341,27,caption,"found@"+ip,"light",row[0]<3);idx+=1
				if idx==3:break
		elif finder.scanned and not finder.client:draw_message("没有找到房间，仍可输入地址加入。",535)
		else:draw_message(status,535)
		button(53,600,341,41,"回到封面","exit")
	elif page=="lobby":
		txt(48,177,"等人到齐",38,MILK,true)
		draw_message(status,235)
		if mode=="host":
			txt(55,362,"真人孩子  %d / 3"%peers.size(),23,MILK,true)
			button(53,412,341,54,"开始  ·  空位电脑补上","begin","gold")
			button(53,484,341,38,"本局："+RULE_NAMES[choice()],"house_rule","main")
		else:txt(55,369,"本局规则："+RULE_NAMES[guest_rule],20,GOLD,true)
		button(53,600,341,41,"离开房间","exit")
	else: txt(53,250,"正在走进客厅…",26,MILK)
	txt(49,676,"2000  /  七月二十三日  /  星期日",14,GOLD)
	tag(1062,35,"实景档案   /   01",DARK)
func draw_message(s,y):
	for i in range(0,s.length(),25): txt(53,y+int(i/25)*25,s.substr(i,25),17,MINT)

func draw_summer_hud():
	if confirm_leave or locked_target>=0 or control_help or floor_plan or not view.has("summer"):return
	var s = view.summer
	var right_y=70
	if s[0]:
		var title="暑假来电"
		var info="铃响时，到玄关鞋柜接电话"
		if s[1]==1:
			title="电话响了！  %d 秒" % s[2]
			info="大门旁的绿电话 · 空手按 E" if role>=0 else "抢先接听，补 15 体力"
			var here=Vector2(-100.,0.)
			if not cam.is_position_behind(Spatial.SWITCHES.phone):
				here=cam.unproject_position(Spatial.SWITCHES.phone)
			var local=cam.to_local(Spatial.SWITCHES.phone)
			var dist=cam.global_position.distance_to(Spatial.SWITCHES.phone)
			if dist>1.1:
				var direction="←" if local.x<0. else "→"
				if local.z<0. and absf(local.x)<-local.z*.3:direction="↑"
				var target=Vector2(clampf(here.x,100,1180),clampf(here.y-52,175,594))
				if local.z>0.:target=Vector2(102 if local.x<0. else 1178,360)
				card(target.x-75,target.y-17,150,34)
				txt(target.x-63,target.y+6,"%s  玄关电话  %.1f 米"%[direction,dist],14,GOLD,true)
		elif s[1]==2:
			title="%s接了电话  ·  %d 秒"%[Rules.NAMES[s[3]],s[2]]
			info=("等另外一个孩子" if role==s[3] else "轮到你们了，")+Spatial.JOBS[s[4]]
		elif role<0:info="接听 %d 次 · 赶在孩子前面接"%s[9]
		else:info="已完成 %d 次 · 接电话和帮忙各 +10"%s[8]
		card(966,right_y,296,64)
		txt(980,right_y+23,title,17,GOLD,true)
		txt(980,right_y+49,info,14,MILK)
		right_y+=75
	draw_chase_hud()
	if role>=0:
		if s[10]>0:
			var y=289.-(1.25-clampf(reward_until-clock,0.,1.25))*22.
			card(567,y-29,146,41)
			txt(584,y,"快乐  +%d"%s[10],22,GOLD,true)
		if s[11]==-1:
			card(18,264,256,37);txt(32,288,"V   吹口哨，提醒其他人",15,MILK,true)

func menu_key(x,y,w,h,label,id,accent=false):
	var bounds=Rect2(x,y,w,h)
	var over=bounds.has_point(hover)
	var bg=Color("b5432b") if accent else Color("205850")
	if over:bg=bg.lightened(.11)
	var style=StyleBoxFlat.new()
	style.set_corner_radius_all(6)
	style.bg_color=Color("402d2170")
	draw_style_box(style,Rect2(x+1,y+3,w,h))
	style=style.duplicate();style.bg_color=bg
	draw_style_box(style,bounds)
	var fs=20 if h>=46 else 16
	var width=bold.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x
	txt(x+(w-width)*.5,y+h*.5+fs*.35,label,fs,MILK,true)
	if over:line(x+10,y+h-4,x+w-10,y+h-4,GOLD,2)
	controls.append([bounds,id])

func draw_summer_menu():
	# A stitched exercise book, with a date stamp and hand-ruled lines.
	var red=Color("ae3829")
	var pine=Color("174942")
	var soft=Color("537366")
	var rule=Color("9cbfbb75")
	box(0,0,463,720,Color("30221e40"))
	box(0,0,454,720,Color("fff2d6"))
	for x in range(0,453,9):
		for y in range(x%8,720,19):box(x,y,1,1,Color("a36a3026"))
	for y in range(72,720,28):box(21,y,431,1,rule)
	box(0,0,17,720,pine);box(19,0,2,720,soft)
	box(36,0,1,720,Color("d85a445c"))
	box(450,0,4,720,Color("e2caa5"))
	for y in range(46,700,57):
		circ(15,y,4.5,Color("143931"));line(0,y,15,y,Color("baa376"),2)
	txt(56,49,"暑  假  作  业",19,pine,true)
	txt(255,49,"2000 年 7 月 23 日",16,soft,true)
	line(54,65,418,65,pine,2)
	if home_guide:
		txt(55,121,"怎么玩",36,pine,true)
		var sections=[
			["当孩子", "看动画片，吃雪糕，或者去卧室玩电脑。", "每人攒够 60。被抓扣 18，同伴能来解围。"],
			["当家长", "近身 E 抓现行。事后按 F 选人指认。", "三人各抓一次，或抓够四次且涉及两人。"],
			["绕路与追逐", "Shift 冲刺，E 放门帘。主卧、小宝房互通。", "甩开视线两秒半，或撑过七秒就脱身。"],
			["暑假来电", "玄关的电话响了，空手靠近，瞄准按 E。", "一个接，另一个完成约定，两人各加 10。"]]
		for j in sections.size():
			var y=173+j*106
			txt(55,y,sections[j][0],19,red,true)
			txt(55,y+30,sections[j][1],16,pine);txt(55,y+55,sections[j][2],16,pine)
		txt(56,604,"WASD 走路，鼠标转身，F1 帮助，F2 户型图。",15,soft)
		menu_key(54,638,362,48,"回到封面","guide")
		return
	txt(53,139,"电视怎么",57,pine,true)
	txt(52,211,"是烫的？",65,red,true)
	line(56,226,288,222,red,3);line(70,230,267,225,red,1)
	# Two aerials, an old picture tube and its channel knobs.
	line(339,130,319,102,pine,3);line(339,130,376,93,pine,3)
	circ(319,102,3,red);circ(376,93,3,red)
	frame(301,130,107,76,Color("ca8050"),pine,3)
	frame(308,137,73,61,Color("224b49"),pine,2)
	for j in 5:box(314+12*j,144,12,37,[Color("efcf79"),Color("85bcb1"),Color("de8461"),Color("d3a3a3"),Color("789c8a")][j])
	for j in 2:
		circ(394,148+j*19,7,pine);line(391,151+j*19,397,145+j*19,CREAM_INK,2)
		box(316+j*66,207,14,5,pine)
	for j in 4:line(387,179+j*4,401,179+j*4,pine,1.5)
	txt(55,263,"“我去煎个蛋，你们仨好好写作业。”",18,soft,true)
	menu_key(54,291,362,52,"当"+Rules.NAMES[kid_choice]+"   ·   偷看动画片","solo_kid",true)
	menu_key(54,356,362,52,"当"+adult+"   ·   抓现行","solo_parent")
	menu_key(54,427,174,37,"换成"+Rules.NAMES[(kid_choice+1)%3],"kid_choice")
	menu_key(242,427,174,37,"换成"+("爸爸" if adult=="妈妈" else "妈妈"),"adult")
	menu_key(54,479,214,41,"换玩法 · "+RULE_NAMES[choice()],"house_rule")
	menu_key(280,479,136,41,"已选来电" if choice()==3 else "暑假来电","call_mode",choice()!=3)
	var guides=["六分钟，三个孩子都攒够 60 快乐就赢。","一个写作业打掩护，另两个看电视、玩游戏。","拿五角钱去小卖部。买回冰棍，分着吃。","玄关电话响了。一个接，另一个帮忙。"]
	txt(55,556,guides[choice()],16,pine,true)
	if not OS.has_feature("web"):menu_key(54,581,174,40,"局域网联机","lan")
	else:txt(61,608,"网页单人版",16,soft)
	menu_key(242,581,174,40,"怎么玩","guide")
	menu_key(54,636,174,36,fullscreen_caption(),"fullscreen")
	menu_key(242,636,174,36,"打开声音" if muted or volume_step==0 else "静音","vol_plus" if volume_step==0 else "mute")
	txt(56,704,"空位由电脑补上。Esc 菜单",14,soft)
	txt(349,704,"v1.3.0",14,soft,true)

const CREAM_INK=Color("fff2d6")

func draw_floor_plan():
	if not layout.home00:return
	var ink=Color("284b46")
	var red=Color("b13c2c")
	var origin=Vector2(444,253)
	var scale_px=23.
	var paper=Rect2(269,45,742,625)
	draw_rect(paper.grow(5),Color("122c2ac7"))
	draw_rect(paper,Color("fcf1d5"))
	for y in range(54,666,18):box(271,y,737,1,Color("b5d6d347"))
	txt(302,87,"我 家 的 平 面 图",25,ink,true)
	txt(752,85,"F2 收起  ·  时间照常走",15,red,true)
	line(302,102,977,102,ink,2)
	var names={"EastPass":"","EndPass":"","Kitchen":"厨房","Dining":"餐厅","Entry":"玄关","Middle":"过道","Bath":"浴室","Granny":"姐姐房","School":"大宝房","Parents":"主卧","Lounge":"客厅","Balcony":"阳台","SouthBed":"小宝房","Landing":"楼道"}
	for id in names:
		var area:Rect2=layout.room_bounds[id]
		var pos=origin+area.position*scale_px
		var size=area.size*scale_px
		draw_rect(Rect2(pos,size),Color("f5d396") if id=="Lounge" else Color("e0e7cf"))
		draw_rect(Rect2(pos,size),ink,false,1.7)
		var label=names[id]
		var w=bold.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x
		txt(pos.x+(size.x-w)*.5,pos.y+size.y*.48+6,label,15,ink,true)
	# The lounge and the hall share an open arch, not a swinging door.
	for opening in [[Vector2(3.31,5.20),Vector2(8.37,5.20)],[Vector2(2.48,3.60),Vector2(5.62,3.60)],[Vector2(2.46,1.78),Vector2(2.46,5.12)]]:
		draw_line(origin+opening[0]*scale_px,origin+opening[1]*scale_px,Color("fcf1d5"),3.)
	for j in Space.PASSAGES.size():
		var center=origin+Space.PASSAGES[j]*scale_px
		var side=Vector2.DOWN*Space.CLEAR_WIDTH[j]*scale_px*.5
		draw_line(center-side,center+side,Color("fcf1d5"),5.)
		draw_line(center-Vector2(12,0),center+Vector2(12,0),red,2.)
		for sign_x in [-1,1]:
			var tip=center+Vector2(12*sign_x,0)
			for sign_y in [-1,1]:draw_line(tip,tip+Vector2(-4*sign_x,4*sign_y),red,2.)
	for door in layout.doors:
		var gap=origin+Spatial.xz(door.anchor)*scale_px
		var closed=door.open_axis.rotated(Vector3.UP,door.angle)
		var end=gap+Spatial.xz(closed)*(door.length*scale_px)
		draw_line(gap,end,Color("90aa92") if door.goal>.5 else Color("fcf1d5"),4.)
	var pins=[Spatial.SWITCHES.phone,Spatial.SWITCHES.tape,Spatial.SWITCHES.fan,layout.fridge,layout.items.game,layout.tv_center,layout.errands_at.kiosk]
	var labels=["玄关电话","录音机","落地扇","冰箱","双人游戏机","电视机","小卖部"]
	if not view.errand[0]:pins.pop_back()
	for j in pins.size():
		var at=origin+Spatial.xz(pins[j])*scale_px
		if j==1: at+=Vector2(0,-3)
		var active=j==0 and view.summer[1]==1
		var paint=red if active else ink
		if active:circ(at.x,at.y,14.+sin(clock*6.)*2.,Color("f7ad4e"))
		circ(at.x,at.y,9.,paint)
		txt(at.x-4,at.y+5,str(j+1),13,MILK,true)
		var y=168+j*39
		circ(835,y-5,10,paint)
		txt(831,y,str(j+1),13,MILK,true)
		txt(855,y,labels[j],16,paint,true)
	var me=Space.flat(view.parent if role<0 else view.kids[role].pos)
	if role<0 and view.rest=="work":me=layout.marks.OutsideEntry
	var spot=origin+me*scale_px
	var front=Vector2.UP.rotated(-az)
	var right=front.orthogonal()
	draw_colored_polygon(PackedVector2Array([spot+front*14.,spot-front*7.+right*7.,spot-front*4.,spot-front*7.-right*7.]),red)
	txt(828,475,"红箭头是你",16,red,true)
	txt(827,502,"箭头指向正前方",14,ink)
	txt(303,641,"两侧门帘能挡视线。穿过去有声音，按 E 可以拉开或放下。",16,ink)

func draw_chase_hud():
	var chase=view.chase
	var who=int(chase[0])
	if who>=0:
		var title=Rules.NAMES[who]+"，站住！"
		if role==who:title="甩开"+view.name
		elif role<0:title="追上"+Rules.NAMES[who]+"  ·  E 拉住"
		else:title=Rules.NAMES[who]+"在引开家长"
		card(482,72,316,63)
		txt(498,97,title,17,MILK,true)
		txt(731,97,"%.1f 秒"%(chase[1]*.1),15,GOLD)
		bar(498,108,284,6,chase[1]/(Spatial.CHASE_TIME*10.),GOLD)
		if chase[2]>0:bar(498,119,284,5,chase[2]/(Spatial.HIDE_TIME*10.),MINT)
	if who>=0 or chase[6]>0:
		var label="Shift  冲刺" if chase[6]==0 else "冲刺  %d 秒"%chase[6]
		card(1110,613,152,37)
		txt(1126,638,label,16,GOLD if chase[6]==0 else MILK,true)

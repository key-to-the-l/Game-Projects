extends "res://scripts/art.gd"

const Rules=preload("res://scripts/round.gd")
const PORT=24781
var round_data=Rules.new()
var view={}
var page="menu"
var role=0
var adult="妈妈"
var mode="solo"
var peers={}
var controls=[]
var targets=[]
var target=0
var host_ip:LineEdit
var status=""
var clock=0.0
var net_timer=0.0
var last_sn=-1
var last_score=-1
var reward_until=0.0
var audio:AudioStreamPlayer
var tones={}
var muted=false
var confirm_leave=false
var hover=Vector2(-1,-1)

# Keep the drawing/input canvas at 1280 x 720; only the OS window changes.
var before_fullscreen=Window.MODE_WINDOWED
var windowed_rect=Rect2i()

func is_game_fullscreen()->bool:
	return get_window().mode in [Window.MODE_FULLSCREEN,Window.MODE_EXCLUSIVE_FULLSCREEN]

func fullscreen_caption()->String:
	var caption="退出全屏" if is_game_fullscreen() else "全屏"
	return caption if OS.has_feature("web") else caption+"  ·  F11"

func toggle_fullscreen():
	if DisplayServer.get_name()=="headless":return
	var win=get_window()
	if is_game_fullscreen():
		win.mode=before_fullscreen
		if before_fullscreen==Window.MODE_WINDOWED and not OS.has_feature("web") and windowed_rect.has_area():
			win.size=windowed_rect.size
			win.position=windowed_rect.position
	else:
		before_fullscreen=Window.MODE_MAXIMIZED if win.mode==Window.MODE_MAXIMIZED else Window.MODE_WINDOWED
		if win.mode==Window.MODE_WINDOWED:windowed_rect=Rect2i(win.position,win.size)
		win.mode=Window.MODE_FULLSCREEN
	queue_redraw()

func _input(ev):
	if not ev is InputEventKey or not ev.pressed or ev.echo or ev.ctrl_pressed or ev.meta_pressed:return
	var alt_enter=ev.alt_pressed and ev.keycode in [KEY_ENTER,KEY_KP_ENTER]
	# F11 belongs to the browser chrome on Web. The in-game button still works there.
	var f11=not OS.has_feature("web") and not ev.alt_pressed and ev.keycode==KEY_F11
	if alt_enter or f11:
		get_viewport().set_input_as_handled()
		toggle_fullscreen()

func _ready():
	init_art()
	audio=AudioStreamPlayer.new()
	add_child(audio)
	for key in {"tap":490,"pan":280,"caught":155,"wrong":118,"steps":205,"ask":685,"finish":825,"start":440}:
		var hz={"tap":490,"pan":280,"caught":155,"wrong":118,"steps":205,"ask":685,"finish":825,"start":440}[key]
		tones[key]=tone(hz)
	host_ip=LineEdit.new()
	host_ip.position=Vector2(955,348)
	host_ip.size=Vector2(267,39)
	host_ip.text="127.0.0.1"
	host_ip.placeholder_text="房主的 IPv4 地址"
	host_ip.add_theme_font_override("font",font)
	host_ip.add_theme_font_size_override("font_size",17)
	host_ip.hide()
	add_child(host_ip)
	multiplayer.peer_connected.connect(peer_in)
	multiplayer.peer_disconnected.connect(peer_out)
	multiplayer.connected_to_server.connect(func(): status="已连接，正在领取暑假日记…")
	multiplayer.connection_failed.connect(func(): network_fail("没连上房主。请检查地址，确认双方在同一局域网。"))
	multiplayer.server_disconnected.connect(func(): network_fail("房主已离开。"))
	view=round_data.snapshot(0)

func tone(hz):
	var clip=AudioStreamWAV.new()
	clip.format=AudioStreamWAV.FORMAT_16_BITS
	clip.mix_rate=22050
	var data=PackedByteArray()
	var n=4851
	data.resize(n*2)
	for i in n:
		var t=float(i)/22050.0
		var f=hz*(1.0 if i<n/2 else 1.25)
		var env=minf(1,t*100)*pow(1.0-float(i)/n,2)
		data.encode_s16(i*2,int(sin(TAU*f*t)*4800*env))
	clip.data=data
	return clip

func new_round():
	round_data=Rules.new()
	round_data.parent_name=adult
	round_data.parent_bot=(role>=0)
	if mode=="solo" and role>=0: round_data.humans[role]=true
	for id in peers: round_data.humans[peers[id]]=true
	view=round_data.snapshot(role)
	last_sn=-1
	last_score=-1
	reward_until=0.0
	target=0
	confirm_leave=false
	page="play"
	host_ip.hide()

func play_solo(r):
	close_link()
	mode="solo"
	role=r
	new_round()

func close_link():
	if multiplayer.multiplayer_peer!=null:
		multiplayer.multiplayer_peer.close()
	multiplayer.multiplayer_peer=null
	peers.clear()

func network_fail(msg):
	close_link()
	mode="solo"
	page="lan"
	confirm_leave=false
	status=msg
	host_ip.show()

func host():
	close_link()
	var link=ENetMultiplayerPeer.new()
	# Three playable slots; an extra handshake can return an explicit room-full message.
	if link.create_server(PORT,8)!=OK:
		network_fail("房间创建失败，端口可能已占用。")
		return
	multiplayer.multiplayer_peer=link
	mode="host"
	role=-1
	page="lobby"
	var ips=Array(IP.get_local_addresses()).filter(func(a): return a.count(".")==3 and not a.begins_with("127.") and not a.begins_with("169.254"))
	status="房主地址："+(", ".join(ips) if ips.size()>0 else "127.0.0.1")
	host_ip.hide()

func join_room():
	var ip=host_ip.text.strip_edges()
	if not ip.is_valid_ip_address():
		status="请输入房主的局域网 IP 地址。"
		return
	close_link()
	var link=ENetMultiplayerPeer.new()
	if link.create_client(ip,PORT)!=OK:
		network_fail("连接失败。")
		return
	mode="client"
	page="lobby"
	role=0
	status="正在连接 "+ip+" …"
	host_ip.hide()
	multiplayer.multiplayer_peer=link

func peer_in(id):
	if mode!="host": return
	for slot in 3:
		if not peers.values().has(slot):
			peers[id]=slot
			if page=="play": round_data.humans[slot]=true
			rpc_id(id,"assign_seat",slot,adult)
			if page=="play": rpc_id(id,"begin_remote")
			return
	rpc_id(id,"room_full")
	retire_refused_peer(id,multiplayer.multiplayer_peer)

func retire_refused_peer(id,link):
	await get_tree().create_timer(2.,true,false,true).timeout
	if mode=="host" and multiplayer.multiplayer_peer==link and multiplayer.get_peers().has(id) and not peers.has(id):
		link.disconnect_peer(id)

@rpc("authority","call_remote","reliable")
func room_full():
	if mode=="client":network_fail("房间已满：三个孩子的位置都有人。等有人离开后再加入。")

func peer_out(id):
	if mode=="host" and peers.has(id):
		round_data.humans[peers[id]]=false
		peers.erase(id)

@rpc("authority","call_remote","reliable")
func assign_seat(slot,who):
	role=slot
	adult=who
	status="你是"+Rules.NAMES[role]+"，等家长开饭。"

@rpc("authority","call_remote","reliable")
func begin_remote():
	page="play"
	view={}
	last_sn=-1
	last_score=-1
	reward_until=0.0
	confirm_leave=false
	host_ip.hide()

@rpc("authority","call_remote","unreliable_ordered",1)
func sync_view(data):
	if mode=="client" and page=="play":
		view=data

@rpc("any_peer","call_remote","reliable")
func remote_input(cmd:String,arg:String):
	var id=multiplayer.get_remote_sender_id()
	if mode=="host" and page=="play" and peers.has(id) and cmd.length()<=12 and arg.length()<=24:
		round_data.action(peers[id],cmd,arg)

func send(cmd,arg=""):
	if page!="play" or view.is_empty() or view.win!="": return
	if mode=="client": rpc_id(1,"remote_input",cmd,arg)
	else:
		round_data.action(role,cmd,arg)
		view=round_data.snapshot(role)

func _physics_process(dt):
	clock+=dt
	if page=="play" and mode!="client":
		round_data.step(dt)
		view=round_data.snapshot(role)
		if mode=="host":
			net_timer-=dt
			if net_timer<=0:
				net_timer=0.075
				for id in peers: send_snapshot(id)
	if page=="play" and not view.is_empty() and role>=0:
		var score=view.kids[role].score
		if last_score>=0 and score>last_score:
			reward_until=clock+1.2
			if not muted:
				audio.stream=tones.ask
				audio.play()
		last_score=score
	if page=="play" and not view.is_empty() and last_sn!=view.sn:
		last_sn=view.sn
		if not muted:
			audio.stream=tones.get(view.fx,tones.tap)
			audio.play()
	queue_redraw()

func send_snapshot(id):
	rpc_id(id,"sync_view",round_data.snapshot(peers[id]))

func button(x,y,w,h,label,id,style="light",enabled=true):
	var rect=Rect2(x,y,w,h)
	var over=rect.has_point(hover)
	var bg=MILK
	var fg=INK
	if style=="main":
		bg=DARK
		fg=MILK
	elif style=="red":
		bg=ROSE
		fg=MILK
	elif style=="gold": bg=GOLD
	if not enabled:
		bg=Color("#e1d8c5")
		fg=Color("#837b68")
	elif over:
		bg=bg.lightened(0.14) if style in ["main","red"] else bg.darkened(0.07)
	box(x+2,y+3,w,h,Color("#c6b79d"))
	frame(x,y,w,h,bg,INK if enabled else Color("#b8aa91"),1.3)
	var fs=16 if h>=31 else 14
	var tw=bold.get_string_size(label,HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x
	txt(x+(w-tw)/2,y+h/2.0+fs*0.35,label,fs,fg,true)
	if enabled: controls.append([rect,id])

func hot(x,y,w,h,id):
	targets.append([Rect2(x,y,w,h),id])

func bar(x,y,w,h,frac,col):
	box(x,y,w,h,Color("#dbd1ba"))
	box(x,y,maxf(0,minf(1,frac))*w,h,col)

func _draw():
	controls.clear()
	targets.clear()
	box(0,0,1280,720,PAPER)
	for y in range(5,720,8):
		for x in range(8+(y%3)*9,1280,23): box(x,y,1,1,Color("#e4dac4"))
	box(0,0,1280,9,DARK)
	tag(38,26,"暑 假 家 庭 观 察 手 册",DARK)
	txt(230,43,"S U M M E R    F I E L D    N O T E S",13,EDGE,true)
	txt(36,103,"电视怎么是烫的",48,INK,true)
	txt(383,99,"？",53,ROSE,true)
	txt(39,133,"第 01 话    /    锅铲声停了",18,EDGE,true)
	line(37,143,1241,143,INK,2)
	var live=page=="play" and not view.is_empty()
	var world=view if live else menu_view()
	house(world,role if live else -2,clock,not live)
	frame(931,151,311,532,MILK,INK,2)
	if live:
		var t=int(view.time)
		tag(772,105,"%02d : %02d"%[int(t/60.0),t%60],DARK)
		tag(939,105,("家长手记" if role==-1 else "我的暑假日记")+"  /  "+("局域网" if mode!="solo" else "单人"),ROSE)
		if view.win!="": result_panel()
		elif role==-1: parent_panel()
		else: child_panel()
		foot(true)
		if view.win=="" and not confirm_leave: board_hotspots()
	elif page=="play":
		txt(953,220,"正在同步客厅…",20)
		foot(false)
	else:
		menu_panel()
		foot(false)
	button(1122,29,119,29,"声音：关" if muted else "声音：开","mute")
	if confirm_leave:
		box(0,0,1280,720,Color(0.09,0.15,0.14,0.6))
		controls.clear()
		targets.clear()
		frame(432,254,416,180,MILK,INK,3)
		txt(461,310,"离开这局暑假吗？",27,INK,true)
		txt(461,345,"本局进度不会保留。",17,EDGE)
		button(460,366,155,39,"继续玩","keep","main")
		button(641,366,177,39,"离开房间","exit")

func menu_view():
	return {"parent":Vector2(233,320),"kids":[{"pos":Vector2(444,388),"act":"tv","cream":false},{"pos":Vector2(621,428),"act":"game","cream":false},{"pos":Vector2(803,370),"act":"desk","cream":false}],"phase":"cook","name":adult}

func menu_panel():
	txt(951,183,"HOUSEHOLD   /   01",14,ROSE,true)
	if page=="menu":
		txt(951,231,"今天谁在家？",30,INK,true)
		txt(952,266,"一个家长，三个孩子。",18,EDGE)
		txt(952,290,"空着的位置由电脑陪你玩。",16,EDGE)
		button(952,318,269,49,"当孩子  ·  趁机偷玩","solo_kid","main")
		button(952,383,269,46,"当"+adult+"  ·  查个明白","solo_parent","gold")
		button(952,444,269,38,"家长角色： "+adult+"  ⇄","adult")
		line(952,505,1220,505,Color("#c6b99f"),1)
		txt(952,539,"有朋友在同一网络？",17)
		button(952,556,269,44,"一起玩  /  局域网","lan","main")
	elif page=="lan":
		txt(952,230,"同屋开一局",28,INK,true)
		button(952,255,269,43,"创建房间 · 我当"+adult,"host","main")
		txt(955,334,"或输入房主的 IPv4 地址",16)
		button(952,407,269,43,"加入房间 · 我当孩子","join","gold")
		text_lines(952,485,status if status!="" else "同一局域网最多 4 人。缺少的孩子由电脑补位。",20,17)
		button(952,623,269,35,"返回封面","exit")
	elif page=="lobby":
		txt(952,230,"等人到齐",28,INK,true)
		text_lines(952,278,status,21,16)
		if mode=="host":
			txt(952,383,"真人孩子  %d / 3"%peers.size(),20,INK,true)
			txt(952,417,"朋友也可以中途加入。",16,EDGE)
			button(952,473,269,44,"开局  ·  空位由电脑补上","begin","main")
		button(952,623,269,35,"离开房间","exit")

func text_lines(x,y,s,per,fs=16):
	for i in range(0,s.length(),per): txt(x,y+int(i/per)*24,s.substr(i,per),fs,EDGE)

func foot(live):
	frame(35,572,877,111,MILK,INK,2)
	if live:
		tag(50,584,"客 厅 动 静",ROSE)
		txt(160,603,view.msg,18,INK,true)
		var hint=view.tip
		if hint=="": hint="点右侧操作或直接点家具。空格操作锅铲 / 抓现行，Tab 换目标。" if role==-1 else "点家具去偷玩；按 4 回书桌。两人握好手柄后，反复按空格过桥。"
		txt(51,646,hint,17,EDGE)
	else:
		tag(50,584,"本 期 故 事",ROSE)
		txt(162,603,"“作业写完，才能看电视。”",21,INK,true)
		txt(51,646,"一人忙着煎蛋，三人找空偷玩。谁都记得，关掉的电视还有余温。",17,EDGE)
	txt(39,705,"夏日观察社   /   一九九八 · 小暑",13,EDGE)
	txt(1080,705,"客厅篇     VOL. 01",13,EDGE,true)

func child_panel():
	var k=view.kids[role]
	txt(951,184,"孩子  /  "+Rules.NAMES[role],21,INK,true)
	txt(951,213,"全员同时攒满 60 快乐就赢",16,EDGE)
	for i in 3:
		var yy=241+i*29
		txt(951,yy,Rules.NAMES[i],15,KCOL[i],true)
		bar(1000,yy-12,145,10,view.kids[i].score/60.0,KCOL[i])
		txt(1157,yy,"%d / 60"%view.kids[i].score,15)
	line(951,313,1221,313,Color("#d2c6b0"),1)
	var desc={"desk":"在书桌前装学习","walk":"正在赶过去…","tv":"看完一段动画 +5","ice":"吃完一根雪糕 +12","game":"两人配合过桥，各 +15","explain":"正在请教这道作业题…","follow":"拿着作业本去找家长…","penalty":"阳台罚站 %d 秒"%int(k.penalty)}
	txt(951,343,("快乐 +   /   " if reward_until>clock else "")+desc.get(k.act,""),18,ROSE if reward_until>clock else INK,true)
	var ok=k.penalty<=0 and k.act!="explain"
	button(951,361,129,35,"1  看电视","tv","light",ok)
	button(1092,361,129,35,"2  雪糕 ×%d"%view.stock,"ice","light",ok and view.stock>0)
	button(951,407,129,35,"3  加入双人局","game","gold",ok)
	button(1092,407,129,35,"4  回书桌","desk","light",ok)
	if k.act=="game":
		var n=view.kids.filter(func(a): return a.act=="game").size()
		txt(952,470,"手柄 %d/2   ·   过桥 %d%%"%[n,int(view.bridge*10)],16)
		bar(952,479,268,7,view.bridge/10,GOLD)
		var first=-1
		for seat_id in 3:
			if view.kids[seat_id].act=="game":
				first=seat_id
				break
		var task="等另一只手柄" if n<2 else ("放平吊桥" if first==role else "踩住油门")
		button(951,495,270,35,task+" [空格]"+("  ✓" if k.pulse>0 and n==2 else ""),"pulse","main",ok and n==2)
	elif k.act in ["tv","ice"]:
		bar(952,467,268,9,k.prog/(6.0 if k.act=="tv" else 4.0),MINT)
		txt(952,503,"提前走开，这一段没有快乐。",15,EDGE)
	elif k.act=="desk":
		button(952,476,269,34,"拿纸巾擦嘴角","wash","light",k.cream)
	button(951,543,270,34,"举手问作业 · 牵制 4 秒","ask","main",ok and k.score>=60 and not k.used and view.phase=="inspect" and not view.asked)
	button(951,590,129,30,"我在写作业！","talk0","light",ok)
	button(1092,590,129,30,"看他的嘴角！","talk1","light",ok)
	button(951,637,270,28,"离开这局","leave")

func parent_panel():
	txt(951,182,view.name+"的手记",21,INK,true)
	txt(951,207,"每个孩子都查实一次就赢",15,EDGE)
	for i in 3:
		var id=view.marked[i]
		txt(952+i*90,234,Rules.NAMES[i]+(" ✓" if id!="" else " ○"),16,DARK if id!="" else EDGE,true)
	line(952,247,1220,247,Color("#c5bba5"),1)
	if view.phase=="cook":
		txt(952,282,"厨房  /  煎一颗荷包蛋",20,INK,true)
		bar(952,307,267,13,view.egg/14.0,GOLD)
		var ready=(view.egg>=6 and not view.flipped) or view.egg>=14
		txt(952,352,("第一面熟了，翻一下！" if not view.flipped else "蛋煎好了，出锅！") if ready else "滋啦……等这一面煎熟。",17)
		button(952,372,268,43,"翻面 [空格]" if not view.flipped else "出锅检查 [空格]","pan","gold",ready)
		if view.cool>0: txt(952,454,"冤枉人了，冷却 %d 秒"%ceili(view.cool),16,ROSE)
		text_lines(952,492,"煎好一颗蛋，就能抓一个人。检查时先选房间，再选孩子。",16)
	else:
		var blocked=view.question>0
		txt(952,277,"讲作业中 · %d 秒"%ceili(view.question) if blocked else "检查时间  %d 秒"%ceili(view.window),20,ROSE,true)
		for i in 3:
			button(951+i*92,291,83,29,["厨房","客厅","书桌"][i],["to_kitchen","to_lounge","to_study"][i],"light",not blocked)
		button(952,335,267,31,"摸电视后盖","touch","light",not blocked and view.parent.distance_to(Rules.POINTS.tv)<155)
		txt(952,395,"点名  /  Tab 切换孩子",16)
		for i in 3:
			button(951+i*92,408,83,30,Rules.NAMES[i],"sel"+str(i),"gold" if i==target else "light")
		var k=view.kids[target]
		button(951,456,269,36,"抓"+Rules.NAMES[target]+"现行 [空格]","live","red",not blocked and k.live)
		txt(952,525,"或指认刚才做了什么：",16)
		for i in 3:
			button(951+i*92,537,83,32,["电视","雪糕","游戏机"][i],["acc_tv","acc_ice","acc_game"][i],"light",not blocked and k.near)
		txt(952,600,"每次只能选一人一事。",15,EDGE)
	button(951,637,270,28,"离开这局","leave")

func result_panel():
	txt(952,188,"暑假日记  /  结算",18,ROSE,true)
	txt(952,246,"平局收场" if view.win=="平局" else view.win+"赢啦！",33,INK,true)
	txt(952,290,"孩子        快乐       查实记录",16,EDGE)
	for i in 3:
		txt(952,330+i*40,"%s         %02d         %s"%[Rules.NAMES[i],view.kids[i].score,Rules.LABEL.get(view.marked[i],"—")],17)
	if mode!="client": button(952,482,267,44,"再过一个暑假","again","gold")
	else: txt(952,495,"等房主开启下一局…",17)
	button(952,561,267,40,"回到封面","exit")

func board_hotspots():
	if role>=0:
		hot(356,197,169,160,"tv")
		hot(56,211,81,99,"ice")
		hot(546,321,136,64,"game")
		hot(729,280,166,67,"desk")
	elif view.phase=="inspect":
		hot(42,188,270,222,"to_kitchen")
		hot(329,184,378,326,"to_lounge")
		hot(719,187,187,345,"to_study")
		for i in 3:
			var pos=view.kids[i].pos
			if pos.x>0: hot(pos.x-18,pos.y-65,38,69,"sel"+str(i))
	else: hot(140,227,163,83,"pan")

func click(id):
	match id:
		"fullscreen": toggle_fullscreen()
		"mute": muted=not muted
		"adult": adult="爸爸" if adult=="妈妈" else "妈妈"
		"solo_kid": play_solo(0)
		"solo_parent": play_solo(-1)
		"lan":
			page="lan"
			status=""
			host_ip.show()
		"host": host()
		"join": join_room()
		"begin","again":
			new_round()
			if mode=="host":
				for peer_id in peers:rpc_id(peer_id,"begin_remote")
		"leave": confirm_leave=true
		"keep": confirm_leave=false
		"exit":
			close_link()
			page="menu"
			mode="solo"
			status=""
			confirm_leave=false
			host_ip.hide()
		"tv","ice","game","desk": send("go",id)
		"pan","pulse","touch","wash","ask": send(id)
		"talk0": send("talk","我一直在写作业！")
		"talk1": send("talk","看他的嘴角！")
		"live": send("live",str(target))
		_:
			if id.begins_with("sel"): target=int(id.substr(3))
			elif id.begins_with("to_"): send("move",id.substr(3))
			elif id.begins_with("acc_"): send("name",str(target)+":"+id.substr(4))

func _unhandled_input(ev):
	if ev is InputEventMouseMotion: hover=get_local_mouse_position()
	if ev is InputEventMouseButton and ev.pressed and ev.button_index==MOUSE_BUTTON_LEFT:
		var pos=get_local_mouse_position()
		for b in controls:
			if b[0].has_point(pos):
				click(b[1])
				return
		for idx in range(targets.size()-1,-1,-1):
			if targets[idx][0].has_point(pos):
				click(targets[idx][1])
				return
	if ev is InputEventKey and ev.pressed and not ev.echo:
		if ev.keycode==KEY_ESCAPE:
			if page=="play": confirm_leave=not confirm_leave
			elif page!="menu": click("exit")
			return
		if page!="play" or confirm_leave or view.is_empty() or view.win!="": return
		if role>=0:
			var keys={KEY_1:"tv",KEY_2:"ice",KEY_3:"game",KEY_4:"desk",KEY_SPACE:"pulse",KEY_Q:"ask"}
			if keys.has(ev.keycode): click(keys[ev.keycode])
		elif ev.keycode==KEY_SPACE: click("pan" if view.phase=="cook" else "live")
		elif ev.keycode==KEY_TAB: target=(target+1)%3

extends SceneTree
const S=preload("res://three/spatial_round.gd")
const P=preload("res://three/space.gd")
func _initialize(): run.call_deferred()
func run():
	var flat=load("res://Summer3D.tscn").instantiate()
	root.add_child(flat)
	var g=flat.get_node("PlayerSession")
	g.manual_test=true
	var server=OS.get_cmdline_user_args().has("host")
	if server: g.host()
	else:
		g.host_ip.text="127.0.0.1"
		g.join_room()
	var deadline=Time.get_ticks_msec()+26000
	var interval=0
	while Time.get_ticks_msec()<deadline:
		await physics_frame
		if server:
			if g.peers.size()==1 and g.page=="lobby": g.click("begin")
			if g.page=="play" and g.round_data.kids[0].score>=5:
				print("PASS: 3D host received movement, aim, TV interaction and scored")
				await create_timer(.6).timeout
				g.close_link()
				await preload("res://tests/audio_teardown.gd").finish(self, flat)
				quit()
				return
		elif g.page=="play" and g.view.has("yaw"):
			if g.view.kids[g.role].score>=5:
				print("PASS: child walked from spawn to the CRT over ENet and received private score")
				g.close_link()
				await preload("res://tests/audio_teardown.gd").finish(self, flat)
				quit()
				return
			interval+=1
			if interval%3!=0: continue
			var p=P.flat(g.view.kids[g.role].pos)
			var dest=g.layout.marks.TVSeat
			if p.distance_to(dest)>.22:
				var n=g.layout.walk(55,p,dest,.12)
				var d=n-p
				if d.length()>.001: g.rpc_id(1,"walk_packet",Vector2(0,-1),atan2(-d.x,-d.y),0.0,false)
			else:
				var d=(g.layout.items.tv-P.v3(p,S.M.eye(g.role,false))).normalized()
				g.rpc_id(1,"walk_packet",Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
				if not g.view.tv_on: g.send("use","tv")
	printerr("FAIL: 3D room timeout: ",g.page," ",g.status)
	g.close_link()
	quit(1)

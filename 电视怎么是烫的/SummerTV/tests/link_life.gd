extends SceneTree
const P=preload("res://three/space.gd")
func _initialize():run.call_deferred()
func run():
	var scene=load("res://Summer3D.tscn").instantiate();root.add_child(scene)
	var g=scene.get_node("PlayerSession");g.manual_test=true
	var host=OS.get_cmdline_user_args().has("host")
	if host:g.host()
	else:g.host_ip.text="127.0.0.1";g.join_room()
	var stage=0;var lit=false;var seat_seen=false;var remote_seen=false
	var leg=0;var route=[Vector2(5.98,5.35),Vector2(4.57,5.35),g.layout.sofa_step(1)]
	var deadline=Time.get_ticks_msec()+28000;var l=g.layout
	while Time.get_ticks_msec()<deadline:
		await physics_frame
		if host and g.page=="lobby" and not g.peers.is_empty():
			g.click("begin");var r=g.round_data;r.humans=[true,true,true]
			r.kids[0].pos=P.units(Vector2(g.layout.remote_rest.x+.64,g.layout.remote_rest.z));r.p=P.units(Vector2(5.50,5.75))
		if g.page!="play" or not g.view.has("remote_at"):continue
		var k=g.view.kids[0]
		if host:
			remote_seen=remote_seen or (k.hand=="remote" and not g.actors.loose_remote.visible and g.actors.rigs[0].items.remote.visible)
			seat_seen=seat_seen or (k.posture=="sat" and k.act=="tv" and g.view.tv_on)
			lit=lit or (g.round_data.power and g.round_data.kids[0].score>=5)
			if lit and seat_seen and remote_seen and not g.round_data.power and g.round_data.slot[0]<0 and g.round_data.remote_owner<0:
				print("PASS: host saw remote change hands, child sit, CRT turn on and off, score and prop release")
				await create_timer(.65).timeout;g.close_link();quit();return
			continue
		var q=P.flat(k.pos);var pos=g.cam.position
		var target=l.remote_rest;var move=Vector2.ZERO
		if stage==1:
			var goal=route[leg];var gap=q.distance_to(goal)
			if gap>.10:
				var d=q.direction_to(goal)
				target=pos+P.v3(d,0);move=Vector2.UP*clampf(gap*1.8,.12,.65)
			elif leg<2:leg+=1
			else:target=l.sofa_cushion(1)+Vector3.UP*.08
		elif stage>=2:target=l.items.tv
		var d=(target-pos).normalized();g.az=atan2(-d.x,-d.z);g.tilt=asin(d.y)
		g.rpc_id(1,"walk_packet",move,g.az,g.tilt,false)
		match stage:
			0:
				if g.view.item=="remote":g.send("use","remote")
				if k.hand=="remote" and k.act=="roam":stage=1
			1:
				if leg==2 and q.distance_to(route[2])<.11 and g.view.item=="sofa":g.send("use","sofa")
				if k.slot>=0:stage=2
			2:
				if k.posture=="sat" and g.view.item=="tv" and not g.view.tv_on:g.send("in_hand");stage=3
			3:
				if k.score>=5 and g.view.tv_on:g.send("in_hand");stage=4
			4:
				if not g.view.tv_on and k.posture=="sat":g.send("leave");stage=5
			5:
				if k.slot<0 and k.act=="roam":g.send("put_remote");stage=6
			6:
				if k.hand=="" and g.view.remote_on_floor and not g.view.tv_on:
					print("PASS: client used one remote from shared sofa; screen stays off after standing")
					await create_timer(.28).timeout;g.close_link();quit();return
	printerr("FAIL: remote/sofa link stage ",stage," leg ",leg," at ",P.flat(g.view.kids[0].pos)," ",g.view.kids[0].act," target=",g.view.item," host signals ",[lit,seat_seen,remote_seen]);g.close_link();quit(1)

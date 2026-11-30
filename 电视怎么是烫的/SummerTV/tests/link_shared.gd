extends SceneTree
const P=preload("res://three/space.gd")
func _initialize():run.call_deferred()
func run():
	var h=load("res://Summer3D.tscn").instantiate();root.add_child(h)
	var g=h.get_node("PlayerSession");g.manual_test=true
	var host=OS.get_cmdline_user_args().has("host");var l=g.layout
	if host:g.host()
	else:g.host_ip.text="127.0.0.1";g.join_room()
	var stage=0;var wrote=false;var saw_game=false;var passed=false
	var until=Time.get_ticks_msec()+22000
	while Time.get_ticks_msec()<until:
		await physics_frame
		if host and g.page=="lobby" and not g.peers.is_empty():
			g.click("begin");var r=g.round_data;r.humans=[true,true,true]
			for i in 3:r.spawn_player(i)
			var pos=r.xz(l.chairs[2]+l.desks[2]*Vector3(.56,0,.56))
			r.kids[0].pos=P.units(pos);r.p=P.units(pos)
		if g.page!="play" or not g.view.has("road"):continue
		var k=g.view.kids[0];var j=2;var code=int(g.view.road[j])
		var r=g.round_data
		if k.act=="desk" and k.station==j and g.actors.books[j].marks[0].visible:wrote=true
		if k.act=="computer" and k.pcseat and k.station==j and code>=0 and (code&3)==1 and ((code>>2)&127)>85 and g.desktops[j].get_active_material(0).albedo_texture==g.arcade_screens[j].texture:saw_game=true
		if code>=0 and code>>16>=1:passed=true
		if host:
			if wrote and saw_game and passed and k.act=="roam" and code<0:
				print("PASS: host received visitor steering, computed overtake and saw CRT return to desktop")
				await create_timer(.9).timeout;g.close_link();quit();return
			continue
		var target=l.pages[j]+l.desks[j]*Vector3(0,.02,.10) if stage<2 else l.screen_at(j)
		var d=g.cam.position.direction_to(target);g.az=atan2(-d.x,-d.z);g.tilt=asin(d.y)
		g.rpc_id(1,"walk_packet",Vector2.RIGHT if stage==4 and code>=0 and ((code>>2)&127)<94 else Vector2.ZERO,g.az,g.tilt,false)
		match stage:
			0:
				if g.view.item=="desk":g.send("use","desk");stage=1
			1:
				if wrote:g.send("leave");stage=2
			2:
				if k.act=="roam" and g.view.item=="arcade2":g.send("use","arcade2");stage=3
			3:
				if k.act=="computer":g.send("pulse");stage=4
			4:
				if saw_game and passed and k.score>=4:g.send("leave");stage=5
			5:
				if k.act=="roam" and code<0 and g.desktops[2].visible:
					print("PASS: client wrote in sibling notebook and played the same moving, scored CRT race")
					await create_timer(.35).timeout;g.close_link();quit();return
	printerr("FAIL: shared desk network stage ",stage," flags ",[wrote,saw_game,passed]," last item ",g.view.get("item",""));g.close_link();quit(1)

extends SceneTree
const P=preload("res://three/space.gd")
func _initialize(): run.call_deferred()
func run():
	var scene=load("res://Summer3D.tscn").instantiate()
	root.add_child(scene)
	var g=scene.get_node("PlayerSession")
	g.manual_test=true
	var host=OS.get_cmdline_user_args().has("host")
	if host: g.host()
	else: g.host_ip.text="127.0.0.1"; g.join_room()
	var stage=0
	var acts=[]
	var deadline=Time.get_ticks_msec()+23000
	while Time.get_ticks_msec()<deadline:
		await physics_frame
		if host:
			if g.page=="lobby" and not g.peers.is_empty():
				g.click("begin")
				var r=g.round_data
				r.humans=[true,true,true];r.kids[0].pos=r.seat("desk",0)
			if g.page!="play": continue
			var r=g.round_data
			if r.kids[0].act=="rise": stage=1
			if stage==1 and r.kids[0].act=="roam":
				r.kids[0].pos=r.seat("ice",0); stage=2
			if stage==2 and r.kids[0].score==12:
				print("PASS: host resolved chair release then completed food and charged one ice")
				await create_timer(.6).timeout
				g.close_link();quit();return
		elif g.page=="play" and g.view.has("stamp"):
			var k=g.view.kids[g.role]
			if k.act not in acts: acts.append(k.act)
			var target=g.layout.pages[0]+g.layout.desks[0]*Vector3(0,.02,.1) if stage==0 else g.layout.items.ice
			var pos=P.v3(P.flat(k.pos),.946)
			var aim=(target-pos).normalized()
			g.rpc_id(1,"walk_packet",Vector2.ZERO,atan2(-aim.x,-aim.z),asin(aim.y),false)
			if stage==0 and g.view.item=="desk" and k.act=="roam": g.send("use","desk")
			if stage==0 and k.act=="desk" and g.view.stamp-k.since>.45:
				g.send("leave");stage=1
			if stage==1 and k.act=="roam" and g.view.item=="ice": g.send("use","ice");stage=2
			if stage==2 and k.act=="roam" and k.hand=="ice":g.send("in_hand")
			var h=g.foley_bus.history
			if k.score==12 and "sit" in acts and "rise" in acts and "ice" in acts and h.count([0,"bite"])==3:
				if h.count([-1,"egg_in"])!=1 or h.count([-1,"crack"])!=1 or not g.stove.egg.visible or g.foley_bus.loops.fry.gain<.5:
					printerr("FAIL: peer did not see and hear the egg go into the pan once: ",h.filter(func(e):return e[0]==-1))
					g.close_link();quit(1);return
				print("PASS: peer observed sit/write/rise, three bites, +12, and one egg cracked into a sizzling pan")
				g.close_link();quit();return
	printerr("FAIL: action link timeout, stage=",stage," states=",acts)
	g.close_link();quit(1)

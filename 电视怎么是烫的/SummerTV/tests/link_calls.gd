extends SceneTree
const P=preload("res://three/space.gd")
func _initialize():run.call_deferred()
func run():
	var home=load("res://Summer3D.tscn").instantiate();root.add_child(home)
	var g=home.get_node("PlayerSession");g.manual_test=true
	var host=OS.get_cmdline_user_args().has("host")
	var joined=false;var sent=false;var started=false;var received=false
	var finish_at=0;var deadline=Time.get_ticks_msec()+29000
	if host:g.choose(3);g.host()
	else:g.click("lan");g.finder.scan("127.0.0.1")
	while Time.get_ticks_msec()<deadline:
		await physics_frame
		if not host and not joined and g.finder.addresses.has("127.0.0.1"):
			if g.finder.addresses["127.0.0.1"][1]!=3:break
			g.click("found@127.0.0.1");joined=true
		if host and not started and g.page=="lobby" and g.peers.size()==3:
			g.click("begin");started=true
			var r=g.round_data;r.ring_at=1.
			r.kids[0].pos=P.units(r.STEPS.phone)
			r.kids[1].pos=P.units(Vector2(6.18,7.38))
			r.kids[2].pos=P.units(r.STEPS.fan)
		if g.page!="play" or not g.view.has("summer"):continue
		var s=g.view.summer
		if host:
			if s[4]!=-1 or s[3]!=-1:break
			if g.round_data.completed==1 and g.round_data.fan and g.round_data.kids[0].score==10:
				if finish_at==0:finish_at=Time.get_ticks_msec()+1000
				if Time.get_ticks_msec()>=finish_at:
					print("PASS: host, private phone contract, three clients, peak ",g.wire_peak," bytes")
					await leave(g,home);return
			continue
		if not s[0] or g.guest_rule!=3:break
		var dst=[Vector3(-.25,.854,1.92),g.layout.tv_center,Vector3(3.875,.676,5.72)][g.role]
		var ray=g.cam.position.direction_to(dst)
		g.az=atan2(-ray.x,-ray.z);g.tilt=asin(ray.y)
		g.rpc_id(1,"walk_packet",Vector2.ZERO,g.az,g.tilt,false)
		if s[1]==2 and s[3]==0 and s[4]==0:received=true
		if not sent:
			if g.role==0 and g.view.item=="phone":g.send("use","phone");sent=true
			if g.role==1 and received and g.view.item=="tv":g.send("use","tv");sent=true
			if g.role==2 and g.view.item=="fan":g.send("use","fan");sent=true
		if received and sent and s[8]==1 and s[5] and g.view.kids[0].score==10 and g.view.kids[1].score==15:
			print("PASS: role ",g.role," received private job, fan and shared result")
			await create_timer(.7).timeout;await leave(g,home);return
	printerr("FAIL ",host," ",g.role," ",g.page," ",received," ",sent," ",g.view.get("summer",[])," ",g.status);g.close_link();quit(1)

func leave(game,home):
	game.close_link()
	game.foley_bus.reset()
	await preload("res://tests/audio_teardown.gd").finish(self, home)
	quit()

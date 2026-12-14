extends SceneTree
const P=preload("res://three/space.gd")
func _initialize():run.call_deferred()
func run():
	var home=load("res://Summer3D.tscn").instantiate();root.add_child(home);var g=home.get_node("PlayerSession");g.manual_test=true;var l=g.layout
	var host="host" in OS.get_cmdline_user_args();var joined=false;var positioned=false;var stage=0;var done_at=0
	var offer=false;var touch=false;var menu_rule=false;var fport=false;var stock=false
	if host:g.choose(1);g.host()
	else:g.click("lan");g.finder.scan("127.0.0.1")
	var until=Time.get_ticks_msec()+24000
	while Time.get_ticks_msec()<until:
		await physics_frame
		if not host and not joined and g.finder.addresses.has("127.0.0.1"):
			var entry=g.finder.addresses["127.0.0.1"];fport=entry[1]==1 and entry[0]<3;g.click("found@127.0.0.1");joined=true
		if not host and g.page=="lobby" and g.guest_rule==1:menu_rule=true
		if host and g.page=="lobby" and g.peers.size()==2:
			if done_at==0:done_at=Time.get_ticks_msec()+650
			if Time.get_ticks_msec()<done_at:continue
			done_at=0;g.click("begin");var r=g.round_data;r.humans=[true,true,true]
			for i in 3:r.spawn_player(i)
			r.kids[0].pos=r.seat("ice",0);r.kids[2].pos=P.units(l.marks.StudyPatrol)
		if g.page!="play" or not g.view.has("party"):continue
		if host:
			var r=g.round_data
			if r.left_bites[0]==2 and r.kids[0].act=="roam" and not positioned:
				r.kids[0].pos=P.units(Vector2(5.12,4.39));r.kids[1].pos=P.units(Vector2(5.12,3.75));positioned=true
			if r.hand[1]=="ice" and r.left_bites[1]==2:touch=true
			if touch and r.hand[1]=="" and r.kids[1].score==12 and r.stock==2 and r.kids[0].score==0:
				if done_at==0:done_at=Time.get_ticks_msec()+1600
				if Time.get_ticks_msec()>=done_at:
					if g.wire_peak>1150:printerr("FAIL: excessive state bytes ",g.wire_peak);g.close_link();quit(1);return
					print("PASS: peak packed state ",g.wire_peak," bytes; three processes; two discovered clients paid once, remaining bites crossed hands, recipient earned the only reward")
					g.close_link();await preload("res://tests/audio_teardown.gd").finish(self, home);quit();return
			continue
		var i=g.role;var k=g.view.kids[i];var target=l.items.ice
		if i==1 or stage>=2:
			var other=g.view.kids[1-i];target=P.v3(P.flat(other.pos),g.cam.position.y)
		var d=g.cam.position.direction_to(target)
		if d.length_squared()>.01:
			g.az=atan2(-d.x,-d.z);g.tilt=asin(d.y);g.rpc_id(1,"walk_packet",Vector2.ZERO,g.az,g.tilt,false)
		if i==0:
			if stage==0 and g.view.item=="ice":g.send("use","ice");stage=1
			elif stage==1 and k.hand=="ice" and k.act=="roam":g.send("in_hand");stage=2
			elif stage==2 and g.view.party[6]==1:g.send("pass_ice");offer=true;stage=3
			elif stage==3 and g.view.kids[1].hand=="ice" and g.view.kids[1].bites==2:touch=true
		elif i==1:
			if not offer and g.view.party[6]==2:g.send("pass_ice");offer=true
			if k.hand=="ice" and k.bites==2:touch=true
			if touch and k.hand=="ice" and k.act=="roam" and k.bites>0:g.send("in_hand")
		if g.view.stock==2 and g.view.kids[1].score==12 and offer and touch and fport and menu_rule and g.view.party[0]==1:
			print("PASS: child ",i," discovered host, saw lobby rule, offer, physical transfer and authoritative result")
			await create_timer(.48).timeout;g.close_link();await preload("res://tests/audio_teardown.gd").finish(self, home);quit();return
	printerr("FAIL: ",host," ",g.page," stage ",stage," discovery/offer/touch/rule ",[fport,offer,touch,menu_rule]);g.close_link();quit(1)

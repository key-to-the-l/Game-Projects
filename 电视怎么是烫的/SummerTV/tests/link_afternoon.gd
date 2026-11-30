extends SceneTree
const P=preload("res://three/space.gd")
func P2(v):return Vector2(v.x,v.z)
func _initialize():run.call_deferred()
func run():
	var scene=load("res://Summer3D.tscn").instantiate();root.add_child(scene)
	var g=scene.get_node("PlayerSession");g.manual_test=true
	var host=OS.get_cmdline_user_args().has("host")
	if host:g.host()
	else:g.host_ip.text="127.0.0.1";g.join_room()
	var stage=0;var bed_seen=false;var latched=false;var writing=false;var linger=0.;var on_stamp=-1.
	var until=Time.get_ticks_msec()+25000
	var l=g.layout;var leaf=l.doors[4];var b=l.bunks[1]
	while Time.get_ticks_msec()<until:
		await physics_frame
		if host and g.page=="lobby" and not g.peers.is_empty():
			g.click("begin");var r=g.round_data;r.humans=[true,true,true]
			r.kids[0].pos=P.units(Vector2(leaf.anchor.x+1.07,leaf.anchor.z-1.07))
			r.p=P.units(Vector2(leaf.anchor.x+1.37,leaf.anchor.z-1.48))
		if g.page!="play" or not g.view.has("doors"):continue
		var k=g.view.kids[0];var pos=P.flat(k.pos)
		if host:
			var r=g.round_data
			if stage==0 and leaf.fraction>.999:latched=true
			if stage==0 and latched and leaf.fraction<.002:
				r.kids[0].pos=P.units(b.step);r.p=P.units(b.step+Vector2(-.52,-.38));stage=1
			if k.act=="nap" and k.bunk==1:bed_seen=true
			if stage==1 and bed_seen and k.bunk<0:
				r.kids[0].pos=r.seat("desk",0);r.p=P.units(P.flat(r.kids[0].pos)+Vector2(.45,.56));stage=2
			if stage==2 and k.act=="desk" and k.pencil>1. and g.actors.books[0].marks[0].visible:writing=true
			if stage==2 and writing and k.act=="roam":
				var sw=l.computers[0];r.kids[0].pos=P.units(P2(sw+l.desks[0]*Vector3(.08,0,.72)));stage=3
			if stage==3 and r.pc_mask==1 and g.desktops[0].visible:stage=4
			if stage==4 and r.pc_mask==0 and not g.desktops[0].visible:
				linger+=1./60.
				if linger>.65:
					print("PASS: host saw client close/open the actual door, lie down, wake, write, leave and toggle the bedroom computer")
					g.close_link();quit();return
			continue
		var dest=leaf.handle
		if stage>=2:dest=b.center.lerp(P.v3(b.step,b.center.y),.53)
		if stage>=4:dest=l.pages[0]+l.desks[0]*Vector3(0,.02,.1)
		if stage>=6:dest=l.computers[0]
		var d=(dest-g.cam.position).normalized()
		g.az=atan2(-d.x,-d.z);g.tilt=asin(d.y);g.rpc_id(1,"walk_packet",Vector2.ZERO,g.az,g.tilt,false)
		match stage:
			0:
				if g.view.item=="door4" and leaf.goal<.5:g.send("use","door4");stage=1
			1:
				if leaf.fraction>.995:
					latched=true
					# Step outside the closing arc before operating the other side.
					if g.view.item=="door4":g.send("use","door4");stage=2
			2:
				if g.view.item=="bed1" and pos.distance_to(b.step)<.15:g.send("use","bed1");stage=3
			3:
				if k.act=="nap" and k.bunk==1:
					bed_seen=true;g.send("leave");stage=4
			4:
				if k.bunk<0 and g.view.item=="desk":g.send("use","desk");stage=5
			5:
				if k.act=="desk" and k.pencil>1.4 and g.actors.books[0].marks[0].visible:g.send("leave");stage=6
			6:
				if k.act=="roam" and k.pencil>1.4 and g.actors.books[0].marks[0].visible and latched and bed_seen and g.view.item=="pc0":
					g.send("use","pc0");stage=7
			7:
				if g.view.pc_mask==1 and g.desktops[0].visible and not g.desktops[1].visible and not g.desktops[2].visible:
					if on_stamp<0:on_stamp=g.view.stamp
					if g.view.stamp-on_stamp>.50:g.send("use","pc0");stage=8
			8:
				if g.view.pc_mask==0 and not g.desktops[0].visible:
					print("PASS: client saw door angle, pillow and persistent notebook marks and the same independent monitor switching on and off")
					await create_timer(.25).timeout;g.close_link();quit();return
	printerr("FAIL: link afternoon stage ",stage," door=",leaf.fraction," role=",g.role," seen=",[latched,bed_seen,writing]," item=",g.view.get("item",""))
	g.close_link();quit(1)

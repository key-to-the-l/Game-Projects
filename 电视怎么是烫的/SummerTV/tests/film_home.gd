extends SceneTree
# Four room views followed by uninterrupted real player inputs: walk around the set,
# feel the back, walk toward the child, then accuse using an earned history entry.
const P=preload("res://three/space.gd")
func _initialize(): run.call_deferred()
func face(g,r,i,dst):
	var d=(dst-r.eye(i)).normalized()
	g.az=atan2(-d.x,-d.z);g.tilt=asin(d.y)
	r.input_motion(i,Vector2.ZERO,g.az,g.tilt,false)
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	var g=house.get_node("PlayerSession")
	g.manual_test=true;g.play_solo(1);g.hide()
	var r=g.round_data
	r.parent_bot=false;r.humans=[true,true,true]
	# A human child starts the actual TV activity and earns a history entry on screen.
	r.spawn_player(0)
	r.kids[0].pos=r.seat("tv",0)
	face(g,r,0,g.layout.items.tv);r.action(0,"use","tv")
	r.kids[2].pos=r.seat("desk",2)
	face(g,r,2,r.target_for(2,"desk"));r.action(2,"use","desk")
	var cam=Camera3D.new();house.add_child(cam);cam.fov=65;cam.near=.035;cam.make_current()
	var shots=[
		[Vector3(3.09,1.34,3.60),Vector3(-.93,.90,-1.95),"暑假在家　 /　客厅的电视开了"],
		[Vector3(-2.7,1.16,9.31),Vector3(-8.1,.86,7.37),"儿童房　 /　铁架床、小火车和暑假作业"],
		[Vector3(-3.1,1.26,15.52),Vector3(-6.1,.93,13.15),"餐厅　 /　吃饭时记得把电视关掉"],
		[Vector3(7.89,1.29,1.89),Vector3(7.96,1.0,4.82),"卫生间　 /　隔着帘子听得到水声"]]
	if g.layout.home00:shots=[
		[Vector3(3.77,1.37,5.18),Vector3(5.92,.89,6.73),"二〇〇〇年七月　 /　客厅的电视开了"],
		[Vector3(10.53,1.36,3.20),Vector3(11.63,.83,.85),"学生房　 /　有人还在赶暑假作业"],
		[Vector3(5.36,1.41,3.31),Vector3(4.20,.87,1.45),"餐厅　 /　碎花桌布和红皮暖水瓶"],
		[Vector3(2.32,1.38,2.77),Vector3(1.40,1.15,.43),"厨房　 /　锅里的鸡蛋在响"]]
	var layer=CanvasLayer.new();root.add_child(layer)
	var title=Label.new();layer.add_child(title)
	title.add_theme_font_override("font",g.bold);title.add_theme_font_size_override("font_size",22)
	title.add_theme_constant_override("outline_size",6);title.add_theme_color_override("font_outline_color",Color("#243c37"))
	title.position=Vector2(300,26)
	for row in shots:
		title.text=row[2]
		for f in 55:
			var t=f/54.
			cam.position=row[0]+Vector3(.18*(t-.5),.015*sin(t*PI),-.14*t);cam.look_at(row[1])
			await process_frame
	# The child moves away with one earned watch. The TV cools down in game time.
	g.role=-1;g.cam.make_current();g.show()
	if g.layout.home00:
		title.text="锅里的蛋　 /　翻面，装盘，放下锅铲"
		for f in 420:
			face(g,r,-1,g.layout.items.pan)
			if r.phase=="cook" and r.egg>=(14.0 if r.flipped else 6.0):r.action(-1,"pan")
			if r.phase=="inspect" and r.time-float(r.gestures[0][1])>1.42:break
			await process_frame
		if r.phase!="inspect" or not g.stove.spatula.visible:printerr("FAIL: spatula not on counter");quit(1);return
	face(g,r,0,g.layout.items.tv)
	if r.power:r.action(0,"use","tv")
	r.input_motion(0,Vector2(-1,0),0,0,false)
	if not g.layout.home00:r.p=P.units(Vector2(.35,-.89))
	var heat:Vector3=g.layout.tv_heat
	var way=[Vector2(.35,heat.z-.46),Vector2(heat.x,heat.z-.46)]
	if g.layout.home00:
		var start=Vector2(6.03,5.67)
		title.text="家长视角　 /　从厨房走到客厅"
		for f in 180:
			var cur=r.point(-1);var direction=(g.layout.walk(-1,cur,start,.12)-cur).normalized()
			if cur.distance_to(start)<.07:break
			if direction.length_squared()>.5:
				g.az=lerp_angle(g.az,atan2(-direction.x,-direction.y),.30);g.tilt=lerpf(g.tilt,-.12,.25)
				r.input_motion(-1,direction.rotated(g.az),g.az,g.tilt,false)
			await process_frame
		if r.point(-1).distance_to(start)>.20:printerr("FAIL: kitchen to living route");quit(1);return
		way=[Vector2(heat.x+.42,5.74),Vector2(heat.x+.42,heat.z)]
	var checked=false;var distance=INF
	title.text="家长视角　 /　绕到机背，摸散热口"
	for dst in way:
		for f in 130:
			var pos:Vector2=r.point(-1);var delta:Vector2=dst-pos
			face(g,r,-1,heat)
			if delta.length()<.05: break
			r.input_motion(-1,delta.limit_length(1.).rotated(g.az)*.70,g.az,g.tilt,false)
			await process_frame
	face(g,r,-1,heat);await process_frame;await process_frame
	for f in 67:
		face(g,r,-1,heat)
		if f==4: g.perform()
		if r.gestures[0][0]=="touch":
			checked=true
			for arm in g.actors.rigs[3].arms: distance=minf(distance,arm[2].global_position.distance_to(heat))
		await process_frame
	var cost0=r.stamina
	var who=r.kids[0]
	title.text="沿着电视余温追问　 /　指认要说对刚才做的事"
	# Come out past the left side of the cabinet before aiming at the child.
	var out=[Vector2(-2.63,heat.z-.46),Vector2(-2.63,-1.01)]
	if g.layout.home00:out=[Vector2(heat.x+.42,5.73),Vector2(5.70,5.71)]
	for dst in out:
		for f in 115:
			var pos:Vector2=r.point(-1);var d:Vector2=dst-pos
			face(g,r,-1,r.eye(0))
			if d.length()<.06: break
			r.input_motion(-1,d.limit_length(1.).rotated(g.az)*.8,g.az,g.tilt,false)
			await process_frame
	face(g,r,-1,r.eye(0));await process_frame;await process_frame
	g.accusation()
	for f in 24: await process_frame
	if g.locked_target==0: g.click("charge_tv")
	for f in 40: await process_frame
	var passed=checked and distance<.045 and r.marked[0]=="tv" and who.score==0
	print("HOME: rear touch=",checked," nearest palm (m)=",distance," verdict=",r.marked[0]," child score=",who.score," stamina=",cost0," -> ",r.stamina)
	if not passed: printerr("FAIL: home evidence walkthrough")
	g.foley_bus.reset();house.queue_free();layer.queue_free();await process_frame;await process_frame;quit(0 if passed else 1)

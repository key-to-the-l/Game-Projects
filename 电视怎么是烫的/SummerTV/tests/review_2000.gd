extends SceneTree
const VIEWS=[
	["01-entry",Vector3(1.7,1.34,4.96),Vector3(-0.55,0.96,2.3)],
	["02-living",Vector3(4.01,1.49,5.35),Vector3(5.00,.70,7.71)],
	["03-child",Vector3(5.82,.946,8.11),Vector3(7.00,.88,7.35)],
	["04-sofa",Vector3(6.74,1.31,5.56),Vector3(3.81,.83,7.08)],
	["05-kitchen",Vector3(2.16,1.62,-.76),Vector3(-.31,1.12,-3.80)],
	["06-school",Vector3(12.65,1.54,1.20),Vector3(13.22,.78,-3.09)],
	["07-parents",Vector3(2.67,1.43,5.64),Vector3(0.46,0.88,9.35)],
	["08-granny",Vector3(10.56,1.43,.86),Vector3(9.16,.69,-3.49)],
	["09-brother",Vector3(10.73,1.46,7.48),Vector3(10.01,.72,11.87)],
	["10-bath",Vector3(6.02,1.42,.43),Vector3(7.73,.64,-3.14)],
	["11-balcony",Vector3(5.69,1.46,12.23),Vector3(5.93,1.16,14.60)],
	["12-dining",Vector3(5.06,1.50,.78),Vector3(3.87,.77,-2.40)],
	["13-telephone",Vector3(0.51,1.18,2.89),Vector3(-0.24,0.8,1.97)],
	["14-calendar",Vector3(1.76,1.46,1.05),Vector3(2.39,1.51,1.37)],
	["15-sewing",Vector3(0.47,1.21,7.66),Vector3(-0.64,0.79,6.79)],
	["16-cartridges",Vector3(10.55,1.15,9.62),Vector3(9.54,0.7,8.45)],
	["20-computer",Vector3(9.40,1.29,.70),Vector3(10.62,.86,.04)],
	["24-door-joint",Vector3(9.26,.56,4.64),Vector3(8.42,.20,5.49)],
	["25-bed-joint",Vector3(10.05,.97,-2.33),Vector3(8.47,.53,-3.37)],
	["28-period-living",Vector3(3.91,1.40,9.47),Vector3(6.54,1.05,7.50)],
	["29-period-entry",Vector3(.93,1.49,3.06),Vector3(-.92,1.27,4.12)],
	["30-glass-table",Vector3(4.69,1.01,7.68),Vector3(5.22,.36,7.54)],
	["31-marriage",Vector3(.53,1.72,8.66),Vector3(-1.17,1.67,8.46)],
	["32-cut-glass",Vector3(5.09,1.48,10.77),Vector3(3.57,1.58,11.47)],
	["33-media",Vector3(5.89,1.12,8.95),Vector3(7.02,.88,7.81)],
	["34-summer-night",Vector3(5.67,1.49,4.46),Vector3(5.73,1.06,8.70)],
	["21-youngest-bed",Vector3(9.44,1.46,10.47),Vector3(11.44,.75,12.85)]
]
func _initialize(): run.call_deferred()
func snap(name,dest):
	for f in 4: await process_frame
	await RenderingServer.frame_post_draw
	return root.get_texture().get_image().save_png(dest+"/"+name+".png")==OK
func face_item(g,key):
	var r=g.round_data;var id=g.role
	var d=(r.target_for(id,key)-r.eye(id)).normalized()
	g.az=atan2(-d.x,-d.z);g.tilt=asin(d.y);g.need_look=false
	r.input_motion(id,Vector2.ZERO,g.az,g.tilt,false)
func player_view(g,id,key,dest,name):
	g.play_solo(id)
	var r=g.round_data;r.humans=[true,true,true];r.parent_bot=false
	if id>=0:
		r.kids[id].pos=r.seat(key,id)
		face_item(g,key)
		r.action(id,"use",key)
	else:face_item(g,key)
	var stop_at=r.time+(3.35 if key=="pan" else (1.85 if key=="desk" else 1.05))
	while r.time<stop_at:await physics_frame
	face_item(g,key)
	if key=="desk" and r.kids[id].act!="desk":return false
	if key=="tv" and not g.view.tv_on:return false
	if key=="pan" and not g.view.pan_egg:return false
	return await snap(name,dest)
func run():
	var dest=OS.get_cmdline_user_args()[0]
	DirAccess.make_dir_recursive_absolute(dest)
	var h=load("res://Summer3D.tscn").instantiate();root.add_child(h)
	var g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);g.hide();g.actors.hide()
	var a=h.get_node("Apartment");var c=Camera3D.new();h.add_child(c);c.near=.031;c.fov=66;c.make_current()
	var r=g.round_data;r.humans=[true,true,true];r.parent_bot=false
	for i in 3:
		var target:Vector3=g.layout.computers[i];r.spawn_player(i)
		r.kids[i].pos=g.layout.units(Vector2(target.x,target.z)+Vector2(g.layout.desks[i].z.x,g.layout.desks[i].z.z)*.72+Vector2(g.layout.desks[i].x.x,g.layout.desks[i].x.z)*.08)
		var d=(target-r.eye(i)).normalized();r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
		r.action(i,"use","pc"+str(i))
	if r.pc_mask!=7:printerr("FAIL: three powered desktops in bedroom views");quit(1);return
	r.kids[0].pos=r.seat("tv",0);face_item(g,"tv");r.action(0,"use","tv")
	if not r.power:printerr("FAIL: remote gallery TV wake");quit(1);return
	for s in VIEWS:
		c.fov=61 if s[0]=="34-summer-night" else 66
		if s[0]=="29-period-entry":g.layout.doors[0].set_fraction(1.);g.layout.doors[0].goal=1.
		c.position=s[1];c.look_at(s[2])
		if not await snap(s[0],dest):quit(1);return
		if s[0]=="29-period-entry":g.layout.doors[0].set_fraction(0.);g.layout.doors[0].goal=0.
	# Doorway portrait: actor's feet on the threshold, orthographic lens for a common scale.
	g.process_mode=Node.PROCESS_MODE_DISABLED;g.actors.show()
	for m in g.actors.members:m.node.hide()
	var leaf=g.layout.doors[1];var center=leaf.anchor+leaf.open_axis.rotated(Vector3.UP,leaf.angle)*leaf.length*.53
	c.projection=Camera3D.PROJECTION_ORTHOGONAL;c.size=2.88
	c.position=center+Vector3(0,1.21,2.95);c.look_at(center+Vector3.UP*1.21)
	g.stove.cook={"w":0.,"hold":false,"item":""}
	for view in [["22-mum-door","妈妈"],["23-dad-door","爸爸"]]:
		g.actors.perform_actor(3,center,PI,"walk",false,false,false,1.,0.,0.,"",10.,-1,false,view[1])
		if not await snap(view[0],dest):quit(1);return
	g.actors.hide();g.process_mode=Node.PROCESS_MODE_INHERIT
	var hidden=[]
	for n in a.get_children():
		if str(n.name).begins_with("Roof") or n.name in ["Decor_outside","Decor_fixtures"]:n.hide();hidden.append(n)
	# For the comparison plate use skylight from above; long shadows from the
	# removed roof and window frames should not obscure the plan of the furniture.
	var sunlight=h.find_children("*","DirectionalLight3D",true,false);var old=[]
	for sun in sunlight:
		old.append([sun.rotation,sun.light_energy,sun.light_specular]);sun.rotation=Vector3(-PI*.36,-.62,0);sun.light_energy=.16;sun.light_specular=0.
	c.position=Vector3(4.65,22,4.40);c.look_at(Vector3(4.65,0,4.40),Vector3.FORWARD)
	c.projection=Camera3D.PROJECTION_ORTHOGONAL;c.size=22.4
	if not await snap("00-plan",dest):quit(1);return
	for j in sunlight.size():
		sunlight[j].rotation=old[j][0];sunlight[j].light_energy=old[j][1];sunlight[j].light_specular=old[j][2]
	for n in hidden:n.show()
	g.cam.make_current();g.show();g.actors.show()
	for v in [[0,"tv","17-playing-tv"],[1,"desk","18-homework"],[-1,"pan","19-cooking"]]:
		if not await player_view(g,v[0],v[1],dest,v[2]):
			printerr("FAIL: live capture "+v[1]);quit(1);return
	print("PASS: furnished cutaway, ",VIEWS.size()," fixed eye-level images and three live first-person actions")
	g.foley_bus.reset();h.queue_free();await process_frame;quit()

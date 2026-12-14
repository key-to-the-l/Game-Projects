extends SceneTree
const P=preload("res://three/space.gd")
var g;var r;var l;var h;var fails=0;var gallery="";var inspect_cam
func check(ok,msg):
	if not ok:fails+=1;printerr("FAIL: ",msg)
func _initialize():run.call_deferred()
func tick(n):
	for j in n:await physics_frame;await process_frame
func aim(role,dst):
	var d=(dst-r.eye(role)).normalized()
	r.input_motion(role,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	if role==g.role:g.az=r.yaw[role+1];g.tilt=r.pitch[role+1];g.need_look=false
func place(role,v):
	if role<0:r.p=P.units(v)
	else:r.kids[role].pos=P.units(v)
func handle_spot(role,j,side=0):
	var leaf=l.doors[j]
	for rad in [.36,.51,.67,.81,.95,1.06,1.12]:
		for k in 72:
			var dst=Vector2(leaf.handle.x,leaf.handle.z)+Vector2.RIGHT.rotated(k*TAU/72)*rad
			var normal=Vector2(leaf.along.z,-leaf.along.x)
			if side!=0 and (dst-Vector2(leaf.handle.x,leaf.handle.z)).dot(normal)*side<.16:continue
			if l.blocked(dst,role):continue
			var clear=true
			for a in 13:
				if leaf.near_leaf(dst,l.radius_for(role)+.035,a/12.):clear=false
			if not clear:continue
			place(role,dst);aim(role,leaf.handle)
			if r.item_for(role)=="door"+str(j):return true
	return false
func shot(id,at=null,target=null,f=50.):
	if gallery=="":return
	if at!=null:
		inspect_cam.position=at;inspect_cam.fov=f;inspect_cam.look_at(target);inspect_cam.make_current();g.hide()
	else:g.cam.make_current();g.show()
	await tick(3);await RenderingServer.frame_post_draw
	check(root.get_texture().get_image().save_jpg(gallery+"/"+id+".jpg",.95)==OK,"image "+id)
	g.cam.make_current();g.show()
func run():
	var args=OS.get_cmdline_user_args()
	if args.size()>0:gallery=args[0];DirAccess.make_dir_recursive_absolute(gallery)
	h=load("res://Summer3D.tscn").instantiate();root.add_child(h)
	g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);r=g.round_data;l=g.layout
	r.parent_bot=false;r.humans=[true,true,true];for i in 3:r.spawn_player(i)
	inspect_cam=Camera3D.new();h.add_child(inspect_cam);inspect_cam.near=.015
	await tick(3)
	for j in l.doors.size():
		var leaf=l.doors[j];var role=-1 if j%2==0 else 0
		check(leaf.hinge.get_child_count()>=7,"panels, handle and body move: "+leaf.label)
		var c=leaf.anchor+leaf.open_axis.rotated(Vector3.UP,leaf.angle)*leaf.length*.5
		var normal=Vector3.UP.cross(c-leaf.anchor).normalized()
		var a=c+Vector3.UP*1.36+normal*.27;var b=a-normal*.54
		check(l.clear_ray(a,b),"open aperture "+leaf.label)
		check(handle_spot(role,j),"reach open "+leaf.label)
		r.action(role,"use","door"+str(j));await tick(44)
		check(leaf.fraction>.999 and l.blocked(Vector2(c.x,c.z),role) and not l.clear_ray(a,b),"closed panel blocks body and reach: "+leaf.label)
		check(l.sight_ray(a,b)==leaf.glass,"wood opaque and balcony glazing clear: "+leaf.label)
		if j==4:await shot("door-shut",Vector3(11.53,1.33,4.42),Vector3(10.4,1.06,3.60),74)
		check(handle_spot(role,j,-1) and handle_spot(role,j,1),"closed handle reachable from either room: "+leaf.label)
		r.action(role,"use","door"+str(j));await tick(45)
		check(leaf.fraction<.001 and l.clear_ray(a,b),"open again "+leaf.label)
		if j==4:await shot("door-open",Vector3(11.53,1.33,4.42),Vector3(10.4,1.06,3.60),74)
	# Close against a stationary child. A real panel must stop, never pass through.
	var leaf=l.doors[1];check(handle_spot(0,1),"adult-sized kitchen handle")
	var stuck=leaf.anchor+leaf.open_axis.rotated(Vector3.UP,leaf.angle*.56)*leaf.length*.62
	place(1,Vector2(stuck.x,stuck.z));r.action(0,"use","door1");await tick(110)
	check(leaf.fraction<.01 and r.tips[1].contains("被挡"),"obstructed door returns without crushing occupant")
	place(1,l.marks.LoungePatrol);r.action(0,"use","door1");await tick(45)
	check(leaf.fraction>.99,"close after obstruction cleared")
	place(0,l.marks.ChildStart);place(-1,l.marks.KitchenPatrol);r.pdest="lounge";r.parent_bot=false
	for j in 240:
		place(-1,l.walk(-1,r.point(-1),l.marks.LoungePatrol,3.48/60));r.step(1./60)
		if r.point(-1).y>3.6:break
	check(r.point(-1).y>3.6,"automatic walker opened kitchen door and crossed, position "+str(r.point(-1)))
	r.parent_bot=false
	for j in l.bunks.size():
		var bed=l.bunks[j];var target=bed.center.lerp(P.v3(bed.step,bed.center.y),.53)
		place(0,bed.step+Vector2(0,-.07));aim(0,target);await tick(2)
		check(not l.blocked(bed.step,0) and g.view.item=="bed"+str(j),"reachable bed "+str(j))
		var score=r.kids[0].score;g.perform()
		place(1,bed.step);aim(1,target);r.action(1,"use","bed"+str(j))
		check(r.bunk[1]<0,"bed reserved for one sleeper")
		place(1,l.marks.ChildStart);await tick(105)
		check(r.kids[0].act=="nap" and r.eye(0).distance_to(bed.pillow+Vector3.UP*.17)<.02 and r.kids[0].score==score,"pillow, camera and no reward "+str(j))
		var head=g.actors.members[0].head.global_position
		check(head.distance_to(bed.pillow)<.35 and -g.actors.members[0].head.global_basis.z.normalized().dot(Vector3.UP)>.8,"face up on pillow "+str(j))
		check(g.actors.linens[0].shoes[0].visible and g.actors.linens[0].blanket.visible and g.actors.members[0].head.get_child(0).mesh==g.actors.model_meshes.K0SleepHead,"shoes off, blanket and closed eyes")
		if j==1:await shot("nap",Vector3(10.65,1.45,1.70),bed.center+Vector3.UP*.13,65.)
		if j==0:r.input_motion(0,Vector2.UP,0.,0.,false)
		else:g.perform()
		await tick(90)
		check(r.bunk[0]<0 and r.kids[0].act=="roam" and not l.blocked(r.point(0),0),"feet back on floor "+str(j))
	# A single action writes, interruption freezes that exact answer. Another
	# child has a different book and independent scratch marks.
	for i in 3:
		place(i,P.flat(r.seat("desk",i)));aim(i,r.target_for(i,"desk"));r.action(i,"use","desk")
	await tick(200)
	var book=g.actors.books[0];var ink_count=book.marks.filter(func(n):return n.visible).size()
	check(ink_count>0 and ink_count<book.marks.size(),"partial pencil lines")
	await shot("desk-eyes")
	var pg=l.pages[1];await shot("poem-writing",pg+Vector3(.015,.37,.075),pg,67.)
	var before=r.pencil[0];r.action(0,"leave");await tick(100)
	check(is_equal_approx(r.pencil[0],before) and book.marks.filter(func(n):return n.visible).size()>=ink_count,"leaving preserves graphite")
	aim(0,r.target_for(0,"desk"));r.action(0,"use","desk");await tick(1000)
	for i in 3:check(r.pencil[i]==15. and g.actors.books[i].marks.all(func(n):return n.visible),"completed answers "+str(i))
	await shot("poem-done",pg+Vector3(.015,.37,.075),pg,67.)
	# Switch on the actual TV; verify all four shots select the host's clock.
	r.action(0,"leave");await tick(45);place(0,l.marks.TVSeat);aim(0,l.items.tv);r.action(0,"use","tv");await tick(12)
	check(r.power and g.screen_tv.get_shader_parameter("channel")>.5,"CRT switched on")
	place(0,l.marks.TVSeat+Vector2(-.44,.46))
	var at=l.items.tv+l.tv_forward*.67+Vector3.UP*.065
	var glass=h.get_node("Apartment/CRT98").find_child("ScreenGlass",true,false)
	var center=glass.global_transform*glass.get_aabb().get_center()
	for j in 4:
		await tick(60 if j==0 else 360)
		check(absf(g.screen_tv.get_shader_parameter("program_time")-r.broadcast)<.13,"shared story clock")
		await shot("cartoon-"+str(j),at,center,43.)
	place(0,l.marks.TVSeat);aim(0,l.items.tv);r.action(0,"use","tv");await tick(8);check(not r.power and not g.foley_bus.loops.cartoon.node.playing,"power off silences the cartoon")
	if not fails:print("PASS: eight operable doors, collisions and sight, anti-pinch, NPC passage, three usable beds, persistent writing and all four broadcast shots")
	g.foley_bus.reset();await preload("res://tests/audio_teardown.gd").finish(self, h);quit(1 if fails else 0)

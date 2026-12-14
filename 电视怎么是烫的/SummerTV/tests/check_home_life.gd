extends SceneTree
const P=preload("res://three/space.gd")
var g;var r;var l;var bad=0
var gallery=""
func check(ok,msg):
	if not ok:bad+=1;printerr("FAIL: ",msg)
func _initialize():run.call_deferred()
func photo(id):
	if gallery!="":
		await RenderingServer.frame_post_draw
		check(root.get_texture().get_image().save_png(gallery+"/"+id+".png")==OK,"capture "+id)
func room_view():
	if gallery=="":return
	var c=Camera3D.new();g.get_parent().add_child(c)
	c.position=Vector3(5.61,1.28,5.51);c.look_at(Vector3(3.90,.79,6.80));c.fov=61;c.make_current()
	g.hide();await tick(65);await photo("03-together")
	g.cam.make_current();g.show();c.queue_free()
func tick(n=1):
	for j in n:await physics_frame;await process_frame
func look(id,dst):
	var d=(dst-r.eye(id)).normalized();var a=atan2(-d.x,-d.z);var t=asin(d.y)
	r.input_motion(id,Vector2.ZERO,a,t,false)
	if id==g.role:g.az=a;g.tilt=t;g.need_look=false
func walk_to(dest):
	var start=r.point(0)
	for f in 700:
		var q=r.point(0)
		if q.distance_to(dest)<.065:break
		var d=(l.walk(0,q,dest,.09)-q).normalized()
		if d.length_squared()>.5:
			g.az=lerp_angle(g.az,atan2(-d.x,-d.y),.30);g.tilt=lerpf(g.tilt,-.13,.22)
		r.input_motion(0,d.rotated(g.az),g.az,g.tilt,false)
		await tick()
	r.input_motion(0,Vector2.ZERO,g.az,g.tilt,false)
	check(r.point(0).distance_to(dest)<.075,"walked %s -> %s (at %s)"%[start,dest,r.point(0)])
func run():
	var args=OS.get_cmdline_user_args()
	if args.size()>0:gallery=args[0];DirAccess.make_dir_recursive_absolute(gallery)
	var h=load("res://Summer3D.tscn").instantiate();root.add_child(h)
	g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);r=g.round_data;l=g.layout
	r.parent_bot=false;r.humans=[true,true,true]
	for i in 3:r.spawn_player(i)
	# The third child is not part of this two-seat fixture; leave the screen clear.
	r.kids[2].pos=P.units(l.marks.StudyPatrol)
	var rig=g.actors.rigs[0]
	await tick(3)
	# Competing hands see one physical object. Shut it off again after standing up:
	# neither leaving the seat nor looking away is a power command.
	await walk_to(Vector2(l.remote_rest.x+.64,l.remote_rest.z));r.kids[1].pos=r.kids[0].pos
	look(0,l.remote_rest);look(1,l.remote_rest);await tick(3)
	check(g.view.item=="remote","reticle on real remote, got "+g.view.item)
	g.perform();r.action(1,"use","remote");await tick(48)
	check(r.remote_owner==0 and rig.items.remote.visible and not g.actors.loose_remote.visible and r.hand[1]=="","one owner, table empty")
	r.spawn_player(1)
	await walk_to(l.sofa_step(1));look(0,l.sofa_cushion(1)+Vector3.UP*.08);await tick(4)
	check(g.view.item=="sofa","reticle on sofa, got "+g.view.item);g.perform()
	await tick(76)
	check(r.slot[0]==1 and r.seat_phase[0]=="sat" and rig.root.visible,"sat on central cushion")
	check(g.cam.position.distance_to(r.eye(0))<.055,"camera agrees with seated eye")
	look(0,l.items.tv);await tick(3);g.send("in_hand");await tick(18)
	check(r.power and g.crt_spill.visible and g.view.kids[0].act=="tv" and g.view.tv_on and rig.items.remote.visible,"remote powers CRT on from sofa")
	await photo("01-sofa")
	# A second child can sit alongside the first, but cannot reserve the same cushion.
	r.kids[1].pos=P.units(l.sofa_step(2));look(1,l.sofa_cushion(2)+Vector3.UP*.08)
	r.action(1,"use","sofa");await tick(70);look(1,l.items.tv)
	check(r.slot[1]>=0 and r.slot[1]!=r.slot[0],"second cushion reserved")
	await room_view()
	await tick(370)
	check(r.kids[0].score>=5 and r.kids[1].score>=5,"both watching one shared CRT: %s, %s"%[r.kids[0].score,r.kids[1].score])
	g.send("in_hand");await tick(30)
	check(not r.power and not g.crt_spill.visible and r.seat_phase[0]=="sat" and not r.playing(1) and r.heat>0,"switch off from the seat; no watcher, grille still warm")
	g.send("in_hand");await tick(7)
	r.input_motion(0,Vector2.UP,g.az,g.tilt,false);await tick(55)
	look(0,r.eye(0)+Vector3.LEFT);r.action(1,"leave");await tick(55);look(1,r.eye(1)+Vector3.LEFT)
	var score=r.kids[0].score
	await tick(35);check(r.power and not r.playing(0) and r.kids[0].score==score and r.slot[0]==-1,"TV stays on when people leave; no idle score")
	await walk_to(Vector2(l.remote_rest.x+.64,l.remote_rest.z));look(0,l.items.tv);await tick(3);g.send("in_hand");await tick(30)
	look(0,l.remote_rest);g.send("put_remote");await tick(50)
	check(not r.power and r.remote_owner==-1 and g.actors.loose_remote.visible and r.remote_at.distance_to(l.remote_rest)<.01,"remote placed back on tea table")
	# Move through actual doors with the ice. Pickup, carrying and individual bites are independent.
	await walk_to(P.flat(r.seat("ice",0)));look(0,l.items.ice);await tick(4);g.perform();await tick(12)
	r.input_motion(0,Vector2.RIGHT,0,0,false);await tick();r.input_motion(0,Vector2.ZERO,0,0,false)
	check(r.stock==3 and r.hand[0]=="" and r.kids[0].act=="roam","cancel before shelf contact")
	await walk_to(P.flat(r.seat("ice",0)));look(0,l.items.ice);await tick(4);g.perform()
	for j in 120:
		await tick()
		if r.hand[0]=="ice" and rig.items.ice.visible:break
	check(r.stock==2 and r.hand[0]=="ice" and r.left_bites[0]==3,"taken once at shelf")
	var swept=l.fridge_hinge+Vector2.RIGHT.rotated(.7)*l.fridge_length*.85
	check(l.fridge_busy and l.blocked(swept,1) and not l.blocked(r.point(0),0),"fridge door reserves its swing, child stands on latch side")
	check(rig.items.ice.global_position.distance_to(g.actors.shelf_food[2].global_position)<.08,"ice meets hand at actual shelf: %s vs %s, age %.3f"%[rig.items.ice.global_position,g.actors.shelf_food[2].global_position,r.action_age(0)])
	await tick(58)
	check(absf(g.door_pivot.rotation.y)<.02 and g.actors.shelf_food.filter(func(n):return n.visible).size()==2,"fridge shut with two items left")
	check(not l.fridge_busy and not l.blocked(swept,1),"fridge releases aisle once closed")
	await walk_to(l.marks.LoungePatrol)
	check(r.kids[0].score==score and r.hand[0]=="ice" and r.kids[0].cream==0 and not r.playing(0),"carrying to living room does not count as eating")
	look(0,l.sofa_cushion(1));await tick(4);await photo("02-carry")
	var sizes=[];var keys_before=g.foley_bus.history.count([0,"bite"])
	for b in 3:
		if b==1:
			await walk_to(l.sofa_step(0));look(0,l.sofa_cushion(0)+Vector3.UP*.08);await tick(3);g.perform();await tick(74)
			r.kids[1].pos=r.seat("tv",2);look(1,l.items.tv);r.action(1,"use","tv")
			r.kids[1].pos=P.units(Vector2(6.12,8.19)) # Step aside after operating the cabinet.
			look(0,l.items.tv);await tick(15)
			check(r.seat_phase[0]=="sat" and r.power,"sat with ice; another child used the cabinet's power switch")
		var prior_watch=r.watch_secs[0]
		g.send("in_hand");g.send("in_hand")
		if b==0:
			var q=r.point(0)
			r.input_motion(0,Vector2.RIGHT,g.az,g.tilt,false);await tick(8);r.input_motion(0,Vector2.ZERO,g.az,g.tilt,false)
			check(q.distance_to(r.point(0))>.12 and r.kids[0].act=="ice","walk while taking a bite")
		while r.kids[0].act=="ice" and r.action_age(0)<.31:await tick()
		var tip=rig.items.ice.get_child(1).to_global(Vector3.UP*.5)
		check(tip.distance_to(rig.mouth)<.06,"bite %d at lips: %.3f"%[b+1,tip.distance_to(rig.mouth)])
		if b==0:await photo("04-bite")
		sizes.append(rig.items.ice.get_child(1).scale.y)
		await tick(46)
		check(r.left_bites[0]==2-b and r.kids[0].cream>0,"bite and cream "+str(b+1))
		if b>0:check(r.seat_phase[0]=="sat" and r.watch_secs[0]>prior_watch+.8,"watching continues while eating on the sofa")
		check(r.kids[0].score==score+(12 if b==2 else 0),"scored only on final bite")
	check(sizes[0]>sizes[1] and sizes[1]>sizes[2],"three different portions")
	check(r.hand[0]=="" and r.stock==2 and g.foley_bus.history.count([0,"bite"])-keys_before==3 and g.foley_bus.history.count([0,"chew"])==3,"three mouth contacts and no duplicate stock or reward")
	# A parent may name a recently eaten ice, but could not catch this child merely carrying it.
	r.p=P.units(r.point(0)+Vector2(0,.75));look(-1,r.eye(0))
	check(r.judge(0,"ice",false),"cream and recent bite can be attributed")
	# The remote is not tied to the table on drop or when a peer leaves.
	r.spawn_player(1);r.kids[1].pos=P.units(Vector2(l.remote_rest.x+.64,l.remote_rest.z));look(1,l.remote_rest)
	r.action(1,"use","remote");await tick(48)
	r.kids[1].pos=P.units(Vector2(8.92,6.80));look(1,l.items.tv)
	var was_on=r.power;r.action(1,"in_hand")
	check(r.power==was_on,"remote cannot switch CRT through the bedroom wall")
	r.action(1,"put_remote");await tick(44)
	check(r.remote_owner<0 and r.remote_at.y<.025 and Vector2(r.remote_at.x,r.remote_at.z).distance_to(r.point(1))<.32,"remote on floor where placed")
	look(1,r.remote_at);r.action(1,"use","remote");await tick(42)
	check(r.remote_owner==1,"can collect the dropped remote")
	r.release_player(1);check(r.remote_owner<0 and r.hand[1]=="" and r.remote_at.y<.025,"disconnect frees shared prop")
	r.p=P.units(Vector2(l.tv_panel.x-.46,l.tv_panel.z));look(-1,l.tv_panel)
	r.action(-1,"panel");check(r.power!=was_on,"parent switches real cabinet power independently from heat inspection")
	if not bad:print("PASS: shared remote, two seated viewers, independent CRT heat/power, shelf pickup, mobile ice, hand/mouth contact, spatial audio and evidence")
	g.foley_bus.reset();await preload("res://tests/audio_teardown.gd").finish(self, h);quit(1 if bad else 0)

extends SceneTree
const S=preload("res://three/space.gd")
var h;var g;var r;var l;var issues=[];var gallery="";var camera
func _initialize():run.call_deferred()
func ck(v,msg):
	if not v:issues.append(msg);printerr("FAIL: ",msg)
func aim(i,to):
	var d=r.eye(i).direction_to(to)
	r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
	if i==g.role:g.az=r.yaw[i+1];g.tilt=r.pitch[i+1];g.need_look=false
func place(i,v):
	if i<0:r.p=S.units(v)
	else:r.kids[i].pos=S.units(v)
func ticks(n):
	for a in n:
		r.step(1./60);g.clock+=1./60
	g.view=r.snapshot(g.role);g._process(1./60)
func camera_tick(n):
	for j in n:ticks(1)
func photo(key,at=null,target=null):
	if gallery=="":return
	if at!=null:
		camera.position=at;camera.look_at(target);camera.make_current();g.hide()
	else:g.cam.make_current();g.show()
	g._process(1./60)
	for j in 3:await process_frame
	await RenderingServer.frame_post_draw
	ck(root.get_texture().get_image().save_png(gallery+"/"+key+".png")==OK,"capture "+key)
	g.cam.make_current();g.show()
func book_target(j):return l.pages[j]+l.desks[j]*Vector3(0,.02,.10)
func desk_side(j):return r.xz(l.chairs[j]+l.desks[j]*Vector3(.56,0,.56))
func from_front(i,j,target):
	place(i,desk_side(j));aim(i,target)
func run():
	if OS.get_cmdline_user_args().size():gallery=OS.get_cmdline_user_args()[0];DirAccess.make_dir_recursive_absolute(gallery)
	h=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate();root.add_child(h)
	g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);r=g.round_data;l=g.layout
	g.set_physics_process(false);g.set_process(false);r.humans=[true,true,true];r.parent_bot=false
	for i in 3:r.spawn_player(i)
	camera=Camera3D.new();h.add_child(camera);camera.near=.02;camera.fov=63.
	var lounge=l.room_bounds.Lounge;var balcony=l.room_bounds.Balcony
	ck(absf(lounge.end.y-12.02)<.001 and absf(balcony.get_area()/(5.2*4.8)-.6)<.0001,"two fifths of original balcony")
	var table=h.get_node("Apartment/Solid_TeaTable")
	for i in 2:
		var j=3+i;var seat=l.sofa_cushion(j);var spot=l.sofa_step(j)
		var chair=h.get_node("Apartment/Solid_"+["TeaNorth","TeaSouth"][i])
		var gap=absf(seat.z-table.position.z)-(chair.get_child(0).shape.size.z+table.get_child(0).shape.size.z)*.5
		ck(gap>=.80 and not l.blocked(spot,i),"real chair clearance "+str([i,gap]))
		place(i,spot);aim(i,seat+Vector3.UP*.08);ck(r.item_for(i)=="armchair","armchair reticle "+str(i))
		r.action(i,"use","armchair");ticks(71)
		ck(r.seat_phase[i]=="sat" and r.slot[i]==j and r.xz(r.display_point(i)).distance_to(r.xz(seat))<.02,"actually seated "+str(j))
		var actor=g.actors.members[i].node
		ck((-actor.global_basis.z).normalized().dot(l.seat_forward(j))>.98,"armchair faces tea table "+str(j))
	place(2,l.marks.StudyPatrol);ticks(1)
	await photo("26-armchairs",Vector3(7.55,1.70,9.88),Vector3(4.86,.58,7.55))
	for i in 2:r.action(i,"leave");ticks(50);ck(r.slot[i]<0 and not l.blocked(r.point(i),i),"stand clear")
	# All nine visitor/room pairs, for both activities. Check physical ink and
	# monitor material, not just possession flags.
	for j in 3:
		for off in 3:
			var i=(j+off+1)%3;var other=(i+1)%3
			from_front(i,j,book_target(j));ck(r.item_for(i)=="desk","aim book "+str([i,j]))
			var pre=r.pencil.duplicate();r.action(i,"use","desk")
			from_front(other,j,l.screen_at(j));r.action(other,"use","arcade"+str(j))
			ck(not r.at_station(other),"same chair cannot be claimed twice")
			ticks(62);aim(i,book_target(j));ticks(42)
			ck(r.kids[i].act=="desk" and r.station[i]==j and r.pencil[j]>pre[j]+.35 and g.actors.books[j].marks.any(func(m):return m.visible),"visitor writes in actual room book "+str([i,j]))
			ck(not g.actors.room_pens[j].visible and g.actors.rigs[i].items.pen.visible,"guest holding corresponding pen")
			for z in 3:
				if z!=j:ck(r.pencil[z]==pre[z],"unrelated pages unchanged")
			r.action(i,"leave");ticks(45)
			from_front(i,j,l.screen_at(j))
			var id=r.item_for(i);ck(id=="arcade"+str(j),"target monitor "+str([i,j,id]))
			r.action(i,"use","arcade"+str(j));ticks(64)
			ck(r.kids[i].act=="computer" and r.station[i]==j and g.desktops[j].visible,"visitor seated at powered computer "+str([i,j]))
			ck(g.desktops[j].get_active_material(0).albedo_texture==g.arcade_screens[j].texture,"game drawn on bedroom glass")
			r.action(i,"pulse");var before=r.tracks[j].frame()
			for q in 33:
				r.input_motion(i,Vector2.RIGHT,r.yaw[i+1],r.pitch[i+1],false);ticks(1)
			ck(r.tracks[j].frame()!=before and r.tracks[j].lane>.95 and r.kids[i].act=="computer","steering moves car, not child")
			var score=r.kids[i].score;var pixels=g.arcade_screens[j].canvas.get_data().hex_encode().sha256_text()
			for q in 94:ticks(1)
			ck(r.tracks[j].gates==1 and r.kids[i].score==score+4 and r.tracks[j].phase==1,"real overtake earns joy")
			ck(pixels!=g.arcade_screens[j].canvas.get_data().hex_encode().sha256_text(),"framebuffer changes")
			if i==0 and j==2:
				aim(i,l.screen_at(j));camera_tick(10)
				await photo("27-shared-road")
			ticks(130);ck(r.tracks[j].phase==2,"traffic collision ends race")
			r.action(i,"pulse");ck(r.tracks[j].phase==1 and r.tracks[j].gates==0,"space restarts")
			r.action(i,"leave");ticks(48)
			ck(not r.at_station(i) and r.doing(i,"game")==false and r.kids[i].history.has("game"),"seat released; time-limited evidence")
	# Concurrent writing and gaming in different rooms do not affect each other.
	from_front(2,0,book_target(0));r.action(2,"use","desk")
	from_front(0,1,l.keyboard_at(1));ck(r.item_for(0)=="arcade1","keyboard target");r.action(0,"use","arcade1");ticks(68)
	ck(r.station[2]==0 and r.kids[2].act=="desk" and r.station[0]==1 and r.kids[0].act=="computer","independent simultaneous play")
	r.action(0,"pulse")
	var where=desk_side(1)
	place(-1,where);aim(-1,r.eye(0));ck(r.in_sight(0),"parent sees computer player")
	r.action(-1,"live","0")
	ck(r.kids[0].penalty>0 and r.marked[0]=="game" and r.station_free(1,1),"parent catches game and frees chair")
	r.release_player(2);ck(r.station_free(0,1),"disconnect releases workstation")
	if issues.is_empty():print("PASS: 2 seated armchairs; 9 visitor/desk and 9 visitor/CRT combinations; ink, keyboard, frames, overtakes, collision, restart, simultaneous use, evidence, capture and release")
	g.foley_bus.reset();h.queue_free();await process_frame;quit(0 if issues.is_empty() else 1)

extends SceneTree
# The parent's stamina in the 3D house: catching more than once, lying down on the real
# bed, showering behind the bathroom wall, leaving by the front door. Plays through the
# game session, so the camera, the parent's body and the room sounds are checked too.
const P=preload("res://three/space.gd")
const R=preload("res://scripts/round.gd")
var g
var r
var fails=0
var walk=Vector2.ZERO
func check(ok,msg):
	if not ok:
		fails+=1
		printerr("FAIL: ",msg)
func _initialize(): run.call_deferred()
func tick(n=1):
	for f in n:
		r.input_motion(-1,walk,g.az,g.tilt,false)
		await process_frame
# Wait for game time to pass (the round advances on physics frames).
func wait(sec):
	var until=r.time+sec
	while r.time<until:
		r.input_motion(-1,walk,g.az,g.tilt,false)
		await process_frame
func go_to(spot:Vector2):
	r.p=P.units(spot)
	await tick(3)
func aim(target:Vector3):
	var d=(target-r.eye(-1)).normalized()
	g.az=atan2(-d.x,-d.z)
	g.tilt=asin(d.y)
	await tick(2)
func heard(key): return g.foley_bus.history.count([-1,key])
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	g=house.get_node("PlayerSession")
	g.manual_test=true
	g.play_solo(-1)
	r=g.round_data
	r.humans=[true,true,true]
	var L=g.layout
	await tick(5)
	# --- Two children caught in one patrol, each catch paid for. ---
	r.reset_cook(); r.egg=0.
	r.phase="inspect"
	for i in 2:
		r.kids[i].pos=r.seat("game",i)
		r.kids[i].act="game"; r.kids[i].dest="game"; r.pads[i]=i
	r.kids[2].act="tv"; r.kids[2].dest="tv"; r.kids[2].pos=r.seat("tv",2)
	r.power=true
	var screen=(L.items.tv-r.eye(2)).normalized()
	r.input_motion(2,Vector2.ZERO,atan2(-screen.x,-screen.z),asin(screen.y),false)
	var pad:Vector3=L.pads[0]
	await go_to(Vector2(pad.x+.25,pad.z+1.35))
	r.stamina=60.
	await aim(r.eye(0))
	g.perform()
	await tick(2)
	check(r.marked[0]=="game","caught the first gamer")
	await go_to(P.flat(r.seat("tv",2))+Vector2(0,.78))
	await aim(r.eye(2))
	g.perform()
	await tick(2)
	check(r.marked[2]=="tv","caught the TV-watcher on the same patrol, without cooking another egg: "+str(r.marked))
	check(absf(r.stamina-(60.-2*(R.CATCH_COST-R.RIGHT_GAIN)))<1.,"two right catches: "+str(r.stamina))
	# --- Tired: the prompt and the dimming; no catches. ---
	r.stamina=6.
	r.kids[1].act="tv"; r.kids[1].dest="tv"; r.kids[1].pos=r.seat("tv",1)
	await aim(r.eye(1))
	g.perform()
	await tick(2)
	check(r.marked[1]=="","too tired to catch")
	await wait(2.)
	check(g.dim>.3,"screen edges darken when exhausted: "+str(g.dim))
	r.stamina=0.
	await tick(5)
	check(g.view.stamina==0.0,"exhausted")
	# --- Bed: lie down, eyes on the pillow, snoring, get up. ---
	await go_to(r.rest_spot("sleep"))
	g.az=0.; g.tilt=0.
	await tick(2)
	check(g.view.near_rest=="sleep","standing at the bedside")
	g.perform()
	await wait(.2)
	check(r.rest=="sleep","lay down")
	await wait(1.6)
	var head:Vector3=g.cam.position
	check(head.distance_to(L.bed+L.parent_bed*Vector3(0,.20,.78))<.12,"eyes on the pillow: "+str(head-L.bed))
	var body:Vector3=g.actors.members[3].node.global_position
	check(body.distance_to(L.bed+L.parent_bed*Vector3(0,.06,.10))<.10,"body on the mattress: "+str(body-L.bed))
	await wait(4.)
	check(g.foley_bus.loops.snore.node.playing and heard("yawn")>=1,"yawn, then snoring")
	check(r.stamina>10. and not r.can_act(),"recovering, cannot catch in bed: "+str(r.stamina))
	g.perform()
	await wait(1.3)
	check(not r.resting(),"got up")
	await wait(1.5)
	check(not g.foley_bus.loops.snore.node.playing,"snoring stops")
	check(g.cam.position.y>1.2,"standing again")
	# --- Shower: behind the wall, water for the full ten seconds. ---
	await go_to(r.rest_spot("bath"))
	r.stamina=20.
	g.perform()
	await wait(.2)
	check(r.rest=="bath" and heard("curtain")>=1,"curtain drawn")
	check(r.snapshot(0).parent.x<-800,"children cannot see into the shower")
	await wait(1.5)
	check(g.foley_bus.loops.shower.node.playing,"water running")
	g.perform()
	check(r.rest=="bath","cannot cut a shower short")
	await wait(10.5)
	check(not r.resting() and r.stamina>=75.,"showered: "+str(r.stamina))
	await wait(1.5)
	check(not g.foley_bus.loops.shower.node.playing,"water stops")
	# --- Work: out of the front door, back in 25 s with full stamina. ---
	await go_to(r.rest_spot("work"))
	r.stamina=5.
	g.perform()
	await wait(.2)
	check(r.rest=="work" and heard("keys")>=1 and heard("door")>=1,"keys, then the front door")
	check(r.snapshot(0).parent.x<-800,"gone from the house")
	check(g.actors.rigs[3].root.visible==false,"no body left standing in the hall")
	await wait(25.3)
	check(not r.resting() and r.stamina>99.,"home from work: "+str(r.stamina))
	check(heard("door")>=2 and heard("lock")>=1,"lock and door on the way back in")
	check(not L.clear_ray(P.v3(L.marks.LoungePatrol,1.3),L.bed+L.parent_bed*Vector3(0,.3,0)),"bedroom is walled off from the living room")
	for i in 3:
		r.spawn_player(i)
		check(not L.blocked(r.point(i),0),"child %d spawns on open floor"%i)
	# The children's view never shows the number, only when the parent is spent.
	check(r.snapshot(0).stamina==-1.,"children see no stamina number")
	if not fails: print("PASS: two catches in one visit, exhausted parent, bed, shower and work in the 3D flat")
	g.foley_bus.reset()
	await preload("res://tests/audio_teardown.gd").finish(self, house)
	quit(1 if fails else 0)

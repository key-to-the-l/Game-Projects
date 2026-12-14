extends SceneTree
# One full frying cycle through the real game loop, as the parent, checking that
# the hands do the work, the egg goes where the spatula takes it, and every
# kitchen sound fires once at its contact.
const Stove=preload("res://three/stove.gd")
const P=preload("res://three/space.gd")
var g
var r
var stove
var audio
var fails=0
var yaw=0.
var pitch=-.62
var walk=Vector2.ZERO
func check(ok,msg):
	if not ok:
		fails+=1
		printerr("FAIL: ",msg)
func _initialize(): run.call_deferred()
func tick(n=1):
	for f in n:
		g.az=yaw
		g.tilt=pitch
		r.input_motion(-1,walk,yaw,pitch,false)
		# One tick = one 60 Hz game step, however fast headless frames are drawn.
		await physics_frame
		await process_frame
func age(): return r.time-float(r.gestures[0][1])
func until(name,at):
	for f in 900:
		if r.gestures[0][0]==name and age()>=at: return
		await tick()
	check(false,"timed out waiting for "+name)
func heard(key): return audio.history.count([-1,key])
func palm(j): return g.actors.rigs[3].arms[j][2].global_position
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	g=house.get_node("PlayerSession")
	g.manual_test=true
	g.play_solo(-1)
	r=g.round_data
	stove=g.stove
	var front=g.layout.cooker.get_euler().y;yaw=front
	audio=g.foley_bus
	var pot:Vector3=stove.P
	var rig=g.actors.rigs[3]
	# 1. Light the burner, crack the egg, pick up the spatula.
	await until("crack",.62)
	check(stove.flame.visible and wrapf(stove.knob.rotation.y-front,-PI,PI)<-1.5,"burner lit by the knob")
	check(rig.items.egg.visible and not stove.raw[0].visible,"raw egg taken from the carton into the hand")
	await until("crack",Stove.CRACK+.25)
	for key in ["ignite","crack","shell","egg_in"]: check(heard(key)==1,"%s heard once, got %d"%[key,heard(key)])
	var order=audio.history.filter(func(h):return h[0]==-1).map(func(h):return h[1])
	check(order.slice(0,4)==["ignite","crack","shell","egg_in"],"sounds follow the hands: "+str(order))
	check(stove.egg.visible and stove.egg.position.distance_to(pot)<.02 and g.view.pan_egg,"egg in the pan")
	check(stove.shells[0].visible,"shell left on the saucer")
	check(rig.items.spatula.visible and not stove.spatula.visible,"spatula picked up from its rest")
	check(audio.loops.fry.gain>.5 and audio.loops.fry.node.playing,"continuous sizzle while the egg fries")
	check(palm(0).distance_to(stove.handle)<.03,"left hand on the pan handle: "+str(palm(0).distance_to(stove.handle)))
	# 2. Hands keep working while frying, and stay on the pan during a glance away.
	var lo=Vector3.ONE*9
	var hi=-lo
	for f in 230:
		await tick()
		lo=lo.min(palm(1)); hi=hi.max(palm(1))
	check((hi-lo).length()>.09,"right hand moves while frying: "+str((hi-lo).length()))
	check(heard("scrape3")>=1,"spatula nudges the egg")
	r.egg=minf(r.egg,2.)  # 60 Hz ticks: keep the egg raw for the glance checks
	yaw=front+.95; pitch=-.15
	await tick(45)
	check(stove.cook.w>.95,"glancing keeps the cooking pose: "+str(stove.cook.w))
	var blade_off=Vector2(stove.blade_at.x-pot.x,stove.blade_at.z-pot.z).length()
	check(blade_off<.13 and palm(1).distance_to(pot)<.35,"glancing keeps the spatula blade in the pan: blade %.3f, hand %.3f"%[blade_off,palm(1).distance_to(pot)])
	check(palm(0).distance_to(stove.handle)<.03,"glancing keeps the left hand on the handle: "+str(palm(0).distance_to(stove.handle)))
	check(absf(g.actors.members[3].head.rotation.y-.95)<.12,"head turns for onlookers")
	yaw=front+1.9
	await tick(45)
	check(stove.cook.w<.05 and palm(1).distance_to(pot)>.35,"turning away takes the hands off the pan")
	check(rig.items.spatula.visible,"spatula stays in the hand when turned away")
	check(audio.loops.fry.gain>.5,"the egg keeps sizzling unattended")
	yaw=front; pitch=-.62
	await tick(40)
	check(stove.cook.w>.95,"hands return to the pan")
	# 3. Turn the egg: blade under it, lift, turn over, set down.
	r.action(-1,"pan")
	check(not r.flipped,"cannot turn a raw egg")
	r.egg=6.
	r.action(-1,"pan")
	check(r.flipped and r.gestures[0][0]=="flip","flip started")
	await until("flip",.50)
	check(stove.egg.position.y>pot.y+.05 and stove.egg.position.distance_to(stove.blade_at)<.03,"egg rides up on the blade")
	await until("flip",1.05)
	check(stove.egg.position.distance_to(pot)<.02 and not stove.yolk.visible and stove.egg.basis.y.y<-.9,"egg lands turned over")
	check(heard("scrape2")==1 and heard("flip_sizzle")==1,"scrape then fresh sizzle on the flip")
	# 4. Plate it: both hands busy, then burner off and spatula down.
	r.egg=14.
	var at=r.p
	r.stamina=70.
	r.action(-1,"pan")
	check(absf(r.stamina-70.-r.REST.cook.bonus)<.05,"plating pays back the finishing bonus: "+str(r.stamina))
	check(r.phase=="inspect" and r.plating() and not r.can_act(),"plating comes before the check")
	walk=Vector2(0,1)
	await until("serve",.60)
	check(r.p==at,"cannot walk off mid-plating")
	walk=Vector2.ZERO
	await until("serve",Stove.SERVE+.3)
	check(stove.plated[0].visible and not stove.egg.visible,"egg on the plate, pan empty")
	check(stove.plated[0].position.distance_to(g.layout.plate)<.05,"plated egg sits on the plate")
	check(not stove.flame.visible and absf(wrapf(stove.knob.rotation.y-front,-PI,PI))<.05,"burner turned off")
	check(stove.spatula.visible and not rig.items.spatula.visible,"spatula back on its rest")
	for key in ["scrape1","knob","plate","put"]: check(heard(key)==1,"%s heard once, got %d"%[key,heard(key)])
	check(r.can_act(),"free to catch as soon as the egg is plated")
	await tick(100)
	check(audio.loops.fry.gain<.01 and not audio.loops.fry.node.playing,"sizzle dies away once the pan is empty")
	# 5. Next egg: a walk-off mid-crack starts the routine again.
	r.reset_cook()
	await until("crack",.70)
	var started=float(r.gestures[0][1])
	r.p=P.units(Vector2(pot.x,pot.z+2.2))
	await tick(50)
	check(not g.view.pan_egg and r.egg<Stove.EGG_IN,"no egg lands while the cook is away")
	r.p=at
	await tick(8)
	check(float(r.gestures[0][1])>started+.5 and age()<.4,"crack routine restarts on return")
	await until("crack",Stove.CRACK+.1)
	check(g.view.pan_egg and stove.shells[1].visible and not stove.raw[1].visible and stove.plated[0].visible,"second egg in the pan, first still plated")
	for n in ["write","page","chair","chair_up","bite","chew","open","close","step1","step4","button","take","put","paper","tv_on","tv_off"]:
		check(audio.bank[n]!=null and audio.bank[n].get_length()>.05,"recording "+n)
	if not fails: print("PASS: light, crack, fry, glance, flip, plate, burner off; hands on task and one sound per contact")
	audio.reset()
	await preload("res://tests/audio_teardown.gd").finish(self, house)
	quit(1 if fails else 0)

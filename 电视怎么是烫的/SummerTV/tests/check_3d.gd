extends SceneTree
const S=preload("res://three/spatial_round.gd")
const M=preload("res://three/metrics.gd")
const P=preload("res://three/space.gd")
var errors=0
func expect(v,msg):
	if not v:
		errors+=1
		printerr("FAIL: "+msg)
func aim(r,i,dst):
	var d=(dst-r.eye(i)).normalized()
	r.yaw[i+1]=atan2(-d.x,-d.z)
	r.pitch[i+1]=asin(d.y)
func _initialize(): run.call_deferred()
func run():
	var home=load("res://three/Apartment.tscn").instantiate()
	root.add_child(home)
	var map=P.new()
	map.setup(home)
	var r=S.new()
	r.humans=[true,true,true]
	r.parent_bot=false
	r.start(map)
	var a=Vector2(-4.7,-1.1)*M.PLAN
	var b=Vector2(-3.55,-1.1)*M.PLAN
	expect(not map.clear_ray(P.v3(a,1.55),P.v3(b,1.1)),"closed wall blocks eye ray")
	expect(map.clear_ray(P.v3(Vector2(-4.7,1.24),1.55),P.v3(Vector2(-3.54,1.24),1.1)),"open doorway")
	expect(map.slide(a,Vector2(2,0)).x< home.get_node("KitchenPartition").position.x-M.ADULT_RADIUS,"wall blocks human movement")
	r.p=P.units(Vector2(-1.12,3.2)*M.PLAN)
	r.kids[2].pos=P.units(Vector2(-1.12,.56)*M.PLAN)
	expect(r.visible_child(2),"standing above sofa")
	r.crouch[3]=true
	expect(not r.visible_child(2),"crouching behind sofa hides face")
	r.crouch[3]=false
	# Use the same route planner as the four bots, across the kitchen partition.
	var pos=P.flat(r.seat("desk",0))
	var dest=P.flat(r.seat("ice",0))
	for i in 900: pos=map.walk(8,pos,dest,.06)
	expect(pos.distance_to(dest)<.10,"route from homework desk to fridge via real doorway")
	r.action(0,"use","tv")
	expect(r.kids[0].act=="roam","cannot activate TV remotely")
	r.kids[0].pos=P.units(Vector2(-1.1,-.20))
	aim(r,0,S.ITEMS.tv)
	expect(r.item_for(0)=="tv","reticle targets CRT")
	r.action(0,"use","tv")
	for i in 370: r.step(1.0/60)
	expect(r.kids[0].score==5,"watching from actual TV")
	r.input_motion(0,Vector2.RIGHT,0,0,false)
	r.step(.1)
	expect(r.kids[0].act=="roam" and r.kids[0].history.has("tv"),"walking away ends watching and leaves evidence")
	var heat:Vector3=map.tv_heat
	var rear=Vector2(heat.x,heat.z-.46)
	r.p=P.units(Vector2(heat.x,S.ITEMS.tv.z+.32))
	aim(r,-1,heat); r.action(-1,"touch")
	expect(r.item_for(-1)!="tv" and r.gestures[0][0]!="touch","cannot feel the rear through the screen")
	r.p=P.units(rear); aim(r,-1,heat); r.action(-1,"touch")
	expect(not map.blocked(rear,-1) and r.item_for(-1)=="tv" and r.gestures[0][0] in ["touch","warm","recoil"] and not r.tips[0].contains("电视后盖"),"rear vent reachable from walkable floor")
	r.p=P.units(a)
	r.kids[0].pos=P.units(b)
	aim(r,-1,r.eye(0))
	r.authorize()
	r.action(-1,"name","0:tv")
	expect(r.marked[0]=="" and r.phase=="inspect","obstructed accusation rejected")
	r.p=P.units(Vector2(-2.7,-1.1)*M.PLAN)
	aim(r,-1,r.eye(0))
	r.action(-1,"name","0:tv")
	expect(r.marked[0]=="tv" and r.kids[0].penalty==8,"visible recent activity confirmed")
	r=S.new()
	r.humans=[true,true,true]
	r.parent_bot=false
	r.start(map)
	aim(r,-1,S.ITEMS.pan)
	for i in 370: r.step(1.0/60)
	r.action(-1,"pan")
	for i in 490: r.step(1.0/60)
	r.action(-1,"pan")
	expect(r.phase=="inspect","first-person pan flip and inspection")
	# Every home activity point must be physically accessible to every bot.
	for i in 3:
		var pp=P.flat(r.seat("desk",i))
		for activity in ["game","ice","tv","desk"]:
			var goal=P.flat(r.seat(activity,i))
			for f in 380:
				if pp.distance_to(goal)<.06: break
				pp=map.walk(10+i,pp,goal,.066)
			expect(pp.distance_to(goal)<.09,"accessible %s seat %d"%[activity,i])
	if errors==0: print("PASS: 3D movement, all bot stations, door occlusion, local interactions, evidence, cooking")
	quit(1 if errors else 0)

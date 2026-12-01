extends SceneTree
# Independent all-body reference. Never uses bin_at/register_box nor the grid.
func _initialize():run.call_deferred()
func brute_block(l,p,role,low,margin):
	var radius=l.radius_for(role,low)+margin
	if p.x<l.lower.x+radius or p.x>l.upper.x-radius or p.y<l.lower.y+radius or p.y>l.upper.y-radius:return true
	if l.fridge_busy and l.fridge_swing(p,radius):return true
	for d in l.doors:
		if d.near_leaf(p,radius,d.fraction):return true
	for b in l.solids:
		if b.position.y>=l.height_for(role,low) or (b.end.y<=.12 and not l.low_obstacles.has(b)):continue
		var q=p.clamp(Vector2(b.position.x,b.position.z),Vector2(b.end.x,b.end.z))
		if p.distance_squared_to(q)<radius*radius:return true
	return false
func brute_ray(l,a,b,sight):
	for d in l.doors:
		if d.blocks_view(a,b) if sight else d.hits(a,b):return false
	for q in (l.opaque if sight else l.solids):
		if q.intersects_segment(a,b):return false
	return true
func run():
	var h=load("res://Summer3D.tscn").instantiate();root.add_child(h);var g=h.get_node("PlayerSession");var l=g.layout
	var rng=RandomNumberGenerator.new();rng.seed=5175310
	var checks=0;var mismatch=0
	for step in 4:
		for d in l.doors:d.set_fraction([0.,.37,.79,1.][step])
		l.fridge_busy=step%2==1
		if step==3:
			var temp=AABB(Vector3(-.6,.1,4.),Vector3(.56,1.8,.18));l.solids.append(temp);l.opaque.append(temp)
		for i in 1000:
			var p=Vector2(rng.randf_range(l.lower.x-.4,l.upper.x+.4),rng.randf_range(l.lower.y-.4,l.upper.y+.4))
			if i%2==0:
				var n=l.doors[i%l.doors.size()].anchor;p=Vector2(n.x+rng.randf_range(-1.4,1.4),n.z+rng.randf_range(-1.4,1.4))
			var low=i%3==0;var role=-1 if i%4<2 else 0;var margin=[0.,.018,.42][i%3]
			mismatch+=int(brute_block(l,p,role,low,margin)!=l.blocked(p,role,low,margin));checks+=1
			var a=Vector3(p.x,rng.randf_range(.22,2.04),p.y)
			var n=Vector3(rng.randf_range(-1,1),rng.randf_range(-.4,.4),rng.randf_range(-1,1)).normalized()
			var b=a+n*[.32,1.18,2.299,2.301,6.4][i%5]
			for sight in [false,true]:
				mismatch+=int(brute_ray(l,a,b,sight)!=(l.sight_ray(a,b) if sight else l.clear_ray(a,b)));checks+=1
	print("PASS: " if mismatch==0 else "FAIL: ",checks," independent queries, mismatches=",mismatch)
	g.foley_bus.reset();h.queue_free();await process_frame;quit(int(mismatch!=0))

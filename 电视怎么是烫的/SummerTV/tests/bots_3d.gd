extends SceneTree
const R=preload("res://three/afternoon.gd")
const S=preload("res://three/space.gd")
func _initialize(): run.call_deferred()
func run():
	var house=load("res://three/Home2000.tscn").instantiate()
	root.add_child(house)
	var map=S.new()
	map.setup(house)
	var wins={}
	var active=true
	for seed_value in [13,29,53,77,94]:
		var r=R.new()
		r.start(map)
		r.rng.seed=seed_value
		for j in 7202:
			r.step(.05)
			if OS.get_cmdline_user_args().has("trace") and seed_value==13 and j%100==0:
				print("parent: ",r.phase," ",r.pdest," at ",r.point(-1)," heading ",r.yaw[0]," egg ",r.egg,"; children ",r.kids.map(func(k):return k.act))
			if r.winner!="": break
		wins[r.winner]=1+wins.get(r.winner,0)
		if r.serial==0 or r.winner=="" or (r.marked==["","",""] and r.kids.all(func(k):return k.score==0)): active=false
		print(seed_value," | ",r.winner," ",roundi(r.time),"s | verified ",r.marked," | happiness ",r.kids.map(func(k):return k.score))
	print("3D bot rounds: ",wins)
	quit(0 if active else 1)

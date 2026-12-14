extends SceneTree
const R=preload("res://three/summer_calls.gd")
const S=preload("res://three/space.gd")
func _initialize(): run.call_deferred()
func run():
	var house=load("res://three/Home2000.tscn").instantiate();root.add_child(house)
	var map=S.new();map.setup(house)
	var failed=false
	for mode in 4:
		var stats={"家长":0,"孩子":0,"平局":0};var calls=0;var blocked=0;var totals=0
		for n in 8:
			var r=R.new();r.calls=mode==3;r.errands=mode==2;r.relay=mode==1;r.start(map);r.rng.seed=3245+n*977
			for j in 7202:
				r.step(.05)
				if r.winner!="":break
			if r.winner=="":failed=true;continue
			stats[r.winner]+=1;calls+=r.completed;blocked+=r.intercepted;totals+=r.time
			print(mode," ",n," ",r.winner," ",r.catches," ",r.marked," ",r.earned_total," ",r.completed," ",r.intercepted)
		print("MODE ",mode," ",stats," phone jobs ",calls," answered by adults ",blocked," duration ",totals/8.)
	house.free();quit(1 if failed else 0)

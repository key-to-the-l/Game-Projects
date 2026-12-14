extends SceneTree
# Wall-clock frame intervals with a live viewport and normal simulated player input.
# No fixed-fps or movie writer; loads, role changes and a 2s warm-up are outside samples.
func _initialize(): run.call_deferred()
func run():
	root.mode=Window.MODE_WINDOWED
	for j in 3:await process_frame
	root.size=Vector2i(1920,1080)
	for j in 6:await process_frame
	if root.size!=Vector2i(1920,1080):printerr("FAIL: viewport changed ",root.size);quit(1);return
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	var g=house.get_node("PlayerSession")
	g.manual_test=true
	var results=[]
	var boot=Time.get_ticks_msec()/1000.
	var args=OS.get_cmdline_user_args()
	for role in [0,-1]:
		g.play_solo(role)
		var r=g.round_data;r.rng.seed=5175310
		var previous=Time.get_ticks_usec()
		var start=previous
		var times=PackedFloat64Array()
		var calls=PackedFloat64Array();var memory=PackedFloat64Array();var meters=0.
		var pos:Vector2=r.point(role)
		var target=0
		var stops=[Vector2(1.05,4.60),Vector2(1.05,15.8),Vector2(1.05,7.),Vector2(1.05,3.5),Vector2(4.6,.5)]
		if g.layout.home00:stops=[g.layout.marks.TVSeat,g.layout.marks.Penalty,g.layout.marks.KitchenPatrol,g.layout.marks.StudyPatrol,Vector2(11.72,5.18)]
		for f in 20000:
			await process_frame
			var now=Time.get_ticks_usec()
			var t=(now-start)*.000001
			var gap=(now-previous)*.001
			previous=now
			var q:Vector2=r.point(role)
			if t>2. and t<=12.:
				times.append(gap);meters+=q.distance_to(pos)
				calls.append(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME))
				memory.append(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)/1048576.)
			pos=q
			if role==0:
				var dst:Vector2=stops[target]
				if q.distance_to(dst)<.24: target=(target+1)%stops.size()
				var d:Vector2=(g.layout.walk(0,q,stops[target],.075)-q).normalized()
				if d.length_squared()>.1:
					g.az=lerp_angle(g.az,atan2(-d.x,-d.y),1.-exp(-minf(.08,gap*.001)*7.))
				g.tilt=-.04+sin(t*1.6)*.10
				r.input_motion(role,d.rotated(g.az),g.az,g.tilt,false)
			else:
				g.az=sin(t*.92)*.92;g.tilt=-.56+.28*sin(t*1.5)
				r.input_motion(role,Vector2.ZERO,g.az,g.tilt,false)
				if t>6.8 and not r.flipped: r.action(-1,"pan")
			if t>=12.: break
		if times.size()<10 or (role==0 and meters<5.): printerr("FAIL: benchmark did not exercise the route: ",meters);quit(1);return
		times.sort();calls.sort();memory.sort()
		results.append({"role":role,"frames":times.size(),"meters":meters,"draw_p50":pct(calls,.50),"video_mib":memory[-1],"fps":1000./(sum_ms(times)/times.size()),"p50":pct(times,.50),"p95":pct(times,.95),"p99":pct(times,.99),"max":times[-1],"over33":over(times,33.33)})
	var data={"startup_seconds":boot,"engine":Engine.get_version_info().string,"gpu":RenderingServer.get_video_adapter_name(),"resolution":str(root.size),"samples":results}
	print("PROFILE: ",JSON.stringify(data))
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://.testlogs"))
	var f=FileAccess.open("res://.testlogs/"+(args[0] if args.size() else "frame-times")+".json",FileAccess.WRITE)
	f.store_string(JSON.stringify(data,"  "));f.close()
	g.foley_bus.reset();await preload("res://tests/audio_teardown.gd").finish(self, house);quit()
func pct(a,p): return a[clampi(ceili(a.size()*p)-1,0,a.size()-1)]
func over(a,x):
	var n=0
	for t in a:
		if t>x: n+=1
	return n
func sum_ms(a):
	var total=0.
	for t in a: total+=t
	return total

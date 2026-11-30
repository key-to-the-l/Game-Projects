extends SceneTree
# Stills of one full frying cycle. Usage: -- <output prefix> <fp|tp>
# fp: through the cook's own eyes. tp: what a child standing in the kitchen sees.
var g
var r
var prefix
var cam:Camera3D
func _initialize(): run.call_deferred()
func shot(tag):
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png(prefix+"-"+tag+".png")
func age(): return r.time-float(r.gestures[0][1])
var fp=false
func tick():
	if fp: r.input_motion(-1,Vector2.ZERO,g.az,g.tilt,false)
	await process_frame
func until(name,at):
	# Wait for the named routine to reach `at` seconds.
	for f in 1200:
		if r.gestures[0][0]==name and age()>=at: return
		await tick()
func run():
	var args=OS.get_cmdline_user_args()
	prefix=args[0]
	fp=args[1]=="fp"
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	g=house.get_node("PlayerSession")
	g.manual_test=true
	g.play_solo(-1 if fp else 0)
	r=g.round_data
	if fp:
		g.az=0.
		g.tilt=-.62
	else:
		g.hide()
		cam=Camera3D.new()
		house.add_child(cam)
		cam.fov=62.
		cam.near=.02
		cam.position=g.layout.pot+Vector3(.86,.62,-.30)
		cam.look_at(g.layout.pot+Vector3(.05,.10,.22))
		cam.current=true
	for step in [["crack",.34,"01-light"],["crack",.50,"02-take"],["crack",.86,"03-tap"],["crack",1.22,"04-open"],["crack",1.62,"05-shell"],["crack",1.96,"06-spatula"]]:
		await until(step[0],step[1])
		await shot(step[2])
	for f in 600:
		if fmod(r.time,3.6)>.46 and fmod(r.time,3.6)<.54 and age()>2.3: break
		await tick()
	await shot("07-nudge")
	r.egg=5.8
	for f in 60: await tick()
	if fp:
		# A glance at the door: the hands stay on the pan.
		for f in 30:
			g.az=.95
			g.tilt=-.15
			await tick()
		await shot("08-glance")
		for f in 30:
			g.az=1.9
			await tick()
		await shot("09-turned")
		for f in 40:
			g.az=0.
			g.tilt=-.62
			await tick()
		r.action(-1,"pan")
	for step in [["flip",.27,"10-under"],["flip",.50,"11-lift"],["flip",.63,"12-turn"],["flip",.85,"13-down"]]:
		await until(step[0],step[1])
		await shot(step[2])
	r.egg=13.8
	for f in 40: await tick()
	if fp: r.action(-1,"pan")
	for step in [["serve",.28,"14-under"],["serve",.52,"15-lift"],["serve",.86,"16-plate"],["serve",1.02,"17-off"],["serve",1.24,"18-rest"],["serve",1.75,"19-done"]]:
		await until(step[0],step[1])
		await shot(step[2])
	quit()

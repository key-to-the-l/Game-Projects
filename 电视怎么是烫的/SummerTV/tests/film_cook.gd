extends SceneTree
# Records one uncut frying cycle with its sound, played through normal parent input.
# Run with --write-movie <file.avi> --fixed-fps 30.
const Stove=preload("res://three/stove.gd")
var g
var r
var card:Label
func _initialize(): run.call_deferred()
func say(text): card.text=text
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	g=house.get_node("PlayerSession")
	g.manual_test=true
	g.play_solo(-1)
	r=g.round_data
	var layer=CanvasLayer.new()
	root.add_child(layer)
	card=Label.new()
	layer.add_child(card)
	card.add_theme_font_override("font",g.bold)
	card.add_theme_font_size_override("font_size",24)
	card.add_theme_color_override("font_color",Color("#fff2cf"))
	card.add_theme_constant_override("outline_size",8)
	card.add_theme_color_override("font_outline_color",Color("#253e36"))
	card.position=Vector2(330,24)
	var side=Camera3D.new()
	house.add_child(side)
	side.fov=62.
	side.near=.02
	side.position=g.layout.pot+Vector3(1.60,.92,-.24)
	side.look_at(g.layout.pot+Vector3(.04,.38,.23))
	var yaw=0.
	var pitch=-.62
	var walk=Vector2.ZERO
	var flipped_at=-1.
	var served_at=-1.
	say("开火 · 磕蛋下锅 · 拿起锅铲")
	for f in 2400:
		var t:float=r.time
		var want_yaw=0.
		var want_pitch=-.62
		if served_at<0.:
			if t>2.3 and flipped_at<0.: say("煎第一面：铲起蛋边看火候，晃锅，把蛋白拢回来")
			if t>4.6 and t<5.8:
				want_yaw=.95
				want_pitch=-.12
				say("抬头看门口：两只手还在锅上")
			if flipped_at<0. and t>6.25:
				r.action(-1,"pan")
				if r.flipped:
					flipped_at=t
					say("翻面")
			if flipped_at>0. and t>flipped_at+1.3: say("孩子看到的家长" if side.current else "煎第二面")
			var outside:bool=flipped_at>0. and t>flipped_at+3.2 and t<flipped_at+6.6
			if outside and not side.current:
				g.role=0
				g.hide()
				side.current=true
				say("孩子看到的家长")
			elif not outside and side.current:
				g.role=-1
				g.show()
				g.cam.current=true
			if flipped_at>0. and t>14.25:
				r.action(-1,"pan")
				if r.phase=="inspect":
					served_at=t
					say("出锅装盘 · 关火 · 放下锅铲")
		else:
			if t>served_at+Stove.SERVE+.25:
				want_yaw=-2.61
				want_pitch=-.10
				walk=Vector2(0,-1) if t>served_at+Stove.SERVE+.75 else Vector2.ZERO
				say("锅里安静了，脚步声朝客厅去")
			if t>served_at+Stove.SERVE+2.6: break
		yaw=lerp_angle(yaw,want_yaw,.16)
		pitch=lerpf(pitch,want_pitch,.16)
		g.az=yaw
		g.tilt=pitch
		r.input_motion(-1,walk,yaw,pitch,false)
		await process_frame
	g.foley_bus.reset()
	g.audio.stop()
	house.queue_free()
	layer.queue_free()
	await process_frame
	await process_frame
	quit()

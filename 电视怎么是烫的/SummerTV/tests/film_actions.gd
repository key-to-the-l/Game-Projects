extends SceneTree
# Capture actual playable interactions. The director only chooses initial positions,
# sends normal gameplay commands, and cuts between the game and observer cameras.
const P=preload("res://three/space.gd")
func _initialize(): run.call_deferred()
func aim(r,i,dst):
	var d=(dst-r.eye(i)).normalized()
	r.input_motion(i,Vector2.ZERO,atan2(-d.x,-d.z),asin(d.y),false)
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	var g=house.get_node("PlayerSession")
	g.manual_test=true; g.play_solo(1); g.hide()
	var r=g.round_data
	r.humans=[true,true,true];r.parent_bot=false
	for i in 3: r.spawn_player(i)
	var cams=Camera3D.new()
	house.add_child(cams)
	cams.near=.025
	cams.fov=43.
	var card=Label.new()
	var canvas=CanvasLayer.new()
	root.add_child(canvas);canvas.add_child(card)
	card.add_theme_font_override("font",g.font)
	card.position=Vector2(300,26)
	card.add_theme_font_size_override("font_size",23)
	card.add_theme_color_override("font_color",Color("#fff2cf"))
	card.add_theme_constant_override("outline_size",6)
	card.add_theme_color_override("font_outline_color",Color("#253e36"))
	var c=g.layout.chairs[0]
	var station=P.v3(P.flat(r.seat("ice",0)),0)
	for f in 375:
		await process_frame
		if f in range(168,272) and r.hand[0]=="ice" and r.kids[0].act=="roam":r.action(0,"in_hand")
		match f:
			0:
				r.kids[0].pos=r.seat("desk",0)+Vector2(0,8)
				aim(r,0,g.layout.pages[0]+Vector3(0,.02,.1)); r.action(0,"use","desk")
				cams.current=true
				cams.position=c+Vector3(-1.24,.77,-.67)
				cams.look_at(c+Vector3(.06,.26,-.18))
				card.text="01　入座  /  扶桌、屈膝、落座"
			41:
				cams.position=c+Vector3(-.66,.80,-.76)
				cams.look_at(c+Vector3(0,.33,-.24))
				card.text="02　写作业  /  左手压纸、右手落笔"
			75:
				g.role=0; g.cam.current=true;g.show()
				g.az=0;g.tilt=-.56
				card.text="孩子视角  /  笔尖落在同一本作业本上"
			105:
				g.role=1; cams.current=true;g.hide()
				cams.position=c+Vector3(-1.24,.77,-.67)
				cams.look_at(c+Vector3(.11,.24,-.14))
				r.action(0,"leave")
				card.text="03　离座  /  收笔、起身、让开椅背"
			136:
				r.kids[0].pos=r.seat("ice",0)
				aim(r,0,g.layout.items.ice); r.action(0,"use","ice")
				r.input_motion(0,Vector2.ZERO,0.,-.32,false)
				cams.position=station+Vector3(1.15,1.12,.02)
				cams.look_at(station+Vector3(-.09,.73,-.19))
				card.text="04　拿雪糕  /  拉门、伸手、取出"
			168:
				cams.position=station+Vector3(.87,1.02,-.31)
				cams.look_at(station+Vector3(.012,.88,-.095))
				card.text="05　吃雪糕  /  咬下、收手、咀嚼"
			224:
				g.role=0; g.cam.current=true;g.show()
				g.az=-.85; g.tilt=-.43
				card.text="孩子视角  /  最后一口"
			281:
				g.role=2; cams.current=true;g.hide()
				for i in 2:
					r.kids[i].pos=r.seat("game",i)
					aim(r,i,g.layout.items.game); r.action(i,"use","game")
				var pad=g.layout.pads[0]
				cams.position=pad+Vector3(.42,1.22,-.53)
				cams.look_at(pad+Vector3(.18,.24,.21))
				card.text="06　双人卡带  /  各拿一个手柄"
			328,340,353:
				for i in 2: r.action(i,"pulse")
	await process_frame
	g.foley_bus.reset()
	g.audio.stop()
	house.queue_free()
	canvas.queue_free()
	await process_frame
	await process_frame
	quit()

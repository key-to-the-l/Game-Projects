extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var game=load("res://Home.tscn").instantiate()
	root.add_child(game)
	await process_frame
	var is_host=OS.get_cmdline_user_args().has("host")
	if is_host: game.host()
	else:
		game.host_ip.text="127.0.0.1"
		game.join_room()
	var started=false
	var sent=false
	var deadline=Time.get_ticks_msec()+18000
	while Time.get_ticks_msec()<deadline:
		await process_frame
		if is_host:
			if game.peers.size()==1 and not started:
				game.click("begin")
				started=true
			if started and game.round_data.kids[0].score>=5:
				print("PASS: host received child action and scored")
				await create_timer(1.1).timeout
				game.close_link()
				quit()
				return
		elif game.page=="play" and not game.view.is_empty():
			if not sent:
				game.send("go","tv")
				sent=true
			if game.view.kids[game.role].score>=5:
				print("PASS: client assigned seat, received private snapshot and score")
				await create_timer(0.4).timeout
				game.close_link()
				quit()
				return
	printerr("FAIL: network loopback timed out")
	game.close_link()
	quit(1)

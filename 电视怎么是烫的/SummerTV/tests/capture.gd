extends SceneTree
# Run with a graphical display and an absolute PNG output prefix after -- .
func _initialize(): run.call_deferred()
func run():
	var game=load("res://Home.tscn").instantiate()
	root.add_child(game)
	var prefix=OS.get_cmdline_user_args()[0]
	await create_timer(0.8).timeout
	await RenderingServer.frame_post_draw
	var err=root.get_texture().get_image().save_png(prefix+"-cover.png")
	game.play_solo(0)
	game.click("tv")
	await create_timer(2.7).timeout
	await RenderingServer.frame_post_draw
	var err2=root.get_texture().get_image().save_png(prefix+"-play.png")
	game.round_data.humans=[true,true,true]
	game.send("go","game")
	game.round_data.action(1,"go","game")
	await create_timer(2.7).timeout
	game.send("pulse")
	game.round_data.action(1,"pulse")
	await create_timer(1.4).timeout
	await RenderingServer.frame_post_draw
	var err3=root.get_texture().get_image().save_png(prefix+"-coop.png")
	quit(1 if err!=OK or err2!=OK or err3!=OK else 0)

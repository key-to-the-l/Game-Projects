extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var house=load("res://Summer3D.tscn").instantiate()
	root.add_child(house)
	var game=house.get_node("PlayerSession")
	game.manual_test=true
	var prefix=OS.get_cmdline_user_args()[0]
	await create_timer(.9).timeout
	await RenderingServer.frame_post_draw
	var bad=root.get_texture().get_image().save_png(prefix+"-cover.png")
	game.play_solo(0)
	await create_timer(1.4).timeout
	await RenderingServer.frame_post_draw
	bad+=root.get_texture().get_image().save_png(prefix+"-child.png")
	game.play_solo(-1)
	await create_timer(.6).timeout
	await RenderingServer.frame_post_draw
	bad+=root.get_texture().get_image().save_png(prefix+"-parent.png")
	quit(1 if bad else 0)

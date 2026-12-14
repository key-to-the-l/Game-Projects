extends RefCounted

# The mixer releases voices on a separate thread. A frame-based delay is too
# short when running the suite with --fixed-fps, especially on the dummy driver.
static func finish(tree:SceneTree,scene:Node) -> void:
	scene.queue_free()
	await tree.process_frame
	var until = Time.get_ticks_msec()+220
	while Time.get_ticks_msec()<until:
		OS.delay_msec(8)
		await tree.process_frame

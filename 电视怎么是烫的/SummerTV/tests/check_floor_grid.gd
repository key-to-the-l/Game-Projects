extends SceneTree
func _initialize():run.call_deferred()
func run():
	var main=load("res://Summer3D.tscn").instantiate();root.add_child(main);var g=main.get_node("PlayerSession");g.manual_test=true
	var l=g.layout;var count=0
	for role in [-1,0]:
		var grid=l.grids[role]
		for x in grid.region.size.x:
			for y in grid.region.size.y:
				var id=Vector2i(x,y)
				if grid.is_point_solid(id)!=l.blocked(grid.get_point_position(id),role,false,.018):
					printerr("FAIL: grid differs at ",id," role ",role);quit(1);return
				count+=1
	print("PASS: ",count," child/adult route cells match exact physical collision")
	main.queue_free();await process_frame;quit()

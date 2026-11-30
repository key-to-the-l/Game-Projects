extends SceneTree
# Room-zone boundaries are in 2D gameplay units; print their world-space metre equivalents.
const M=preload("res://three/metrics.gd")
func _initialize(): run.call_deferred()
func run():
	var flat=Vector2(500,375);var scale=44.0
	for y in [639,1178]: print("Y %d -> %.3f m z"%[y,(float(y)-flat.y)/scale*M.PLAN.y])
	for x in [325,445,655,714]: print("X %d -> %.3f m x"%[x,(float(x)-flat.x)/scale*M.PLAN.x])
	quit()
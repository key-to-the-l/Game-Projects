extends SceneTree
var issues=[];var home;var layout
func _initialize():run.call_deferred()
func check(v,msg):
	if not v:issues.append(msg);printerr("FAIL: ",msg)
func mesh(key):
	return home.find_child(key,true,false) as MeshInstance3D
func bounds(key):
	var n=mesh(key);return n.global_transform*n.get_aabb()
func mats(key):
	var n=mesh(key);var out=[]
	for i in n.mesh.get_surface_count():out.append(n.get_active_material(i))
	return out
func run():
	var main=load(ProjectSettings.get_setting("application/run/main_scene")).instantiate();root.add_child(main)
	var g=main.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);home=main.get_node("Apartment");layout=g.layout
	check(mats("Dining")[0].roughness<=.23 and mats("Entry")[0].albedo_texture!=mats("Dining")[0].albedo_texture,"dining tile and distinct entry terrazzo")
	check(mats("Lounge").any(func(m):return "nightFloor" in m.resource_name and m.albedo_texture!=null) and mats("Lounge").any(func(m):return "nightMat" in m.resource_name and m.albedo_texture!=null),"wood and woven mat on lounge floor")
	check(mats("Fit_SofaBack").any(func(m):return "nightFabric" in m.resource_name and m.albedo_texture!=null),"checked summer upholstery")
	check(mesh("LitShade").cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_OFF and mats("LitShade").any(func(m):return m.emission_enabled),"parchment shade passes warm light")
	for id in ["TapeShelf","CassettePlayer","PalmFan","MelonPlate","LitShade","WindowDressing"]:check(mesh(id)!=null,"missing summer fitting: "+id)
	check(absf(bounds("MelonPlate").position.y-.4065)<.003 and absf(bounds("PalmFan").position.y-.157)<.003,"plate and fan supported by table")
	check(layout.blocked(Vector2(6.78,11.18),0) and layout.blocked(Vector2(7.02,6.29),-1),"lamp and cassette shelf have physical footprints")
	check(mats("WestJamb01")[0].roughness<.32 and mats("ParentsWardrobe").any(func(m):return m.roughness<.31),"polished entry casings and built-in wardrobes")
	var cabinet=bounds("HiFiCabinet");var deck=bounds("VCDDeck")
	check(absf(deck.position.y-cabinet.end.y)<.002 and cabinet.get_center().distance_to(deck.get_center())<.42,"VCD feet supported by TV side cabinet")
	var table=mats("TeaTable")
	check(table.any(func(m):return m.transparency in [BaseMaterial3D.TRANSPARENCY_ALPHA,BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS] and m.albedo_color.a<.45),"tea glass lets portrait show through")
	for key in ["SofaBackDoily0","SofaBackDoily1","CRTTopDoily"]:
		check(mats(key)[0].transparency==BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR and mats(key)[0].albedo_texture!=null,"open crochet weave "+key)
	var leaf=layout.doors[-1];var etch=mesh("BalconyDoorsLeaf0Etched")
	check(leaf.hinge.is_ancestor_of(etch) and etch.get_active_material(0).transparency in [BaseMaterial3D.TRANSPARENCY_ALPHA,BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS],"etched moving glass")
	var mid=etch.global_transform*etch.get_aabb().get_center();leaf.set_fraction(1.);var after=etch.global_transform*etch.get_aabb().get_center()
	check(mid.distance_to(after)>.67,"frosted panel moves when latched");leaf.set_fraction(0.)
	for key in ["WelcomePine","ParentsPhoto"]:
		var bb=bounds(key);var normal=Vector3.LEFT if key=="WelcomePine" else Vector3.RIGHT
		for z in [-1,1]:
			for y in [-1,1]:
				var c=bb.get_center()+Vector3(0,y*bb.size.y*.48,z*bb.size.z*.48)
				check(not layout.clear_ray(c+normal*.035,c-normal*.061),"backed wall art "+key)
	check(layout.blocked(Vector2(8.08,10.92),0) and bounds("WaterDispenser").position.y<.004,"standing dispenser and physical footprint")
	check(bounds("PlasterCornice").position.y>2.65 and bounds("PlasterCornice").end.y<=2.801,"real soffit clear of adults")
	if issues.is_empty():print("PASS: period fittings physically installed; varnish, floor finish, glass, printed door, CRT and sofa lace, wall contact, VCD and dispenser")
	g.foley_bus.reset();main.queue_free();await process_frame;quit(0 if issues.is_empty() else 1)

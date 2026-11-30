extends SceneTree
## Studio renders use the actual glTF importer and no game UI or reference footage.
func _initialize(): run.call_deferred()

func run():
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	var result := doc.append_from_file("res://three/art_samples/crt98.glb",state)
	if result != OK:
		push_error("Cannot read CRT GLB: "+error_string(result))
		quit(1); return
	var model := doc.generate_scene(state)
	var viewport := SubViewport.new()
	viewport.size=Vector2i(1024,1024)
	viewport.msaa_3d=Viewport.MSAA_4X
	viewport.world_3d=World3D.new()
	viewport.render_target_update_mode=SubViewport.UPDATE_ALWAYS
	root.add_child(viewport)
	viewport.add_child(model)
	var glass=model.find_child("ScreenGlass",true,false)
	if not (glass is MeshInstance3D) or not (glass.mesh.surface_get_format(0) & Mesh.ARRAY_FORMAT_TEX_UV) or not model.find_child("HeatTouch",true,false):
		push_error("Missing screen UVs or rear touch marker")
		quit(1); return
	var env:=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("#eeeae2")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("#f2f3f5")
	env.ambient_light_energy=.52
	# A studio window and a narrow strip light reflected in the glass; neither
	# gets painted onto the model. The background for the reference stays plain.
	var studio_image:=Image.create_empty(256,128,false,Image.FORMAT_RGBF)
	for y in 128:
		for x in 256:
			var u=(x+.5)/256.
			var v=(y+.5)/128.
			var level=.08+.20*(1.-v)
			for center in [Vector2(.20,.37),Vector2(.73,.40)]:
				var d=Vector2((u-center.x)/.10,(v-center.y)/.14)
				level+=1.6*(1.-smoothstep(.75,1.05,maxf(absf(d.x),absf(d.y))))
			studio_image.set_pixel(x,y,Color(level,level,level))
	var pano:=PanoramaSkyMaterial.new()
	pano.panorama=ImageTexture.create_from_image(studio_image)
	env.sky=Sky.new();env.sky.sky_material=pano
	env.reflected_light_source=Environment.REFLECTION_SOURCE_SKY
	viewport.world_3d.environment=env
	var ctr:=Vector3(0,.28,0)
	for spec in [[Vector3(-2,4,3),Color("#fff2df"),.85],[Vector3(3,2,-3),Color("#e5f2ff"),.55]]:
		var light:=DirectionalLight3D.new()
		viewport.add_child(light)
		light.position=spec[0];light.look_at(ctr)
		light.light_color=spec[1];light.light_energy=spec[2]
		light.shadow_enabled=true
	var cam:=Camera3D.new()
	viewport.add_child(cam);cam.make_current()
	cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	cam.size=.96
	var dest="res://docs/crt98/"
	var err=DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dest))
	if err!=OK: push_error(error_string(err));quit(1);return
	for spec in [["front",Vector3(0,0,2)],["three-quarter",Vector3(.95,.46,1.85)],["rear",Vector3(-1.12,.60,-1.72)]]:
		cam.position=ctr+spec[1]
		cam.look_at(ctr)
		await process_frame
		await RenderingServer.frame_post_draw
		var img=viewport.get_texture().get_image()
		err=img.save_png(dest+spec[0]+".png")
		if err!=OK: push_error("PNG: "+error_string(err));quit(1);return
	print("PASS: Godot imported CRT, screen UVs and rear touch marker found; three 1024px views saved.")
	quit()

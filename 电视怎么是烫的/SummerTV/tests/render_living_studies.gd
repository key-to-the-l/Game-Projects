extends SceneTree
# Offline look-development session: all overrides are on disposable scene instances.
const CACHE="res://.testlogs/living-studies/"
const SQ=["original","courtyard","newhome","summer"]
const CAMS=[
	[Vector3(5.67,1.49,4.46),Vector3(5.73,1.06,8.70),61.0,"room"],
	[Vector3(4.19,1.21,9.22),Vector3(6.96,1.04,7.21),46.0,"television"],
	[Vector3(6.72,1.34,9.63),Vector3(3.75,1.11,7.24),57.0,"sofa"]
]
var out;var exit_code=0
func _initialize():go.call_deferred()
func texture_for(k,what):
	var im=Image.load_from_file(ProjectSettings.globalize_path(CACHE+str(k)+"-"+what+".png"))
	im.generate_mipmaps()
	return ImageTexture.create_from_image(im)
func projected(tex,kind,k):
	var sh=Shader.new()
	sh.code="""shader_type spatial;
uniform sampler2D print_tex: source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform int mode;
uniform int style;
uniform vec4 base:source_color;
varying vec3 wp;
varying vec3 wn;
void vertex(){wp=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;wn=normalize(MODEL_NORMAL_MATRIX*NORMAL);}
float hash21(vec2 p){return fract(sin(dot(p,vec2(61.41,13.79)))*42758.13);}
float softnoise(vec2 st){vec2 i=floor(st),f=fract(st);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y);}
void fragment(){
	vec2 uv=abs(wn.y)>.65?wp.xz:(abs(wn.x)>abs(wn.z)?vec2(wp.z,-wp.y):vec2(wp.x,-wp.y));
	float wear=softnoise(uv*2.8)*.06+softnoise(uv*.7)*.05-.055;
	if(mode==0){
		vec3 paper=texture(print_tex,uv*1.05).rgb*(1.+wear);
		float height=style==0?1.13:(style==1?.94:.77);
		float s=1.-smoothstep(height-.002,height+.002,wp.y);
		vec3 lower=base.rgb*(.96+wear);
		if(style==1){
			float grain=sin(uv.x*81.+2.7*sin(uv.y*3.+uv.x*4.))+sin(uv.x*123.+2.*sin(uv.y*2.4))*.5;
			lower*=1.+.065*grain;
		}
		float scuff=(1.-smoothstep(.08,.59,wp.y))*(.025+softnoise(uv*6.)*.055);
		ALBEDO=mix(paper,lower,s)*(1.-scuff);ROUGHNESS=mix(.95,style==1?.31:.67,s);
	}else if(mode==1){
		ALBEDO=texture(print_tex,uv*(style==0?2.2:1.68)).rgb;ROUGHNESS=.92;
	}else{
		ALBEDO=texture(print_tex,uv*(style==2?.75:1.0)).rgb;ROUGHNESS=style==0?.52:(style==1?.28:.47);SPECULAR=.35;
	}
}"""
	var m=ShaderMaterial.new();m.shader=sh;m.set_shader_parameter("print_tex",tex);m.set_shader_parameter("mode",kind);m.set_shader_parameter("style",k)
	m.set_shader_parameter("base",Color(["#809482","#a36746","#9b9274"][k]));return m
func lamp(host,p,colour,energy,reach,shadow=false):
	var l=OmniLight3D.new();host.add_child(l);l.position=p;l.light_color=Color(colour);l.light_energy=energy;l.omni_range=reach;l.omni_attenuation=.68;l.shadow_enabled=shadow;l.light_size=.20;return l
func setlook(h,g,k):
	var src=GLTFDocument.new();var state=GLTFState.new();var path=ProjectSettings.globalize_path(CACHE+str(k)+".glb")
	if src.append_from_file(path,state)!=OK:return false
	var kit=src.generate_scene(state);if not kit:return false
	h.add_child(kit)
	var house=h.get_node("Apartment")
	var paper=projected(texture_for(k,"paper"),0,k);var fabric=projected(texture_for(k,"fabric"),1,k);var tile=projected(texture_for(k,"floor"),2,k)
	for n in house.find_children("*","MeshInstance3D",true,false):
		var nm=str(n.name)
		if nm in ["LoungeCurtains"] or (nm=="SofaSeatMat" and k!=2):n.hide()
		if k in [0,1] and nm in ["Family","FamilyFrame","SchoolPhoto","SchoolPhotoFrame"]:n.hide()
		if nm=="Plaster":n.material_override=paper
		if nm=="Lounge":n.material_override=tile
		if nm.begins_with("Fit_Sofa") or nm.begins_with("Fit_Cushion"):
			n.material_override=fabric
		if nm=="Fit_ThrowPillow":
			var cushion=StandardMaterial3D.new();cushion.albedo_color=Color(["#aa674d","#d2a568","#546e74"][k]);cushion.roughness=.89;n.material_override=cushion
		if nm in ["TeaNorth","TeaSouth","HiFiCabinet"] or nm.begins_with("Fit_TelevisionStand"):
			for j in n.mesh.get_surface_count():
				var mat=n.get_active_material(j)
				if not mat is StandardMaterial3D:continue
				if str(mat.resource_name).begins_with("cloth_"):
					var seat=StandardMaterial3D.new();seat.albedo_color=Color(["#777f69","#ad7957","#a79a64"][k]);seat.roughness=.62;n.set_surface_override_material(j,seat)
				if str(mat.resource_name).begins_with("beech_") or str(mat.resource_name).begins_with("timber_"):
					var wm=mat.duplicate();wm.albedo_color=Color(["#986e4d","#9c5437","#916c49"][k]);n.set_surface_override_material(j,wm)
	var env=h.get_node("Daylight").environment.duplicate();h.get_node("Daylight").environment=env
	env.ssao_enabled=true;env.ssao_radius=.52;env.ssao_intensity=1.7;env.ssao_power=1.45
	env.background_color=Color(["#cad9d4","#e6d6b8","#657894"][k])
	env.ambient_light_color=Color(["#d3d9d3","#efdbbf","#9caac6"][k]);env.ambient_light_energy=[.62,.56,.48][k]
	env.ambient_light_sky_contribution=0;env.reflected_light_source=Environment.REFLECTION_SOURCE_DISABLED
	env.adjustment_enabled=true;env.adjustment_contrast=1.09;env.adjustment_saturation=.97
	for l in h.find_children("*","OmniLight3D",true,false):l.light_energy*=.32 if k!=2 else .035
	var sun=h.get_node("AfternoonSun");sun.position=Vector3(5.35,3.22,16.0);sun.look_at(Vector3(5.9,.25,6.7),Vector3.UP)
	sun.light_color=Color(["#ffedd3","#fed6a3","#95adcf"][k]);sun.light_energy=[1.06,.70,.07][k];sun.light_angular_distance=.65
	lamp(h,Vector3(5.82,1.97,11.26),["#d6e8f2","#ffe0b0","#9bbbe2"][k],[1.8,1.25,.47][k],7.0)
	lamp(h,Vector3(5.45,2.36,6.1),["#fcf1d9","#ffcc91","#b7c6de"][k],[.68,1.2,.18][k],6.1)
	if k!=2:
		var win=SpotLight3D.new();h.add_child(win);win.position=Vector3(5.95,2.30,11.78);win.look_at(Vector3(5.17,.09,7.55),Vector3.UP);win.shadow_enabled=true
		win.spot_range=8.0;win.spot_angle=32;win.spot_angle_attenuation=.16;win.spot_attenuation=.2;win.light_color=Color("#ffecd0");win.light_energy=.97 if k==0 else .60;win.light_projector=texture_for(k,"gobo")
	if k==1:
		lamp(h,Vector3(5.42,2.25,8.16),"#ffe4a6",1.30,6.4,true)
	elif k==2:
		var shd=kit.find_child("LitShade",true,false)
		if shd:
			for i in shd.mesh.get_surface_count():
				shd.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				var mat=shd.get_active_material(i).duplicate()
				if str(mat.resource_name).begins_with("cloth"):
					mat.emission_enabled=true;mat.emission=Color("#f5bd80");mat.emission_energy_multiplier=.78;shd.set_surface_override_material(i,mat)
		lamp(h,Vector3(3.95,1.27,9.68),"#ffc08b",1.80,4.9,true)
		lamp(h,Vector3(6.57,1.00,7.38),"#a7ceff",.45,1.7)
		lamp(h,Vector3(3.91,1.71,9.07),"#ced7e2",.41,4.7)
	return true
func go():
	out=ProjectSettings.globalize_path(CACHE)
	var args=OS.get_cmdline_user_args()
	# Pass the old baseline scene explicitly to reproduce A/B/C. Default captures the selected release.
	var baseline=args.size()>0
	DirAccess.make_dir_recursive_absolute(out)
	for seq in (range(4) if baseline else [3]):
		var h=load(args[0] if baseline else "res://Summer3D.tscn").instantiate();root.add_child(h)
		var g=h.get_node("PlayerSession");g.manual_test=true;g.play_solo(0);g.hide();g.actors.hide()
		g.process_mode=Node.PROCESS_MODE_DISABLED
		g.screen_tv.set_shader_parameter("channel",1.0);g.screen_tv.set_shader_parameter("program_time",8.2)
		if not baseline:g.crt_spill.visible=true
		if baseline and seq>0 and not setlook(h,g,seq-1):printerr("FAIL: style kit ",seq);quit(1);return
		var cam=Camera3D.new();h.add_child(cam);cam.near=.035;cam.make_current()
		for v in CAMS:
			cam.position=v[0];cam.fov=v[2];cam.look_at(v[1])
			for f in 12:await process_frame
			await RenderingServer.frame_post_draw
			var im=root.get_texture().get_image()
			if im.save_png(out+(SQ[seq] if baseline else "installed-C")+"-"+v[3]+".png")!=OK:quit(1);return
		print("Captured ",SQ[seq]," x3 ",root.get_visible_rect().size)
		g.foley_bus.reset();h.queue_free();await process_frame
	print("PASS: three matching camera positions per requested set")
	quit()


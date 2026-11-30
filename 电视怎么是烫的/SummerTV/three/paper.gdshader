shader_type spatial;
render_mode diffuse_lambert, specular_disabled;
uniform sampler2D page_print : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
void fragment(){
	// Keep dark graphite and small printed strokes legible in the sun from the
	// study window. Real hands and the pencil still cast shadows on the paper.
	vec3 paper=texture(page_print,UV).rgb;
	ALBEDO=paper*.30;
	EMISSION=paper*.67;
	ROUGHNESS=1.0;
}

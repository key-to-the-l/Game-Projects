shader_type spatial;
render_mode diffuse_burley;
varying vec3 p;
void vertex(){p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}
void fragment(){
	vec2 uv=p.xz;
	float row=floor(uv.y/.34);
	vec2 cell=vec2(floor(uv.x/2.65+mod(row,3.)*0.37),row);
	vec2 f=fract(vec2(uv.x/2.65+mod(row,3.)*0.37,uv.y/.34));
	float h=fract(sin(dot(cell,vec2(37.21,15.43)))*4375.8);
	float grain=sin(uv.y*149.+sin(uv.x*1.7+row)*3.)*.018;
	float aa=max(.001,length(fwidth(uv)));
	float edge=min(min(f.x,1.-f.x)*2.65,min(f.y,1.-f.y)*.34);
	float seam=(1.-smoothstep(0.,aa+.002,edge))*.002/(.002+aa);
	ALBEDO=mix(vec3(.50,.407,.32),vec3(.564,.465,.36),h)+grain*.26-seam*.065;
	ROUGHNESS=.92;
}

shader_type spatial;
render_mode unshaded;
uniform float channel=1.0;
uniform float crossing=0.0;
uniform sampler2D cel0 : source_color, filter_linear, repeat_disable;
uniform sampler2D cel1 : source_color, filter_linear, repeat_disable;
uniform sampler2D cel2 : source_color, filter_linear, repeat_disable;
uniform sampler2D cel3 : source_color, filter_linear, repeat_disable;
uniform float program_time=0.0;
void fragment(){
	vec2 u=UV;
	vec2 p=floor(u*vec2(128.,90.))/vec2(128.,90.);
	vec3 c=mix(vec3(.99,.68,.32),vec3(.32,.66,.65),1.-p.y);
	if(length((p-vec2(.70,.31))*vec2(1.36,1.))<.167)c=vec3(1.,.87,.47);
	float cloud=sin(p.x*15.+TIME*.45)+.45*cos(p.x*26.+TIME*.45);
	if(abs(p.y-.25-.018*cloud)<.02 && cloud>.12)c=vec3(1.,.94,.73);
	if(p.y>.56+.07*sin(p.x*9.)+.028*sin(p.x*23.))c=vec3(.22,.48,.44);
	if(p.y>.74+.05*sin(p.x*12.))c=vec3(.12,.35,.33);
	if(channel>1.5){
		if(p.y>.65 && p.y<.69)c=vec3(.95,.75,.40);
		vec2 k=p-vec2(.10+crossing*.76,.59);
		if(k.x>0. && k.x<.12 && abs(k.y)<.042)c=vec3(.89,.25,.15);
		if(length(k-vec2(.02,.047))<.022 || length(k-vec2(.10,.047))<.022)c=vec3(.1);
	}
	if(channel>.5 && channel<1.5){
		float frame=mod(floor(program_time*10.),240.);
		float j=mod(frame,60.);
		vec2 reel=(vec2(mod(j,8.),floor(j/8.))+clamp(u,vec2(.5/256.,.5/192.),vec2(1.-.5/256.,1.-.5/192.)))/8.;
		if(frame<60.) c=texture(cel0,reel).rgb;
		else if(frame<120.) c=texture(cel1,reel).rgb;
		else if(frame<180.) c=texture(cel2,reel).rgb;
		else c=texture(cel3,reel).rgb;
	}
	// Faint phosphor grille, a slow roll and a curved reflection in the glass.
	float scan = sin(u.y*565.48);
	float detail = 1.0-smoothstep(.002,.009,fwidth(u.y));
	float roll = 1.0 - smoothstep(.0,.052,abs(fract(program_time*.16)-u.y));
	c *= 1.015 + detail*(.052*scan + .037*roll);
	vec2 glass_dist = (u-.5)*vec2(1.15,1.0);
	c *= 1.055-.44*dot(glass_dist,glass_dist);
	float edge=smoothstep(.01,.085,min(min(u.x,1.-u.x),min(u.y,1.-u.y)));
	float streak=.065*(1.0-smoothstep(.0,.094,abs(u.x+u.y*.5-.24)));
	ALBEDO=vec3(streak)+(channel<.5?mix(vec3(.052,.094,.088),vec3(.115,.17,.16),(1.-u.y)*.75):mix(c*.72,c,edge));
}

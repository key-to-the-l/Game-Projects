/* A cutaway 2D room. Projection is used for drawing and furniture hit targets. */
const PetRoom=(()=>{
 const themes={
  huaguo:{name:'花果山 · 水帘洞'},
  forest:{name:'林间温室',wall:'#c6d9b9',right:'#9abeb1',tint:'#e4b46d',accent:'#589380',sky:'#c0e5db',cush:'#e5aa65'},
  ocean:{name:'海盐小屋',wall:'#cadfdf',right:'#9cbacd',tint:'#ead2a6',accent:'#518b9d',sky:'#a3dcef',cush:'#eeae83'},
  space:{name:'星屑阁楼',wall:'#cfc9e5',right:'#a6a8ce',tint:'#d6bdd4',accent:'#79769d',sky:'#a4a7d0',cush:'#deb178'},
  library:{name:'暖木书房',wall:'#e2cdb0',right:'#c7b796',tint:'#d8ac80',accent:'#a16e56',sky:'#cde0d4',cush:'#e7bd68'},
  peach:{name:'蜜桃客厅',wall:'#edd1bf',right:'#d3b6ba',tint:'#e5bd9b',accent:'#ae7883',sky:'#f6d5b0',cush:'#d99986'}
 };
 const presets={huaguo:'花果山，水帘洞前桃树结了果。石蛋爱坐树下的石台，渴了就去山泉喝水。',forest:'林间的温室，窗边摆满绿植，午后的阳光落在木地板上。',ocean:'海边的清晨，蓝色小屋有圆窗、绿植和一盏阅读灯。',space:'夜晚的阁楼，紫色的墙上挂着星图，窗外有一弯月亮。',library:'傍晚的暖木书房，书架放满了书，沙发旁边有一盆绿植。'};
 function design(text){
  const choices=[['space',/太空|宇宙|星空|星星|星图|阁楼|紫色|星际|cosmic|space/i],['ocean',/海|水族|蓝色|沙滩|ocean|beach/i],['library',/书|图书|阅读|咖啡|木屋|library/i],['peach',/粉|樱|桃|玫瑰|peach|pink/i],['forest',/森林|温室|绿植|林|花园|forest|garden/i]];
  const theme=/花果山|水[帘簾]洞|huaguo|water curtain cave/i.test(text)?'huaguo':choices.find(v=>v[1].test(text))?.[0]||'forest';let seed=2166136261;for(const c of text)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  return {theme,night:/夜|月亮|星空|熄灯|night|moon/i.test(text),plant:/绿植|植物|花|藤|森林|温室|plant/i.test(text)||theme==='forest',book:/书|阅读|book/i.test(text)||theme==='library',round:/圆窗|圆形|舷窗|porthole/i.test(text),seed};
 }
 const P=(x,y,z=0)=>[410+295*(x-y),229+115*(x+y)-183*z];
 function shape(g,pts,fill,line='#6f635d',w=1.6){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=w;g.lineJoin='round';g.stroke()}}
 function path(g,pts,color,w=2){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=color;g.lineWidth=w;g.lineCap='round';g.stroke()}
 function oval(g,x,y,rx,ry,col,line=null,w=1.5){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=col;g.fill();if(line){g.lineWidth=w;g.strokeStyle=line;g.stroke()}}
 function box(g,x,y,w,d,h,z,top,left,right,ink='#746359'){
  const a=P(x,y,z+h),b=P(x+w,y,z+h),c=P(x+w,y+d,z+h),e=P(x,y+d,z+h);
  shape(g,[e,c,P(x+w,y+d,z),P(x,y+d,z)],left,ink);
  shape(g,[b,c,P(x+w,y+d,z),P(x+w,y,z)],right,ink);shape(g,[a,b,c,e],top,ink);
 }
 function wall(g,right,x0,z0,x1,z1,color,edge){const p=(u,z)=>right?P(u,0,z):P(0,u,z);shape(g,[p(x0,z0),p(x0,z1),p(x1,z1),p(x1,z0)],color,edge)}
 function shadow(g,x,y,r){let a=P(x,y);oval(g,a[0],a[1]+2,r,r*.29,'#443e3a21')}
 function leaves(g,x,y,z,s,seed=0){
  const [a,b]=P(x,y,z);g.save();g.translate(a,b);g.scale(s,s);
  shape(g,[[-11,-1],[-8,16],[8,16],[12,-1]],'#cc8667','#765d53');oval(g,0,-1,12,4,'#e6a183','#765d53');
  const cs=['#678d6a','#7aaa7c','#457765','#8eaa6f'];
  for(let i=0;i<9;i++){let q=i*2.37+seed,tx=Math.sin(q)*(13+i%3*4),ty=-13-i%4*7;path(g,[[0,-2],[tx,ty]],'#587b5d',1.6);g.save();g.translate(tx,ty);g.rotate(Math.sin(q)*.85);oval(g,0,-4,4+i%3,8+i%4,cs[i%4]);g.restore();}g.restore();
 }
 function furniture(g,key,p,night){
  const trim='#77665c',light='#f1dbb3';
  if(key==='sofa'){
   shadow(g,.195,.69,62);box(g,.055,.56,.26,.30,.052,.014,'#9f8066','#9f8066','#8c735d');
   box(g,.055,.55,.07,.33,.23,.053,p.accent,p.accent,'#6d8376');box(g,.09,.58,.20,.27,.10,.06,'#e8c79a','#c8ad8a','#bba18b');
   box(g,.07,.54,.23,.05,.145,.052,p.accent,'#b1af8e','#839588');box(g,.07,.835,.23,.045,.145,.052,p.accent,'#a0a88a','#798c7d');
   const [x,y]=P(.14,.67,.17);g.save();g.translate(x,y);g.rotate(-.18);shape(g,[[-11,-9],[8,-12],[11,4],[-7,8]],p.cush,trim);g.restore();
   const [a,b]=P(.135,.76,.16);g.save();g.translate(a,b);g.rotate(.15);shape(g,[[-8,-5],[3,-10],[10,2],[-1,6]],'#ecdfb6',trim);path(g,[[-4,-2],[2,0]],'#cba778',1);g.restore();
  }else if(key==='water'){
   const [x,y]=P(.71,.26);shadow(g,.71,.26,32);oval(g,x,y,28,12,'#ad8d79');oval(g,x,y-4,28,11,'#e9b482',trim);oval(g,x,y-6,21,7,'#74b6bf','#a47865');path(g,[[x-13,y-7],[x-4,y-9],[x+5,y-8]],'#d8eeeb',2);
  }else if(key==='bed'){
   const [x,y]=P(.76,.73);shadow(g,.76,.73,48);oval(g,x,y-2,48,21,'#aa826d',trim);oval(g,x,y-8,48,20,p.cush,trim);oval(g,x,y-7,36,13,'#f1d8ab','#ba9b80');path(g,[[x-28,y-6],[x-19,y-11],[x-7,y-13]],'#e1c293',2);
   shape(g,[[x+6,y-18],[x+25,y-14],[x+35,y-10],[x+22,y-2],[x+8,y-5],[x-2,y-9]],p.accent,'#83907c',1);
   for(let i=0;i<3;i++)path(g,[[x+9+i*4,y-15+i],[x+3+i*4,y-9+i]],'#f2ead0',1);
  }else if(key==='lamp'){
   box(g,.72,.035,.22,.16,.025,.27,'#d4a577','#bd916d','#9c765d');for(const X of [.73,.90])for(const Y of [.055,.17])box(g,X,Y,.018,.018,.26,.01,'#b28d68','#a77c5d','#89725f');
   const [x,y]=P(.82,.10,.30);oval(g,x,y,11,4,trim);path(g,[[x,y],[x,y-33]],trim,4);
   shape(g,[[x-9,y-43],[x+9,y-43],[x+16,y-25],[x-16,y-25]],night?'#ffe3a2':'#e6c48b',trim);oval(g,x,y-25,15,3,night?'#ffedb5':'#f0d79c');
   box(g,.745,.09,.035,.047,.013,.295,'#9eada1','#c9c7b2','#a3917b');
  }
 }
 const targets={sofa:[.21,.69,.15],water:[.66,.34,0],bed:[.76,.73,.05],lamp:[.82,.10,.46]};
 const normalCopy={actions:{sofa:'▱ 坐沙发',water:'◌ 喝水',bed:'☾ 睡觉',feed:'✧ 喂零食'},titles:{sofa:'去坐沙发',water:'去喝水',bed:'回窝睡觉',lamp:'切换灯光'},said:{sofa:'这里很舒服。',water:'咕噜，咕噜。',bed:'呼……晚安。'},food:'零食',bite:'咔嚓，谢谢投喂！'};
 const mountainCopy={actions:{sofa:'▱ 坐石台',water:'◌ 饮山泉',bed:'☾ 回水帘洞',feed:'✧ 喂山桃'},titles:{sofa:'到桃树下坐石台',water:'去喝山泉',bed:'回水帘洞歇脚',lamp:'切换山灯与昼夜'},said:{sofa:'树荫下的石台，正好乘凉。',water:'咕噜，好甜的山泉！',bed:'听着水帘声，睡一会儿。'},food:'山桃',bite:'这山桃熟透啦！'};
 const copy=r=>r?.theme==='huaguo'?mountainCopy:normalCopy;
 const route=(r,from,key)=>r.theme==='huaguo'?FlowerMountain.route(from,key):[targets[key]];
 function backdrop(c,r){
  if(r.theme==='huaguo'){FlowerMountain.paint(c.getContext('2d'),r);return;}
  const g=c.getContext('2d'),p=themes[r.theme],night=r.night;g.clearRect(0,0,820,520);g.save();g.lineJoin='round';
  const grad=g.createLinearGradient(0,0,820,520);grad.addColorStop(0,night?'#293448':'#f5f4e9');grad.addColorStop(1,night?'#53536a':'#efe2d4');g.fillStyle=grad;g.fillRect(0,0,820,520);
  for(let y=9;y<520;y+=19)for(let x=(y%3)*7+8;x<820;x+=19)oval(g,x,y,.8,.8,night?'#ffffff19':'#96806d2b');
  oval(g,414,358,310,86,night?'#191e2d50':'#9b88792b');
  box(g,0,0,1,1,.068,-.068,'#e4c69c','#c69d7d','#b58c73');
  shape(g,[P(0,0),P(0,1),P(0,1,1),P(0,0,1)],p.wall,'#7b8173',2);
  shape(g,[P(0,0),P(1,0),P(1,0,1),P(0,0,1)],p.right,'#7b8173',2);
  for(let i=0;i<10;i++){const u=i/10;path(g,[P(0,u,.08),P(0,u,.98)],'#ffffff22',1);path(g,[P(u,0,.08),P(u,0,.98)],'#ffffff1b',1);}
  const boards=['#e1bd94','#e6c59e','#e9cda8','#dfbd99'];
  for(let i=0;i<9;i++){const y=i/9;shape(g,[P(0,y),P(1,y),P(1,y+1/9),P(0,y+1/9)],boards[(i+r.seed)%4],'#bda186',1);for(let j=0;j<2;j++){const x=(j+(i%2?.28:.6))/2;path(g,[P(x,y),P(x,y+1/9)],'#b49a80',1);}}
  if(!night)for(const v of [.53,.64])shape(g,[P(.04,v),P(.04,v+.085),P(.52,v+.04),P(.5,v-.055)],'#fff1c537',null);
  wall(g,false,0,0,1,.048,'#ddceaf','#9f977e');wall(g,true,0,0,1,.048,'#c5bea4','#928c7a');
  // Paint the window in the plane of the left wall so the glass, sash and outside view share perspective.
  const [wx,wy]=P(0,.69,.64);g.save();g.transform(1,-115/295,0,1,wx,wy);
  const round=r.round,ww=round?43:48,hh=round?43:37;g.beginPath();if(round)g.arc(0,0,ww,0,Math.PI*2);else g.rect(-ww,-hh,ww*2,hh*2);
  g.fillStyle=night?'#465575':p.sky;g.fill();g.save();g.clip();
  oval(g,17,-16,11,11,night?'#eee5b2':'#fff1bf');
  shape(g,[[-55,17],[-32,0],[-12,14],[17,-3],[56,26],[56,48],[-55,48]],r.theme==='ocean'?'#78b7ba':'#85aa94',null);
  shape(g,[[-55,29],[-21,14],[8,26],[38,7],[56,23],[56,52],[-55,52]],r.theme==='ocean'?'#65a0b0':'#739783',null);
  if(night)for(let i=0;i<8;i++)oval(g,(i*27%82)-41,-33+(i*7%19),1.2,1.2,'#fff3c9');g.restore();
  g.beginPath();if(round)g.arc(0,0,ww,0,Math.PI*2);else g.rect(-ww,-hh,ww*2,hh*2);g.lineWidth=6;g.strokeStyle='#fff0d4';g.stroke();
  if(!round){path(g,[[0,-hh],[0,hh]],'#f6e6c8',4);path(g,[[-ww,3],[ww,3]],'#f6e6c8',4);}
  g.restore();wall(g,true,.31,.50,.56,.78,'#f5deb1','#866f61');
  const [fx,fy]=P(.435,0,.64);g.save();g.transform(1,115/295,0,1,fx,fy);oval(g,9,-7,6,6,'#df9d76');
  if(r.theme==='space'){for(const [x,y] of [[-15,6],[-8,-4],[0,4],[11,-8],[17,4]])oval(g,x,y,2.1,2.1,'#847b96');}
  else shape(g,[[-22,11],[-10,-3],[0,6],[9,-1],[22,11]],p.accent,null);g.restore();
  const dots=[];for(let i=0;i<=12;i++){const u=.10+i*.062;const h=.96-.12*Math.sin(i/12*Math.PI);dots.push(P(u,0,h));}
  path(g,dots,'#877968',1.4);for(let i=1;i<dots.length;i+=2){const [x,y]=dots[i];oval(g,x,y+3,2.5,3.4,night?'#fff0a9':'#eed89a');}
  if(r.book){
   box(g,.09,.02,.20,.06,.025,.42,'#bb926f','#aa8066','#906f59');
   for(let i=0;i<6;i++)box(g,.10+i*.025,.025,.018,.042,.07+(i%3)*.018,.445,['#9dada0','#ba897c','#dac487'][i%3],'#c6af91','#ac9282');
  }
  // A low cubby with assorted albums gives the back corner a recognizable scale.
  box(g,.07,.012,.185,.065,.20,.008,'#dbb387','#ae866b','#936f5a');
  box(g,.067,.01,.195,.077,.016,.205,'#e6c598','#c49b74','#ac876a');
  for(let i=0;i<7;i++){const x=.08+i*.023;box(g,x,.076,.016,.010,.081+(i%3)*.011,.052,['#ab8b79','#95aaa2','#c49b71'][i%3],['#e6c992','#859e9a','#c58374'][i%3],'#aa8e79');}
  if(r.plant)leaves(g,.115,.045,.30,.63,r.seed%7);
  if(r.theme==='ocean'){const [x,y]=P(.235,0,.64);g.save();g.translate(x,y);g.rotate(.31);g.strokeStyle='#d98d71';g.lineWidth=5;g.beginPath();g.ellipse(0,0,10,13,0,0,Math.PI*2);g.stroke();path(g,[[-5,-9],[-7,-12]],'#fff1d4',5);path(g,[[5,9],[7,12]],'#fff1d4',5);g.restore();}
  if(r.theme==='space'){for(let i=0;i<6;i++){const [x,y]=P(0,.12+i*.036,.83+(i%3)*.025);path(g,[[x-2,y],[x+2,y]],'#f1e0a0',1.8);path(g,[[x,y-2],[x,y+2]],'#f1e0a0',1.8);}}
  const [rugx,rugy]=P(.48,.58);g.save();g.translate(rugx,rugy);g.scale(1,.42);oval(g,0,0,74,65,'#d8b286','#b99772');oval(g,0,0,65,55,'#ebd0a3','#cba578');g.restore();
  if(r.plant){leaves(g,.045,.29,.04,1.18,r.seed%5);leaves(g,.54,.045,.015,.93,r.seed%8);}
  if(night){g.fillStyle='#27234d53';g.fillRect(0,0,820,520);}
  g.restore();
 }
 function render(g,bg,atlas,r,actor,time,showGuide,rig) {
  g.drawImage(bg,0,0);const mountain=r.theme==='huaguo',p=themes[r.theme],items=mountain?[]:Object.keys(targets).map(key=>({key,z:targets[key][0]+targets[key][1]-.045}));items.push({key:'pet',z:actor.x+actor.y+.05});items.sort((a,b)=>a.z-b.z);
  if(mountain)FlowerMountain.breathe(g,r,time);
  const [x,y]=P(actor.x,actor.y,actor.elev||0),h=actor.kind==='sleep'?118:132;
  for(const item of items)if(item.key==='pet'){
   if(mountain)oval(g,x,y+1,24,6,'#34473930');else shadow(g,actor.x,actor.y,26);PetEngine.draw(g,atlas,actor.kind,time,x,y,h,actor.flip);
   if(showGuide&&rig){const pos=a=>[x+(a[0]/192-.5)*h*(actor.flip?-1:1),y+(a[1]/192-1+18/192)*h];const pts=[rig.head,rig.chest,rig.hip,rig.left,rig.right].map(pos);path(g,pts.slice(0,4),'#127f70',2);path(g,[pts[2],pts[4]],'#127f70',2);pts.forEach(([a,b])=>oval(g,a,b,3,3,'#f8d183','#196251'));}
   if(actor.kind==='happy'){g.font='bold 17px sans-serif';g.fillStyle='#ba5c5e';g.fillText('♥',x+22,y-h*.77-5*Math.sin(time*4));}
   if(actor.kind==='sleep'){g.font='bold 14px sans-serif';g.fillStyle=r.night?'#fff1d6':'#675d7e';g.fillText('z Z',x+13,y-72-3*Math.sin(time*2));}
  }else furniture(g,item.key,p,r.night);
  if(r.night&&!mountain){const [lx,ly]=P(...targets.lamp);let a=g.createRadialGradient(lx,ly,0,lx,ly,77);a.addColorStop(0,'#ffd4775e');a.addColorStop(1,'#ffd47700');g.fillStyle=a;g.fillRect(lx-77,ly-77,154,154);}
  return {x,y,h};
 }
 function hit(x,y,actor,room){if(actor && Math.abs(x-actor.x)<36 && y<actor.y+4&&y>actor.y-actor.h*.88)return 'pet';
  if(room?.theme==='huaguo'){for(const [key,{hit:[a,b,rx,ry]}] of Object.entries(FlowerMountain.sites))if(((x-a)/rx)**2+((y-b)/ry)**2<1)return key;return null;}
  let closest=null,best=1;for(const [key,p] of Object.entries(targets)){const [a,b]=P(...p),rx=key==='sofa'?61:key==='bed'?48:34,ry=key==='lamp'?45:key==='sofa'?34:22;const v=((x-a)/rx)**2+((y-b)/ry)**2;if(v<best){best=v;closest=key;}}return closest;}
 return {themes,presets,design,backdrop,render,hit,targets,copy,route,project:P};
})();

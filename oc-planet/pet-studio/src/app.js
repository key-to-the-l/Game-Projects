(() => {
 'use strict';
 const $=s=>document.querySelector(s), bridge=window.chrome?.webview, native=!!bridge&&location.hostname==='room.orbit.local';
 const send=(type,extra={})=>{if(native)bridge.postMessage({type,...extra})};
 const css=document.documentElement,scene=$('#scene'),g=scene.getContext('2d'),bg=PetEngine.canvas(820,520);
 const sample='__SAMPLE_URI__', storeKey='current';let active,atlas,rig,room,source={url:sample,title:'行者猴 · 石蛋',characterId:'shidan'},homeAuto=true,busy=false,ready=false,dirty=true,hitPet;
 let actor,walk=null,stateUntil=0,hideMessage,toastTimer,saveChain=Promise.resolve(),dbOpen,paintTime=-1;
 const now=()=>performance.now()/1000, focused=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function announce(text,err=false){$('#progress').textContent=text;$('#progress').classList.toggle('err',err);}
 function bubble(s,ms=2300){$('#bubble').textContent=s;$('#bubble').classList.add('show');clearTimeout(hideMessage);hideMessage=setTimeout(()=>$('#bubble').classList.remove('show'),ms);}
 function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2600);}
 function db(){return dbOpen??=new Promise((resolve,reject)=>{const req=indexedDB.open('orbit-desktop-pet-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('pets');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
 async function read(){const d=await db();return new Promise((res,rej)=>{const r=d.transaction('pets').objectStore('pets').get(storeKey);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
 function save(){if(!active)return;const val=structuredClone(active); saveChain=saveChain.then(async()=>{const d=await db();await new Promise((res,rej)=>{const tx=d.transaction('pets','readwrite');tx.objectStore('pets').put(val,storeKey);tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}).catch(()=>toast('当前浏览器无法保存进度，可导出桌宠留存。'));}
 function setSource(s){if(source.url?.startsWith('blob:'))URL.revokeObjectURL(source.url);source=s;$('#thumb').src=s.url;$('#photo-title').textContent=s.title;$('#mode').disabled=!!s.prepared;$('#mode').title=s.prepared?'已是去底成品；重新选择原图可更换去底方式。':'';}
 const defaultBrief=id=>id==='shidan'?PetRoom.presets.huaguo:PetRoom.presets.forest;
 function setBrief(value,automatic){$('#brief').value=value;homeAuto=automatic;updateChip();}
 function chooseFile(f){if(!f||busy)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>16*1024*1024){announce('请选择小于 16 MB 的 PNG、JPG 或 WebP。',true);return;}setSource({url:URL.createObjectURL(f),title:f.name,characterId:'custom'});if(homeAuto)setBrief(defaultBrief('custom'),true);$('#petname').value=f.name.replace(/\.[^.]+$/,'').slice(0,16)||'新伙伴';announce('照片已选，生成后它会入住小屋。');}
 function draft(){const brief=$('#brief').value.trim();return {name:$('#petname').value.trim().slice(0,16)||'新伙伴',characterId:source.characterId,homeAuto:!brief||homeAuto,brief:brief.slice(0,180)||defaultBrief(source.characterId)};}
 function updateChip(){let v=$('#brief').value;document.querySelectorAll('[data-room]').forEach(b=>b.classList.toggle('on',v===PetRoom.presets[b.dataset.room]));}
 function tasks(){
   for(const ul of [$('#tasks'),$('#care-tasks')]){ul.replaceChildren();
   for(const t of active.tasks){const li=document.createElement('li'),ck=document.createElement('button'),txt=document.createElement('span'),del=document.createElement('button');
    li.classList.toggle('done',t.done);ck.className='check';ck.textContent=t.done?'✓':'○';ck.disabled=t.done;ck.setAttribute('aria-label',t.done?'已完成':'完成 '+t.text);
    ck.onclick=()=>{if(t.done)return;t.done=true;active.treats++;active.stars++;tasks();save();showMotion('happy',2.1);bubble('完成啦！收下一份'+PetRoom.copy(room).food+'。');};
    txt.textContent=t.text;del.className='remove';del.textContent='×';del.title='移除待办';del.onclick=()=>{active.tasks=active.tasks.filter(v=>v!==t);tasks();save();};li.append(ck,txt,del);ul.append(li);}}
   const food=PetRoom.copy(room).food;$('#care-stock').textContent='✧ '+food+' '+active.treats+'　★ '+active.stars;
   $('#treats').textContent=food+' '+active.treats;$('#reward').textContent='累计星星 '+active.stars+'　·　完成一件待办，获得一份'+food+'。';
 }
 function refreshRoom(){room={...PetRoom.design(active.brief),night:active.night};PetRoom.backdrop(bg,room);$('#theme').textContent=PetRoom.themes[room.theme].name+' · '+(room.night?'夜间':'白昼');$('#light').textContent=room.night?'☾ 夜间':'☀ 白昼';$('#light').setAttribute('aria-pressed',String(room.night));dirty=true;}
 function status(){refreshRoom();const copy=PetRoom.copy(room);$('#homename').textContent=active.name+(room.theme==='huaguo'?'的花果山':'的小屋');$('#passport').textContent=active.name+' · '+active.method+' · 5 个绑定点 · 6 组动作';for(const [key,val] of Object.entries(copy.actions))document.querySelector('[data-use="'+key+'"]').textContent=val;$('#care-feed').textContent='喂一份'+copy.food;scene.setAttribute('aria-label',PetRoom.themes[room.theme].name+'，点场景可以'+Object.values(copy.titles).join('、'));tasks();}
 function compact(on,byHost=false){css.classList.toggle('compact',on);if(!byHost)send(on?'compact':'studio');if(!on)window.scrollTo(0,0);dirty=true;}
 function nativeAtlas(){if(native&&atlas)send('atlas',{name:active.name,food:PetRoom.copy(room).food,png:atlas.toDataURL('image/png')});}
 function checkPack(raw){
  if(!raw||raw.format!=='orbit-pet/1'||typeof raw.cutout!=='string'||raw.cutout.length>520000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(raw.cutout))throw Error('请选择桌宠工坊导出的 .ocpet 文件。');
  const header=Uint8Array.from(atob(raw.cutout.slice(22,54)),c=>c.charCodeAt(0));if(header.length!==24)throw Error('缺少桌宠图像。');const info=new DataView(header.buffer);
  if(info.getUint32(0)!==0x89504e47||info.getUint32(12)!==0x49484452||info.getUint32(16)!==192||info.getUint32(20)!==192)throw Error('桌宠图片规格不正确。');
  const txt=(s,m,fall)=>typeof s==='string'?s.slice(0,m):fall, num=n=>Number.isSafeInteger(n)?Math.min(999999,Math.max(0,n)):0;
  const id=['shidan','custom'].includes(raw.characterId)?raw.characterId:null;
  return {format:'orbit-pet/1',cutout:raw.cutout,name:txt(raw.name,16,'新伙伴'),characterId:id,homeAuto:raw.homeAuto===true,brief:txt(raw.brief,180,defaultBrief(id)),method:txt(raw.method,30,'已导入'),night:!!raw.night,treats:num(raw.treats),stars:num(raw.stars),tasks:(Array.isArray(raw.tasks)?raw.tasks:[]).filter(t=>t&&typeof t.text==='string').slice(0,36).map(t=>({text:t.text.slice(0,48),done:!!t.done}))};
 }
 async function identifyLegacy(pack,cut){
  if(pack.characterId)return;
  pack.characterId='custom';pack.homeAuto=false;if(pack.name!=='石蛋')return;
  const ref=await PetEngine.cut(sample,'auto');let match=ref.src===cut.src;
  if(!match){
   // PNG 压缩或图形后端可能不同。比较可见像素（含 alpha），不用名字猜用户上传的宠物。
   const rgba=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data,a=rgba(ref.canvas),b=rgba(cut.canvas);let bad=0,seen=0;
   for(let i=0;i<a.length;i+=4){if(Math.max(a[i+3],b[i+3])<30)continue;seen++;if(Math.abs(a[i+3]-b[i+3])>18||[0,1,2].some(k=>Math.abs(a[i+k]*a[i+3]-b[i+k]*b[i+3])>18*255))bad++;}
   match=seen>1500&&bad/seen<.014;
  }
  if(!match)return;pack.characterId='shidan';
  if(pack.brief===PetRoom.presets.forest){pack.brief=defaultBrief('shidan');pack.homeAuto=true;}
 }
 async function build(pack=null,enter=false){
  if(busy)return;busy=true;$('#editor').setAttribute('aria-busy','true');for(const el of document.querySelectorAll('#editor input,#editor button,#editor select,#editor textarea,#importbtn'))el.disabled=true;
  try{
   const fields=draft();let cut;announce('1 / 4　正在提取宠物主体…');await PetEngine.tick();
   if(pack || source.prepared){const src=pack?.cutout||source.url,im=await PetEngine.decode(src);if(im.width!==PetEngine.size||im.height!==PetEngine.size)throw Error('桌宠图片规格不正确。');const c=PetEngine.canvas(PetEngine.size);c.getContext('2d').drawImage(im,0,0);cut={src,canvas:c,method:pack?.method||source.method};}
   else cut=await PetEngine.cut(source.url,$('#mode').value,txt=>announce('1 / 4　'+txt));
   if(pack)await identifyLegacy(pack,cut);
   announce('2 / 4　根据轮廓定位头部、躯干和足点…');await PetEngine.tick();const skeleton=PetEngine.bind(cut.canvas);
   announce('3 / 4　正在生成动作…');const baked=await PetEngine.bake(cut.canvas,skeleton,(k,n)=>announce('3 / 4　正在生成动作 '+k+' / '+n));
   announce('4 / 4　正在布置小屋…');await PetEngine.tick();
   const same=active&&active.cutout===cut.src;
   const next=pack || {format:'orbit-pet/1',...fields,cutout:cut.src,method:cut.method,night:PetRoom.design(fields.brief).night,treats:same?active.treats:2,stars:same?active.stars:0,tasks:same?active.tasks:[{text:'给新伙伴打个招呼',done:false}]};
   active=next;atlas=baked;rig=skeleton;actor={x:.49,y:.57,elev:0,kind:'idle',flip:false};walk=null;stateUntil=0;ready=true;
   if(pack){setSource({url:cut.src,prepared:true,method:cut.method,characterId:pack.characterId,title:pack.name+' · 已存档'});$('#petname').value=pack.name;}
   setBrief(next.brief,next.homeAuto);
   status();save();announce('已入住 · '+cut.method+'，6 组动作已就绪。');nativeAtlas();if(enter&&native)compact(true);else if(enter&&innerWidth<660)$('#scene').scrollIntoView({block:'center'});if(enter)bubble(active.name+'：新家，喜欢！');send('ready');
  }catch(e){announce(e.message||'生成未完成，请更换图片重试。',true);if(!active)$('#theme').textContent='等待生成';}
  finally{busy=false;$('#editor').removeAttribute('aria-busy');for(const el of document.querySelectorAll('#editor input,#editor button,#editor select,#editor textarea,#importbtn'))el.disabled=false;$('#mode').disabled=!!source.prepared;}
 }
 function showMotion(kind,sec){if(!ready)return;walk=null;actor.kind=kind;stateUntil=now()+sec;send('motion',{kind});dirty=true;}
 function use(key){
  if(!ready||busy)return;
  if(key==='lamp'){active.night=!active.night;refreshRoom();save();return;}
  if(key==='pet'){showMotion('happy',1.9);bubble(active.name+'：我在呀！');return;}
  if(key==='feed'){const copy=PetRoom.copy(room);if(active.treats<=0){bubble('完成一件待办，就有'+copy.food+'啦。');return;}active.treats--;tasks();save();showMotion('eat',2.5);bubble(copy.bite);return;}
  if(!['sofa','water','bed'].includes(key))return;
  const points=[[actor.x,actor.y,actor.elev||0],...PetRoom.route(room,actor,key)];
  const lengths=points.slice(1).map(([x,y,z],i)=>Math.max(.001,Math.hypot(x-points[i][0],y-points[i][1],(z-points[i][2])*.5)));
  const total=lengths.reduce((a,b)=>a+b,0);walk={points,lengths,total,key,t:now(),duration:focused() ? .12 : Math.max(.45,total*3.1)};
  actor.kind='walk';stateUntil=Infinity;send('motion',{kind:'walk'});dirty=true;
 }
 function draw(t){
  requestAnimationFrame(draw);if(!ready)return;const time=t/1000;
  if(!dirty&&time-paintTime<(focused()?1/8:1/24))return;paintTime=time;dirty=false;
  if(walk){const w=walk,u=PetEngine.clamp((now()-w.t)/w.duration);let d=u*u*(3-2*u)*w.total,i=0;while(i<w.lengths.length-1&&d>w.lengths[i])d-=w.lengths[i++];const f=PetEngine.clamp(d/w.lengths[i]),a=w.points[i],b=w.points[i+1];
   actor.x=a[0]+(b[0]-a[0])*f;actor.y=a[1]+(b[1]-a[1])*f;actor.elev=a[2]+(b[2]-a[2])*f;actor.flip=(b[0]-b[1])<(a[0]-a[1]);
   if(u===1){walk=null;const kind={bed:'sleep',sofa:'idle',water:'drink'}[w.key];showMotion(kind,w.key==='bed'?12:3.2);bubble(PetRoom.copy(room).said[w.key]);}}
  else if(stateUntil&&now()>=stateUntil){actor.kind='idle';stateUntil=0;}
  hitPet=PetRoom.render(g,bg,atlas,room,actor,focused()?0:time,$('#guide').checked,rig);
 }
 function canvasHit(ev){const a=scene.getBoundingClientRect(),k=Math.min(a.width/820,a.height/520);return PetRoom.hit((ev.clientX-a.left-(a.width-820*k)/2)/k,(ev.clientY-a.top-(a.height-520*k)/2)/k,hitPet,room);}
 function showCare(){if(!ready||busy)return;$('#care-pic').src=active.cutout;$('#care-title').textContent=active.name+'的待办';if(!$('#care').open)$('#care').showModal();}
 scene.onclick=e=>{const key=canvasHit(e);if(key)use(key);if(key==='pet')showCare();};scene.onpointermove=e=>{const key=canvasHit(e);scene.style.cursor=key?'pointer':'default';scene.title=key==='pet'?'摸摸它 · 打开待办':PetRoom.copy(room).titles[key]||'';};
 document.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>use(b.dataset.use));$('#light').onclick=()=>use('lamp');
 $('#photo').onchange=e=>{chooseFile(e.target.files[0]);e.target.value='';};$('#drop').ondragover=e=>{e.preventDefault();$('#drop').classList.add('hot');};$('#drop').ondragleave=()=>$('#drop').classList.remove('hot');$('#drop').ondrop=e=>{e.preventDefault();$('#drop').classList.remove('hot');chooseFile(e.dataTransfer.files[0]);};
 $('#sample').onclick=()=>{setSource({url:sample,title:'行者猴 · 石蛋',characterId:'shidan'});$('#petname').value='石蛋';setBrief(defaultBrief('shidan'),true);announce('已选石蛋和它的老家花果山。');};
 document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>setBrief(PetRoom.presets[b.dataset.room],false));$('#brief').oninput=()=>{homeAuto=!$('#brief').value.trim();updateChip();};
 $('#generate').onclick=()=>build(null,true);$('#compact').onclick=()=>{if(ready)compact(true)};$('#float').onclick=()=>{if(ready)send('float');};
 $('#mini-return').onclick=()=>compact(false);$('#mini-float').onclick=()=>send('float');$('#mini-todo').onclick=showCare;$('#care-close').onclick=()=>$('#care').close();$('#care-feed').onclick=()=>{use('feed');$('#care').close();};
 $('#drag').onpointerdown=e=>{if(e.button===0)send('drag');};
 for(const [form,field] of [['#taskform','#tasktext'],['#care-form','#care-text']])$(form).onsubmit=e=>{e.preventDefault();const text=$(field).value.trim();if(!ready||busy||!text)return;if(active.tasks.length>=36){toast('最多保留 36 项待办，可先移除已完成项。');return;}active.tasks.push({text,done:false});$(field).value='';tasks();save();};
 $('#export').onclick=()=>{if(!ready||busy)return;const data=JSON.stringify(active);if(native){send('export',{data,name:active.name});return;}const u=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=(active.name.replace(/[\\/:*?"<>|]/g,'')||'桌宠')+'.ocpet';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);};
 $('#importbtn').onclick=()=>$('#import').click();$('#import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;try{if(f.size>590000)throw Error('不是有效的桌宠包。');await build(checkPack(JSON.parse(await f.text())),true);}catch(_){announce('导入失败，请选择工坊导出的 .ocpet 文件。',true);}};
 if(native){css.classList.add('native');$('#platform').textContent='Windows 桌面版';$('#compact').textContent='桌面小屋';bridge.addEventListener('message',e=>{const m=e.data||{};if(m.type==='return')compact(false,true);else if(m.type==='compact')compact(true,true);else if(m.type==='care')showCare();else if(m.type==='petAction')use(m.key);else if(m.type==='openPack'){try{build(checkPack(JSON.parse(m.data)),true);}catch(_){announce('不是有效的桌宠包。',true);}}});}
 setBrief(defaultBrief('shidan'),true);setSource(source);requestAnimationFrame(draw);
 (async()=>{try{const saved=await read();if(saved){await build(checkPack(saved));return;}}catch(_){}await build();})();
})();

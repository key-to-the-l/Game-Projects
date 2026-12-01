"""Verify the mountain room and the upgrade of real v1-shaped pet records in an isolated browser.

Usage: python check_home.py <studio-url> [directory-for-screenshots]
Requires playwright and Chrome. No existing user profile is opened.
"""
import json, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5174/pet-studio/index.html'
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 b=pw.chromium.launch(channel='chrome',headless=True);p=b.new_page(viewport={'width':1330,'height':970},accept_downloads=True)
 p.set_default_timeout(10000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url,wait_until='domcontentloaded',timeout=45000)
 def ready():p.wait_for_function("document.querySelector('#passport')?.textContent.includes('6 组') && !document.querySelector('#generate').disabled",timeout=45000)
 def take():
  with p.expect_download() as dl:p.locator('#export').click()
  f=Path(tmp)/'snapshot.ocpet';dl.value.save_as(f);return json.loads(f.read_text('utf-8'))
 def restore_old(doc):
  p.evaluate("""v=>new Promise((res,rej)=>{const q=indexedDB.open('orbit-desktop-pet-v1',1);q.onsuccess=()=>{const db=q.result,t=db.transaction('pets','readwrite');t.objectStore('pets').put(v,'current');t.oncomplete=()=>{db.close();res()};t.onerror=()=>rej(t.error)}})""",doc)
  p.reload(wait_until='domcontentloaded');ready()
 def hotspot(x,y,expect):
  c=p.locator('#scene');rect=c.bounding_box();c.click(position={'x':x*rect['width']/820,'y':y*rect['height']/520})
  if expect:p.wait_for_function("s=>document.querySelector('#bubble').textContent.includes(s)",arg=expect)
 ready()
 assert p.locator('#homename').inner_text()=='石蛋的花果山' and '水帘洞' in p.locator('#theme').inner_text()
 if len(sys.argv)>2:
  path=Path(sys.argv[2]);path.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(path/'pet-studio.jpg'),quality=85);p.locator('#scene').screenshot(path=str(path/'huaguo-day.jpg'),quality=85)
 base=take();assert base['characterId']=='shidan' and base['homeAuto']
 hotspot(232,303,'石台');hotspot(543,313,'山泉');hotspot(621,275,'水帘');hotspot(679,324,None)
 assert '夜间' in p.locator('#theme').inner_text()
 p.locator('[data-use="feed"]').click();assert '山桃 1' in p.locator('#treats').inner_text()
 p.get_by_role('button',name='完成 给新伙伴打个招呼',exact=True).click();assert '山桃 2' in p.locator('#treats').inner_text()
 # Actual pre-upgrade default: no identity fields; preserve the progress and clock.
 legacy={k:v for k,v in base.items() if k not in ('characterId','homeAuto')}
 forest=p.evaluate('PetRoom.presets.forest');ocean=p.evaluate('PetRoom.presets.ocean')
 legacy.update(brief=forest,night=True,treats=7,stars=12,tasks=[{'text':'老待办','done':True}]);restore_old(legacy)
 migrated=take();assert migrated['characterId']=='shidan' and migrated['homeAuto'] and migrated['brief']==base['brief']
 for k in ['night','tasks','treats','stars','cutout']:assert migrated[k]==legacy[k],k
 restore_old(dict(legacy,brief=ocean));assert take()['brief']==ocean and '海盐' in p.locator('#theme').inner_text()
 # A deliberately reselected forest survives subsequent saves and imports even with the original stone image.
 p.locator('[data-room="forest"]').click();p.locator('#generate').click();ready();chosen=take()
 assert chosen['characterId']=='shidan' and not chosen['homeAuto'];p.reload();ready();assert '林间' in p.locator('#theme').inner_text()
 p.locator('#sample').click();assert p.locator('#brief').input_value()==base['brief']
 # An unrelated pet with the same name must not be migrated based on its name.
 other=p.evaluate("""()=>{let c=document.createElement('canvas');c.width=c.height=192;let g=c.getContext('2d');g.fillStyle='#537e71';g.fillRect(66,45,60,110);return c.toDataURL()}""")
 restore_old(dict(legacy,cutout=other));other_saved=take();assert other_saved['characterId']=='custom' and other_saved['brief']==forest
 file=Path(tmp)/'huaguo.ocpet';file.write_text(json.dumps(migrated,ensure_ascii=False),'utf-8')
 p.locator('#import').set_input_files(file);p.wait_for_function("document.querySelector('#theme').textContent.includes('水帘洞')");ready()
 p.locator('#compact').click();assert p.locator('#mini-return').is_visible() and '夜间' in p.locator('#theme').inner_text()
 p.locator('#mini-return').click();p.set_viewport_size({'width':390,'height':844});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors
 print('PASS: default and explicit rooms, four mountain hotspots, food and rewards, legacy identity and progress, import, night, compact and mobile.')
 b.close()

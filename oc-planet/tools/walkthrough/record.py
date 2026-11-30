"""Record actual interactions in an isolated, headless Chromium page."""
import asyncio, base64, json, re, time, wave, sys
from pathlib import Path
from playwright.async_api import async_playwright

P = Path(__file__).resolve().parent
OUT = P/'capture'; OUT.mkdir(exist_ok=True)
scenes = json.loads((P/'narration.json').read_text('utf-8'))

async def run():
 async with async_playwright() as pw:
  b = await pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  ctx = await b.new_context(viewport={'width':1440,'height':710},device_scale_factor=1,accept_downloads=True,locale='zh-CN')
  p = await ctx.new_page(); p.set_default_timeout(8000); errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  await p.goto('http://127.0.0.1:5173/'); await p.locator('.member').first.wait_for()
  async def cues():
   await p.add_style_tag(content='[data-filmed]{outline:3px solid #b63726!important;outline-offset:2px}html{scroll-behavior:auto!important}')
   await p.evaluate("""() => document.addEventListener('click',e=>{let t=e.target.closest('button,label,input,textarea');if(!t)return;let s=t.id?'#'+CSS.escape(t.id):[...t.attributes].filter(a=>a.name.startsWith('data-')).map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join('');setTimeout(()=>{let el=t.isConnected?t:s&&document.querySelector(s);if(el){el.setAttribute('data-filmed','');setTimeout(()=>el.removeAttribute('data-filmed'),650)}},30)},true)""")
  await cues()
  cdp=await ctx.new_cdp_session(p)
  active=None; frames=[]; count=0
  async def frame(ev):
   nonlocal count
   at=time.monotonic()
   if active is not None and (not frames or at-frames[-1][0]>=.032):
    count+=1; f=active/('%06d.jpg'%count); f.write_bytes(base64.b64decode(ev['data'])); frames.append((at,f.name))
   await cdp.send('Page.screencastFrameAck',{'sessionId':ev['sessionId']})
  cdp.on('Page.screencastFrame',frame)
  await cdp.send('Page.startScreencast',{'format':'jpeg','quality':88,'maxWidth':1440,'maxHeight':710,'everyNthFrame':1})
  wait=asyncio.sleep
  async def click(s,hold=.55):
   await p.locator(s).first.click(); await wait(hold)
  async def top(): await p.evaluate('window.scrollTo(0,0)')
  async def slot(id,hold=.65): await click('[data-id="'+id+'"]',hold)
  async def tab(id): await click('[data-tab="'+id+'"]'); await top()
  async def action(id):
   await click('#actions [data-act="'+id+'"]',.10)
   await p.wait_for_function("!document.querySelector('[data-act].playing')",timeout=12000)
   await wait(.18)
  async def field(s,v): await p.locator(s).fill(v);await wait(.55)
  local=P/'blue-oc.json'
  timeline=[]
  for index,(id,title,voice) in enumerate(scenes):
   with wave.open(str(P/'audio'/(id+'.wav'))) as wav: speech=wav.getnframes()/wav.getframerate()
   d=OUT/id;d.mkdir(exist_ok=True); seed=await p.screenshot(type='jpeg',quality=91);(d/'start.jpg').write_bytes(seed)
   start=time.monotonic();frames=[(start,'start.jpg')];active=d
   await wait(.28)
   if id=='intro':
    await click('[data-view-btn="stage"]',2);await top();await click('#actor',2);await click('[data-view-btn="sheet"]')
   elif id=='cast':
    await click('[data-cast="2"]',1.3);await click('[data-cast="5"]',1.2);await click('#btn-random',1);await click('[data-cast="0"]');await top()
   elif id=='sheet':
    await click('#sheet-hot [data-pose="fight"]',1.2)
    for pose in ['turn_front','turn_side','turn_back','turn_back2','think','eat','main']:await click('#poses [data-pose="'+pose+'"]',.48)
   elif id=='look':
    for key in ['top_yellow','top_indigo','fur_snow','sash_red']:await slot(key,1.2)
   elif id=='details':
    for key in ['pants_umber','band_green','eyes_blue','staff_jade']:await slot(key,.85)
    await click('[data-view-btn="sheet"]',1)
   elif id=='reset':
    await click('#btn-reset',1.25);await slot('top_indigo',1);await slot('staff_jade');await click('[data-view-btn="stage"]');await top()
   elif id=='face':
    await tab('act')
    for f in ['grin','angry','pout','laugh']:await click('[data-face="'+f+'"]',1.15)
   elif id=='persona':
    await tab('persona');await field('[data-meta="name"]','蓝团')
    for tg in ['热血','中二病','元气满满','温柔']:await click('[data-tag="'+tg+'"]',.48)
    await field('[data-persona="catchphrase"]','好桃子，大家分！')
   elif id=='story':
    for s,v in [('[data-list="likes"]','水蜜桃，交朋友'),('[data-list="dislikes"]','空篮子'),('[data-persona="backstory"]','住在山腰的小行者，梦想把山上的桃子分给朋友。')]:await field(s,v)
    await top();await click('#actor');await action('hello')
   elif id in ('emotion','tricks','daily'):
    await tab('act')
    for a in {'emotion':['hello','laugh','angry','daze'],'tricks':['strike','somersault','spin','jump'],'daily':['eat','think','patrol','dance']}[id]:
     await action(a)
   elif id=='card':
    await click('#btn-card',2);await p.locator('#card-img').evaluate('(i)=>i.decode()')
    async with p.expect_download() as info: await click('#card-dl')
    await (await info.value).save_as(P/'blue-card.png')
   elif id=='dna':
    await click('#card-close');await tab('dna')
    async with p.expect_download() as info: await click('#dna-download',.8)
    await (await info.value).save_as(local)
    await click('#btn-random',1.4);await p.locator('#dna-import').set_input_files(local)
    await p.wait_for_function("document.querySelector('#oc-name').textContent==='蓝团'")
    await wait(.6)
   elif id=='end':
    await p.reload();await p.locator('.member').first.wait_for();await cues()
    assert await p.locator('#oc-name').inner_text()=='蓝团'
    await click('[data-view-btn="stage"]');await click('#btn-card',1)
   await wait(max(.45,speech+.8-(time.monotonic()-start)))
   active=None; duration=time.monotonic()-start
   (d/'timing.json').write_text(json.dumps({'duration':duration,'frames':[[round(t-start,4),f] for t,f in frames]}))
   timeline.append((id,round(duration,3))); print(id,round(duration,1),len(frames),flush=True)
  await cdp.send('Page.stopScreencast');await b.close()
  (P/'timeline.json').write_text(json.dumps(timeline))
  assert not errors, errors

asyncio.run(run())

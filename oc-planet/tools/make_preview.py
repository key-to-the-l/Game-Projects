"""Build a preview for static HTML hosts which do not serve ES modules with JS MIME types.

Use --offline to embed PNGs as well and generate a downloadable, self-contained copy.
The canonical source is demo/. Neither variant needs a build tool or a package registry.
"""
import base64, json, mimetypes, re, sys
from pathlib import Path

project = Path(__file__).resolve().parents[1]
demo = project / 'demo'
offline = '--offline' in sys.argv
manifest = json.loads((demo/'assets/sheet/sprites.json').read_text('utf-8'))
sources = {p.name:p.read_text('utf-8') for p in (demo/'src').glob('*.js')}
def js(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',',':')).replace('<',r'\u003c')
imgs = {p.relative_to(demo).as_posix(): 'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in (demo/'assets/sheet').glob('*.png')} if offline else {}
art = sources['art.js'].replace('i.src = src;', "i.crossOrigin='anonymous'; i.src = resource(src);")
art = art.replace("const r = await fetch(url, { cache: 'no-store' });", "const r = {ok:true,json:async()=>("+js(manifest)+")};")
sources['art.js'] = 'const resource = globalThis.ocAsset;\n'+art
script = """
const assets=ASSETS, modules=MODULES, urls={};
const path=new URL('demo/',document.baseURI);
globalThis.ocAsset=s=>assets[s] || new URL(s,path).href;
function link(name){
  if(urls[name])return urls[name];
  const src=modules[name].replace(/(from\\s*['"])\\.\\/([^'"]+)(['"])/g,(_,a,n,b)=>a+link(n)+b);
  return urls[name]=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
}
document.querySelector('.origin').href=ocAsset('assets/sheet/sheet.png');
import(link('main.js')).catch(e=>{document.querySelector('#hint').textContent='启动失败：'+e.message;console.error(e)});
""".replace('ASSETS',js(imgs),1).replace('MODULES',js(sources),1)
html=(demo/'index.html').read_text('utf-8').replace('<link rel="stylesheet" href="styles.css">','<style>'+(demo/'styles.css').read_text('utf-8')+'</style>').replace('<script type="module" src="src/main.js"></script>','<script>'+script+'</script>')
(project/('offline.html' if offline else 'play.html')).write_text(html,'utf-8')

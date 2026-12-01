"""Build a single HTML entry point; the local inference weights stay beside it."""
from pathlib import Path
import base64
root=Path(__file__).resolve().parent
src=root/'src'
template=(src/'studio.html').read_text(encoding='utf-8')
js='\n'.join((src/p).read_text(encoding='utf-8') for p in ('engine.js','huaguo.js','room.js','app.js'))
photo='data:image/webp;base64,'+base64.b64encode((src/'stone.webp').read_bytes()).decode('ascii')
result=template.replace('/*STUDIO_CSS*/',(src/'studio.css').read_text(encoding='utf-8')).replace('/*ORT_JS*/',(root/'runtime/ort.wasm.min.js').read_text(encoding='utf-8').replace('</script','<\\/script')).replace('/*PET_JS*/',js.replace('__SAMPLE_URI__',photo))
(root/'index.html').write_text(result,encoding='utf-8')

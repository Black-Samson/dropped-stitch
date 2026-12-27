"""Runs the real page in Chrome: the full flow, three screen sizes, and the picture proof."""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8099', '-d', 'public'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
MOTHS = """async () => {
  const { knit, unravel } = await import('./codec.js'); const { draw, readPicture } = await import('./sweater.js'); const { pickHoles, bite } = await import('./moths.js');
  let s = 11; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647; const out = [];
  for (let v = 1; v <= 8; v++) out.push({ visits: v, perfect: 0, wrong: 0, refused: 0, eaten: 0 });
  for (let n = 0; n < 100; n++) {
    const t = `Call me: P${n}\\nI love: thing number ${n}\\nNever forget: ${'z'.repeat(n)}`, k = knit(t), c = document.createElement('canvas'); draw(c, k, t);
    for (const o of out) { pickHoles(rnd).forEach((h) => bite(c, h)); const r = readPicture(c); o.eaten += r.filter((x, i) => x !== k[i]).length / 100;
      try { unravel(r).text === t ? o.perfect++ : o.wrong++; } catch { o.refused++; } }
  } return out; }"""
PROOF = """async () => {
  const { knit, unravel } = await import('./codec.js'); const { draw, readPicture } = await import('./sweater.js');
  const bank = ['Ada','soup','night trains','Ọlá','東京','🍜','never call before 9am','my sister Zoë','blue','running','49','jazz & rain','école','кот','allergic to small talk'];
  let s = 7; const rnd = (n) => (s = (s * 48271) % 2147483647) % n;
  const modes = [['PNG, full size',1,'image/png',1],['PNG, half size',.5,'image/png',1],['JPEG 80%, full size',1,'image/jpeg',.8],['JPEG 70%, half size',.5,'image/jpeg',.7],['JPEG 50%, 800px wide',800/1400,'image/jpeg',.5]];
  const out = modes.map(m => ({ name: m[0], perfect: 0, wrong: 0, refused: 0, repaired: 0 }));
  const c = document.createElement('canvas'), small = document.createElement('canvas');
  for (let n = 0; n < 100; n++) {
    const text = Array.from({ length: 3 + rnd(40) }, () => bank[rnd(bank.length)]).join(' ');
    draw(c, knit(text), 'Call me: ' + text);
    for (let k = 0; k < modes.length; k++) {
      const [, f, type, q] = modes[k]; small.width = Math.round(1400*f); small.height = Math.round(1000*f);
      const g = small.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(c,0,0,small.width,small.height);
      const bmp = await createImageBitmap(await new Promise(r => small.toBlob(r, type, q)));
      try { const r = unravel(readPicture(bmp)); r.text === text ? out[k].perfect++ : out[k].wrong++; out[k].repaired += r.repaired; } catch { out[k].refused++; }
    }
  } return out; }"""
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w, h in [(390, 844), (768, 1024), (1440, 900)]:
      pg = b.new_page(viewport={'width': w, 'height': h}); errs = []
      pg.on('pageerror', lambda e: errs.append(str(e)))
      pg.goto('http://localhost:8099/'); pg.wait_for_timeout(700)
      pg.screenshot(path=f'/tmp/s{w}.png', full_page=True)
      t = time.time()
      pg.click('#tell .go'); assert 'at least one' in pg.inner_text('#status')
      pg.fill('#f1', 'Kemi'); pg.click('#tell .go'); pg.wait_for_selector('#wipe')
      pg.click('#wipe'); pg.click('#moths'); pg.wait_for_function("!document.getElementById('moths').disabled"); pg.click('#show'); pg.wait_for_selector('#again')
      ans = pg.locator('#trio article').all_inner_texts()
      wide = pg.evaluate('document.documentElement.scrollWidth')
      small = pg.evaluate("[...document.querySelectorAll('button,a,input:not([type=file])')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent||e.id)")
      print(w, 'overflow' if wide > w else 'fits', 'errors', errs, 'small', small, f'{time.time()-t:.1f}s'); print(ans)
      pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/d{w}.png', full_page=True)
    if '--proof' in sys.argv: print(json.dumps(pg.evaluate(PROOF), indent=1)); print(*pg.evaluate(MOTHS), sep='\n')
finally: srv.kill()

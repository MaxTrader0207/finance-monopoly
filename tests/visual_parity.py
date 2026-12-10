#!/usr/bin/env python3
"""畫面一致性比對：同一個亂數種子下，舊版單檔和新版建置的 3D 場景截圖並排比較，算出像素差異比例。
（行人、雲、飛鳥會隨時間移動，所以差異不會是 0；主要用來確認建築、地標、格子、角色位置都相同）
用法：npm run build:nomin && python3 tests/visual_parity.py /tmp/fm-nomin/index.html [舊版HTML] [輸出圖檔]
（必須用不壓縮的建置，才能把 Three.js 內部的 UUID 亂數和遊戲亂數分開）"""
import os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__))
NEW = sys.argv[1]; OLD = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'legacy', 'town-v0.7-single.html')
OUT = sys.argv[3] if len(sys.argv) > 3 else 'visual_parity.png'
INIT = """(() => { let s = 7; const R0 = Math.random; Math.random = () => { if ((new Error().stack || '').includes('generateUUID')) return R0();
  s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();"""
tmp = tempfile.mkdtemp(); shutil.copy(NEW, os.path.join(tmp, 'new.html'))
shutil.copytree(os.path.join(HERE, '..', 'node_modules', 'three'), os.path.join(tmp, 'three'))
open(os.path.join(tmp, 'old.html'), 'w', encoding='utf-8').write(open(OLD, encoding='utf-8').read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/', './three/'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8841'], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
shots, errs = {}, []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for f in ('old.html', 'new.html'):
            ctx = b.new_context(viewport={'width': 900, 'height': 600}); ctx.add_init_script(INIT); pg = ctx.new_page()
            pg.on('pageerror', lambda e: errs.append(f + ': ' + str(e)))
            pg.goto(f'http://localhost:8841/{f}', wait_until='domcontentloaded'); pg.wait_for_function('!!(window.__t && window.__t.PL)', timeout=90000)
            pg.evaluate("document.querySelectorAll('#title, #modal').forEach(e => e.style.display = 'none')")
            pg.wait_for_timeout(5000); path = os.path.join(tmp, f + '.png'); pg.screenshot(path=path, timeout=60000); shots[f] = path; ctx.close()
        b.close()
finally:
    srv.terminate()
a, c = Image.open(shots['old.html']).convert('RGB'), Image.open(shots['new.html']).convert('RGB')
d = ImageChops.difference(a, c).convert('L').point(lambda v: 255 if v > 40 else 0)
ratio = sum(1 for v in d.get_flattened_data() if v) / (d.size[0] * d.size[1])
W = Image.new('RGB', (a.size[0] * 3, a.size[1]), 'white'); W.paste(a, (0, 0)); W.paste(c, (a.size[0], 0)); W.paste(d.convert('RGB'), (a.size[0] * 2, 0)); W.save(OUT)
shutil.rmtree(tmp, ignore_errors=True)
print(f'像素差異：{ratio * 100:.2f}%（左：舊版、中：新版、右：差異）→ {OUT}')
if errs: print('JavaScript 錯誤：', errs[:3])
sys.exit(1 if errs or ratio > 0.05 else 0)   # 會動的東西（摩天輪、熱氣球、行人）約占 3%

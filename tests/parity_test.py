#!/usr/bin/env python3
"""重構一致性測試：同一個亂數種子下，舊版單檔與新版建置跑同一局模擬，結果必須完全相同。
只適用於「不改遊戲規則」的重構；改了規則或數值之後結果本來就會不同。

用法：
  npx vite build --minify false --outDir /tmp/fm-nomin      # 需用不壓縮的建置（才能辨認 Three.js 內部的 UUID 亂數）
  python3 tests/parity_test.py /tmp/fm-nomin/index.html [舊版 HTML] [種子 1,2,3,4] [角色 0,4,5,7] [難度 normal]

說明：Three.js 建立物件時會用 Math.random 產生 UUID，打包方式不同會讓呼叫順序不同，
      因此測試時把 UUID 用的亂數和遊戲用的亂數分開，只固定遊戲邏輯的亂數。
"""
import os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
NEW = sys.argv[1]
OLD = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'legacy', 'town-v0.7-single.html')
SEEDS = [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '1,2,3,4').split(',')]
CAST = sys.argv[4] if len(sys.argv) > 4 else '0,4,5,7'          # 出場角色（ROSTER 編號）
AI = sys.argv[5] if len(sys.argv) > 5 else 'normal'              # 電腦難度 easy / normal / hard
INIT = """(() => { let s = %d >>> 0; const R0 = Math.random; Math.random = () => {
  if ((new Error().stack || '').includes('generateUUID')) return R0();
  s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();"""
tmp = tempfile.mkdtemp(); shutil.copy(NEW, os.path.join(tmp, 'new.html'))
# 舊版原本從 CDN 載入 Three.js，這裡改用專案 node_modules 裡同版本（0.160.0）的檔案，不需要網路
shutil.copytree(os.path.join(HERE, '..', 'node_modules', 'three'), os.path.join(tmp, 'three'))
open(os.path.join(tmp, 'old.html'), 'w', encoding='utf-8').write(open(OLD, encoding='utf-8').read().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/', './three/'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8840'], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
bad = 0
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for seed in SEEDS:
            res = {}
            for f in ('old.html', 'new.html'):
                ctx = b.new_context(); ctx.add_init_script(INIT % seed); pg = ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(f'http://localhost:8840/{f}?sim=1', wait_until='domcontentloaded'); pg.wait_for_function('!!window.__simRun', timeout=90000)
                r = pg.evaluate(f"__simRun([{CAST}], {{mode:'wealth', len:1, ai:'{AI}'}})")
                res[f] = (r['worth'], r['winner'], r['kind'], r['out'], len(r['stats']['days']), r['stats'].get('toll'), errs); ctx.close()
            same = res['old.html'] == res['new.html']; bad += not same
            print(f"種子 {seed}：{'✅ 完全相同' if same else '❌ 不同'}  {res['old.html'][:3] if same else res}", flush=True)
        b.close()
finally:
    srv.terminate(); shutil.rmtree(tmp, ignore_errors=True)
sys.exit(1 if bad else 0)

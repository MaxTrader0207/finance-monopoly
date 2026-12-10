#!/usr/bin/env python3
"""冒煙測試：載入建置結果，確認沒有 JavaScript 錯誤、遊戲初始化完成、可以開新局。
用法：python3 tests/smoke_test.py [資料夾，預設 dist]"""
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8790'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs, ok = [], True
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://localhost:8790/index.html', wait_until='domcontentloaded')
        pg.wait_for_function('!!(window.__t && window.__t.PL && window.__t.PL.length === 4)', timeout=60000)
        info = pg.evaluate("({ comp: window.__t.COMP.length, quiz: window.__t.QUIZ.length, roster: window.__t.ROSTER.length, camp: window.__t.CAMP_LV.length })")
        print('載入完成', info)
        pg.wait_for_timeout(1500)
        pg.evaluate("void setTimeout(() => window.__demo.start(), 0)"); pg.wait_for_timeout(4000)
        st = pg.evaluate('window.__demo.state()'); print('開局狀態', st)
        b.close()
finally:
    srv.terminate()
if errs: print('❌ JavaScript 錯誤：', errs[:5]); sys.exit(1)
print('✅ 冒煙測試通過')

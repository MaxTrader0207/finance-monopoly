#!/usr/bin/env python3
"""行情與落點介面測試：真人玩家在行情面板買股、賣股、融資買進，再走到公司格用九折認購。
用法：python3 tests/market_ui_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game

def modal(pg):
    return pg.evaluate("(() => { const m = document.getElementById('modal'); return m.hidden ? null : { hd: m.querySelector('.mhd')?.innerText || '', btns: [...m.querySelectorAll('.mbtns button')].map(b => b.innerText.trim()) }; })()")

def state(pg, id):
    return pg.evaluate(f"(() => {{ const p = window.__t.PL[0]; return {{ cash: p.cash, hold: p.hold[{id}] || 0, loan: p.loan, orders: p.orders }}; }})()")

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8851'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8851/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0)
            pg.wait_for_function("window.__demo.state().waiting === true && window.__demo.state().cur === 0 && !window.__demo.state().modal", timeout=30000)
            pg.evaluate("window.__t.PL[0].cash = 20000; window.__t.PL[0].orders = 3; window.__t.PL[0].frozen = 0")
            # 挑一家還有流通股、真人沒持股的公司
            id = pg.evaluate("window.__t.COMP.findIndex((c, id) => !(window.__t.PL[0].hold[id]) && 100 - window.__t.PL.reduce((s, p) => s + (p.hold[id] || 0), 0) >= 15)")
            pg.evaluate("void setTimeout(() => window.__t.openMarket(), 0)"); pg.wait_for_timeout(900)
            m = modal(pg); C['行情面板打開'] = bool(m and m['hd'] == '行情')
            NC = pg.evaluate("window.__t.COMP.length")
            C[f'行情表列出全部 {NC} 家公司'] = pg.evaluate("document.querySelectorAll('#modal [data-b]').length") == NC
            s0 = state(pg, id)
            pg.evaluate(f"document.querySelector('#modal [data-b=\"{id}\"]').click()"); pg.wait_for_timeout(700)
            s1 = state(pg, id)
            C['買進 5 股：持股 +5'] = s1['hold'] - s0['hold'] == 5
            C['買進 5 股：現金減少約 5 股市值＋手續費'] = abs((s0['cash'] - s1['cash']) - pg.evaluate(f"window.__t.COMP[{id}][2] * 5 * 1.001425")) < 1
            C['買進後可下單次數 -1'] = s1['orders'] == s0['orders'] - 1
            pg.evaluate(f"document.querySelector('#modal [data-s=\"{id}\"]').click()"); pg.wait_for_timeout(700)
            s2 = state(pg, id)
            C['賣出 5 股：持股回到 0'] = s2['hold'] == 0 and s2['cash'] > s1['cash']
            pg.evaluate("(() => { const c = document.querySelector('#mgOn'); c.checked = true; c.dispatchEvent(new Event('change')); })()"); pg.wait_for_timeout(600)
            C['融資開關打勾'] = pg.evaluate("document.querySelector('#mgOn').checked")
            # 融資買進需要既有持股當擔保，先給一些持股
            pg.evaluate(f"window.__t.PL[0].orders = 3; window.__t.PL[0].hold[{(id + 1) % NC}] = (window.__t.PL[0].hold[{(id + 1) % NC}] || 0) + 10")
            pg.evaluate("document.querySelectorAll('#modal .mbtns button')[0].click()"); pg.wait_for_timeout(500)
            pg.evaluate("void setTimeout(() => window.__t.openMarket(), 0)"); pg.wait_for_timeout(900)
            s3 = state(pg, id)
            pg.evaluate(f"document.querySelector('#modal [data-b=\"{id}\"]').click()"); pg.wait_for_timeout(700)
            s4 = state(pg, id)
            C['融資買進：借款增加、持股 +5'] = s4['loan'] > s3['loan'] and s4['hold'] - s3['hold'] == 5
            pg.evaluate("document.querySelectorAll('#modal .mbtns button')[0].click()"); pg.wait_for_timeout(500)
            # 落點：走到一家不是自己當董事長的公司格 → 九折認購
            tile = pg.evaluate("window.__t.tiles.findIndex(t => /^c\\d/.test(t.t) && window.__t.chairOf[+t.t.slice(1)] == null && !window.__t.PL[0].hold[+t.t.slice(1)])")
            cid = pg.evaluate(f"+window.__t.tiles[{tile}].t.slice(1)")
            pg.evaluate(f"window.__t.where[0] = {tile}; window.__t.PL[0].nobuy = false; window.__landDone = false; void window.__t.landOn(0, window.__t.chars[0].position.clone()).then(() => window.__landDone = true)")
            pg.wait_for_timeout(1500); m = modal(pg)
            C['公司格：跳出認購視窗'] = bool(m and any('認購' in x for x in m['btns']))
            h0 = state(pg, cid)['hold']
            pg.evaluate("[...document.querySelectorAll('#modal .mbtns button')].find(b => b.innerText.includes('認購 5 股')).click()")
            pg.wait_for_function("window.__landDone === true", timeout=20000)
            C['公司格：認購 5 股成功'] = state(pg, cid)['hold'] - h0 == 5
            b.close()
    finally:
        if srv: srv.terminate()
    C['沒有 JavaScript 錯誤'] = not errs
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    sys.exit(0 if all(C.values()) else 1)
main()

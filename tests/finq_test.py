#!/usr/bin/env python3
"""財經快問測試：地圖有 10 格、踩到會出題、答對／答錯的現金影響在設定範圍內、題目袋存檔。
用法：python3 tests/finq_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game
from tour_test import ready, modal

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8871'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8871/index.html'
    C, errs = {}, []
    T = "window.__t"
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0); pg.evaluate("window.__demo.fast()")
            n = pg.evaluate(f"{T}.tiles.filter(t => t.t === 'fq').length")
            C[f'地圖上有 10 格財經快問（{n} 格）'] = n == 10
            C['地圖共 90 格'] = pg.evaluate(f"{T}.tiles.length") == 90
            # 答對／答錯的金額分布（各 4000 次）
            d = pg.evaluate(f"""(() => {{ const r = {{}}; for (const ok of [true, false]) {{ const v = []; for (let k = 0; k < 4000; k++) v.push({T}.finqOutcome(ok)); r[ok] = v; }} return r; }})()""")
            good, bad = d['true'], d['false']
            pg_ = sum(1 for v in good if v > 0) / len(good); pb = sum(1 for v in bad if v < 0) / len(bad)
            C[f'答對：只會加錢或不變，金額 $100～$300（加錢機率 {pg_:.0%}）'] = all(v == 0 or 100 <= v <= 300 for v in good) and 0.45 < pg_ < 0.55 and all(v % 50 == 0 for v in good)
            C[f'答錯：只會扣錢或不變，金額 $100～$300（扣錢機率 {pb:.0%}）'] = all(v == 0 or -300 <= v <= -100 for v in bad) and 0.45 < pb < 0.55
            # 真人踩到財經快問：出題 → 答對 → 結果視窗有解說，現金變化在範圍內
            ready(pg)
            fq = pg.evaluate(f"{T}.tiles.findIndex(t => t.t === 'fq')")
            pg.evaluate(f"(() => {{ const p = {T}.PL[0]; {T}.where[0] = {fq - 1}; p.one = true; p.frozen = 0; }})()")
            c0 = pg.evaluate(f"{T}.PL[0].cash")
            pg.evaluate("window.__demo.go()")
            pg.wait_for_function("(() => { const m = document.getElementById('modal'); return !m.hidden && m.querySelector('.mhd')?.innerText === '財經快問'; })()", timeout=30000)
            m = modal(pg)
            q = pg.evaluate("document.querySelector('#modal .qq').innerText")
            right = pg.evaluate(f"{T}.FINQ.find(x => x.q === {q!r}).options[0]")
            C['財經快問視窗：4 個選項＋說明可能賺賠'] = len(m['btns']) == 4 and '賠' in m['bd']
            pg.evaluate(f"[...document.querySelectorAll('#modal .mbtns button')].find(b => b.innerText.slice(2) === {right!r}).click()")
            pg.wait_for_function("(() => { const m = document.getElementById('modal'); return !m.hidden && m.querySelector('.mhd')?.innerText === '答對了！'; })()", timeout=15000)
            m2 = modal(pg)
            C['答對後顯示正確答案與解說'] = '正確答案' in m2['bd'] and right in m2['bd']
            pg.evaluate("document.querySelector('#modal .mbtns button').click()"); pg.wait_for_timeout(600)
            dv = pg.evaluate(f"{T}.PL[0].cash") - c0
            C[f'答對後現金變化 ${dv:+.0f}（0 或 +100～+300）'] = dv == 0 or 100 <= dv <= 300
            # 題目袋：抽過的題目不在袋子裡、存檔有存
            snap = pg.evaluate("window.__demo.snap()")
            C['存檔版本 5，含財經快問題目袋'] = snap.get('v') == 5 and isinstance(snap.get('fqb'), list) and q not in snap['fqb'] and len(snap['fqb']) == pg.evaluate("window.__t.FINQ.length") - 1
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

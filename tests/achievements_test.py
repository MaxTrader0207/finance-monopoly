#!/usr/bin/env python3
"""成就測試：20 個成就資料、標題畫面成就頁、各種觸發條件、累計型進度、存在 localStorage 重新整理後仍在。
用法：python3 tests/achievements_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game
from tour_test import ready

T = "window.__t"

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8921'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8921/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url)
            pg.evaluate(f"{T}.achReset()")
            # 標題畫面：成就按鈕與列表
            pg.evaluate("document.getElementById('tAch').click()"); pg.wait_for_timeout(600)
            txt = pg.evaluate("document.querySelector('#modal .mbd')?.innerText || ''")
            n = pg.evaluate(f"{T}.ACH.length")
            C[f'標題畫面成就頁：列出 {n} 個成就，已解鎖 0 個'] = n >= 20 and f'已解鎖 0 / {n}' in txt and pg.evaluate("document.querySelectorAll('#modal .ach').length") == n
            pg.evaluate("document.querySelector('#modal .mbtns button').click()"); pg.wait_for_timeout(400)
            # 標題畫面的展示局不會記成就
            pg.wait_for_timeout(1500)
            C['標題展示局不會解鎖成就'] = pg.evaluate(f"{T}.achCount()") == 0
            start_free_game(pg, 0); pg.evaluate("window.__demo.fast()"); ready(pg)
            # 狀態型：董事長 5 家、同產業 3 家、現金 1 萬、淨值 2 萬
            r = pg.evaluate(f"""(() => {{ const T = {T}, p = T.PL[0];
              const semi = T.COMP.map((c, id) => id).filter(id => T.COMP[id][1] === 'semi').slice(0, 5); semi.forEach(id => T.chairOf[id] = 0);
              p.cash = 21000; T.achCheckState();
              return ['chair5', 'monopoly', 'cash10k', 'worth20k'].map(k => T.achGot(k)); }})()""")
            C['董事長 5 家、產業霸主、現金 $10,000、淨值 $20,000 都解鎖'] = all(r)
            # 摩天大樓：自己當董事長的公司蓋成摩天大樓
            r = pg.evaluate(f"""(() => {{ const T = {T}; const id = T.COMP.findIndex((c, k) => T.chairOf[k] === 0 && T.BTYPE[k] < 3); T.BTYPE[id] = 3; T.achCheckState(); return T.achGot('tower'); }})()""")
            C['蓋出摩天大樓解鎖「天際線」'] = r
            # 抽卡：傳說卡與滿手牌（強制抽到傳說卡）
            r = pg.evaluate(f"""(() => {{ const p = {T}.PL[0]; p.cards = ['bond', 'bond', 'bond', 'bond', 'bond'];
              const T = {T}, ws = T.FIN_KEYS.map(k => T.cardOdds(k)); let acc = 0, at = 0; T.FIN_KEYS.forEach((k, n) => {{ if (k === 'ipo') at = acc + ws[n] / 2; acc += ws[n]; }});
              const rnd = Math.random; Math.random = () => at / acc; try {{ T.drawCard(0); }} finally {{ Math.random = rnd; }}
              return {{ legend: T.achGot('legend'), full: T.achGot('full_hand'), k: p.cards[5] }}; }})()""")
            C[f"抽到傳說卡（{r['k']}）解鎖「傳說降臨」、手牌 6 張解鎖「滿手好牌」"] = r['legend'] and r['full']
            # 累計型：傳說卡 5 張進度
            prog = pg.evaluate(f"""(() => {{ const T = {T}, ws = T.FIN_KEYS.map(k => T.cardOdds(k)); let acc = 0, at = 0; T.FIN_KEYS.forEach((k, n) => {{ if (k === 'ipo') at = acc + ws[n] / 2; acc += ws[n]; }});
              const rnd = Math.random; Math.random = () => at / acc;
              try {{ for (let k = 0; k < 3; k++) {{ T.PL[0].cards = []; T.drawCard(0); }} }} finally {{ Math.random = rnd; }}
              const a = T.ACH.find(x => x.id === 'legend5'); return {{ got: T.achGot('legend5'), html: T.achHTML() }}; }})()""")
            C['累計型成就顯示進度（傳說卡 4 / 5）'] = not prog['got'] and '4 / 5' in prog['html']
            # 防火牆擋下攻擊
            r = pg.evaluate(f"""(async () => {{ const T = {T}; T.PL[0].cards = ['shield']; T.PL[1].cards = ['scam']; await T.useCard(1, 0, 0); return T.achGot('shield'); }})()""")
            C['防火牆擋下特殊卡解鎖「銅牆鐵壁」'] = r
            # 重新整理後仍保留
            got = pg.evaluate(f"{T}.achCount()")
            pg.reload(wait_until='domcontentloaded', timeout=90000); pg.wait_for_function("!!window.__t", timeout=90000)
            C[f'重新整理後成就仍保留（{got} 個）'] = pg.evaluate(f"{T}.achCount()") == got and got >= 8
            C['沒有頁面錯誤'] = not errs
            pg.evaluate(f"{T}.achReset()")
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

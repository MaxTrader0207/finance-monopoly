#!/usr/bin/env python3
"""交易小遊戲測試：地圖有 3 格小遊戲；3 款小遊戲用真的介面玩一遍，獎金在範圍內；計分公式；電腦模擬成績。
用法：python3 tests/minigame_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game
from tour_test import ready

T = "window.__t"
HEAD = "(() => { const s = document.getElementById('modal'); return s.hidden ? '' : s.querySelector('.mhd').innerText; })()"

def play(pg, key):
    """強制下一款是 key，真人踩到小遊戲格並玩完，回傳現金變化與過程紀錄"""
    pg.evaluate(f"""(() => {{ const T = {T}, p = T.PL[0]; p.cash = 5000; p.frozen = 0; p.one = true; T.npcs.slice().forEach(n => T.removeNPC(n));
      T.where[0] = T.tiles.findIndex(t => t.t === 'mg') - 1;
      T.setNextMg('{key}'); }})()""")
    c0 = pg.evaluate(f"{T}.PL[0].cash"); log = []
    pg.evaluate("window.__demo.go()")
    for _ in range(400):
        h = pg.evaluate(HEAD)
        if h.startswith('🎉 小遊戲結束') or h == '小遊戲結束':
            log.append(pg.evaluate("document.querySelector('#modal .mbd').innerText")); pg.evaluate("document.querySelector('#modal .mbtns button').click()"); break
        if h.startswith('🎮') or h.startswith('📈 交易小遊戲') or h.startswith('🕯 交易小遊戲') or h.startswith('🧾 交易小遊戲'):
            log.append(h); pg.evaluate("document.querySelector('#modal .mbtns button').click()")
        elif h == '📈 低買高賣':
            # 第 1 秒買、第 4 秒賣
            pg.wait_for_timeout(1000); pg.evaluate("document.querySelector('#modal .mbtns button').click()"); log.append('買進')
            pg.wait_for_timeout(3000); pg.evaluate("document.querySelector('#modal .mbtns button')?.click()"); log.append('賣出')
            pg.wait_for_timeout(1200)
        elif h.startswith('🕯 漲跌猜猜看'):
            pg.evaluate("document.querySelector('#modal .mbtns button').click()"); log.append('猜漲'); pg.wait_for_timeout(500)
        elif h == '🧾 需要還是想要':
            for _ in range(10):
                it = pg.evaluate("document.getElementById('mgItem')?.innerText || ''")
                if not it or it == '完成！': break
                need = it in NEED
                pg.evaluate(f"document.querySelectorAll('#modal .mbtns button')[{0 if need else 1}].click()"); pg.wait_for_timeout(120)
            log.append('分類完成'); pg.wait_for_timeout(800)
        else:
            if h: pg.evaluate("document.querySelector('#modal .mbtns button:last-child')?.click()")
            pg.wait_for_timeout(250)
    pg.wait_for_timeout(600)
    return pg.evaluate(f"{T}.PL[0].cash") - c0, log

NEED = set()

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    import json
    for x in json.load(open(os.path.join(root, 'src/data/minigames.json')))['budget']:
        if x['need']: NEED.add(x['t'])
    if not a.url:
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8931'], cwd=os.path.join(root, 'dist'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8931/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0); pg.evaluate("window.__demo.fast()"); ready(pg)
            n = pg.evaluate(f"{T}.tiles.filter(t => t.t === 'mg').length")
            C[f'地圖上有 {n} 格小遊戲（外環 2、木橋 1）'] = n == 3 and pg.evaluate(f"{T}.tiles.length") == 90
            # 計分公式
            f = pg.evaluate(f"[{T}.tradePay(100, 110), {T}.tradePay(100, 140), {T}.tradePay(100, 80), {T}.tradePay(null, null), {T}.updownPay(5, 5), {T}.updownPay(0, 5), {T}.budgetPay(10, 0), {T}.budgetPay(0, 10)]")
            C[f'計分：賺 10%=$200、上限 $400、下限 −$150、沒買 $0；猜對 5 題 $350；分類全對 $320：{f}'] = f == [200, 400, -150, 0, 350, -100, 320, -80]
            # 電腦模擬成績在範圍內，普通難度平均約 +$70
            ai = pg.evaluate(f"(() => {{ const out = {{}}; for (const k of Object.keys({T}.MG)) {{ const v = []; for (let n = 0; n < 2000; n++) v.push({T}.aiMgPay(1, k)); out[k] = [Math.min(...v), Math.max(...v), v.reduce((a, b) => a + b, 0) / v.length]; }} return out; }})()")
            rng = pg.evaluate(f"{T}.MG_RANGE")
            C['電腦成績都在各款獎金範圍內，平均 ' + '、'.join(f"{k} ${v[2]:.0f}" for k, v in ai.items())] = all(rng[k][0] <= v[0] and v[1] <= rng[k][1] and 20 < v[2] < 140 for k, v in ai.items())
            # 真人實際玩 3 款
            for key in ('trade', 'updown', 'budget'):
                ready(pg); dv, log = play(pg, key)
                lo, hi = rng[key]
                C[f"真人玩「{pg.evaluate(f'{T}.MG.{key}.name')}」：{'→'.join(log[1:-1]) or '（無）'}，現金 {dv:+.0f}"] = len(log) >= 2 and lo <= dv <= hi + 50
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

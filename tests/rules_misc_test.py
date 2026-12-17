#!/usr/bin/env python3
"""規則細節測試：開局後手補償與金小姐加成、嗶嗶經過起點的外星補給、舊存檔（80 格地圖）格子對應。
用法：python3 tests/rules_misc_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game, wait_true
from tour_test import ready

T = "window.__t"

def pass_start(pg, cards, exp_cash, exp_cards):
    """讓真人玩家（嗶嗶）從最後一格走 1 步經過起點，回傳現金與手牌變化。
    薪水、補給和發卡是分幾個畫格陸續入帳的，所以等到預期結果出現（最多 15 秒）再讀實際值。"""
    pg.evaluate(f"""(() => {{ const p = {T}.PL[0]; p.cid = 4; p.one = true; p.frozen = 0; p.nosalary = false;
      p.cards = Array({cards}).fill('dice'); {T}.where[0] = {T}.NR - 1;
      {T}.npcs.slice().forEach(n => {T}.removeNPC(n));
      // 開局時電腦都還站在起點；真人經過時電腦有機率「反擊」搶走現金或卡片，結果就會隨機不符。
      // 先把電腦移到別格，這項檢查才只測「經過起點」本身。
      for (let j = 1; j < {T}.PL.length; j++) if ({T}.where[j] === 0) {T}.where[j] = 30; }})()""")
    c0 = pg.evaluate(f"{T}.PL[0].cash")
    pg.evaluate("window.__demo.go()")
    pg.wait_for_function(f"{T}.where[0] === 0", timeout=90000)
    wait_true(pg, f"{T}.PL[0].cash - {c0} === {exp_cash} && {T}.PL[0].cards.length === {exp_cards}")
    return pg.evaluate(f"{T}.PL[0].cash") - c0, pg.evaluate(f"{T}.PL[0].cards.length")

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8891'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8891/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
            # 1) 開局：淨值＝9000＋後手補償（＋金小姐加成）
            for cid in (0, 5):   # 真人選阿發、金小姐各開一局
                open_game(pg, a.url); start_free_game(pg, cid)
                r = pg.evaluate(f"(() => {{ const T = {T}; return T.PL.map((p, i) => ({{ cid: p.cid, w: Math.round(T.worth(i)), exp: 9000 + T.SEAT_BONUS[i] + (p.cid === 5 ? T.RICH_BONUS : 0) }})); }})()")
                C[f'開局淨值＝9000＋後手補償＋金小姐加成（真人 {"金小姐" if cid == 5 else "阿發"}）：' + '、'.join(str(x['w']) for x in r)] = all(abs(x['w'] - x['exp']) <= 1 for x in r)
            C['後手補償為 0／0／300／500，金小姐 +800'] = pg.evaluate(f"JSON.stringify([{T}.SEAT_BONUS, {T}.RICH_BONUS])") == '[[0,0,300,500],800]'
            pg.evaluate("window.__demo.fast()"); ready(pg)
            # 2) 嗶嗶經過起點：薪水 $500＋補給 $200＋一張卡；手牌滿改領 $450
            dv, nc = pass_start(pg, 2, 700, 3)
            C[f'嗶嗶經過起點：+$700（實得 {dv:+.0f}），手牌 2→{nc}'] = dv == 700 and nc == 3
            ready(pg)
            dv, nc = pass_start(pg, 6, 950, 6)
            C[f'嗶嗶手牌已滿：+$950（實得 {dv:+.0f}），手牌維持 {nc}'] = dv == 950 and nc == 6
            # 3) 舊存檔（v4，80 格地圖）：分岔點 9→10、接回點 42→47、木橋最後一格 79→89、起點 0→0
            snap = pg.evaluate("window.__demo.snap()")
            snap['v'] = 4; snap['where'] = [9, 42, 79, 0]
            w = pg.evaluate(f"(s => {{ {T}.applySave(s); return {T}.where.slice(); }})", snap)
            C[f'舊存檔格子對應到新地圖：{w}'] = w == [10, 47, 89, 0]
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

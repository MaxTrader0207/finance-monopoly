#!/usr/bin/env python3
"""對話泡泡測試：角色站在地圖各處（外環、木橋、四個角落）時，擲骰前的台詞泡泡都要
完整顯示在畫面內、不被介面元件（玩家面板、新聞列、手牌、擲骰鈕…）擋住、文字沒有被截斷。
桌機（1280×720）、手機橫向（844×390）、手機直向（390×844）各測一次；另外實際走一回合，確認擲骰前真的有泡泡。
用法：python3 tests/talk_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game, wait_true
from tour_test import ready

LONG = ['這顆骰子有輻射？', '我來自 M78…不對', '低買高賣賺了 $380！這次手氣真好', '別讓我碰到詐騙集團老大…拜託拜託']
CHECK = """((who) => { const T = window.__t, L = T.talkNow(), k = who == null ? L.length - 1 : L.map(x => x.i).lastIndexOf(who), b = L[k]; if (!b) return null; const el = document.querySelectorAll('#talkLayer .talk')[k];
  const r = b.rect, W = innerWidth, H = innerHeight, obs = T.talkObstacles().map(o => ({ l: o.l + 8, t: o.t + 8, r: o.r - 8, b: o.b - 8 }));
  const hitObs = obs.filter(o => r.left < o.r && r.right > o.l && r.top < o.b && r.bottom > o.t).length;
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= W && r.bottom <= H, hitObs, full: (() => { const rg = document.createRange(); rg.selectNodeContents(el); const q = rg.getBoundingClientRect(); return q.left >= r.left && q.right <= r.right && q.top >= r.top && q.bottom <= r.bottom; })(), text: b.text, dbg: (() => { const rg = document.createRange(); rg.selectNodeContents(el); const q = rg.getBoundingClientRect(); return [el.scrollWidth, el.clientWidth, Math.round(q.left - r.left), Math.round(r.right - q.right), Math.round(q.top - r.top), Math.round(r.bottom - q.bottom)]; })(), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; })"""

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    if not a.url:
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8932'], cwd=os.path.join(root, 'dist'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8932/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            for vw, vh, name in ((1280, 720, '桌機'), (844, 390, '手機橫向'), (390, 844, '手機直向')):
                pg = b.new_page(viewport={'width': vw, 'height': vh}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
                open_game(pg, a.url); start_free_game(pg, 0); pg.evaluate("window.__demo.fast()"); ready(pg)
                pg.evaluate("window.__t.npcs.slice().forEach(n => window.__t.removeNPC(n))")
                n = pg.evaluate("window.__t.tiles.length")
                # 外環每 4 格＋木橋每 3 格＋四個角落
                spots = sorted(set(list(range(0, 74, 4)) + list(range(74, n, 3)) + [0, 20, 37, 57]))[:6] if os.environ.get('QUICK') else sorted(set(list(range(0, 74, 4)) + list(range(74, n, 3)) + [0, 20, 37, 57]))
                bad, tot = [], 0
                for k, t in enumerate(spots):
                    i = k % 4
                    pg.evaluate(f"(async () => {{ const T = window.__t; await T.warp({i}, {t}); T.snapTo({i}); }})()"); pg.wait_for_timeout(900)
                    for text in (LONG[k % len(LONG)],):
                        # 泡泡的位置要等畫格更新後才定下來：每 150 毫秒檢查一次，最多等約 2 秒（泡泡本身顯示 3 秒）
                        pg.evaluate(f"window.__t.bubble({i}, {text!r}, 3000)"); tot += 1
                        good = lambda r: bool(r) and r['inside'] and not r['hitObs'] and r['full'] and r['text'] == text
                        r = None
                        for _ in range(14):
                            pg.wait_for_timeout(150)
                            try: r = pg.evaluate(CHECK, i)
                            except Exception: r = None   # 泡泡的元素還沒放進畫面，下一輪再看
                            if good(r): break
                        if not good(r): bad.append((t, i, r, r and r['text'] == text, text))
                C[f'{name}：{tot} 個位置的泡泡都完整顯示、在畫面內、沒被介面擋住'] = not bad
                for x in bad[:8]: print('  ', x)
                # 實際走一回合：擲骰前出現台詞泡泡
                pg.evaluate("document.querySelectorAll('#talkLayer .talk').forEach(e => e.remove())")
                # 等前面測試用的泡泡全部到期（遊戲會把每則訊息多留 1 秒，固定等 3.5 秒剛好卡在邊緣）
                wait_true(pg, "window.__t.talkNow().length === 0", 12000)
                pg.evaluate("window.__demo.go()")
                seen = None
                for _ in range(60):
                    pg.wait_for_timeout(150)
                    try: r = pg.evaluate(CHECK, None)
                    except Exception: r = None   # 泡泡的元素還沒放進畫面，下一輪再看
                    if r: seen = r; break
                print('  pre-roll', seen); C[f'{name}：擲骰前的台詞「{seen and seen["text"]}」完整顯示'] = bool(seen) and seen['inside'] and not seen['hitObs'] and seen['full']
                pg.close()
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

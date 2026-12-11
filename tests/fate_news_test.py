#!/usr/bin/env python3
"""命運與新聞測試：30 種命運事件逐一觸發、效果正確；小莉只遇到好事；新聞 60 則都能套用。
用法：python3 tests/fate_news_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game
from tour_test import ready

RUN = """async ([k, who]) => { const T = window.__t, p = T.PL[who], n = T.FATE.length;
  const fate = T.tiles.findIndex(t => t.t === 'fate'); T.where[who] = fate;
  p.cash = 3000; Object.keys(p.hold).forEach(x => delete p.hold[x]); p.cards = [];
  const rnd = Math.random; let first = true;
  Math.random = () => { if (first && k >= 0) { first = false; return (k + 0.5) / n; } return rnd(); };
  try { await T.landOn(who, T.chars[who].position.clone()); } finally { Math.random = rnd; }
  return { cash: p.cash - 3000, shares: Object.values(p.hold).reduce((a, b) => a + b, 0), cards: p.cards.length }; }"""

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8881'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8881/index.html'
    C, errs, bad = {}, [], []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0); pg.evaluate("window.__demo.fast()"); ready(pg)
            F = pg.evaluate("window.__t.FATE")
            C[f'命運事件 {len(F)} 種（至少 30）'] = len(F) >= 30
            who = 1   # 用電腦玩家觸發，不會跳出視窗
            pg.evaluate(f"window.__t.PL[{who}].cid = 0")   # 先用非小莉的角色
            for k, f in enumerate(F):
                r = pg.evaluate(RUN, [k, who])
                if 'cash' in f: okk = r['cash'] == f['cash']
                elif 'pct' in f:
                    exp = round(3000 * abs(f['pct']) / 10) * 10; exp = min(f.get('max', 1e9), max(f.get('min', 0), exp)) * (1 if f['pct'] > 0 else -1); okk = r['cash'] == exp
                elif 'shares' in f: okk = r['shares'] == f['shares'] and r['cash'] == 0
                elif f.get('card'): okk = r['cards'] == 1
                else: okk = r == {'cash': 0, 'shares': 0, 'cards': 0}
                if not okk: bad.append((f['text'], r))
            C['30 種命運事件逐一觸發，效果都正確'] = not bad
            # 小莉只會遇到好事：隨機觸發 120 次
            pg.evaluate(f"window.__t.PL[{who}].cid = 3")
            neg = [pg.evaluate(RUN, [-1, who])['cash'] for _ in range(120)]
            C['小莉觸發 120 次命運，從沒被扣錢'] = min(neg) >= 0
            # 新聞：60 則都能套用，股價維持在 ±10% 漲跌停內
            N = pg.evaluate("window.__t.NEWS.length")
            C[f'新聞 {N} 則（至少 60）'] = N >= 60
            ok = pg.evaluate("""(() => { const T = window.__t; let ok = true; for (const n of T.NEWS) { const p0 = T.COMP.map(c => c[2]); T.applyNews(n);
              T.COMP.forEach((c, id) => { if (c[2] > p0[id] * 1.1 + 0.11 || c[2] < p0[id] * 0.9 - 0.11) ok = false; }); } return ok; })()""")
            C['60 則新聞都能套用，漲跌在 ±10% 內'] = ok
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    for x in bad[:5]: print('  錯誤效果：', x)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

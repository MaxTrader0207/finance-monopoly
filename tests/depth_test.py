#!/usr/bin/env python3
"""玩法深度測試：卡片稀有度與抽卡機率、防火牆擋 2 次、單一公司新聞。
用法：python3 tests/depth_test.py [--url 網址]（預設測 dist/index.html）"""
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
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8911'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8911/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0); pg.evaluate("window.__demo.fast()"); ready(pg)
            # 1) 稀有度：每張卡都有等級；抽 30000 次，各等級實際比例接近理論值
            r = pg.evaluate(f"""(() => {{ const T = {T}, out = {{}};
              for (const [nm, pool] of [['fin', T.FIN_KEYS], ['atk', T.ATK_KEYS]]) {{
                const cnt = {{}}; for (let k = 0; k < 30000; k++) {{ const c = T.pickWeighted(pool); cnt[c] = (cnt[c] || 0) + 1; }}
                const exp = {{}}, got = {{}}; for (const k of pool) {{ const rr = T.CARD[k].rarity; exp[rr] = (exp[rr] || 0) + T.cardOdds(k); got[rr] = (got[rr] || 0) + (cnt[k] || 0) / 30000; }}
                out[nm] = {{ exp, got, shield: (cnt.shield || 0) / 30000, nodraw: pool.some(k => T.CARD[k].nodraw), all: pool.every(k => ['C', 'R', 'L'].includes(T.CARD[k].rarity)) }}; }}
              return out; }})()""")
            for nm in ('fin', 'atk'):
                d = r[nm]
                C[f"{'金融卡' if nm == 'fin' else '特殊卡'}：每張都有稀有度、各等級抽到比例符合設定（" + '／'.join(f"{k} {d['got'][k]:.1%}" for k in 'CRL') + '）'] = d['all'] and not d['nodraw'] and all(abs(d['got'][k] - d['exp'][k]) < 0.015 for k in 'CRL')
            C[f"防火牆抽到機率提高到約 {r['fin']['shield']:.1%}（原本 5%）"] = 0.09 < r['fin']['shield'] < 0.13
            C['傳說卡比普通卡稀少'] = pg.evaluate(f"{T}.cardOdds('ipo') < {T}.cardOdds('bond') / 4")
            # 2) 防火牆擋 2 次：電腦 1 號對真人連出 3 張詐騙簡訊，前 2 張被擋，第 3 張生效
            res = pg.evaluate(f"""(async () => {{ const T = {T}, me = T.PL[0], ai = T.PL[1];
              me.cards = ['shield']; me.cash = 5000; const seq = [];
              for (let n = 0; n < 3; n++) {{ ai.cards = ['scam']; const c0 = me.cash; await T.useCard(1, 0, 0); seq.push({{ lost: c0 - me.cash, hand: me.cards.slice() }}); }}
              return seq; }})()""")
            C[f"防火牆擋 2 次：第 1 張擋下（剩 {res[0]['hand']}）、第 2 張擋下（剩 {res[1]['hand']}）、第 3 張生效（扣 ${res[2]['lost']}）"] = res[0]['lost'] == 0 and res[0]['hand'] == ['shield1'] and res[1]['lost'] == 0 and res[1]['hand'] == [] and res[2]['lost'] > 0
            # 3) 單一公司新聞：只有那家公司大漲，同產業其他公司不受影響
            co = pg.evaluate(f"""(() => {{ const T = {T}, n = T.NEWS.find(x => x.c && Object.keys(x.c).length === 1 && !Object.keys(x.e).length && Object.values(x.c)[0] > 0.05);
              const id = +Object.keys(n.c)[0], ind = T.COMP[id][1], other = T.COMP.findIndex((c, k) => k !== id && c[1] === ind);
              const p0 = T.COMP[id][2], o0 = T.COMP[other][2]; T.applyNews(n);
              return {{ title: n.t, n: T.NEWS.filter(x => x.c).length, up: T.COMP[id][2] / p0 - 1, other: T.COMP[other][2] / o0 - 1 }}; }})()""")
            C[f"單一公司新聞 {co['n']} 則；「{co['title']}」：該公司 {co['up']:+.1%}、同產業其他公司 {co['other']:+.1%}"] = co['n'] >= 20 and co['up'] > 0.04 and abs(co['other']) <= 0.016
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

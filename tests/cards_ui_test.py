#!/usr/bin/env python3
"""卡牌介面測試：真人玩家從手牌點卡片 → 使用金融卡（加薪、庫藏股）→ 對電腦使用特殊卡（查稅）。
檢查點：選單按鈕、選公司視窗、現金／股價／對手現金的變化、沒有 JavaScript 錯誤。
用法：python3 tests/cards_ui_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game  # 共用開局流程

def modal(pg):
    return pg.evaluate("(() => { const m = document.getElementById('modal'); return m.hidden ? null : { hd: m.querySelector('.mhd')?.innerText || '', btns: [...m.querySelectorAll('.mbtns button')].map(b => b.innerText.trim()) }; })()")

def click_hand(pg, key):
    n = pg.evaluate(f"window.__t.PL[0].cards.indexOf('{key}')")
    pg.evaluate("window.__t.renderHand()")
    pg.evaluate(f"document.querySelector('#hand .cd[data-n=\"{n}\"]').click()"); pg.wait_for_timeout(600)

def click_btn(pg, text, idx=0):
    ok = pg.evaluate("([t, i]) => { const bs = [...document.querySelectorAll('#modal .mbtns button')].filter(x => x.innerText.includes(t) && !x.disabled); if (bs[i]) bs[i].click(); return !!bs[i]; }", [text, idx])
    pg.wait_for_timeout(700); return ok

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8850'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8850/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0)
            pg.wait_for_function("window.__demo.state().waiting === true && window.__demo.state().cur === 0 && !window.__demo.state().modal", timeout=30000)
            pg.evaluate("window.__t.PL[0].cards = ['salary', 'buyback', 'audit']; window.__t.PL[0].nocard = 0; window.__t.PL[0].frozen = 0; window.__t.PL.forEach((q, i) => { if (i) { q.cards = q.cards.filter(k => k !== 'shield'); q.cash = Math.max(q.cash, 3000); } })")

            # 1. 金融卡：加薪通知（現金 +500）
            c0 = pg.evaluate("window.__t.PL[0].cash"); click_hand(pg, 'salary'); m = modal(pg)
            C['加薪卡：選單有「使用」'] = bool(m and '使用' in m['btns'])
            click_btn(pg, '使用'); pg.wait_for_timeout(800)
            C['加薪卡：現金 +500'] = pg.evaluate("window.__t.PL[0].cash") - c0 == 500
            C['加薪卡：用掉後從手牌移除'] = 'salary' not in pg.evaluate("window.__t.PL[0].cards")

            # 2. 金融卡：庫藏股（選公司 → 股價 +8%）
            click_hand(pg, 'buyback'); click_btn(pg, '使用'); m = modal(pg)
            C['庫藏股：跳出選公司視窗'] = bool(m and any('$' in x for x in m['btns']))
            name = m['btns'][0].split(' $')[0] if m else ''
            before = pg.evaluate("n => window.__t.COMP.find(c => c[0] === n)[2]", name)
            click_btn(pg, name); pg.wait_for_timeout(800)
            after = pg.evaluate("n => window.__t.COMP.find(c => c[0] === n)[2]", name)
            C['庫藏股：股價上漲約 8%'] = abs(after - max(1, round(before * 1.08, 1))) < 0.05

            # 3. 特殊卡：查稅（選目標 → 對手現金減少）
            click_hand(pg, 'audit'); m = modal(pg)
            C['查稅卡：選單有「選擇目標」'] = bool(m and '選擇目標' in m['btns'])
            click_btn(pg, '選擇目標'); m = modal(pg)
            C['查稅卡：列出 3 位對手'] = bool(m) and len([x for x in m['btns'] if '（$' in x]) == 3
            # 選第一位「這張卡對他有效」的對手（嗶嗶不受查稅影響），並先拿掉對手的防火牆，避免被擋下
            target = next((x.split('（')[0] for x in (m['btns'] if m else []) if '（$' in x and pg.evaluate("n => window.__t.PL.find(p => p.name === n).cid !== 4", x.split('（')[0])), '')
            pg.evaluate("window.__t.PL.forEach((p, i) => { if (i) p.cards = p.cards.filter(k => k !== 'shield' && k !== 'shield1'); })")
            t_idx = pg.evaluate("n => window.__t.PL.findIndex(p => p.name === n)", target)
            tc0 = pg.evaluate(f"window.__t.PL[{t_idx}].cash")
            click_btn(pg, target); pg.wait_for_timeout(2500)
            tc1 = pg.evaluate(f"window.__t.PL[{t_idx}].cash")
            exp = pg.evaluate(f'Math.max(200, Math.round({tc0} * 0.1))')
            C['查稅卡：對手現金減少 10%（至少 $200）'] = abs((tc0 - tc1) - exp) < 0.01
            if not C['查稅卡：對手現金減少 10%（至少 $200）']: print('查稅', target, tc0, tc1, exp)
            C['手牌全部用完'] = pg.evaluate("window.__t.PL[0].cards.length") == 0
            # 嗶嗶不受地球法律管轄：查稅、報警、銀管會檢舉對他無效，其他特殊卡照常有效
            r = pg.evaluate("""(() => { const T = window.__t, q = T.PL[1], cid = q.cid; q.cid = 4;
              const out = Object.fromEntries(['audit', 'police', 'freeze', 'scam', 'banana'].map(k => [k, T.cardOk(0, k, 1)])); q.cid = cid; return out; })()""")
            C['嗶嗶：查稅、報警、檢舉三張卡對他無效'] = all('地球法律' in r[k] for k in ('audit', 'police', 'freeze'))
            C['嗶嗶：其他特殊卡照常有效'] = not r['scam'] and not r['banana']
            b.close()
    finally:
        if srv: srv.terminate()
    C['沒有 JavaScript 錯誤'] = not errs
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    sys.exit(0 if all(C.values()) else 1)
main()

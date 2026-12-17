#!/usr/bin/env python3
"""關卡模式測試：所有關卡逐一開局，確認角色、天數、難度、目標列與進度判定都正常；新目標類型的判定用假資料驗證。
用法：python3 tests/campaign_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game

# 關掉開場視窗：第一次玩的歡迎視窗選「我會玩，跳過」，其他視窗按主要按鈕
CLOSE = """(() => { const bs = [...document.querySelectorAll('#modal .mbtns button')];
  (bs.find(b => b.innerText.includes('跳過')) || document.querySelector('#modal .mbtns .pri') || bs[0])?.click(); })()"""

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8901'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8901/index.html'
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    LV = json.load(open(os.path.join(root, 'src/data/campaign.json')))
    C, errs = {}, []
    NEWG = ('fq', 'anyq', 'tour', 'cash', 'tollin', 'monopoly', 'damage', 'mgpay', 'mgkinds')
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url)
            C[f'關卡數量 {len(LV)}（至少 20）'] = len(LV) >= 20
            bad = []
            for k, L in enumerate(LV):
                pg.evaluate(f"localStorage.setItem('fm_campnext', '{k}')"); pg.reload(wait_until='domcontentloaded', timeout=90000)
                pg.wait_for_function("!!window.__t", timeout=90000); pg.wait_for_timeout(2500)
                # 自選角色的關卡：選第一個角色
                for _ in range(20):
                    if pg.evaluate("!!document.querySelector('[data-cs=\"0\"]')"):
                        pg.evaluate("document.querySelector('[data-cs=\"0\"]').click()"); pg.wait_for_timeout(300)
                        pg.evaluate("[...document.querySelectorAll('button')].find(b => b.innerText.includes('就決定'))?.click()"); pg.wait_for_timeout(2500)
                    if pg.evaluate("!document.getElementById('modal').hidden"):
                        pg.evaluate(CLOSE); pg.wait_for_timeout(700)
                    elif pg.evaluate("!!window.__t.CAMP.lv"): break
                    else: pg.wait_for_timeout(700)
                r = pg.evaluate("""(() => { const T = window.__t, L = T.CAMP.lv; return L ? { idx: T.CAMP.idx, name: L.name, cid: T.PL[0].cid, ai: window.__demo.state ? null : null,
                   goal: document.getElementById('goal')?.innerText || '', val: L.val(), prog: (L.prog ? L.prog() : ''), cash: T.PL[0].cash } : null; })()""")
                okk = bool(r) and r['idx'] == k and r['name'] == L['name'] and (L['cid'] is None or r['cid'] == L['cid']) and L['name'] in r['goal'] and isinstance(r['val'], (int, float))
                if L['goal'] == 'comeback': okk = okk and r['cash'] <= 9000 - L.get('need', 3000) + 900   # 開局有扣錢
                if not okk: bad.append((k + 1, L['name'], r))
            C[f'{len(LV)} 關都能開局，角色、目標列、進度判定正常'] = not bad
            for x in bad[:5]: print('  ', x)
            # 新目標類型的判定（直接改計數器驗證）
            chk = {}
            for k, L in enumerate(LV):
                if L['goal'] not in NEWG: continue
                pg.evaluate(f"localStorage.setItem('fm_campnext', '{k}')"); pg.reload(wait_until='domcontentloaded', timeout=90000); pg.wait_for_function("!!window.__t", timeout=90000); pg.wait_for_timeout(2500)
                for _ in range(6):
                    if pg.evaluate("!document.getElementById('modal').hidden"):
                        pg.evaluate(CLOSE); pg.wait_for_timeout(700)
                    else: break
                v = pg.evaluate("""(() => { const T = window.__t, L = T.CAMP.lv, p = T.PL[0];
                  const before = L.val();
                  if (L.goal === 'fq') p.fqok = L.target; if (L.goal === 'anyq') { p.qok = L.target - 1; p.fqok = 1; } if (L.goal === 'damage') p.dmg = L.target; if (L.goal === 'tour') p.tours = L.target; if (L.goal === 'cash') p.cash = L.target; if (L.goal === 'tollin') p.tollIn = L.target; if (L.goal === 'mgpay') p.mgPay = L.target; if (L.goal === 'mgkinds') p.mgKinds = Object.keys(T.MG).slice(0, L.target);
                  if (L.goal === 'monopoly') { const ids = T.COMP.map((c, id) => id).filter(id => T.COMP[id][1] === (L.ind || 'semi')).slice(0, L.target); ids.forEach(id => T.chairOf[id] = 0); }
                  return { before, after: L.val(), target: L.target }; })()""")
                chk[L['name']] = v['before'] < v['target'] <= v['after']
            C['新目標（答題合計、巡禮、現金、收服務費、產業霸主、特殊卡傷害、小遊戲）判定正確：' + '、'.join(k for k, v in chk.items() if v)] = all(chk.values()) and len(chk) == sum(1 for L in LV if L['goal'] in NEWG)
            # 舊版 20 關的進度：第 13 關以後往後挪（中間插入兩個小遊戲關卡）
            mg = pg.evaluate("(() => { localStorage.setItem('fm_camp', JSON.stringify({ 0: 3, 11: 2, 12: 2, 16: 1, 17: 3, 19: 1 })); const sv = window.__t.campSave(); return JSON.stringify(sv); })()")
            import json as _j
            C[f'舊進度轉換成新關卡編號：{mg}'] = _j.loads(mg) == {'_v': 2, '0': 3, '11': 2, '13': 2, '17': 1, '19': 3, '21': 1}
            # 交易特訓：小遊戲關卡在第 3 天收盤後跳出小遊戲
            k13 = next(k for k, L in enumerate(LV) if L.get('mgEvery'))
            pg.evaluate(f"localStorage.setItem('fm_campnext', '{k13}')"); pg.reload(wait_until='domcontentloaded', timeout=90000); pg.wait_for_function("!!window.__t", timeout=90000); pg.wait_for_timeout(2500)
            for _ in range(6):
                if pg.evaluate("!document.getElementById('modal').hidden"): pg.evaluate(CLOSE); pg.wait_for_timeout(700)
                else: break
            pg.evaluate("(() => { const T = window.__t; T.setNextMg('budget'); window.__demo.state; })()")
            hd = ''
            for d in range(4):
                pg.evaluate("window.__t.closeDay().then(() => window.__cdDone = 1); window.__cdDone = 0")
                for _ in range(40):
                    pg.wait_for_timeout(300); hd = pg.evaluate("document.getElementById('modal').hidden ? '' : document.querySelector('#modal .mhd').innerText")
                    if '交易特訓' in hd: break
                    if hd: pg.evaluate(CLOSE)
                    elif pg.evaluate("window.__cdDone"): break
                if '交易特訓' in hd: break
            day = pg.evaluate("window.__demo.state().day")
            C[f'交易特訓：第 {LV[k13]["name"]} 關在第 {day} 天收盤後跳出「{hd}」'] = '交易特訓' in hd and day % LV[k13]['mgEvery'] == 0
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

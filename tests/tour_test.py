#!/usr/bin/env python3
"""環城巡禮測試：岔路選外環→走到接回點領獎金（基本＋沿途持股）；走木橋接回不領；岔路視窗有寫獎金。
用法：python3 tests/tour_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game

def modal(pg):
    return pg.evaluate("(() => { const m = document.getElementById('modal'); return m.hidden ? null : { hd: m.querySelector('.mhd')?.innerText || '', bd: m.querySelector('.mbd')?.innerText || '', btns: [...m.querySelectorAll('.mbtns button')].map(b => b.innerText.trim()) }; })()")

def ready(pg):
    """等輪回真人玩家；中途跳出的視窗（電腦攻擊、收盤報告等）都按最後一個按鈕關掉"""
    for _ in range(400):
        st = pg.evaluate("window.__demo.state()")
        if st['waiting'] and st['cur'] == 0 and not st['modal']: return
        if st['modal']: pg.evaluate("(() => { const b = document.querySelector('#modal .mbtns button:last-child'); if (b) b.click(); })()")
        pg.wait_for_timeout(500)
    raise TimeoutError('等不到真人回合：' + str(pg.evaluate("window.__demo.state()")))

def close_modals(pg, until):
    """關掉落點後跳出的視窗（新聞等），直到 until 成立"""
    for _ in range(60):
        if pg.evaluate(until): return True
        m = modal(pg)
        if m and m['btns']: pg.evaluate("document.querySelector('#modal .mbtns button:last-child').click()")
        pg.wait_for_timeout(500)
    return pg.evaluate(until)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8861'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8861/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0); pg.evaluate("window.__demo.fast()")
            ready(pg)
            T = "window.__t"
            info = pg.evaluate(f"({{ fork: {T}.FORK, join: {T}.JOIN, nr: {T}.NR, sh: {T}.SHORT.length, comps: {T}.TOUR_COMPS }})")
            F, J = info['fork'], info['join']
            # 1) 岔路：視窗寫出獎金，選外環後標記 tour
            pg.evaluate(f"(() => {{ const p = {T}.PL[0]; {T}.where[0] = {F}; p.one = true; p.tour = false; }})()")
            pg.evaluate("window.__demo.go()")
            pg.wait_for_function("(() => { const m = document.getElementById('modal'); return !m.hidden && m.querySelector('.mhd')?.innerText === '岔路'; })()", timeout=30000)
            m = modal(pg)
            C['岔路視窗寫出環城巡禮獎金'] = '環城巡禮獎金' in m['bd']
            pg.evaluate("[...document.querySelectorAll('#modal .mbtns button')].find(b => b.innerText.includes('外環')).click()")
            pg.wait_for_timeout(600)
            C['選外環後記下巡禮資格'] = pg.evaluate(f"{T}.PL[0].tour === true && {T}.where[0] === {F + 1}")
            close_modals(pg, "window.__demo.state().cur !== 0"); ready(pg)
            # 2) 走到接回點：持有沿途 2 家公司 → 獎金 = 300 + 2×30
            c1, c2 = info['comps'][0], info['comps'][1]
            pg.evaluate(f"(() => {{ const p = {T}.PL[0]; Object.keys(p.hold).forEach(k => delete p.hold[k]); p.hold[{c1}] = 1; p.hold[{c2}] = 1; {T}.where[0] = {J - 1}; p.one = true; p.tour = true; p.frozen = 0; }})()")
            exp = pg.evaluate(f"{T}.tourPay(0)")
            c0 = pg.evaluate(f"{T}.PL[0].cash")
            pg.evaluate("window.__demo.go()")
            pg.wait_for_function(f"{T}.where[0] === {J}", timeout=30000); pg.wait_for_timeout(300)
            got = pg.evaluate(f"{T}.PL[0].cash") - c0
            toast = pg.evaluate(f"{T}.EVLOG.slice(0, 6).map(e => e.text).join('\\n')")
            C[f"外環走到接回點領獎金 ${exp['pay']}（實得 {got}）"] = exp == {'held': 2, 'pay': 360} and got == 360
            C['巡禮提示出現在事件紀錄'] = '完成環城巡禮' in toast
            C['領完後資格清除'] = pg.evaluate(f"{T}.PL[0].tour === false")
            close_modals(pg, "window.__demo.state().cur !== 0"); ready(pg)
            # 3) 走木橋接回：就算資格旗標被誤設也不會領
            pg.evaluate(f"(() => {{ const p = {T}.PL[0]; {T}.where[0] = {info['nr'] + info['sh'] - 1}; p.one = true; p.tour = true; p.frozen = 0; }})()")
            c0 = pg.evaluate(f"{T}.PL[0].cash")
            pg.evaluate("window.__demo.go()")
            pg.wait_for_function(f"{T}.where[0] === {J}", timeout=30000); pg.wait_for_timeout(300)
            C['從木橋接回不領巡禮獎金'] = pg.evaluate(f"{T}.PL[0].cash") == c0
            # 4) 存檔有存資格
            pg.evaluate(f"{T}.PL[0].tour = true")
            C['存檔保存巡禮資格'] = pg.evaluate("window.__demo.snap().pl[0].tour === true")
            C['沒有頁面錯誤'] = not errs
            b.close()
    finally:
        if srv: srv.terminate()
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    ok = all(C.values()); print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

if __name__ == '__main__': main()

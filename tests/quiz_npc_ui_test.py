#!/usr/bin/env python3
"""知識挑戰與 NPC 介面測試：
- 知識挑戰：真人玩家答對（獎金、答對數、金融卡）、答錯（連對歸零）、難度標籤
- NPC：開局後場上有 2 位 NPC 並顯示剩餘時間；碰到財氣哥現金 +10%（$300～$1,500）、碰到多頭哥持股最多的公司漲 8%
用法：python3 tests/quiz_npc_ui_test.py [--url 網址]（預設測 dist/index.html）"""
import argparse, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from victory_test import open_game, start_free_game

def modal(pg):
    return pg.evaluate("(() => { const m = document.getElementById('modal'); return m.hidden ? null : { hd: m.querySelector('.mhd')?.innerText || '', q: m.querySelector('.qq')?.innerText || '', lv: m.querySelector('.qlv')?.innerText || '', btns: [...m.querySelectorAll('.mbtns button')].map(b => b.innerText.trim()) }; })()")

def click_btn(pg, pred_js):
    return pg.evaluate(f"(() => {{ const b = [...document.querySelectorAll('#modal .mbtns button')].find(b => {pred_js}); if (b) b.click(); return !!b; }})()")

def answer_quiz(pg, right):
    """開一題知識挑戰並作答；回傳 (題目彈窗, 結果彈窗)"""
    pg.evaluate("window.__qDone = false; void window.__t.quiz(0, window.__t.chars[0].position.clone()).then(() => window.__qDone = true)")
    pg.wait_for_timeout(800); m = modal(pg)
    ans = pg.evaluate("q => window.__t.QUIZ.find(x => x.q === q)?.o[0]", m['q']) if m else None
    if right: click_btn(pg, f"b.innerText.trim().slice(2) === {ans!r}")
    else: click_btn(pg, f"b.innerText.trim().slice(2) !== {ans!r}")
    pg.wait_for_timeout(700); r = modal(pg)
    click_btn(pg, "b.innerText.includes('繼續')")
    pg.wait_for_function("window.__qDone === true", timeout=15000)
    return m, r, ans

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--url'); a = ap.parse_args(); srv = None
    if not a.url:
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8852'], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
        a.url = 'http://localhost:8852/index.html'
    C, errs = {}, []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = b.new_page(viewport={'width': 1100, 'height': 700}); pg.set_default_timeout(15000); pg.on('pageerror', lambda e: errs.append(str(e)))
            open_game(pg, a.url); start_free_game(pg, 0)   # 阿發（不會刪選項）
            pg.wait_for_function("window.__demo.state().waiting === true && window.__demo.state().cur === 0 && !window.__demo.state().modal", timeout=30000)

            # ---- 知識挑戰：答對 ----
            pg.evaluate("Object.assign(window.__t.PL[0], { quizfail: false, quizx2: false, streak: 0, qok: 0, cards: [] })")
            c0 = pg.evaluate("window.__t.PL[0].cash")
            m, r, ans = answer_quiz(pg, True)
            C['知識挑戰：題目在題庫裡、有 4 個選項'] = bool(m and ans and len(m['btns']) == 4)
            C['知識挑戰：顯示難度與主題標籤'] = bool(m and any(x in m['lv'] for x in ('初級', '中級', '高級')))
            C['答對：顯示「答對了！」'] = bool(r and r['hd'] == '答對了！')
            lvbonus = pg.evaluate("q => { const Q = window.__t.QUIZ.find(x => x.q === q); return { 1: 300, 2: 400, 3: 550 }[Q.lv]; }", m['q'])
            st = pg.evaluate("(() => { const p = window.__t.PL[0]; return { cash: p.cash, qok: p.qok, streak: p.streak, cards: p.cards.length }; })()")
            C['答對：獎金依難度入帳'] = st['cash'] - c0 == lvbonus
            C['答對：答對數 +1、連對 1、獲得 1 張金融卡'] = st['qok'] == 1 and st['streak'] == 1 and st['cards'] == 1

            # ---- 知識挑戰：答錯 ----
            c1 = st['cash']; m, r, ans = answer_quiz(pg, False)
            st2 = pg.evaluate("(() => { const p = window.__t.PL[0]; return { cash: p.cash, qok: p.qok, streak: p.streak }; })()")
            C['答錯：顯示「差一點」與正確答案'] = bool(r and r['hd'] == '差一點')
            C['答錯：沒有獎金、連對歸零'] = st2['cash'] == c1 and st2['streak'] == 0 and st2['qok'] == 1

            # ---- NPC ----
            pg.wait_for_timeout(1500)
            C['NPC：場上有 2 位並顯示剩餘時間'] = pg.evaluate("document.querySelectorAll('#npcbar .nb').length") == 2
            pg.evaluate("window.__t.PL[0].cash = 6000")
            pg.evaluate("window.__nDone = false; (() => { const n = window.__t.spawnNPC(); n.k = 'rich'; window.__n = n; void window.__t.npcMeet(0, n).then(() => window.__nDone = true); })()")
            pg.wait_for_timeout(900); m = modal(pg)
            C['財氣哥：跳出相遇視窗'] = bool(m and '財氣哥' in m['hd'])
            click_btn(pg, "true"); pg.wait_for_function("window.__nDone === true", timeout=15000)
            C['財氣哥：現金 +10%'] = pg.evaluate("window.__t.PL[0].cash") == 6600
            # 多頭哥：持股市值最大的公司 +8%
            pg.evaluate("window.__t.PL[0].hold = { 3: 20 }; window.__p0 = window.__t.COMP[3][2]")
            pg.evaluate("window.__nDone = false; (() => { const n = window.__n; n.k = 'bull'; void window.__t.npcMeet(0, n).then(() => window.__nDone = true); })()")
            pg.wait_for_timeout(900); click_btn(pg, "true"); pg.wait_for_function("window.__nDone === true", timeout=15000)
            C['多頭哥：持股最多的公司股價 +8%'] = pg.evaluate("Math.abs(window.__t.COMP[3][2] - Math.max(1, +(window.__p0 * 1.08).toFixed(1))) < 0.05")
            b.close()
    finally:
        if srv: srv.terminate()
    C['沒有 JavaScript 錯誤'] = not errs
    for k, v in C.items(): print(('✅ ' if v else '❌ ') + k)
    if errs: print('錯誤：', errs[:3])
    sys.exit(0 if all(C.values()) else 1)
main()

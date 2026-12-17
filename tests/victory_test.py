#!/usr/bin/env python3
"""
金融大玩家｜角色勝利動畫自動測試（獨立程式）

測試流程（每位角色各跑一局，走遊戲真正的結算路徑，不直接呼叫動畫函式）：
  1. 開新局 → 選「致富目標」、短局 → 角色選擇頁點選該角色
  2. 把該玩家的現金調到遠超目標 → 開啟自動 → 讓回合正常結束
  3. 遊戲自己的 checkWin() → gameOver() 觸發結算
  4. 監看並判定：
     A. 勝利橫幅 #vban 有出現
     B. 橫幅上的角色名稱與動畫名稱和該角色相符
     C. 動畫期間角色模型確實有在動（位置／旋轉／手臂／縮放的變化量）
     D. 動畫期間場景有新增特效物件（彩帶、金幣、K 棒…）
     E. 橫幅消失後才跳出結算視窗，且標題正確
     F. 整個過程沒有 JavaScript 錯誤
另外加測：電腦獲勝（播電腦角色的動畫）、關卡挑戰第 1 關破關。

用法：
  python3 tests/victory_test.py                   # 預設測建置結果 dist/index.html（會自動開本機伺服器）
  python3 victory_test.py --url https://...       # 測指定網址
  python3 victory_test.py --only 0,4              # 只測部分角色（ROSTER 索引）
輸出：victory_report.json、victory_report.md、vt_*.png（動畫中途截圖）
需要：pip install playwright && playwright install chromium
"""
import argparse, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROSTER = ['阿發', '老謝', '阿凱', '小莉', '嗶嗶', '金小姐', '包租公', 'Robo']
VNAME  = ['熱血勝利跳', '老神在在領股息', '多頭突破旋風', '幸運星光', '外星光束', '貴婦華麗轉圈', '包租公收租舞', 'Robo 機械舞']

# 注入頁面的監看程式：記錄橫幅、結算視窗的出現時間，並在動畫期間取樣角色姿態與場景物件數
MONITOR_JS = r"""
(() => {
  const R = window.__VT = { events: [], samples: [], sceneBase: 0, sceneMax: 0, errors: [], win: null };
  const t0 = performance.now(), now = () => Math.round(performance.now() - t0);
  window.addEventListener('error', e => R.errors.push(String(e.message)));
  const seen = new Set();
  new MutationObserver(() => {
    const vb = document.getElementById('vban');
    if (vb && !seen.has('vban+')) { seen.add('vban+'); R.events.push({ t: now(), k: 'vban+', text: vb.innerText });
      R.sceneBase = window.__t.scene.children.length; startSampler(); }
    // 動畫結束＝橫幅開始淡出（加上 out）或被移除
    if (seen.has('vban+') && !seen.has('vban-') && (!vb || vb.classList.contains('out'))) { seen.add('vban-'); R.events.push({ t: now(), k: 'vban-' }); }
    const hd = [...document.querySelectorAll('.mhd')].find(h => h.offsetParent && /獲勝|恭喜|過關！|挑戰失敗|你破產/.test(h.innerText));
    if (hd && !seen.has('result')) { seen.add('result'); R.events.push({ t: now(), k: 'result', text: hd.innerText,
      body: (hd.parentElement.innerText || '').slice(0, 200) }); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  function startSampler() {
    const T = window.__t, idx = () => { const txt = document.getElementById('vban')?.innerText || ''; return T.PL.findIndex(p => txt.includes(p.name + '・')); };
    const w = idx(); R.win = w; if (w < 0) return;
    const ch = T.chars[w], A = ch.userData.arms;
    const iv = setInterval(() => {
      if (!document.getElementById('vban')) { clearInterval(iv); return; }
      R.samples.push([ch.position.x, ch.position.y, ch.position.z, ch.rotation.x, ch.rotation.y, ch.rotation.z, ch.scale.y,
        A[0].rotation.x, A[0].rotation.z, A[1].rotation.x, A[1].rotation.z]);
      R.sceneMax = Math.max(R.sceneMax, T.scene.children.length);
    }, 80);
  }
})();
"""

def clk(pg, txt):
    return pg.evaluate("t=>{const b=[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.innerText.includes(t));if(b)b.click();return !!b}", txt)

def wait_btn(pg, txt, ms=8000):
    end = time.time() + ms / 1000
    while time.time() < end:
        if clk(pg, txt): return True
        pg.wait_for_timeout(150)
    return False

def wait_true(pg, expr, timeout=15000, step=200):
    """每 step 毫秒檢查一次 expr，成立就回傳 True；超過 timeout 仍不成立回傳 False。
    用來取代「固定等幾百毫秒再檢查」：遊戲動畫要等下一個畫格才算完成，
    CI 的軟體繪圖偶爾一格就超過半秒，固定等待會不夠。"""
    waited = 0
    while True:
        if pg.evaluate(expr): return True
        if waited >= timeout: return False
        pg.wait_for_timeout(step); waited += step

def open_game(pg, url):
    pg.goto(url, wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('!!(window.__t && window.__t.PL)', timeout=90000)
    pg.evaluate("for (const k of Object.keys(localStorage)) if (k.startsWith('fm_')) localStorage.removeItem(k)")
    pg.reload(wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('!!(window.__t && window.__t.PL)', timeout=90000)
    pg.wait_for_timeout(2500)

def start_free_game(pg, cid):
    assert wait_btn(pg, '新遊戲'), '找不到「新遊戲」'
    pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('[data-md=\"target\"]')?.click(); document.querySelector('[data-ln=\"0\"]')?.click()")
    assert wait_btn(pg, '開始遊戲'), '找不到「開始遊戲」'
    pg.wait_for_timeout(700)
    ok = pg.evaluate(f"(()=>{{const b=document.querySelector('[data-cs=\"{cid}\"]'); if(b) b.click(); return !!b}})()")
    assert ok, '角色選擇頁找不到角色按鈕'
    pg.wait_for_timeout(300)
    assert wait_btn(pg, '就決定'), '找不到「就決定是你了」'
    pg.wait_for_timeout(3500)
    wait_btn(pg, '我會玩', 4000); pg.wait_for_timeout(500)
    wait_btn(pg, '開始', 3000); pg.wait_for_timeout(500)

def force_win_and_play(pg, who):
    # 只改現金，其餘交給遊戲正常流程：自動進行 → 回合結束 → checkWin → gameOver
    pg.evaluate(f"window.__t.PL[{who}].cash += 999999")
    pg.evaluate("window.__forceSpd = 0.25")
    pg.add_script_tag(content=MONITOR_JS)
    pg.evaluate("void setTimeout(() => document.getElementById('auto').click(), 0)")   # 開啟「自動」，由電腦代打這一回合

def watch(pg, tag, timeout=90):
    shot, seen, end = False, None, time.time() + timeout
    while time.time() < end:
        st = pg.evaluate("({ ev: window.__VT.events.map(e=>e.k), n: window.__VT.samples.length })")
        if 'vban+' in st['ev'] and seen is None: seen = time.time()
        if not shot and seen and 'vban-' not in st['ev'] and (st['n'] >= 6 or time.time() - seen > 1.2):
            pg.screenshot(path=f'vt_{tag}.png', timeout=40000); shot = True
        if 'result' in st['ev']: break
        pg.wait_for_timeout(250)
    pg.wait_for_timeout(300)
    return pg.evaluate("window.__VT")

def judge(R, exp_name, exp_anim, errs, expect_title):
    ev = {e['k']: e for e in R['events']}
    S = R['samples']
    rng = [max(c) - min(c) for c in zip(*S)] if S else []
    motion = round(sum(rng), 3)
    checks = {
        'A 橫幅出現': 'vban+' in ev,
        'B 角色／動畫名稱相符': 'vban+' in ev and f'{exp_name}・{exp_anim}' in ev['vban+']['text'],
        'C 角色模型有動作': len(S) >= 4 and motion > 0.8,
        'D 有產生特效物件': R['sceneMax'] > R['sceneBase'],
        'E 橫幅結束後才出結算': 'result' in ev and 'vban-' in ev and ev['vban-']['t'] <= ev['result']['t'] and expect_title in ev['result']['text'],
        'F 無 JS 錯誤': not errs and not R['errors'],
    }
    info = {
        'banner': ev.get('vban+', {}).get('text', '').replace('\n', ' / '),
        'result_title': ev.get('result', {}).get('text', ''),
        'anim_ms': (ev['vban-']['t'] - ev['vban+']['t']) if 'vban-' in ev and 'vban+' in ev else None,
        'samples': len(S), 'motion': motion, 'fx_objects': R['sceneMax'] - R['sceneBase'],
        'errors': (errs + R['errors'])[:5],
    }
    return checks, info

def run_case(b, url, tag, setup, who, exp_cid, expect_title, vp):
    pg = b.new_page(viewport=vp); pg.set_default_timeout(15000); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    try:
        open_game(pg, url)
        setup(pg)
        force_win_and_play(pg, who)
        R = watch(pg, tag)
        exp_name = pg.evaluate(f"window.__t.PL[{who}].name")
        return judge(R, exp_name, VNAME[exp_cid], errs, expect_title)
    except Exception as e:
        return {'執行': False}, {'errors': [f'{type(e).__name__}: {e}'] + errs[:3]}
    finally:
        pg.close()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url'); ap.add_argument('--only'); ap.add_argument('--port', type=int, default=8800)
    ap.add_argument('--root', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')); ap.add_argument('--no-extra', action='store_true')
    a = ap.parse_args()
    srv = None
    if not a.url:
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(a.port)], cwd=a.root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1); a.url = f'http://localhost:{a.port}/index.html'
    cids = [int(x) for x in a.only.split(',')] if a.only else list(range(8))
    vp = {'width': 1100, 'height': 700}
    results = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            for cid in cids:
                print(f'▶ 角色 {cid} {ROSTER[cid]} …', flush=True)
                c, i = run_case(b, a.url, f'c{cid}', lambda pg, cid=cid: start_free_game(pg, cid), 0, cid, '恭喜你獲勝', vp)
                results.append({'case': f'玩家獲勝：{ROSTER[cid]}', 'checks': c, 'info': i}); print('  ', '✅' if all(c.values()) else '❌', i.get('banner', ''), flush=True)
            if not a.no_extra:
                print('▶ 電腦獲勝 …', flush=True)
                holder = {}
                def setup_ai(pg):
                    start_free_game(pg, 0); holder['cid'] = pg.evaluate('window.__t.PL[1].cid')
                pg_c, pg_i = run_case(b, a.url, 'ai', setup_ai, 1, 0, '獲勝', vp)
                # 電腦角色是隨機的，名稱比對要用它實際的 cid 重判
                if 'cid' in holder and pg_i.get('banner'):
                    pg_c['B 角色／動畫名稱相符'] = VNAME[holder['cid']] in pg_i['banner']
                results.append({'case': '電腦獲勝（播電腦角色動畫）', 'checks': pg_c, 'info': pg_i}); print('  ', '✅' if all(pg_c.values()) else '❌', pg_i.get('banner', ''), flush=True)

                print('▶ 關卡挑戰第 1 關 …', flush=True)
                def setup_camp(pg):
                    assert wait_btn(pg, '關卡挑戰'), '找不到「關卡挑戰」'
                    pg.wait_for_timeout(600); pg.evaluate("document.querySelector('[data-cp=\"0\"]').click()")
                    pg.wait_for_timeout(3500)
                    for _ in range(6):   # 關掉關卡說明等開場視窗，直到畫面上沒有彈窗
                        if not pg.evaluate("!document.getElementById('modal').hidden"): break
                        pg.evaluate("(document.querySelector('#modal .mbtns .pri') || document.querySelector('#modal .mbtns button'))?.click()"); pg.wait_for_timeout(800)
                cc, ci = run_case(b, a.url, 'camp', setup_camp, 0, 0, '第 1 關過關', vp)
                results.append({'case': '關卡挑戰第 1 關破關', 'checks': cc, 'info': ci}); print('  ', '✅' if all(cc.values()) else '❌', ci.get('banner', ''), flush=True)
            b.close()
    finally:
        if srv: srv.terminate()

    json.dump(results, open('victory_report.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    keys = list(results[0]['checks'].keys()) if results else []
    allk = sorted({k for r in results for k in r['checks']}, key=lambda k: (k not in keys, k))
    md = ['# 角色勝利動畫測試報告', '', f'- 測試網址：{a.url}', f'- 通過：{sum(all(r["checks"].values()) for r in results)} / {len(results)}', '',
          '| 測試案例 | ' + ' | '.join(allk) + ' | 動畫長度 | 特效物件 | 結算標題 |', '|' + '---|' * (len(allk) + 4)]
    for r in results:
        i = r['info']
        md.append(f"| {r['case']} | " + ' | '.join('✅' if r['checks'].get(k) else ('—' if k not in r['checks'] else '❌') for k in allk)
                  + f" | {i.get('anim_ms') or '—'} ms | {i.get('fx_objects', '—')} | {i.get('result_title', '—')} |")
    fails = [r for r in results if not all(r['checks'].values())]
    if fails:
        md += ['', '## 失敗細節', ''] + [f"- **{r['case']}**：{json.dumps(r['info'], ensure_ascii=False)}" for r in fails]
    open('victory_report.md', 'w', encoding='utf-8').write('\n'.join(md) + '\n')
    print('\n'.join(md))
    sys.exit(0 if not fails else 1)

if __name__ == '__main__':
    main()

# 效能機制測試：python3 tests/perf_test.py [資料夾] [埠號]
# 1) ?perf=1 會出現效能面板  2) 省電模式限 30 FPS  3) 自動模式在卡頓時會自動降級並記住  4) 切回自動會重新偵測
import asyncio, sys, subprocess, time, os
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8731
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(('✅ ' if c else '❌ ') + msg); ok = ok and c
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, is_mobile=True, has_touch=True, device_scale_factor=3)
        pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        url = f"http://localhost:{PORT}/index.html?perf=1"
        await pg.goto(url, wait_until='domcontentloaded', timeout=90000); await pg.wait_for_function("!!window.__t", timeout=90000)
        # 效能面板要等第一輪量測完才有內容；慢機器上超過 2.5 秒，所以改成等它出現（最多 30 秒）
        try: await pg.wait_for_function("(() => { const t = document.getElementById('perfBox')?.textContent || ''; return t.includes('FPS') && t.includes('Draw'); })()", timeout=30000)
        except Exception: pass
        box = await pg.evaluate("document.getElementById('perfBox')?.textContent || ''")
        check('FPS' in box and 'Draw' in box, f"效能面板出現：{box.splitlines()[0] if box else '（沒有）'}")
        st = await pg.evaluate("__t.perfState()")
        check(st['q'] == 'medium', f"手機自動畫質起始為中：{st}")
        pr = await pg.evaluate("__t.renderer.getPixelRatio()")
        check(pr <= 1.25, f"中畫質解析度倍率 ≤1.25：{pr}")
        # 把每幀故意拖慢到 ~20 FPS，看自動降級
        await pg.evaluate("""(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = f => raf(t => { const e = performance.now() + 45; while (performance.now() < e); f(t); }); })()""")
        await pg.wait_for_function("__t.perfState().drop >= 1", timeout=30000)
        st = await pg.evaluate("__t.perfState()")
        toast = await pg.evaluate("document.getElementById('toast').textContent")
        check(st['drop'] >= 1 and st['q'] in ('low', 'saver'), f"卡頓時自動降級：{st}，提示「{toast.strip()}」")
        # 重新整理後記住降過的等級
        await pg.reload(wait_until='domcontentloaded', timeout=90000); await pg.wait_for_function("!!window.__t", timeout=90000)
        st2 = await pg.evaluate("__t.perfState()")
        check(st2['drop'] >= 1 and st2['q'] == st['q'], f"重新開啟沿用降過的畫質：{st2}")
        # 省電模式：限 30 FPS、陰影關閉、金幣減少
        await pg.evaluate("(() => { const s = JSON.parse(localStorage.getItem('fm_set') || '{}'); s.gfx = 'saver'; localStorage.setItem('fm_set', JSON.stringify(s)); })()")
        await pg.reload(wait_until='domcontentloaded', timeout=90000); await pg.wait_for_function("!!window.__t", timeout=90000)
        n0 = await pg.evaluate("new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(n); }; requestAnimationFrame(f); })")
        await pg.wait_for_timeout(2200)
        st3 = await pg.evaluate("__t.perfState()")
        sh = await pg.evaluate("__t.sun.castShadow")
        check(st3['q'] == 'saver' and not sh and st3['fps'] <= 33, f"省電模式：等級 {st3['q']}、陰影 {sh}、量到 FPS {st3['fps']:.1f}（瀏覽器 rAF {n0/2:.0f}/秒）")
        nc = await pg.evaluate("(() => { const before = __t.coinsArr.length; __t.coins(__t.chars[0].position.clone(), true); return __t.coinsArr.length - before; })()")
        check(0 < nc < 9, f"省電模式一次噴 {nc} 枚金幣（高畫質 9 枚）")
        # 切回自動 → 重新偵測
        await pg.evaluate("__t.resetAutoGfx()")
        check((await pg.evaluate("__t.perfState()"))['drop'] == 0, "切回自動會清掉降級紀錄")
        check(not errs, f"沒有頁面錯誤 {errs[:2]}")
        await b.close()
asyncio.run(main()); srv.terminate()
print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

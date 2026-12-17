# 存檔保存題目袋測試：python3 tests/save_quiz_test.py [資料夾] [埠號]
# 抽幾題 → 存檔 → 重新整理 → 讀檔：各難度還沒抽到的題目要完全一樣，已抽過的題目不會再出現
import asyncio, sys, subprocess, time, os, json
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8751
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); ok = True
def check(c, msg):
    global ok
    print(('✅ ' if c else '❌ ') + msg); ok = ok and c
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        url = f"http://localhost:{PORT}/index.html"
        await pg.goto(url, wait_until='domcontentloaded', timeout=90000); await pg.wait_for_function("!!window.__t", timeout=90000)
        r = await pg.evaluate("""(() => { const asked = []; for (let k = 0; k < 25; k++) asked.push(__t.nextQuiz().q);
          const snap = __demo.snap(); return { asked, snap, bag: __t.quizBagSnap() }; })()""")
        snap, bag, asked = r['snap'], r['bag'], r['asked']
        n = sum(len(v) for v in bag.values())
        check(snap.get('v') == 5 and 'qb' in snap and 'quizBag' not in snap, f"存檔版本 5，含題目袋（{n} 題未抽）")
        check(not (set(asked) & {q for v in bag.values() for q in v}), "已抽過的 25 題都不在題目袋裡")
        await pg.reload(wait_until='domcontentloaded', timeout=90000); await pg.wait_for_function("!!window.__t", timeout=90000)
        fresh = await pg.evaluate("Object.values(__t.QB).reduce((s, v) => s + v.length, 0)")
        bag2 = await pg.evaluate(f"(() => {{ __t.applySave({json.dumps(snap, ensure_ascii=False)}); return __t.quizBagSnap(); }})()")
        check(bag2 == bag, f"讀檔後題目袋與存檔時完全相同（重新整理後原本 {fresh} 題 → 讀檔後 {sum(len(v) for v in bag2.values())} 題）")
        nxt = await pg.evaluate(f"(() => {{ const out = []; for (let k = 0; k < {min(n, 30)}; k++) out.push(__t.nextQuiz().q); return out; }})()")
        check(not (set(nxt) & set(asked)), f"讀檔後再抽 {len(nxt)} 題，沒有和存檔前抽過的重複")
        # 題庫被改過：存檔裡有一題已不存在、一題難度不符、一題重複 → 都要略過
        bad = json.loads(json.dumps(snap)); lv1 = bad['qb']['1']
        bad['qb']['1'] = ['這題已經被刪掉了'] + lv1 + lv1[:1] + (bad['qb']['3'][:1])
        bag3 = await pg.evaluate(f"(() => {{ __t.applySave({json.dumps(bad, ensure_ascii=False)}); return __t.quizBagSnap(); }})()")
        check(bag3['1'] == lv1, f"不存在、難度不符、重複的題目都被略過（初級 {len(bag3['1'])} 題）")
        # 舊存檔（v3，沒有 qb）→ 清空，下次抽題重新洗牌
        old = json.loads(json.dumps(snap)); old['v'] = 3; del old['qb']; old['quizBag'] = [1, 2, 3]
        r4 = await pg.evaluate(f"(() => {{ __t.applySave({json.dumps(old, ensure_ascii=False)}); const e = Object.values(__t.QB).every(v => !v.length); return {{ e, q: __t.nextQuiz().q }}; }})()")
        check(r4['e'] and r4['q'], "v3 舊存檔可以讀，題目袋重新洗牌後照常出題")
        check(not errs, f"沒有頁面錯誤 {errs[:2]}")
        await b.close()
asyncio.run(main()); srv.terminate()
print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

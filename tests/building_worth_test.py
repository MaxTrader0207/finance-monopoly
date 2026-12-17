# 建築算進淨值測試：python3 tests/building_worth_test.py [資料夾] [埠號]
import asyncio, sys, subprocess, time, os
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8741
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); ok = True
def check(c, msg):
    global ok
    print(('✅ ' if c else '❌ ') + msg); ok = ok and c
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 1280, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(f"http://localhost:{PORT}/index.html", wait_until='domcontentloaded', timeout=90000); await pg.wait_for_function("!!window.__t", timeout=90000)
        r = await pg.evaluate("""(() => { const T = __t, id = T.BTYPE.findIndex(t => t === 0), p = T.PL[0];
          // 找一家原本是商店的公司，讓玩家 0 持股 20 股成為董事長
          T.PL.forEach(q => delete q.hold[id]); p.hold[id] = 20; T.updateChair(id, true);
          const chair = T.chairOf[id], b0 = T.buildVal(0), c1 = T.buildCost(id, 3);
          const w1 = T.worth(0); p.cash -= c1; T.BTYPE[id] = 3;   // 蓋摩天大樓
          const w2 = T.worth(0), b2 = T.buildVal(0) - b0;
          const px = T.COMP[id][2]; T.COMP[id][2] = px * 1.1; const b3 = T.buildVal(0) - b0; T.COMP[id][2] = px;
          // 董事長換人：建築價值跟著換
          const b1before = T.buildVal(1); T.PL[1].hold[id] = 30; T.updateChair(id, true);
          const b4 = T.buildVal(0) - b0 + b2, lost = b0 + b2 - T.buildVal(0), b5 = T.buildVal(1) - b1before;
          return { id, chair, c1, w1, w2, b2, b3, lost, b5, mul: T.BT[3].mul, px }; })()""")
        check(r['chair'] == 0, f"玩家成為公司 {r['id']} 的董事長")
        check(abs(r['w2'] - r['w1']) <= 1, f"蓋摩天大樓前後淨值不變：{r['w1']:.0f} → {r['w2']:.0f}（造價 ${r['c1']}，建築價值 +${r['b2']}）")
        check(abs(r['b2'] - round(r['px'] * r['mul'])) <= 1, f"建築價值＝股價×{r['mul']}：{r['b2']}")
        check(r['b3'] > r['b2'], f"股價上漲建築價值跟著漲：{r['b2']} → {r['b3']}")
        check(abs(r['lost'] - r['b2']) <= 1 and abs(r['b5'] - r['b2']) <= 1, f"換董事長後建築價值轉給新董事長：舊董事長 -{r['lost']} / 新董事長 +{r['b5']}")
        w = await pg.evaluate("__t.PL.map((_, i) => __t.worth(i))")
        await pg.evaluate("void __t.openPlayer(1)"); await pg.wait_for_timeout(500)
        txt = await pg.evaluate("document.querySelector('#modal .mbd')?.innerText || ''")
        check('建築價值' in txt, "玩家資產面板有「建築價值」欄位")
        check(not errs, f"沒有頁面錯誤 {errs[:2]}")
        await b.close()
asyncio.run(main()); srv.terminate()
print('全部通過' if ok else '有失敗'); sys.exit(0 if ok else 1)

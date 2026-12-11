# 平衡模擬：python3 tests/simrun.py 局數 輸出.jsonl 埠號 [easy|normal|hard] [資料夾] [檔名]
# 分析：python3 tests/analyze.py 輸出.jsonl
import asyncio, json, random, sys, subprocess, time
from playwright.async_api import async_playwright
N = int(sys.argv[1]); OUT = sys.argv[2]; PORT = int(sys.argv[3]); PAR = 4
AI = sys.argv[4] if len(sys.argv) > 4 else 'normal'
# 第 5、6 個參數：要測的資料夾與檔名（預設測建置結果 dist/index.html）
import os
ROOT = sys.argv[5] if len(sys.argv) > 5 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
FILE = sys.argv[6] if len(sys.argv) > 6 else 'index.html'
NOBIAS = 'true' if os.environ.get('NOBIAS') == '1' else 'false'   # NOBIAS=1：關掉電腦偏好攻擊 1 號位的加權
P0AI = os.environ.get('P0AI', '')   # P0AI=normal：1 號位（代替真人）用這個難度，對手用上面的 AI 難度
srv = subprocess.Popen([sys.executable,"-m","http.server",str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
done = 0
async def worker(b, q, f):
    global done
    pg = await b.new_page(viewport={"width":640,"height":400}); pg.set_default_timeout(240000)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    while not q.empty():
        n = await q.get(); cast = random.sample(range(8), 4)
        try:
            await pg.goto(f"http://localhost:{PORT}/{FILE}?sim=1", wait_until="domcontentloaded")
            await pg.wait_for_function("!!window.__simRun", timeout=60000)
            r = await pg.evaluate(f"__simRun({cast}, {{mode:'wealth', len:1, ai:'{AI}', noBias:{NOBIAS}, p0ai:'{P0AI}' || undefined}})")
            r['errs'] = errs[:3]; errs.clear()
            f.write(json.dumps(r, ensure_ascii=False) + "\n"); f.flush(); done += 1
            if done % 10 == 0: print('done', done, flush=True)
        except Exception as e:
            print('ERR', n, str(e)[:200], flush=True)
async def main():
    q = asyncio.Queue()
    for n in range(N): q.put_nowait(n)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        with open(OUT, "a") as f:
            await asyncio.gather(*[worker(b, q, f) for _ in range(PAR)])
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
print('ALL DONE', flush=True)

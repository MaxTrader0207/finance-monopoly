# 關卡過關率模擬：python3 tests/campsim.py 每關局數 輸出.jsonl 埠號 [1號位難度] [關卡，如 1-20 或 11,15] [資料夾]
# 1 號位（代替真人）由電腦操作，預設用「普通」難度；對手用各關設定的難度。自選角色的關卡隨機選角色。
# 分析：python3 tests/campsim.py --report 輸出.jsonl
import asyncio, json, random, sys, subprocess, time, os
if sys.argv[1] == '--report':
    from collections import defaultdict
    LV = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src/data/campaign.json')))
    R = defaultdict(list)
    for l in open(sys.argv[2]): r = json.loads(l); R[r['level']].append(r)
    print('關卡  名稱            天數 難度    局數  過關率   破產   平均過關日  達成度（平均 值/目標）')
    for k in sorted(R):
        rs = R[k]; L = LV[k - 1]; n = len(rs); w = sum(r['win'] for r in rs)
        days = [r['day'] for r in rs if r['win'] and not L.get('end')]
        prog = sum(min(r['val'] / r['target'], 2) for r in rs) / n
        se = (w / n * (1 - w / n) / n) ** .5
        print(f"{k:>3}  {L['name']:<10}  {L['days']:>4} {L['ai']:<6} {n:>5}  {w / n:6.0%} ±{se:3.0%}  {sum(r['out'] for r in rs) / n:5.0%}  {(sum(days) / len(days)) if days else float('nan'):8.1f}   {prog:6.2f}")
    sys.exit()
N = int(sys.argv[1]); OUT = sys.argv[2]; PORT = int(sys.argv[3]); PAR = 4
P0 = sys.argv[4] if len(sys.argv) > 4 else 'normal'
def parse(s):
    out = []
    for part in s.split(','):
        a, _, b = part.partition('-'); out += list(range(int(a), int(b or a) + 1))
    return out
LEVELS = parse(sys.argv[5]) if len(sys.argv) > 5 else list(range(1, 21))
ROOT = sys.argv[6] if len(sys.argv) > 6 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
from playwright.async_api import async_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1); done = 0
async def worker(b, q, f):
    global done
    pg = await b.new_page(viewport={"width": 640, "height": 400}); pg.set_default_timeout(300000)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    while not q.empty():
        lv = await q.get()
        try:
            await pg.goto(f"http://localhost:{PORT}/index.html?sim=1", wait_until="domcontentloaded")
            await pg.wait_for_function("!!window.__simCamp", timeout=60000)
            r = await pg.evaluate(f"__simCamp({lv - 1}, {random.randrange(8)}, '{P0}')")
            r['errs'] = errs[:3]; errs.clear()
            f.write(json.dumps(r, ensure_ascii=False) + "\n"); f.flush(); done += 1
            if done % 20 == 0: print('done', done, flush=True)
        except Exception as e:
            print('ERR', lv, str(e)[:200], flush=True)
async def main():
    q = asyncio.Queue(); jobs = [lv for lv in LEVELS for _ in range(N)]; random.shuffle(jobs)
    for j in jobs: q.put_nowait(j)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        with open(OUT, "a") as f: await asyncio.gather(*[worker(b, q, f) for _ in range(PAR)])
        await b.close()
try: asyncio.run(main())
finally: srv.terminate()
print('ALL DONE', flush=True)

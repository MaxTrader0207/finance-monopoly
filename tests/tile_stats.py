# 每格被踩次數統計：python3 tests/tile_stats.py sim.jsonl [layout.ts 路徑]
# 需要用 simrun.py 跑出的結果（模擬時會記錄 land／tollBy／fork）
import json, sys, re, os, statistics as S
from collections import defaultdict
rows = [json.loads(l) for l in open(sys.argv[1])]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
lay = open(sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'src/board/layout.ts')).read()
grab = lambda name: eval('[' + re.search(name + r": string\[\] = \[(.*?)\];", lay, re.S).group(1) + ']')
RING, SHORT = grab('RING'), grab('SHORT')
W, H = (int(re.search(k + r' = (\d+)', lay).group(1)) for k in ('W', 'H'))
FORK = (W - 1) // 2; JOIN = W + H - 2 + (W - 1 - FORK)
comp = json.load(open(os.path.join(root, 'src/data/companies.json')))
IND = {'semi': '半導體', 'fin': '金融', 'energy': '能源', 'net': '網路'}
TN = {'start': '起點', 'news': '新聞', 'fate': '命運', 'tax': '稅務局', 'fsc': '銀管會', 'park': '休市', 'quiz': '知識', 'fq': '財經快問', 'mg': '小遊戲', 'card': '金融卡', 'spcard': '特殊卡', 'police': '警察局', 'hospital': '醫院', 'jail': '監獄'}
tiles = RING + SHORT
land = defaultdict(int); toll = defaultdict(float); fork = defaultdict(int)
for r in rows:
    st = r['stats']
    for k, v in (st.get('land') or {}).items(): land[int(k)] += v
    for k, v in (st.get('tollBy') or {}).items(): toll[int(k)] += v
    for k, v in (st.get('fork') or {}).items(): fork[k] += v
G = len(rows); tot = sum(land.values())
name = lambda t: f"{comp[int(t[1:])]['name']}({IND[comp[int(t[1:])]['industry']]})" if re.match(r'c\d', t) else TN[t]
print(f'局數 {G}，總落點 {tot}，每局平均 {tot / G:.0f} 次；分岔選擇 {dict(fork)}')
avg = tot / len(tiles)
print(f'\n每格平均每局被踩 {avg / G:.2f} 次')
print('\n格  名稱                每局次數  相對平均')
for i, t in enumerate(tiles):
    where = f'{i:>2}' if i < len(RING) else f'橋{i - len(RING) + 1}'
    print(f"{where:>3} {name(t):<16} {land[i] / G:6.2f}  {land[i] / avg * 100:5.0f}%")
print('\n產業   公司數  每家每局被踩  每家每局服務費')
for k, n in IND.items():
    ids = [i for i, t in enumerate(tiles) if re.match(r'c\d', t) and comp[int(t[1:])]['industry'] == k]
    cids = [int(tiles[i][1:]) for i in ids]
    print(f"{n:<4} {len(ids):>6} {S.mean(land[i] for i in ids) / G:12.2f} {S.mean(toll[c] for c in cids) / G:14,.0f}")
seg = {f'外環 0–{FORK}（分岔前）': range(0, FORK + 1), f'外環 {FORK + 1}–{JOIN - 1}（會被捷徑跳過）': range(FORK + 1, JOIN), f'外環 {JOIN}–{len(RING) - 1}（接回後）': range(JOIN, len(RING)), '木橋捷徑': range(len(RING), len(tiles))}
print('\n區段                       格數  每格每局被踩')
for k, rg in seg.items(): print(f"{k:<24} {len(rg):>4} {S.mean(land[i] for i in rg) / G:10.2f}")

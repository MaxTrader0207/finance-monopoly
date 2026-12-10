import json, sys, statistics as S
from collections import defaultdict
NAMES = ['阿發','老謝','阿凱','小莉','嗶嗶','金小姐','包租公','Robo']
rows = [json.loads(l) for l in open(sys.argv[1])]
print('games', len(rows), 'errors', sum(1 for r in rows if r.get('errs')))
if any(r.get('errs') for r in rows): print([r['errs'] for r in rows if r.get('errs')][:3])
app = defaultdict(int); win = defaultdict(int); wsum = defaultdict(list); rank = defaultdict(list); busts = defaultdict(int)
seatwin = defaultdict(int)
for r in rows:
    order = sorted(range(4), key=lambda i: -r['worth'][i])
    for seat, cid in enumerate(r['cast']):
        app[cid] += 1; wsum[cid].append(r['worth'][seat]); rank[cid].append(order.index(seat) + 1)
        if r['out'][seat]: busts[cid] += 1
    if r['winner'] is not None: win[r['cast'][r['winner']]] += 1; seatwin[r['winner']] += 1
print('\n角色      出場  勝率   平均淨值  平均名次  破產率')
for c in range(8):
    if app[c]: print(f"{NAMES[c]:<6} {app[c]:>5} {win[c]/app[c]*100:5.1f}% {S.mean(wsum[c]):>9,.0f} {S.mean(rank[c]):7.2f} {busts[c]/app[c]*100:6.1f}%")
print('座位勝場', dict(seatwin))
kinds = defaultdict(int)
for r in rows: kinds[r['kind']] += 1
print('結束方式', dict(kinds), '有人破產的局', sum(1 for r in rows if any(r['out'])), '/', len(rows))
# 經濟
dayw = defaultdict(list); dayc = defaultdict(list); chairs = defaultdict(list); idx = defaultdict(list)
for r in rows:
    for d in r['stats']['days']:
        ws = [w for w in d['w'] if w is not None]; dayw[d['day']].extend(ws); dayc[d['day']].extend(d['cash']); chairs[d['day']].append(d['chairs']); idx[d['day']].append(d['idx'])
print('\n天  平均淨值  平均現金  董事長家數  大盤')
for dd in sorted(dayw):
    if dd % 4 == 1 or dd == max(dayw): print(f"{dd-1:>2} {S.mean(dayw[dd]):>9,.0f} {S.mean(dayc[dd]):>9,.0f} {S.mean(chairs[dd]):8.1f} {S.mean(idx[dd]):>9,.0f}")
print('平均每局服務費總額', f"{S.mean(r['stats']['toll'] for r in rows):,.0f}")
# 卡片
cs = defaultdict(lambda: [0,0,0])
for r in rows:
    for k, v in r['stats']['cards'].items(): cs[k][0] += v['n']; cs[k][1] += v['dSelf']; cs[k][2] += v['dTgt']
print('\n卡片          次數  對自己平均  對目標平均')
for k, (n, a, t) in sorted(cs.items(), key=lambda x: -x[1][0]): print(f"{k:<11} {n:>6} {a/n:>10,.0f} {t/n:>10,.0f}")
ns = defaultdict(lambda: [0,0])
for r in rows:
    for k, v in r['stats']['npc'].items(): ns[k][0] += v['n']; ns[k][1] += v['d']
print('\nNPC 次數 平均影響', {k: (v[0], round(v[1]/v[0])) for k, v in ns.items()})
print('平均每局回合', S.mean(r['turns'] for r in rows))
bw = defaultdict(int); bd = []
for r in rows:
    for b in r['stats'].get('busts', []): bw[b['why'][:14]] += 1; bd.append(b['day'])
print('\n破產原因', dict(bw), '平均破產日', round(S.mean(bd),1) if bd else '-')
print('每局破產人數分布', {k: sum(1 for r in rows if sum(r['out']) == k) for k in range(4)})

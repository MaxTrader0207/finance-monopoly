# 座位差距分析：python3 tests/seat_stats.py sim.jsonl [更多檔案…]
# 需要模擬時記錄的 stats.seat（服務費收付、認購、被攻擊、董事長數）
import json, sys, statistics as S
rows = [json.loads(l) for f in sys.argv[1:] for l in open(f)]
rows = [r for r in rows if r['stats'].get('seat')]
n = len(rows); print(f'局數 {n}')
def show(name, get, fmt='{:+7.0f}', rel=True):
    vals = []
    for s in range(4):
        v = [get(r, s) - (S.mean(get(r, k) for k in range(4)) if rel else 0) for r in rows]
        vals.append(fmt.format(S.mean(v)) + f' ±{S.stdev(v) / len(v) ** .5:4.0f}' if len(v) > 1 else '')
    print(f'{name:<22}' + '  '.join(vals))
print(f"{'':<22}" + '  '.join(f'{"座位 " + str(s + 1):>13}' for s in range(4)))
show('最終淨值（相對）', lambda r, s: r['worth'][s])
show('第 3 天淨值（相對）', lambda r, s: r['stats']['seat']['w3'][s])
show('第 10 天淨值（相對）', lambda r, s: r['stats']['seat']['w10'][s])
show('付出服務費', lambda r, s: r['stats']['seat']['tollPaid'][s], rel=False)
show('收到服務費（含分紅）', lambda r, s: r['stats']['seat']['tollGot'][s], rel=False)
show('服務費淨收', lambda r, s: r['stats']['seat']['tollGot'][s] - r['stats']['seat']['tollPaid'][s], rel=False)
show('公司格認購次數', lambda r, s: r['stats']['seat']['buyN'][s], '{:7.2f}', rel=False)
show('公司格認購金額', lambda r, s: r['stats']['seat']['buyV'][s], rel=False)
show('被攻擊次數', lambda r, s: r['stats']['seat']['atkIn'][s], '{:7.2f}', rel=False)
show('被攻擊損失', lambda r, s: r['stats']['seat']['atkLoss'][s], rel=False)
show('出手攻擊次數', lambda r, s: r['stats']['seat']['atkOut'][s], '{:7.2f}', rel=False)
show('第 3 天董事長數', lambda r, s: r['stats']['seat']['chairs3'][s], '{:7.2f}', rel=False)
show('第 10 天董事長數', lambda r, s: r['stats']['seat']['chairs10'][s], '{:7.2f}', rel=False)
show('最終董事長數', lambda r, s: r['stats']['seat']['chairsEnd'][s], '{:7.2f}', rel=False)
w = [0] * 4
for r in rows:
    if r['winner'] is not None: w[r['winner']] += 1
print('勝場', w)

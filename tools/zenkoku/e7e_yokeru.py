# 七の五：端でない城のそばを通る陸の道を、その城を避けて引き直す。ほかの道は、今の線のまま残す。
#   OKIBA=<置き場> python3 e7e_yokeru.py
#   置き場＝michi.json（七の三まで済んだ線）・michi_moto.json・gun.json・標高や川の升目（z2.f32・mizu2k.u8・kawa2c.f32）・hiro。出来た線は、置き場の michi.json に上書きする
#   道を探すとき、もう引いた道に寄り添わせている（hiro.c）ので、離れた二つの城を結ぶ道が、途中のよその城を通り抜けて見えることがあった。
#   決まりの上では通らない城なので、地図の上でも、その城から離して引く（城から四キロの内に入る道を、七キロまで離して引き直す）
import json, math, os, subprocess, time
import numpy as np
D = os.environ['OKIBA']; 半, 境, W, H, t0 = 7, 4, 7400, 7800, time.time()
前 = json.load(open(f'{D}/michi.json')); 城 = {}; 名 = {c['id']: c['名'] for c in json.load(open(f'{D}/gun.json'))['城']}
for r in json.load(open(f'{D}/michi_moto.json')):
    for k, x, y in ((r['a'], r['x0'], r['y0']), (r['b'], r['x1'], r['y1'])): 城[k] = {'id': k, 'x': x, 'y': y, 'lon': 124.2 + x / 3700 * 22, 'lat': 45.8 - y / 3900 * 21.8}
def 距(a, b): k = math.cos(math.radians((a['lat'] + b['lat']) / 2)) * 111.32; return math.hypot((a['lon'] - b['lon']) * k, (a['lat'] - b['lat']) * 110.95)
def 隔(P, c):      # 線から城までのキロと、線の長さ
    k = math.cos(math.radians(c['lat'])) * 111.32; X = (124.2 + P[:, 0] / 3700 * 22 - c['lon']) * k; Y = (45.8 - P[:, 1] / 3900 * 21.8 - c['lat']) * 110.95
    ax, ay, dx, dy = X[:-1], Y[:-1], np.diff(X), np.diff(Y); l2 = dx * dx + dy * dy; t = np.clip(-(ax * dx + ay * dy) / np.where(l2 > 0, l2, 1), 0, 1); return float(np.hypot(ax + t * dx, ay + t * dy).min()), float(np.sqrt(l2).sum())
def 触れる(r):
    a, b = 城[r[1]], 城[r[2]]; P = np.array(r[3:], float).reshape(-1, 2); 出 = []
    for c in 城.values():
        if c['id'] in (r[1], r[2]): continue
        d, _ = 隔(P, c)
        if d < 境 and d < .6 * min(距(c, a), 距(c, b)): 出.append((名[c['id']], d))
    return 出
def 升に(P):
    出 = set()
    for a, b in zip(P[:-1] * 2, P[1:] * 2):
        n = max(1, int(max(abs(b - a)) * 1.5) + 1)
        for t in np.linspace(0, 1, n + 1): q = a + (b - a) * t; 出.add((int(q[0]), int(q[1])))
    return 出
def 支度(直す):      # 残す道の升・引き直す道の両端・避ける城を、hiro に渡す形で書く
    直集, 残 = set(直す), set()
    for i, r in enumerate(前):
        if i not in 直集 and r[0] != 3: 残 |= 升に(np.array(r[3:], float).reshape(-1, 2))
    open(f'{D}/nokosu_y.txt', 'w').write('\n'.join(f'{x} {y}' for x, y in 残) + '\n'); 直す.sort(key=lambda i: (前[i][0], 距(城[前[i][1]], 城[前[i][2]])))
    q = lambda c: (int(c['x'] * 2), int(c['y'] * 2)); np.array([[*q(城[前[i][1]]), *q(城[前[i][2]]), 前[i][0]] for i in 直す], np.int32).tofile(f'{D}/michi_y.i32')
    with open(f'{D}/yokeru.txt', 'w') as o:
        for k, i in enumerate(直す):
            a, b = 城[前[i][1]], 城[前[i][2]]
            for c in 城.values():
                r = min(半, .6 * min(距(c, a), 距(c, b)))
                if c['id'] not in (a['id'], b['id']) and r > .8: o.write(f"{k} {c['x'] * 2:.0f} {c['y'] * 2:.0f} {r:.2f}\n")
道筋 = lambda *余: subprocess.run([f'{D}/hiro', 'michi', str(W), str(H), f'{D}/z2.f32', f'{D}/mizu2k.u8', f'{D}/kawa2c.f32', f'{D}/michi_y.i32', f'{D}/michi_y.txt', f'{D}/nokosu_y.txt', f'{D}/yokeru.txt', *余], check=True)
def 均す(P, k):
    m = len(P); k = min(k, (m - 1) // 2)
    if k < 1: return P
    外 = np.r_[2 * P[0] - P[k:0:-1], P, 2 * P[-1] - P[-2:-k - 2:-1]]; V = np.stack([np.convolve(外[:, c], np.ones(2 * k + 1) / (2 * k + 1), 'valid') for c in (0, 1)], 1); V[0], V[-1] = P[0], P[-1]; return V
def 間引く(P, 許):
    残 = np.zeros(len(P), bool); 残[0] = 残[-1] = True; 山 = [(0, len(P) - 1)]
    while 山:
        a, b = 山.pop()
        if b - a < 2: continue
        d = P[b] - P[a]; r = P[a + 1:b] - P[a]; l = np.hypot(*d); h = np.abs(r[:, 0] * d[1] - r[:, 1] * d[0]) / l if l > 1e-6 else np.hypot(r[:, 0], r[:, 1]); i = int(h.argmax())
        if h[i] > 許: i += a + 1; 残[i] = True; 山 += [(a, i), (i, b)]
    return P[残]
def 読む(直す):      # hiro の書いた道筋を、均して間引いた線に直す
    for 行 in open(f'{D}/michi_y.txt'):
        v = list(map(int, 行.split())); i = 直す[v[0]]; r = 前[i]; a, b = 城[r[1]], 城[r[2]]; P = np.array(v[1:], float).reshape(-1, 2)[::-1] / 2 + .25
        if len(P) < 2: print('引けない', 名[a['id']], 名[b['id']]); continue
        P = np.r_[[[a['x'], a['y']]], P[1:-1], [[b['x'], b['y']]]]; yield i, r[:3] + np.round(間引く(均す(均す(P, 3), 2), .16), 1).ravel().tolist()
if __name__ == '__main__':
    直す = [i for i, r in enumerate(前) if r[0] != 3 and 触れる(r)]; print('よその城のそばを通る陸の道', len(直す), flush=True)
    支度(直す); 道筋(); 後 = [list(r) for r in 前]; まだ = 0
    for i, 新 in 読む(直す):
        r = 前[i]; a, b = 城[r[1]], 城[r[2]]; 後[i] = 新; 触 = 触れる(新); まだ += bool(触)
        print('×' if 触 else '○', f"{名[a['id']]}―{名[b['id']]} {隔(np.array(r[3:], float).reshape(-1, 2), a)[1]:.0f}→{隔(np.array(新[3:], float).reshape(-1, 2), a)[1]:.0f}km", '・'.join(f'{n}{d:.1f}' for n, d in 触れる(r)), '⇒ ' + '・'.join(f'{n}{d:.1f}' for n, d in 触) if 触 else '')
    json.dump(後, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('引き直した', len(直す), 'まだそばを通る', まだ, round(time.time() - t0), '秒')

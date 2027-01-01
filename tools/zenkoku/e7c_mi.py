import json, os
import numpy as np
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); W, H = 7400, 7800
水 = np.fromfile(f'{D}/mizu2k.u8', np.uint8).reshape(H, W) > 0
def 割(P):
    L = 0; 陸 = 0
    for a, b in zip(P[:-1], P[1:]):
        d = np.hypot(*(b - a)); n = max(2, int(d * 4)); p = a + (b - a) * np.linspace(0, 1, n)[:, None]; i = np.clip((p * 2).astype(int), 0, [W - 1, H - 1]); L += d; 陸 += d * (1 - 水[i[:, 1], i[:, 0]].mean())
    return L, 陸
def 間引く(P, 許):
    残 = np.zeros(len(P), bool); 残[0] = 残[-1] = True; 山 = [(0, len(P) - 1)]
    while 山:
        a, b = 山.pop()
        if b - a < 2: continue
        d = P[b] - P[a]; r = P[a + 1:b] - P[a]; l = np.hypot(*d); h = np.abs(r[:, 0] * d[1] - r[:, 1] * d[0]) / l if l > 1e-6 else np.hypot(r[:, 0], r[:, 1]); i = int(h.argmax())
        if h[i] > 許: i += a + 1; 残[i] = True; 山 += [(a, i), (i, b)]
    return P[残]
新, 前 = json.load(open(f'{D}/michi.json')), json.load(open(f'{D}/michi_mae.json')); 行 = []; 点 = 0
for r, q in zip(新, 前):
    if r[0] != 3: continue
    P = 間引く(np.array(r[3:], float).reshape(-1, 2), .15); r[3:] = np.round(P, 1).ravel().tolist(); 点 += len(P); Q = np.array(q[3:], float).reshape(-1, 2); a, b = 割(P), 割(Q); 行.append((a[1], b[1], a[0], b[0], r[1], r[2]))
行.sort(reverse=True); print('点', 点)
for v in 行[:10]: print('%s→%s　陸の長さ 新%.1f 前%.1f　全長 新%.0f 前%.0f' % (v[4], v[5], v[0], v[1], v[2], v[3]))
json.dump(新, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False)

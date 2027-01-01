# 七の二：海路だけを、見通しの利く所どうしを結び直して、ゆるい曲がりにする（見せるためだけのもの）
import json, os, sys
import numpy as np
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); W, H = 7400, 7800
水 = np.fromfile(f'{D}/mizu2k.u8', np.uint8).reshape(H, W) > 0; 道 = json.load(open(f'{D}/michi_mae.json'))
def 海か(a, b, 余):
    d = np.hypot(*(b - a)); n = max(2, int(d * 4)); p = a + (b - a) * np.linspace(0, 1, n)[:, None]; i = np.clip((p * 2).astype(int), 0, [W - 1, H - 1]); return 水[i[:, 1], i[:, 0]][余:len(p) - 余 or None].mean() if n > 2 * 余 + 2 else 1.0
def 丸める(P, 回=3):
    for _ in range(回):
        Q = [P[0]]
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]
            if i: Q.append(a + (b - a) * .25)
            if i < len(P) - 2: Q.append(a + (b - a) * .75)
        Q.append(P[-1]); P = np.array(Q)
    return P
数 = 0; 前点 = 後点 = 0; 陸 = []
for r in 道:
    if r[0] != 3: continue
    P = np.array(r[3:], float).reshape(-1, 2); 前点 += len(P); 数 += 1
    # 細かく割り直してから、遠くまで見通せる点へ飛ぶ
    細 = [P[0]]
    for a, b in zip(P[:-1], P[1:]): k = max(1, int(np.hypot(*(b - a)) / 3)); 細 += [a + (b - a) * (t + 1) / k for t in range(k)]
    細 = np.array(細); i = 0; Q = [細[0]]; 累 = np.r_[0, np.cumsum([(1 - 海か(a, b, 0)) * np.hypot(*(b - a)) for a, b in zip(細[:-1], 細[1:])])]
    while i < len(細) - 1:
        良 = i + 1
        for j in range(len(細) - 1, i + 1, -1):
            l = np.hypot(*(細[j] - 細[i]))
            if (1 - 海か(細[i], 細[j], 0)) * l <= 累[j] - 累[i] + .6: 良 = j; break
        Q.append(細[良]); i = 良
    Q = 丸める(np.array(Q)) if len(Q) > 2 else np.array(Q); 陸.append(1 - np.mean([海か(a, b, 0) for a, b in zip(Q[:-1], Q[1:])])); 後点 += len(Q); r[3:] = np.round(Q, 1).ravel().tolist()
json.dump(道, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('海路', 数, '本　点', 前点, '→', 後点, '　陸にかかる割 最大', round(max(陸), 3), '中央', round(float(np.median(陸)), 3))

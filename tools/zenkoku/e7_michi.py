# 七：街道・山道・難所・海路を、坂と川と海を避ける道筋にする（見せるためだけのもの。動きの決まりには使わない）
import json, os, subprocess, time
import numpy as np
from scipy import ndimage as nd
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); t = time.time(); W, H = 7400, 7800
J = json.load(open(f'{D}/michi_moto.json')); 種番 = {'街道': 0, '山道': 1, '難所': 2, '海路': 3}; A = np.fromfile(f'{D}/kawa2b.f32', np.float32); 類 = np.fromfile(f'{D}/mizu2k.u8', np.uint8); A[類 > 0] = 0; A.tofile(f'{D}/kawa2c.f32')
順 = sorted(range(len(J)), key=lambda i: (種番[J[i]['種']], J[i]['x0'])); S = np.array([[int(J[i]['x0'] * 2), int(J[i]['y0'] * 2), int(J[i]['x1'] * 2), int(J[i]['y1'] * 2), 種番[J[i]['種']]] for i in 順], np.int32); S.tofile(f'{D}/michi.i32')
subprocess.run([f'{D}/hiro', 'michi', str(W), str(H), f'{D}/z2.f32', f'{D}/mizu2k.u8', f'{D}/kawa2c.f32', f'{D}/michi.i32', f'{D}/michi.txt'] + ([f'{D}/nokosu.txt'] if os.path.exists(f'{D}/nokosu.txt') else []), check=True); print('道筋', round(time.time() - t), '秒', flush=True)
def 均す(P, k):
    m = len(P); k = min(k, (m - 1) // 2)
    if k < 1: return P
    外 = np.r_[2 * P[0] - P[k:0:-1], P, 2 * P[-1] - P[-2:-k - 2:-1]]; S = np.stack([np.convolve(外[:, c], np.ones(2 * k + 1) / (2 * k + 1), 'valid') for c in (0, 1)], 1); S[0], S[-1] = P[0], P[-1]; return S
def 間引く(P, 許):
    残 = np.zeros(len(P), bool); 残[0] = 残[-1] = True; 山 = [(0, len(P) - 1)]
    while 山:
        a, b = 山.pop()
        if b - a < 2: continue
        d = P[b] - P[a]; r = P[a + 1:b] - P[a]; l = np.hypot(*d); h = np.abs(r[:, 0] * d[1] - r[:, 1] * d[0]) / l if l > 1e-6 else np.hypot(r[:, 0], r[:, 1]); i = int(h.argmax())
        if h[i] > 許: i += a + 1; 残[i] = True; 山 += [(a, i), (i, b)]
    return P[残]
出 = []; 無 = 0; 点 = 0; 伸 = []
for 行 in open(f'{D}/michi.txt'):
    v = list(map(int, 行.split())); j = J[順[v[0]]]; P = np.array(v[1:], float).reshape(-1, 2)[::-1] / 2 + .25
    if len(P) < 2: 無 += 1; P = np.array([[j['x0'], j['y0']], [j['x1'], j['y1']]], float)
    P = np.r_[[[j['x0'], j['y0']]], P[1:-1], [[j['x1'], j['y1']]]]; Q = 間引く(均す(均す(P, 3), 2), .16); 点 += len(Q); 出.append([種番[j['種']], j['a'], j['b']] + np.round(Q, 1).ravel().tolist()); 伸.append(np.hypot(*np.diff(Q, axis=0).T).sum() / max(.1, np.hypot(*(Q[-1] - Q[0]))))
json.dump(出, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); print('道', len(出), '引けなかった', 無, '点', 点, '伸び（中央・九割）', np.round(np.percentile(伸, [50, 90]), 2), os.path.getsize(f'{D}/michi.json') // 1024, 'KB', round(time.time() - t), '秒')

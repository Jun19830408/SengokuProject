# 五：郡の境を、つながった線の集まりにする。線ごとに両側の郡（無い側は海＝-1）を持たせ、動かすときは「持ち主が違えば勢力の境、国が違えば国境、あとは郡境」と一本ずつ格を決められるようにする
import json, os, sys, time
import numpy as np
from scipy import ndimage as nd
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); t = time.time(); W, H = 7400, 7800
B = np.fromfile(f'{D}/gun2.i32', np.int32).reshape(H, W); 類 = np.fromfile(f'{D}/mizu2k.u8', np.uint8).reshape(H, W)
湖, n = nd.label(類 == 2); 大 = np.bincount(湖.ravel()); 大湖 = (湖 > 0) & (大[湖] > 600); print('線を引かない湖', int((大[1:] > 600).sum()), flush=True)
L = np.where((類 == 1) | 大湖, -1, B).astype(np.int32); 番 = sorted(set(np.unique(L).tolist()) - {-1})
# 飛び地の屑を、まわりへ溶かす（島は残す）
箱 = nd.find_objects(np.where(L >= 0, L + 1, 0)); 溶 = np.zeros((H, W), bool)
for k in 番:
    s = 箱[k]; 
    if s is None: continue
    m = L[s] == k; q, c = nd.label(m); 
    if c < 2: continue
    大 = np.bincount(q.ravel()); 大[0] = 0; 主 = 大.argmax()
    for i in range(1, c + 1):
        if i == 主 or 大[i] > 400: continue
        y0, x0 = s[0].start, s[1].start; ys, xs = np.nonzero(q == i); ys += y0; xs += x0; 周 = 0
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            v = L[np.clip(ys + dy, 0, H - 1), np.clip(xs + dx, 0, W - 1)]; 周 += int(((v >= 0) & (v != k)).sum())
        if 周 > 2: 溶[ys, xs] = True
print('溶かす升', int(溶.sum()), round(time.time() - t), '秒', flush=True)
近 = nd.distance_transform_edt(溶 | (L < 0), return_distances=False, return_indices=True); M = L[近[0], 近[1]]; L = np.where(溶, M, L); del 近, M
# 格子の角を結ぶ辺（両側の番が違う所）
縦 = L[:, 1:] != L[:, :-1]; 横 = L[1:] != L[:-1]; y, x = np.nonzero(縦); a1 = np.c_[x + 1, y, x + 1, y + 1, L[y, x], L[y, x + 1]]; y, x = np.nonzero(横); a2 = np.c_[x, y + 1, x + 1, y + 1, L[y + 1, x], L[y, x]]                      # 左側・右側（進む向きに対して）
E = np.r_[a1, a2]; print('辺', len(E), round(time.time() - t), '秒', flush=True)
W1 = W + 1; p = E[:, 1] * W1 + E[:, 0]; q = E[:, 3] * W1 + E[:, 2]; 組 = np.minimum(E[:, 4], E[:, 5]).astype(np.int64) * 100003 + np.maximum(E[:, 4], E[:, 5])
点, inv = np.unique(np.r_[p, q], return_inverse=True); ip, iq = inv[:len(p)], inv[len(p):]; 度 = np.bincount(inv); 接 = np.full((len(点), 4), -1, np.int64); 数 = np.zeros(len(点), np.int8)
for 端 in (ip, iq):                                                      # 点ごとの辺の表
    o = np.argsort(端, kind='stable'); e = 端[o]; 位 = np.arange(len(e)) - np.r_[0, np.flatnonzero(np.diff(e)) + 1][np.cumsum(np.r_[0, np.diff(e) > 0])]; 接[e, 数[e] + 位] = o; 数 += np.bincount(端, minlength=len(点)).astype(np.int8)
節 = 度 != 2; 二 = np.flatnonzero(度 == 2); 節[二] |= 組[接[二, 0]] != 組[接[二, 1]]; 済 = np.zeros(len(E), bool); X, Y = (点 % W1).astype(np.int32), (点 // W1).astype(np.int32); 線 = []
ipl, iql, 接l, 節l, 済l = ip.tolist(), iq.tolist(), 接.tolist(), 節.tolist(), 済.tolist(); E4, E5 = E[:, 4].tolist(), E[:, 5].tolist()
def 辿る(v, e):
    P = [v]; 左, 右 = (E4[e], E5[e]) if ipl[e] == v else (E5[e], E4[e])
    while True:
        済l[e] = True; v = iql[e] if ipl[e] == v else ipl[e]; P.append(v)
        if 節l[v] or v == P[0]: break
        c = 接l[v]; f = c[0] if c[0] != e else c[1]
        if 済l[f]: break
        e = f
    return 左, 右, P
for v in np.flatnonzero(節).tolist():
    for e in 接l[v]:
        if e >= 0 and not 済l[e]: 線.append(辿る(v, e))
for e in range(len(E)):
    if not 済l[e]: 線.append(辿る(ipl[e], e))
print('線', len(線), round(time.time() - t), '秒', flush=True)
def 均す(P, k):
    """端は動かさず、升の段々を均す"""
    輪 = np.allclose(P[0], P[-1]) and len(P) > 8; m = len(P); k = min(k, (m - 1) // 2)
    if k < 1: return P
    if 輪: Q = P[:-1]; Q = np.stack([nd.uniform_filter1d(nd.uniform_filter1d(Q[:, c], 2 * k + 1, mode='wrap'), k + 1 | 1, mode='wrap') for c in (0, 1)], 1); return np.r_[Q, Q[:1]]
    外 = np.r_[2 * P[0] - P[k:0:-1], P, 2 * P[-1] - P[-2:-k - 2:-1]]; S = np.stack([np.convolve(外[:, c], np.ones(2 * k + 1) / (2 * k + 1), 'valid') for c in (0, 1)], 1); S[0], S[-1] = P[0], P[-1]; return S
def 間引く(P, 許):
    残 = np.zeros(len(P), bool); 残[0] = 残[-1] = True; 山 = [(0, len(P) - 1)]
    while 山:
        a, b = 山.pop()
        if b - a < 2: continue
        d = P[b] - P[a]; r = P[a + 1:b] - P[a]; l = np.hypot(*d); h = np.abs(r[:, 0] * d[1] - r[:, 1] * d[0]) / l if l > 1e-6 else np.hypot(r[:, 0], r[:, 1]); i = int(h.argmax())
        if h[i] > 許: i += a + 1; 残[i] = True; 山 += [(a, i), (i, b)]
    return P[残]
出 = []; 岸長 = 境長 = 0
for 左, 右, P in 線:
    P = np.c_[X[P], Y[P]].astype(float) / 2; 岸 = 左 < 0 or 右 < 0; Q = 間引く(均す(P, 2 if 岸 else 4), .18 if 岸 else .22); l = float(np.hypot(*np.diff(Q, axis=0).T).sum())
    if 岸: 岸長 += l
    else: 境長 += l
    出.append([左, 右] + np.round(Q, 1).ravel().tolist())
json.dump(出, open(f'{D}/sakai.json', 'w'), separators=(',', ':')); np.save(f'{D}/L2.npy', L.astype(np.int16)); print('出した線', len(出), '点', sum(len(r) // 2 - 1 for r in 出), '岸', round(岸長), '境', round(境長), os.path.getsize(f'{D}/sakai.json') // 1024, 'KB', round(time.time() - t), '秒')

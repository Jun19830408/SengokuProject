# 標高の元（AWS Terrain Tiles）の傷を埋める。山の頂の近くなどに、幅が数十mで深さが十m から四十m ほどの、噴火口のような穴がある。国土地理院の標高では平らな頂で、
# 実際の土地には無い。四方を囲まれた、狭く、深く、急な穴だけを、まわりの高さからなだらかにつないで埋める（谷や、広くて浅い窪地はそのまま）。
#   焼く手順（shiro.cjs・moto.cjs）には入っていない。戦場の元を焼き、海岸を直した（kishi.cjs）あとに、
#   NAOSU=ana_umeru.py node tools/chizu2/kishi.cjs <戦場の元の置き場> <出す先> [名 …] で掛ける（変わった盤だけを書き出す）。
import sys, os, json, heapq, shutil
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

def 窪みを満たす(Z, 窓):
    """水が抜けるまで満たした高さ。窓（升）より広い窪みは見ない"""
    h, w = Z.shape; 候 = nd.grey_closing(Z, size=(窓, 窓)) - Z > .8; F = Z.astype(float).copy(); 済 = ~候; 縁 = nd.binary_dilation(候, np.ones((3, 3))) & ~候; 端 = np.zeros_like(候); 端[[0, -1]] = True; 端[:, [0, -1]] = True; 縁 |= 端 & 候; 済 |= 縁
    q = [(float(Z[j, i]), int(j), int(i)) for j, i in zip(*np.where(縁))]; heapq.heapify(q)
    while q:
        v, j, i = heapq.heappop(q)
        for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            a, b = j + dj, i + di
            if 0 <= a < h and 0 <= b < w and not 済[a, b]: 済[a, b] = True; z = max(float(Z[a, b]), v); F[a, b] = z; heapq.heappush(q, (z, a, b))
    return F

def 穴を埋める(Z, 刻, 避=None, 深=5.0, 急=.4, 広=14000.0, 窓=170.0):
    """Z … 高さ（m）、刻 … 升の幅（m）、避 … 触らない所（水や川のきわ）。返すのは、埋めた高さと、埋めた穴の並び（深さ、広さ、升の所）"""
    n = int(round(窓 / 刻)) | 1; D = 窪みを満たす(Z, max(3, n)) - Z; 札, k = nd.label(D > .8, np.ones((3, 3)))
    if not k: return Z, []
    番 = np.arange(1, k + 1); 底 = nd.maximum(D, 札, 番); 面 = nd.sum_labels(np.ones_like(札), 札, 番) * 刻 * 刻; 良 = (底 >= 深) & (面 <= 広) & (底 / np.sqrt(面 / np.pi) >= 急)
    if 避 is not None: 良 &= nd.maximum(避.astype(np.uint8), 札, 番) == 0
    if not 良.any(): return Z, []
    所 = nd.maximum_position(D, 札, 番); 穴ら = [(round(float(底[n]), 1), round(float(面[n])), int(所[n][1]), int(所[n][0])) for n in np.where(良)[0]]
    穴 = np.r_[False, 良][札]; 穴[[0, -1]] = False; 穴[:, [0, -1]] = False; js, is_ = np.where(穴); 名 = np.full(Z.shape, -1); 名[js, is_] = np.arange(len(js)); I, J, V = [np.arange(len(js))], [np.arange(len(js))], [np.full(len(js), 4.0)]; b = np.zeros(len(js))
    for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0)): a = 名[js + dj, is_ + di]; m = a >= 0; I.append(np.where(m)[0]); J.append(a[m]); V.append(np.full(int(m.sum()), -1.0)); b[~m] += Z[js + dj, is_ + di][~m]
    x = spsolve(coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(len(js),) * 2).tocsr(), b); 出 = Z.astype(float).copy(); 出[js, is_] = np.maximum(x, Z[js, is_]); return 出, 穴ら

def 一枚(引):
    名, 素, 後, 要 = 引; D = os.path.join(素, 名); 元 = json.load(open(D + '/moto.json', encoding='utf8')); 城 = 元.get('城') if isinstance(元.get('城'), dict) else None; 倍 = (城 or {}).get('倍', 1) or 1
    層 = {L['名']: (L, np.fromfile(f"{D}/{L['名']}.bin", 'u1' if L.get('林') else '<i2').reshape(L['h'], L['w'])) for L in 元['層']}; 変 = {}; 録 = []
    for k, 水k in (('板', '水'), ('近', '水近'), ('遠', '水遠')):
        L, a = 層[k]; s, 余, 避 = L['s'], L['余'], np.zeros(a.shape, bool); xs, ys = np.arange(L['w']) * s - 余, np.arange(L['h']) * s - 余
        if 水k in 層: W, w = 層[水k]; 避 |= w[np.clip(np.floor((ys + W['余']) / W['s'] + .5).astype(int), 0, W['h'] - 1)][:, np.clip(np.floor((xs + W['余']) / W['s'] + .5).astype(int), 0, W['w'] - 1)] > 0
        for r in 元['川']:
            for p, q in zip(r['点'], r['点'][1:]):
                n = max(1, int(np.hypot(q[0] - p[0], q[1] - p[1]) // (s / 2))); t = np.arange(n + 1) / n; i, j = np.round((p[0] + (q[0] - p[0]) * t + 余) / s).astype(int), np.round((p[1] + (q[1] - p[1]) * t + 余) / s).astype(int); m = (i >= 0) & (j >= 0) & (i < L['w']) & (j < L['h']); 避[j[m], i[m]] = True
        刻 = L['刻']; Z, 穴ら = 穴を埋める(a * 刻 / 倍, s / 倍, nd.binary_dilation(避), 広=max(14000.0, 5 * (s / 倍) ** 2)); 録 += [[k, 深, 広, round(i * s - 余), round(j * s - 余)] for 深, 広, i, j in 穴ら]
        if 穴ら: b = a.copy(); m = Z > a * 刻 / 倍 + 刻 / 倍 / 2; b[m] = np.clip(np.floor(Z[m] * 倍 / 刻 + .5), -32000, 32000).astype(a.dtype); 変[k] = b
    if not 変 or max(r[1] for r in 録) < 要: return 名, None if 変 else [], 録
    先 = os.path.join(後, 名); shutil.copytree(D, 先)
    for k, b in 変.items(): b.tofile(f'{先}/{k}.bin')
    return 名, 録, 録

if __name__ == '__main__':
    from multiprocessing import Pool
    _, 素, 後 = sys.argv[1:4]; 名ら = sorted(os.listdir(素)); 要 = float(os.environ.get('FUKASA', '0'))      # FUKASA … いちばん深い穴がこの深さ（m）に届かない盤は、そのままにする
    全 = {}; 数 = 0
    with Pool(int(os.environ.get('NARABI', '2'))) as p:
        for 名, 済, 録 in p.imap_unordered(一枚, [(n, 素, 後, 要) for n in 名ら], 2):
            全[名] = [bool(済), 録]; 数 += bool(済)
            if 済 and len(名ら) < 40: print(名, '埋めた穴', ' '.join(f'{k}{深:.0f}m({x},{y})' for k, 深, _, x, y in 録[:12]), f'ほか{len(録) - 12}' if len(録) > 12 else '', flush=True)
    json.dump(全, open(os.path.join(後, 'kiroku.json'), 'w', encoding='utf8'), ensure_ascii=False); print(f'直した盤 {数} / {len(名ら)}')

# 当時の海・湖・川を、標高（AWS Terrain Tiles）・衛星の水面（ESA WorldCover 2021）・幕末の村の点・手の帳（mukashi.py）から起こす。国土地理院のデータは使わない
# python f2_mukashi.py 陸海 … 海と湖を決める（umi4・mizuumi4・mwk4・mwk2・rui2）　|　川 … 川筋を辿る（kawa.json・kawahaba4）　|　両方
import csv, json, math, os, re, subprocess, sys, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import mukashi as M
W4, H4, W2, H2 = 14800, 15600, 7400, 7800; t0 = time.time(); 刻 = lambda *a: print(*a, round(time.time() - t0), '秒', flush=True)
X4 = lambda lo: (np.asarray(lo) - 124.2) / 22 * W4; Y4 = lambda la: (45.8 - np.asarray(la)) / 21.8 * H4
def 面(線, x0, y0, w, h, 倍=1.0):
    im = Image.new('L', (w, h), 0); ImageDraw.Draw(im).polygon([(float(X4(a) * 倍 - x0), float(Y4(b) * 倍 - y0)) for a, b in 線], fill=1); return np.asarray(im) > 0
def 筋(線, w, h, 倍, 太):
    im = Image.new('L', (w, h), 0); ImageDraw.Draw(im).line([(float(X4(a) * 倍), float(Y4(b) * 倍)) for a, b in 線], fill=1, width=太, joint='curve'); return np.asarray(im) > 0
def 揺らす(P, 名):                                                                                          # 手で引いた囲みの縁を、およそ百数十メートルの幅でなめらかに乱す（定規で引いたような縁にしない）
    d = nd.distance_transform_edt(P) - nd.distance_transform_edt(~P); n = nd.gaussian_filter(np.random.default_rng(sum(map(ord, 名))).standard_normal(P.shape), 3.2); return d > n / n.std() * 1.1
型 = re.compile('新田|新開|新涯|沖新|搦|籠$|干拓|開作|新地|築地|附洲|附寄洲|開村$|開$')
def 村ら():
    古, 新 = [], []
    for q in list(csv.reader(open(f'{D}/mura/ten.csv', encoding='cp932', errors='replace')))[1:]:
        try: lo, la = float(q[17]), float(q[18])
        except ValueError: continue
        (新 if 型.search(q[9]) else 古).append((lo, la))
    return np.array(古), np.array(新)
def 陸海():
    E = np.load(f'{D}/hyo.npy', mmap_mode='r'); m4 = np.load(f'{D}/mw4.npy'); m2 = np.load(f'{D}/mw2.npy')
    for o in M.陸へ:
        xs, ys = X4([p[0] for p in o['線']]), Y4([p[1] for p in o['線']]); x0, y0 = int(xs.min()) - 2, int(ys.min()) - 2; w, h = int(xs.max()) - x0 + 4, int(ys.max()) - y0 + 4; P = 面(o['線'], x0, y0, w, h); m4[y0:y0 + h, x0:x0 + w][P] = 0
    for o in M.塞ぐ:
        xs, ys = X4([p[0] for p in o['線']]), Y4([p[1] for p in o['線']]); x0, y0 = int(xs.min()) - 12, int(ys.min()) - 12; w, h = int(xs.max()) - x0 + 24, int(ys.max()) - y0 + 24; im = Image.new('L', (w, h), 0)
        ImageDraw.Draw(im).line([(float(a - x0), float(b - y0)) for a, b in zip(xs, ys)], fill=1, width=o.get('幅', 9), joint='curve'); m4[y0:y0 + h, x0:x0 + w][np.asarray(im) > 0] = 0
    m2 = np.minimum(m2, m4.reshape(H2, 2, W2, 2).max((1, 3))); 水2 = m2 > 50; 開 = nd.binary_opening(水2, iterations=2); L, n = nd.label(開); 縁 = set(np.unique(np.r_[L[0], L[-1], L[:, 0], L[:, -1]])) - {0}; 海2 = nd.binary_dilation(np.isin(L, list(縁)), mask=水2, iterations=3); del L, 開; 刻('今の海')
    L, n = nd.label(水2 & ~海2); 大 = np.bincount(L.ravel()); 枠 = nd.find_objects(L)
    for lo, la in M.海の種:
        x, y = int(X4(lo)) // 2, int(Y4(la)) // 2; c = np.bincount(L[y - 6:y + 7, x - 6:x + 7].ravel(), minlength=2); c[0] = 0; k = int(c.argmax())
        if c[k] < 2: print('  見当たらない入海', lo, la); continue
        s = 枠[k - 1]; 海2[s] |= L[s] == k; L[s][L[s] == k] = 0
    大 = np.bincount(L.ravel(), minlength=n + 1); 湖2 = np.zeros((H2, W2), bool); E2 = (E[::2, ::2].astype(np.float32) + E[1::2, 1::2]) / 10
    KX = lambda la: 22 / W2 * 111.32 * math.cos(math.radians(la)); KY = 21.8 / H2 * 111.0
    for 名, lo, la, r in M.残す湖:
        cx, cy = float(X4(lo)) / 2, float(Y4(la)) / 2; rx, ry = r / KX(la), r / KY; x0, x1, y0, y1 = max(0, int(cx - rx)), min(W2, int(cx + rx) + 1), max(0, int(cy - ry)), min(H2, int(cy + ry) + 1); s = np.s_[y0:y1, x0:x1]; yy, xx = np.mgrid[y0:y1, x0:x1]; 内 = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
        番 = L[s] * 内; c = np.bincount(番.ravel()); c[0] = 0
        if len(c) < 2 or c.max() < 3: print('  見当たらない湖', 名); continue
        主 = int(c.argmax()); 高 = float(np.median(E2[s][番 == 主])); 可 = [k for k in np.flatnonzero(c > 3) if k == 主 or (abs(float(np.median(E2[s][番 == k])) - 高) < 2.0 and c[k] > 8)]; 湖2[s] |= np.isin(番, 可) & 内
    刻('残す湖', int(湖2.sum()))
    太海 = nd.binary_dilation(海2, iterations=2); 太湖 = nd.binary_dilation(湖2, iterations=1); 広 = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)
    海4 = np.where(広(太海), np.minimum(m4, 100) * 2.55, 0).astype(np.uint8); 湖4 = np.where(広(太湖) & ~広(太海), np.minimum(m4, 100) * 2.55, 0).astype(np.uint8); del L
    古, 新 = 村ら(); 古x, 古y, 新x, 新y = X4(古[:, 0]), Y4(古[:, 1]), X4(新[:, 0]), Y4(新[:, 1]); 城 = json.load(open(f'{D}/gun.json'))['城']; 城x = np.array([c['x'] * 4 for c in 城]); 城y = np.array([c['y'] * 4 for c in 城]); 変 = np.zeros((H4, W4), np.uint8)
    def 遠(px, py, x0, y0, w, h, la):
        A = np.ones((h, w), bool); i, j = np.round(px - x0).astype(int), np.round(py - y0).astype(int); k = (i >= 0) & (j >= 0) & (i < w) & (j < h); A[j[k], i[k]] = False; return nd.distance_transform_edt(A, sampling=(21.8 / H4 * 111.0, 22 / W4 * 111.32 * math.cos(math.radians(la)))) if k.any() else np.full((h, w), 99.)
    for 組 in ('湖へ', '海へ'):
        for o in getattr(M, 組):
            lo = [p[0] for p in o['線']]; la = [p[1] for p in o['線']]; x0, x1, y0, y1 = int(X4(min(lo))) - 40, int(X4(max(lo))) + 40, int(Y4(max(la))) - 40, int(Y4(min(la))) + 40; w, h = x1 - x0, y1 - y0; s = np.s_[y0:y1, x0:x1]; 中 = (min(la) + max(la)) / 2; P = 面(o['線'], x0, y0, w, h); P = 揺らす(P, o['名']) if o.get('揺') else P; z = E[s].astype(np.float32) / 5; z = nd.median_filter(z, 3)
            d古 = 遠(古x, 古y, x0, y0, w, h, 中); d新 = 遠(新x, 新y, x0, y0, w, h, 中); d城 = 遠(城x, 城y, x0, y0, w, h, 中); 守 = d城 < o.get('城', .7); z平 = nd.uniform_filter(z, 5)
            for a, b, r in M.守る陸:
                ax, ay = float(X4(a)) - x0, float(Y4(b)) - y0
                if -60 < ax < w + 60 and -60 < ay < h + 60: yy, xx = np.mgrid[0:h, 0:w]; 守 |= np.hypot((xx - ax) * 22 / W4 * 111.32 * math.cos(math.radians(中)), (yy - ay) * 21.8 / H4 * 111.0) < r
            海 = 海4[s] > 127; 湖 = 湖4[s] > 127
            if o.get('島'):
                yy, xx = np.mgrid[0:h, 0:w]
                for a, b, r in o['島']: P = P & ~(np.hypot((xx - float(X4(a)) + x0) * 22 / W4 * 111.32 * math.cos(math.radians(中)), (yy - float(Y4(b)) + y0) * 21.8 / H4 * 111.0) < r)
            if o.get('強'): c = P & ~海
            elif 組 == '湖へ': c = P & (z < o['限']) & (d古 > o['離']) & ~守 & ~海
            else: c = P & ~海 & ~守 & (((z < o['限']) & (d古 > o['離'])) | ((z < 8) & (np.minimum(d古, d新) > 1.2) & (o['離'] > 0)))
            c = c if o.get('強') else nd.binary_opening(c, iterations=1); 水 = (湖 if 組 == '湖へ' or o.get('湖') else 海)
            if 組 == '海へ' and not o.get('強'): c = nd.binary_propagation(nd.binary_dilation(水, iterations=3) & c, mask=c)
            全 = nd.gaussian_filter((水 | c).astype(np.float32), 1.6) > .5; 全 = (全 | 水) & ((P & (~守 | bool(o.get('強')))) | 水); L, n = nd.label(全); 大 = np.bincount(L.ravel()); 大[0] = 0; 全 = 全 & (大[L] > 24)
            L, n = nd.label(~全); 大 = np.bincount(L.ravel()); 村 = np.bincount(L.ravel(), (d古 < .12).ravel(), n + 1); 高 = np.bincount(L.ravel(), z平.ravel(), n + 1) / np.maximum(大, 1); 高 = np.r_[高, np.full(max(0, n + 1 - len(高)), 99.)]; 屑 = (L > 0) & (村[L] == 0) & P & ~守 & (((大[L] < 60) & (z < 12) & nd.binary_dilation(c, iterations=10)) | ((大[L] < 2600) & (高[L] < 13) & (組 == '海へ'))); 全 |= 屑; 足 = 全 & ~水 & ~(海 if 組 == '湖へ' or o.get('湖') else np.zeros_like(海))
            (湖4 if 組 == '湖へ' or o.get('湖') else 海4)[s][足] = 255
            if not (組 == '湖へ' or o.get('湖')): 湖4[s][足] = 0
            変[s][足] = 2 if 組 == '湖へ' or o.get('湖') else 1; print('  ', 組, o['名'], round(float(足.sum()) * 21.8 / H4 * 111.0 * 22 / W4 * 111.32 * math.cos(math.radians(中)), 1), '平方キロ', flush=True)
    湖4[海4 > 127] = 0; np.save(f'{D}/umi4.npy', 海4); np.save(f'{D}/mizuumi4.npy', 湖4); np.save(f'{D}/hen4.npy', 変); np.save(f'{D}/mwk4.npy', m4); np.save(f'{D}/mwk2.npy', m2)
    r = np.zeros((H4, W4), np.uint8); r[湖4 > 127] = 2; r[海4 > 127] = 1; np.save(f'{D}/rui4.npy', r); q = lambda a: (a > 127).reshape(H2, 2, W2, 2).mean((1, 3)) > .5; 類 = np.zeros((H2, W2), np.uint8); 類[q(湖4)] = 2; 類[q(海4)] = 1; 類.tofile(f'{D}/rui2.u8'); 刻('海と湖を書いた')
def 川():
    E = np.load(f'{D}/hyo.npy', mmap_mode='r'); Z = np.zeros((H2, W2), np.float32)
    for k in range(0, H2, 600): Z[k:k + 600] = E[k * 2:(k + 600) * 2].astype(np.float32).reshape(-1, 2, W2, 2).mean((1, 3)) / 5
    類 = np.fromfile(f'{D}/rui2.u8', np.uint8).reshape(H2, W2); m2 = np.load(f'{D}/mwk2.npy').astype(np.float32); 陸 = 類 != 1; Z = np.where(陸, np.clip(Z, .1, 3776), -500).astype(np.float32); Zs = Z.copy()
    b = Z * .6 - 8 - 24 * np.minimum(1, m2 / 40); Zb = np.where(陸 & (m2 >= 6), np.minimum(Z, b), Z); Zb = np.where(類 == 2, Z * .6 - 34, Zb).astype(np.float32); del b
    for o in M.塞ぐ: S = 筋(o['線'], W2, H2, .5, o.get('堤', 4)) & 陸; Zb[S] = Zs[S] + 30
    for o in M.陸へ:
        if o.get('堤'): xs, ys = X4([p[0] for p in o['線']]) / 2, Y4([p[1] for p in o['線']]) / 2; x0, y0 = int(xs.min()) - 2, int(ys.min()) - 2; w, h = int(xs.max()) - x0 + 4, int(ys.max()) - y0 + 4; S = 面(o['線'], x0, y0, w, h, .5) & 陸[y0:y0 + h, x0:x0 + w]; Zb[y0:y0 + h, x0:x0 + w][S] = Zs[y0:y0 + h, x0:x0 + w][S] + o['堤']
    for o in M.彫る:
        P = np.c_[X4([p[0] for p in o['線']]) / 2, Y4([p[1] for p in o['線']]) / 2]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; u = np.arange(0, d[-1], .35); px, py = np.interp(u, d, P[:, 0]).astype(int), np.interp(u, d, P[:, 1]).astype(int); k = 陸[py, px]; Zb[py[k], px[k]] = np.minimum(Zb[py[k], px[k]], -60 - o.get('深', 0) - 8 * u[k] / d[-1])
    Zb.tofile(f'{D}/zbk2.f32'); 刻('彫った'); subprocess.run([f'{D}/hiro', 'kawa', str(W2), str(H2), f'{D}/zbk2.f32', f'{D}/rui2.u8', f'{D}/kawak2.f32', f'{D}/sakik2.i32'], check=True); 刻('水を集めた')
    辿る()
def 辿る():
    A = np.fromfile(f'{D}/kawak2.f32', np.float32); 先 = np.fromfile(f'{D}/sakik2.i32', np.int32); 類r = np.fromfile(f'{D}/rui2.u8', np.uint8); B = np.fromfile(f'{D}/gun2.i32', np.int32); 限 = 60; W, H = W2, H2; m4 = np.load(f'{D}/mwk4.npy', mmap_mode='r'); 湖海 = np.load(f'{D}/rui4.npy', mmap_mode='r')
    川 = np.flatnonzero((A > 限) & (類r != 1)); 在 = np.zeros(W * H, bool); 在[川] = True; 親数 = np.zeros(W * H, np.int16); np.add.at(親数, 先[川][先[川] >= 0], 1)
    頭 = [i for i in 川 if 親数[i] == 0] + [i for i in 川 if 親数[i] > 1]; 段 = lambda a: 1 if a < 200 else 2 if a < 700 else 3 if a < 2200 else 4; 出 = []; yy, xx = np.mgrid[-4:5, -4:5]; 重み = np.exp(-(xx ** 2 + yy ** 2) / 10.)
    慣 = lambda v, k: np.r_[v[0], nd.uniform_filter1d(v, k, mode='nearest')[1:-1], v[-1]] if len(v) > k + 1 else v
    for i in 頭:
        P = [i]; q = 先[i]
        while q >= 0:
            P.append(q)
            if 類r[q] == 1 or 親数[q] > 1 or not 在[q]: break
            q = 先[q]
        if len(P) < 3: continue
        P = np.array(P); x, y = (P % W + .5) * 2, (P // W + .5) * 2; x, y = 慣(x, 3), 慣(y, 3); dx, dy = np.zeros(len(x)), np.zeros(len(x))                       # 四倍の升。今の水面のある所は、水の重い方へ寄せる
        for k in range(len(x)):
            a, b = int(x[k]), int(y[k])
            if 4 <= a < W4 - 5 and 4 <= b < H4 - 5:
                w = np.where(湖海[b - 4:b + 5, a - 4:a + 5] > 0, 0, m4[b - 4:b + 5, a - 4:a + 5]) * 重み
                if w.sum() > 60: dx[k], dy[k] = (w * (xx + a + .5)).sum() / w.sum() - x[k], (w * (yy + b + .5)).sum() / w.sum() - y[k]
        if len(x) > 6: dx, dy = nd.uniform_filter1d(dx, 3, mode='nearest'), nd.uniform_filter1d(dy, 3, mode='nearest')
        x, y = 慣(x + dx, 3) / 4, 慣(y + dy, 3) / 4; k = np.r_[np.arange(0, len(x) - 1, 2), len(x) - 1]; 国内 = (B[P] >= 0).mean() > .5; 出.append([段(float(np.median(A[P]))), int(国内)] + np.round(np.c_[x[k], y[k]], 2).ravel().tolist())
    for o in M.描き足す川:                                                                                  # 計算では出ない分かれの川（手の帳のとおり、なめらかな線に）
        P = np.c_[X4([p[0] for p in o['線']]) / 4, Y4([p[1] for p in o['線']]) / 4]
        for _ in range(2): P = np.concatenate([P[:1], np.stack([P[:-1] * .75 + P[1:] * .25, P[:-1] * .25 + P[1:] * .75], 1).reshape(-1, 2), P[-1:]])
        出.append([o['段'], 1] + np.round(P, 2).ravel().tolist())
    端 = {}                                                                                                 # 合流の点で、上の川の末と下の川の頭を合わせる（寄せた分のずれを消す）
    json.dump(出, open(f'{D}/kawa.json', 'w')); import collections; c = collections.Counter()
    for r in 出:
        P = np.array(r[2:]).reshape(-1, 2); c[r[0]] += float(np.hypot(*np.diff(P, axis=0).T).sum())
    刻('川筋', len(出), '段ごとの長さ', {k: round(v) for k, v in sorted(c.items())}, os.path.getsize(f'{D}/kawa.json') // 1024, 'KB')
if __name__ == '__main__':
    k = sys.argv[1]
    if k in ('陸海', '両方'): 陸海()
    if k in ('川', '両方'): 川()
    if k == '辿る': 辿る()

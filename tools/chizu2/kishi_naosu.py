# 今の港・埋立地の形と、当時なかった湖や池を直す（本番）。戦場の元（素の並び）を読み、水・標高・林の層と、川・道・村を直して書き出す。
#   python kishi_naosu.py <直す決まり.json> <素の並びの置き場> <出す先> [名 …]
#   昔の岸がどこにあったかは、多くの所で分からない。四角い埠頭と船だまりをならし、四角い島を除いて、なだらかな岸にするだけである
import json, math, os, sys, heapq
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kishi import 読む, 場, 円開, 海を分ける, g_, 滑
表へ = [lambda u, v: (u, v), lambda u, v: (-v, u), lambda u, v: (-u, -v), lambda u, v: (v, -u)]
裏へ = [lambda E, S: (E, S), lambda E, S: (S, -E), lambda E, S: (-E, -S), lambda E, S: (-S, E)]

class 所在:
    """経度・緯度と、盤の升（場 の三十歩おきの一枚）の行き来"""
    def __init__(我, 元, b):
        城 = 元.get('城') if isinstance(元.get('城'), dict) else None; 我.元, 我.b = 元, b; 我.ox, 我.oy = (城['x'], 城['y']) if 城 else (元['FW'] / 2, 元['FH'] / 2); 我.回 = (城.get('回') or 0) if 城 else 0; 我.芯 = 元['芯']
    def 盤へ(我, 経, 緯):
        E, S = (経 - 我.芯[0]) * 我.元['KX'], (我.芯[1] - 緯) * 我.元['KY']; u, v = 裏へ[我.回](E, S); return u * 我.b.倍 + 我.ox, v * 我.b.倍 + 我.oy
    def 升へ(我, 経, 緯): x, y = 我.盤へ(経, 緯); return (x + 我.b.余) / 30, (y + 我.b.余) / 30
    def 箱(我, 経0, 経1, 緯0, 緯1):
        """経度・緯度の箱に入る升"""
        X, Y = np.meshgrid(我.b.X, 我.b.Y); E, S = 表へ[我.回]((X - 我.ox) / 我.b.倍, (Y - 我.oy) / 我.b.倍); 経, 緯 = 我.芯[0] + E / 我.元['KX'], 我.芯[1] - S / 我.元['KY']; return (経 >= 経0) & (経 <= 経1) & (緯 >= 緯0) & (緯 <= 緯1)
    def 多角(我, 点, 揺=0):
        """経度・緯度の多角形に入る升。揺（米）… 縁を、所で決まる波で揺らす（定規で引いたような岸にしないため。どの盤から見ても同じ形になる）"""
        from PIL import Image, ImageDraw
        if 揺:
            密 = []
            for (a, c), (d, e) in zip(点, 点[1:] + 点[:1]): n = max(1, int(math.hypot((d - a) * 90800, (e - c) * 111000) / 90)); 密 += [(a + (d - a) * k / n, c + (e - c) * k / n) for k in range(n)]
            波 = lambda u, v, φ: math.sin(u / 390 + v / 610 + φ) * .5 + math.sin(u / 233 - v / 187 + φ * 2.1) * .32 + math.sin(u / 97 + v / 83 + φ * 3.7) * .18
            点 = [(a + 揺 * 波(a * 90800 % 1e6, c * 111000 % 1e6, 1.3) / 90800, c + 揺 * 波(a * 90800 % 1e6, c * 111000 % 1e6, 4.4) / 111000) for a, c in 密]
        i = Image.new('L', (我.b.w, 我.b.h)); ImageDraw.Draw(i).polygon([tuple(我.升へ(*p)) for p in 点], fill=1); return np.asarray(i) > 0

def 線の隔(b, 線, 広):
    """折れ線の束から 広 米の内の升の、線までの隔たり（米）。外は大きな値"""
    from PIL import Image, ImageDraw
    i = Image.new('L', (b.w, b.h)); d = ImageDraw.Draw(i)
    for P in 線:
        if len(P) > 1: d.line([((p[0] + b.余) / 30, (p[1] + b.余) / 30) for p in P], fill=1)
    m = np.asarray(i) > 0
    return nd.distance_transform_edt(~m) * b.r if m.any() else np.full((b.h, b.w), 9e9)

# ---------- 湖を谷や野に戻す ----------
近傍 = [(-1, 0, 1.0), (1, 0, 1.0), (0, -1, 1.0), (0, 1, 1.0), (-1, -1, 1.41421), (-1, 1, 1.41421), (1, -1, 1.41421), (1, 1, 1.41421)]
def 広がる(m, 種, 重=None):
    """印 m の内を、種 の升から歩いた隔たり（升）と、来た升"""
    距 = np.full(m.shape, np.inf); 前 = {}; q = []; h, w = m.shape
    for s in 種: 距[s] = 0; q.append((0.0, s))
    heapq.heapify(q)
    while q:
        d, (y, x) = heapq.heappop(q)
        if d > 距[y, x]: continue
        for dy, dx, l in 近傍:
            j, i = y + dy, x + dx
            if 0 <= j < h and 0 <= i < w and m[j, i]:
                n = d + l * (1 if 重 is None else 重[j, i])
                if n < 距[j, i] - 1e-9: 距[j, i] = n; 前[(j, i)] = (y, x); heapq.heappush(q, (n, (j, i)))
    return 距, 前
def 湖を戻す(b, L, 川ら, 平ら=False, 斜=.34, 種=5):
    """水のかたまり L を、陸に戻す。湖から出ていく川（無ければ、堤のすぐ下の低い所）へ下る谷を掘る。低い所が無ければ、まわりの地の高さで平らに埋める。
    川ら（元の川の並び）のうち湖に入っていた所は、新しい谷の底を通るように付け替える。返すのは、足した川の筋（升の並びと、もとにする幅）"""
    r = b.r; ys, xs = np.nonzero(L); 余 = int(1300 / r); y0, y1, x0, x1 = max(0, ys.min() - 余), min(b.h, ys.max() + 余 + 1), max(0, xs.min() - 余), min(b.w, xs.max() + 余 + 1); sl = (slice(y0, y1), slice(x0, x1)); l = L[sl]; Z = b.Z[sl].copy(); 他水 = b.W[sl] & ~l; 面 = float(np.median(Z[l])); H, W_ = l.shape
    外隔, (岸jj, 岸ii) = nd.distance_transform_edt(~l, return_indices=True); 外隔 = 外隔 * r; 内隔 = nd.distance_transform_edt(l) * r; Zg = g_(np.where(l, 面, Z), 30 / r); 輪 = (~l) & (外隔 > 60) & (外隔 < 900) & ~他水; b.W[sl][l] = False; 近輪 = (~l) & (外隔 < 240) & ~他水; 林割 = float(b.F[sl][近輪].mean()) if 近輪.any() else 0.; 乱 = np.random.default_rng(種); 波 = g_(乱.standard_normal(l.shape).astype(np.float32), 110 / r); 波 /= 波.std() + 1e-9
    低 = float(Zg[輪].min()) if 輪.any() else 面; 升 = lambda p: ((p[1] + b.余) / 30 - y0, (p[0] + b.余) / 30 - x0); 内か = lambda y, x: 0 <= round(y) < H and 0 <= round(x) < W_
    if 平ら or 面 - 低 < 6:
        # 野の中の池。まわりの地の高さから、なだらかに埋める。池を囲む今の堤（まわりより急に高い筋）も、ならす
        σ = max(150 / r, 内隔.max() / r * .8); 良 = (~l) & ~他水 & (外隔 > 90); 重 = g_(良.astype(np.float32), σ); 均 = g_(np.where(良, Z, 0).astype(np.float32), σ) / np.maximum(重, 1e-4); 新 = np.where(l, np.maximum(np.minimum(均, 面 + 3), 面 - .5), Z)
        if 平ら: 堤 = (~l) & (外隔 < 420) & ~他水; 新 = np.where(堤, 均 + np.clip(Z - 均, -1.2, .6), 新)
        Zn = g_(新, 45 / r); m = (nd.binary_dilation(l, iterations=2) | (平ら & (外隔 < 420))) & ~他水; b.Z[sl][m] = Zn[m]; b.F[sl][l] = (波[l] > (.2 if 林割 > .5 else 9)); return []
    # 川ごとに、湖に入っていた所（走り）を調べる
    走ら = []      # (川, 入る点の番, 出る点の番, 密な点)
    for q in 川ら:
        P = np.array([p[:3] for p in q['点']], float); 密 = []
        for a, c in zip(P, P[1:]): n = max(1, int(np.hypot(*(c - a)[:2]) / 30)); 密 += [a + (c - a) * t / n for t in range(n)]
        密.append(P[-1]); 中 = [(lambda y, x: 内か(y, x) and 外隔[int(round(y)), int(round(x))] < 1.5 * r)(*升(p)) for p in 密]
        if any(中): ks = [k for k, v in enumerate(中) if v]; 走ら.append([q, ks[0], ks[-1], 密])
    # 出口。湖を出たあと、まわりより低い所へ下っている川のうち、いちばん広いもの。無ければ、近くから始まる下り。どちらも無ければ、低い所
    出口 = None
    for q, a, c, 密 in 走ら:
        下 = [Zg[int(round(y)), int(round(x))] for y, x in (升(p) for p in 密[c + max(1, int(240 / r)):c + int(900 / r)]) if 内か(y, x)]
        if 下 and 面 - min(下) > 4 and (出口 is None or q['幅'] > 出口[0]['幅']): 出口 = (q, c, 密)
    if 出口 is None:
        for q in 川ら:
            y, x = 升(q['点'][0])
            if 内か(y, x) and 外隔[int(round(y)), int(round(x))] < 420 and q['点'][0][2] / b.倍 < 面 - 4 and (出口 is None or q['幅'] > 出口[0]['幅']): 出口 = (q, 0, [np.array(p[:3], float) for p in q['点']])
    if 出口:
        q, c, 密 = 出口; 下り = [升(p) for p in 密[c:c + int(1300 / r)]]; 切 = []
        for (ya, xa), (yb, xb) in zip(下り, 下り[1:]):
            n = max(1, int(math.hypot(yb - ya, xb - xa) * 1.5)); 切 += [(int(round(ya + (yb - ya) * t / n)), int(round(xa + (xb - xa) * t / n))) for t in range(n)]
        切 = [p for p in 切 if 0 <= p[0] < H and 0 <= p[1] < W_]
        # 堤を抜けて、地が川の低さに落ち着く所まで
        止 = next((k for k, p in enumerate(切) if 外隔[p] > 90 and Zg[p] < 面 - 4 and Zg[p] <= min(Zg[s] for s in 切[k:k + int(300 / r) + 1]) + 2.5), len(切) - 1); 切 = 切[:止 + 1]; 底 = float(min(Zg[切[-1]], 面 - 3)); 岸 = (int(岸jj[切[0]]), int(岸ii[切[0]])); 切 = [岸] + 切
    else:
        評 = np.where(輪, (Zg - 低) / max(面 - 低, 1) + 外隔 / 900 * .55, 9e9); j, i = np.unravel_index(int(評.argmin()), 評.shape); 底 = float(Zg[j, i]); 岸 = (int(岸jj[j, i]), int(岸ii[j, i])); n = max(2, int(math.hypot(j - 岸[0], i - 岸[1]) * 2)); 切 = [(int(round(岸[0] + (j - 岸[0]) * t / n)), int(round(岸[1] + (i - 岸[1]) * t / n))) for t in range(n + 1)]
    重 = 1 + 5 * np.exp(-内隔 / 70); 距, 前 = 広がる(l, [岸], 重); 有 = np.isfinite(距) & l; 距, _ = 広がる(l, [岸]); 遠 = float(距[有].max()) if 有.any() else 1.; 済 = np.zeros_like(l); 済[岸] = True; 筋 = []
    def 下る(k):
        P = [k]
        while P[-1] in 前 and not 済[P[-1]]: P.append(前[P[-1]])
        for p in P: 済[p] = True
        return P
    # もとの川が湖に入る所から、谷の底を下る筋。湖を出る川を先に（湖の中から始まる川なら、いちばん広い入り川の口から、それも無ければ、いちばん奥から）、あとの川は、出会った所で合わせる
    入 = lambda w: (lambda y, x: (int(岸jj[y, x]), int(岸ii[y, x])))(*(int(np.clip(round(v), 0, n - 1)) for v, n in zip(升(w[3][w[1]]), (H, W_)))); 主w = next((w for w in 走ら if 出口 and w[0] is 出口[0]), None)
    if 主w:
        他 = [w for w in 走ら if w is not 主w and w[1] > 0 and 有[入(w)]]; k = 入(主w) if 主w[1] > 0 else 入(max(他, key=lambda w: (w[0]['幅'], 距[入(w)]))) if 他 else tuple(int(v) for v in np.unravel_index(int(np.where(有, 距, -1).argmax()), 距.shape)); 主w.append(下る(k) if 有[k] else [])
    for w in sorted(走ら, key=lambda w: -w[0]['幅']):
        if w is 主w: continue
        w.append(None if w[1] == 0 and w[2] == len(w[3]) - 1 else 下る(入(w)) if w[1] > 0 and 有[入(w)] else [])      # 湖の中だけの筋（None）は捨てる
    残 = np.where(有, 距, -1)
    for n in range(5):
        近済 = nd.distance_transform_edt(~済) * r; 残 = np.where(有 & (近済 > max(320, 内隔.max() * 1.6)), 距, -1); k = np.unravel_index(int(残.argmax()), 残.shape)
        if 残[k] < max(8, 遠 * .28): break
        P = 下る((int(k[0]), int(k[1])))
        if len(P) * r > 260: 筋.append(P)
    床 = 底 + 1.0 + (面 - 底 - 2.0) * np.clip(np.where(有, 距 / max(遠, 1e-6), 0), 0, 1) ** .85; 新 = np.where(有, np.maximum(床, 面 - 斜 * 内隔 * (1 + 波 * .12)), np.where(l, 面 - 斜 * np.minimum(内隔, 40), Z)); 谷 = 済.copy(); 切床 = np.full(l.shape, np.nan)
    for t, p in enumerate(切): 谷[p] = True; 切床[p] = 底 + 1.0 * (1 - t / max(1, len(切) - 1))
    d, (jj, ii) = nd.distance_transform_edt(~谷, return_indices=True); d = d * r; 芯床 = np.where(np.isfinite(切床), 切床, 床)[jj, ii]; 効 = nd.binary_dilation(l, iterations=2) | (nd.distance_transform_edt(~np.isfinite(切床)) * r < 260); 新 = np.where(効 & ~他水, np.minimum(新, 芯床 + .36 * np.maximum(0, d - 22)), 新)
    m = (nd.binary_dilation(l, iterations=1) | (新 < Z - .05)) & ~他水; Zn = np.where(m, 新, Z); Zs = g_(Zn, 26 / r); 帯 = nd.binary_dilation(m, iterations=2) & ~他水; Zn = np.where(帯, Zs, Zn); b.Z[sl][帯] = Zn[帯]
    gy, gx = np.gradient(g_(Zn, 40 / r), r); 坂 = np.hypot(gx, gy); b.F[sl][l] = ((坂[l] > .10) & (波[l] > -1.1) | (波[l] > .75)) if 林割 > .35 else (坂[l] > .2) & (波[l] > .2)
    盤 = lambda p: ((p[1] + x0) * 30 - b.余, (p[0] + y0) * 30 - b.余, float(Zn[p])); 分け = []
    for w in 走ら:
        q, a, c, 密, P = w; 主 = 出口 is not None and q is 出口[0]
        if P is None: q['点'] = []; continue
        T = (筋を整える([盤(p) for p in P], b.倍) if len(P) >= 4 else None) or []
        def 間(ら): return [[round(float(p[0])), round(float(p[1])), round(float(p[2]), 1)] for p in ら[::5]] + ([[round(float(ら[-1][0])), round(float(ら[-1][1])), round(float(ら[-1][2]), 1)]] if len(ら) and (len(ら) - 1) % 5 else [])
        def 下げる(点):
            z = 1e9
            for p in 点: z = min(z, p[2]); p[2] = round(z, 1)
            return 点
        # 出口の川は、谷の底を通して一本につなぐ。ほかの川は、谷へ入る所までと、湖の縁から先とに分ける
        if 主: q['点'] = 下げる(間(密[:a]) + T + 間(密[c + 1:]))
        else:
            q['点'] = 下げる(間(密[:a]) + T) if a > 0 else []
            if len(密) - 1 - c > 6: 分け.append({**q, '名': q['名'] + 'の先', '点': 下げる(間(密[c + 1:]))})
    川ら += 分け
    return [([盤(p) for p in P], 出口[0]['幅'] if 出口 and n == 0 and not any(w[0] is 出口[0] for w in 走ら) else 0) for n, P in enumerate(筋)]
def 筋を整える(P, 倍, 刻=5, σ=2.2):
    """升の並びを、なめらかな折れ線に。高さは下るいっぽうに"""
    A = np.array(P, float)
    if len(A) < 4: return None
    for k in (0, 1): A[:, k] = nd.gaussian_filter1d(A[:, k], σ, mode='nearest')
    z = np.minimum.accumulate(nd.gaussian_filter1d(A[:, 2], 3, mode='nearest')) - .7; 番 = list(range(0, len(A) - 1, 刻)) + [len(A) - 1]; return [[round(A[n, 0]), round(A[n, 1]), round(float(z[n]) * 倍, 1)] for n in 番]

# ---------- 岸 ----------
def 岸を直す(b, 陸幅=600, 湾幅=260, 低z=7.5, 守=None, 種=7, 除く=None, 埋める=None, 残す=None, 島=None, 丘も=None):
    """陸幅 … これより細い、低く平らな出っ張り（埠頭・埋立地）を海に戻す（米）。湾幅 … これより狭い、低い地に囲まれた入り江（船だまり・水路）を陸に戻す。
    守 … 陸のままにする所（城と、街道の脇）。残す … 手を付けない所（天橋立のような、もとからある細い砂嘴）。除く … 埋立地と分かっていて、名指しで海に戻す所（低い所だけ。元からある丘は島や岬として残る）。
    島 … 名指しで除く、人の造った島の所（升の x, y の並び）"""
    r = b.r; 海 = 海を分ける(b)
    if not 海.any(): return None
    陸 = ~b.W; Zs = g_(b.Z, 40 / r); gy, gx = np.gradient(g_(b.Z, 60 / r), r); 斜 = np.hypot(gx, gy); 低 = 陸 & (Zs < 低z) & (斜 < .05); 林 = g_(b.F.astype(np.float32), 60 / r) > .55; 新陸 = 陸.copy(); 海隔 = nd.distance_transform_edt(~海) * r
    本 = 円開(陸, 陸幅 / 2 / r); 札, n = nd.label(陸, np.ones((3, 3))); 番 = np.arange(1, n + 1); 積 = nd.sum_labels(np.ones_like(札), 札, 番) * r * r; 高 = np.array([np.percentile(Zs[札 == k], 92) if a > 2000 else 0 for k, a in zip(番, 積)]) if n < 4000 else np.full(n, 99.); 縁 = set(np.unique(np.concatenate([札[0], 札[-1], 札[:, 0], 札[:, -1]])))
    for k, a, z in zip(番, 積, 高):
        if a < 1.6e7 and z < 低z + 1.5 and (k not in 縁 or a < 3e6) and a < 陸.sum() * r * r * .3: m = 札 == k; 新陸[m & (~林 | (a < 2e5))] = False
    for x, y in 島 or []:
        yy, xx = np.ogrid[:b.h, :b.w]
        for k in [k for k in np.unique(札[(xx - x) ** 2 + (yy - y) ** 2 <= (700 / r) ** 2]) if k and k not in 縁 and 積[k - 1] < 1.5e7]: 新陸[札 == k] = False
    外 = 陸 & ~本 & 新陸; 札2, n2 = nd.label(外)
    if n2:
        番2 = np.arange(1, n2 + 1); 割 = nd.mean(低.astype(float), 札2, 番2); 林割 = nd.mean(林.astype(float), 札2, 番2); 大 = nd.sum_labels(np.ones_like(札2), 札2, 番2) * r * r; 近 = nd.minimum(海隔, 札2, 番2); 良 = np.r_[False, (割 > .72) & (林割 < .4) & (近 < 40)]; 新陸[良[札2] & (大[np.clip(札2 - 1, 0, n2 - 1)] > 1500)] = False
    水 = ~新陸; 広 = 円開(水, 湾幅 / 2 / r); 狭 = 水 & ~広 & b.W & (海隔 < 1); 札3, n3 = nd.label(狭)
    if n3: 番3 = np.arange(1, n3 + 1); 近低 = nd.uniform_filter((低 | b.W).astype(np.float32), int(300 / r) | 1); 割 = nd.mean(近低, 札3, 番3); 良 = np.r_[False, 割 > .86]; 新陸[良[札3]] = True
    if 残す is not None: 新陸[残す] = 陸[残す]
    強 = 除く & (nd.minimum_filter(Zs, int(240 / r) | 1) < 9) & (Zs < 13) if 除く is not None else None
    if 丘も is not None: 強 = 丘も if 強 is None else 強 | 丘も
    if 強 is not None: 新陸[強] = False
    if 埋める is not None: 新陸[埋める & 海] = True
    if 守 is not None: 新陸[守 & 陸] = True
    変 = 新陸 != 陸; 変 &= ~(b.W & ~海)
    if not 変.any(): return None
    帯 = nd.distance_transform_edt(~変) * r < 420; 乱 = np.random.default_rng(種); 波 = g_(乱.standard_normal(陸.shape).astype(np.float32), 230 / r); 波 /= 波.std() + 1e-9; 細 = g_(乱.standard_normal(陸.shape).astype(np.float32), 90 / r); 細 /= 細.std() + 1e-9
    柔 = g_(新陸.astype(np.float32), 115 / r) + (波 * .07 + 細 * .03); 均 = 柔 > .5; 後 = np.where(帯, 均, 新陸); 後 = np.where(b.W & ~海, False, 後)
    札4, n4 = nd.label(後); 積4 = nd.sum_labels(np.ones_like(札4), 札4, np.arange(1, n4 + 1)) * r * r; 小 = np.r_[False, 積4 < 4e4]; 後[小[札4] & 帯] = False
    札5, n5 = nd.label(~後); 積5 = nd.sum_labels(np.ones_like(札5), 札5, np.arange(1, n5 + 1)) * r * r; 小 = np.r_[False, 積5 < 6e4]; 後[小[札5] & 帯 & ~(b.W & ~海)] = True
    if 残す is not None: m = 残す & ~強 if 強 is not None else 残す; 後[m] = 陸[m]
    if 守 is not None: 後[守 & 陸] = True
    return 後.astype(bool), 帯, 海
def 高さを直す(b, 後, 帯, 海, 固=None):
    """海に戻した所は〇、埋めた所は低い地、直した岸は、渚からゆるく上がる。固 … 高さを変えない所（城）"""
    r = b.r; 陸 = ~b.W; Z = b.Z.copy(); 新海 = ~後 & 陸; 新陸 = 後 & b.W; Z[新海] = 0
    if 新陸.any(): 重 = g_((陸 & 後).astype(np.float32), 90 / r); 均 = g_(np.where(陸 & 後, np.clip(b.Z, .8, 4), 0).astype(np.float32), 90 / r) / np.maximum(重, 1e-3); Z[新陸] = np.where(重[新陸] > .02, np.clip(均[新陸], .8, 2.4), 1.2)
    d = nd.distance_transform_edt(後) * r; 渚 = 帯 & 後 & (d < 260); 上 = .5 + d * .016; Z[渚] = np.where(Z[渚] < 12, np.minimum(Z[渚], 上[渚] + np.clip(Z[渚] - 6, 0, 6) * .6), Z[渚]); m = 帯 & 後 & (Z < 14); Zg = g_(Z, 30 / r); Z[m] = Zg[m] * .6 + Z[m] * .4; Z[~後 & 帯] = np.where(b.W[~後 & 帯], Z[~後 & 帯], 0)
    if 固 is not None: m = 固 & ~新海; Z[m] = b.Z[m]
    return Z

# ---------- 道 ----------
def 道を通し直す(b, 元, 水, 新水, 記, そのまま=()):
    """新しい海に落ちた道を、岸に沿って通し直す。六十歩の升で、水と坂を避けてたどる"""
    s = 2; h, w = (b.h + s - 1) // s, (b.w + s - 1) // s; 濡 = nd.maximum_filter(水, 3)[::s, ::s][:h, :w]; 岸隔 = nd.distance_transform_edt(~水)[::s, ::s][:h, :w] * b.r; Zc = g_(b.Z, 1.4)[::s, ::s][:h, :w]; 図 = None; 刻 = b.r * s
    def 網():
        番 = np.arange(h * w).reshape(h, w); 倍率 = np.where(濡, 60.0, 1.0) * (1 + 1.6 * np.exp(-岸隔 / 70)); I, J, V = [], [], []
        for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):
            a = (slice(0, h - dy), slice(max(0, -dx), w - max(0, dx))); c = (slice(dy, h), slice(max(0, dx), w + min(0, dx))); L = math.hypot(dx, dy) * 刻; q = np.abs(Zc[c] - Zc[a]) / L; I.append(番[a].ravel()); J.append(番[c].ravel()); V.append((L * (1 + 9 * q + 90 * q * q) * (倍率[a] + 倍率[c]) / 2).ravel())
        return coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(h * w, h * w)).tocsr()
    升 = lambda x, y: (int(np.clip(round((y + b.余) / 30 / s), 0, h - 1)), int(np.clip(round((x + b.余) / 30 / s), 0, w - 1))); 水か = lambda M, x, y: bool(M[int(np.clip(round((y + b.余) / 30), 0, b.h - 1)), int(np.clip(round((x + b.余) / 30), 0, b.w - 1))]); 変えた = []
    for r in 元['道']:
        if r['名'] in そのまま: continue
        P = np.array(r['点'], float); 密 = [P[0]]
        for a, c in zip(P, P[1:]): n = max(1, int(np.hypot(*(c - a)) / 60)); 密 += [a + (c - a) * t / n for t in range(1, n + 1)]
        密 = np.array(密); 落 = np.array([水か(新水, *p) for p in 密])
        if 落.sum() * 60 < 90: continue
        # 新しい海に落ちた所の、前後の乾いた点から通し直す（いくつもあるときは、ひと続きにする）
        ks = np.nonzero(落)[0]; 前 = max(0, ks[0] - 5); 後 = min(len(密) - 1, ks[-1] + 5); 乾 = lambda k: not 水か(水, *密[k]) and 岸隔[升(*密[k])] > 60
        while 前 > 0 and not 乾(前): 前 -= 1
        while 後 < len(密) - 1 and not 乾(後): 後 += 1
        頭濡, 尾濡 = not 乾(前), not 乾(後)
        if 頭濡 and 尾濡: 記.append(f"道 {r['名']} は、乾いた所が無い"); continue
        if 図 is None: 図 = 網()
        def 陸へ(k):      # 端が海に落ちたときは、もとの端にいちばん近い、岸から百米より内の陸へ
            y, x = 升(*密[k]); yy, xx = np.mgrid[:h, :w]; d = np.where((岸隔 > 110) & ~濡, np.hypot(yy - y, xx - x), np.inf); q = np.unravel_index(int(d.argmin()), d.shape); return (int(q[0]), int(q[1]))
        A = 陸へ(前) if 頭濡 else 升(*密[前]); B = 陸へ(後) if 尾濡 else 升(*密[後]); 費, 前q = dijkstra(図, directed=False, indices=A[0] * w + A[1], return_predecessors=True); q = B[0] * w + B[1]
        if not np.isfinite(費[q]): 記.append(f"道 {r['名']} が通らない"); continue
        路 = []
        while q >= 0: 路.append((q % w, q // w)); q = 前q[q]
        路 = np.array(路[::-1], float) * 30 * s - b.余; 頭 = [] if 頭濡 else 密[:前]; 尾 = [] if 尾濡 else 密[後 + 1:]; 全 = np.array([*頭, *路, *尾]); 元長 = len(密) * 60
        Q = 全.copy(); a0, a1 = len(頭), len(頭) + len(路); σ = 2.0
        for k in (0, 1): m = nd.gaussian_filter1d(全[:, k], σ, mode='nearest'); 重 = np.zeros(len(全)); 重[max(0, a0 - 3):min(len(全), a1 + 3)] = 1; 重 = nd.gaussian_filter1d(重, 1.5, mode='nearest'); Q[:, k] = 全[:, k] * (1 - 重) + m * 重
        # 点を間引く（十四歩より曲がらない所は省く）
        残 = [0];
        def 引(i, j):
            if j <= i + 1: return
            d = Q[j] - Q[i]; l = np.hypot(*d) + 1e-9; e = np.abs((Q[i + 1:j, 0] - Q[i, 0]) * d[1] - (Q[i + 1:j, 1] - Q[i, 1]) * d[0]) / l; k = int(e.argmax())
            if e[k] > 10: 引(i, i + 1 + k); 残.append(i + 1 + k); 引(i + 1 + k, j)
        引(0, len(Q) - 1); 残.append(len(Q) - 1); r['点'] = [[round(float(Q[k][0])), round(float(Q[k][1]))] for k in sorted(set(残))]; 変えた.append(r['名']); 記.append(f"道 {r['名']} を {len(路) * 60} 歩ぶん通し直した")
    return 変えた

def 道の先を替える(b, 元, r, 先, 残長, 記):
    """城から 残長 歩までは今のまま、その先を、別の所（先）へ、水と坂を避けて通し直す"""
    s = 2; h, w = (b.h + s - 1) // s, (b.w + s - 1) // s; 濡 = nd.maximum_filter(b.W, 3)[::s, ::s][:h, :w]; 岸隔 = nd.distance_transform_edt(~b.W)[::s, ::s][:h, :w] * b.r; Zc = g_(b.Z, 1.4)[::s, ::s][:h, :w]; 刻 = b.r * s; 番 = np.arange(h * w).reshape(h, w); 倍率 = np.where(濡, 60.0, 1.0) * (1 + 1.6 * np.exp(-岸隔 / 70)); I, J, V = [], [], []
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):
        a = (slice(0, h - dy), slice(max(0, -dx), w - max(0, dx))); c = (slice(dy, h), slice(max(0, dx), w + min(0, dx))); L = math.hypot(dx, dy) * 刻; q = np.abs(Zc[c] - Zc[a]) / L; I.append(番[a].ravel()); J.append(番[c].ravel()); V.append((L * (1 + 9 * q + 90 * q * q) * (倍率[a] + 倍率[c]) / 2).ravel())
    図 = coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(h * w, h * w)).tocsr(); 升 = lambda x, y: (int(np.clip(round((y + b.余) / 30 / s), 0, h - 1)), int(np.clip(round((x + b.余) / 30 / s), 0, w - 1)))
    P = np.array(r['点'], float); 逆 = np.hypot(P[-1][0] - 元['城']['x'], P[-1][1] - 元['城']['y']) < np.hypot(P[0][0] - 元['城']['x'], P[0][1] - 元['城']['y'])
    if 逆: P = P[::-1]
    密 = [P[0]]
    for a, c in zip(P, P[1:]): n = max(1, int(np.hypot(*(c - a)) / 60)); 密 += [a + (c - a) * t / n for t in range(1, n + 1)]
    頭 = 密[:max(2, int(残長 / 60))]; A, B = 升(*頭[-1]), 升(*先); 費, 前 = dijkstra(図, directed=False, indices=A[0] * w + A[1], return_predecessors=True); q = B[0] * w + B[1]; 路 = []
    while q >= 0: 路.append((q % w, q // w)); q = 前[q]
    路 = np.array(路[::-1], float) * 30 * s - b.余; 全 = np.array([*頭, *路[1:]]); Q = np.stack([nd.gaussian_filter1d(全[:, k], 2.0, mode='nearest') for k in (0, 1)], 1); k0 = max(0, len(頭) - 8); Q[:k0] = 全[:k0]; Q[-1] = 全[-1]; 残 = [0]
    def 引(i, j):
        if j <= i + 1: return
        d = Q[j] - Q[i]; l = np.hypot(*d) + 1e-9; e = np.abs((Q[i + 1:j, 0] - Q[i, 0]) * d[1] - (Q[i + 1:j, 1] - Q[i, 1]) * d[0]) / l; k = int(e.argmax())
        if e[k] > 10: 引(i, i + 1 + k); 残.append(i + 1 + k); 引(i + 1 + k, j)
    引(0, len(Q) - 1); 残.append(len(Q) - 1); 点 = [[round(float(Q[k][0])), round(float(Q[k][1]))] for k in sorted(set(残))]; r['点'] = 点[::-1] if 逆 else 点; 記.append(f"道 {r['名']} の先を、海を回る道へ替えた（{len(路) * 60} 歩）")
def 直す(元, 層, 決, 記):
    """元 と 層 を書き換える。何か変えたら真"""
    b = 場(元, 層); 所 = 所在(元, b); 名 = 元['名']; 城 = 元.get('城') if isinstance(元.get('城'), dict) else None; Z0, W0, F0 = b.Z.copy(), b.W.copy(), b.F.copy(); 済 = False
    X, Y = np.meshgrid(b.X, b.Y); 城円 = np.hypot(X - 城['x'], Y - 城['y']) < 決['域r'][城['id']] + 60 if 城 else np.zeros((b.h, b.w), bool)
    # ---- 当時なかった湖 ----
    海 = 海を分ける(b); 札, n = nd.label(b.W & ~海, np.ones((3, 3))) if (b.W & ~海).any() else (np.zeros_like(b.W, int), 0); 新川 = []
    for L in 決['湖']:
        x, y = 所.升へ(L['経'], L['緯']); R = L.get('径', .6) * 1000 / b.r
        if n == 0 or not (-R < x < b.w + R and -R < y < b.h + R): continue
        yy, xx = np.ogrid[:b.h, :b.w]; 円 = (xx - x) ** 2 + (yy - y) ** 2 <= R * R; 番 = [k for k in np.unique(札[円]) if k]
        for k in 番:
            m = 札 == k; 全 = m.sum()
            if (m & 円).sum() < 全 * .5: continue                      # ほとんどが円の外にある水（川など）には触らない
            野 = L.get('平ら', False); 筋 = 湖を戻す(b, m, 元['川'], 野); 済 = True; 記.append(f"湖 {L['名']} {int(全 * b.r ** 2 / 1e4)}町歩"); 元['川'] = [r for r in 元['川'] if len(r['点']) > 1]
            for q, 幅 in 筋:
                T = 筋を整える(q, b.倍)
                if T: 新川.append({'名': f'川湖{len(新川) + 1}', '幅': round(幅 or 6 * b.倍 ** .3, 1), '点': T})
    元['川'] += 新川
    # ---- ならすだけの湖（印旛沼・手賀沼など。湖そのものは昔からあるが、今の岸は干拓の堤で角張っている） ----
    for L in 決.get('ならす湖', []):
        x, y = 所.升へ(L['経'], L['緯']); R = L.get('径', 3) * 1000 / b.r
        if n == 0 or not (-R < x < b.w + R and -R < y < b.h + R): continue
        yy, xx = np.ogrid[:b.h, :b.w]; 円 = (xx - x) ** 2 + (yy - y) ** 2 <= R * R; m = np.isin(札, [k for k in np.unique(札[円]) if k]) & 円
        if m.sum() * b.r ** 2 < 2e5: continue
        乱 = np.random.default_rng(11); 波 = g_(乱.standard_normal(m.shape).astype(np.float32), 200 / b.r); 波 /= 波.std() + 1e-9; 面 = float(np.median(b.Z[m])); 低 = g_(b.Z, 40 / b.r) < 面 + 3.5; 新 = (g_(m.astype(np.float32), 130 / b.r) + 波 * .09 > .42) & (低 | m); 消 = m & ~新; 足 = 新 & ~b.W; b.W[消] = False; b.Z[消] = 面 + .8; b.W[足] = True; b.Z[足] = 面; b.F[足] = False; 済 = True; 記.append(f"湖 {L['名']} の岸をならした")
    # ---- 海面より低い干拓地を、もとの潟に戻す ----
    for L in 決.get('潟', []):
        m = 所.多角(L['点'])
        if not m.any(): continue
        低 = g_(b.Z, 60 / b.r) < L.get('高', .2); q = m & (低 | b.W); q = nd.binary_opening(nd.binary_closing(q, iterations=3), iterations=2); 札7, n7 = nd.label(q)
        if n7: 積7 = nd.sum_labels(np.ones_like(札7), 札7, np.arange(1, n7 + 1)) * b.r ** 2; q = np.r_[False, 積7 > 1e6][札7]
        q = (g_(q.astype(np.float32), 130 / b.r) > .5) & m; 足 = q & ~b.W
        if 足.sum() * b.r ** 2 < 1e5: continue
        b.W[足] = True; b.Z[q] = 0; b.F[足] = False; 済 = True; 記.append(f"潟 {L['名']} を {int(足.sum() * b.r ** 2 / 1e4)}町歩戻した")
    # ---- 今の港と埋立地 ----
    p = 決['盤'].get(名, {})
    if not p.get('除外'):
        残 = np.zeros((b.h, b.w), bool); 除 = np.zeros((b.h, b.w), bool); 埋 = np.zeros((b.h, b.w), bool); 有残 = 有除 = 有埋 = False
        for 箱 in 決['残す']:
            m = 所.箱(箱['経'][0], 箱['経'][1], 箱['緯'][0], 箱['緯'][1])
            if m.any(): 残 |= m; 有残 = True
        丘 = np.zeros((b.h, b.w), bool)
        for v in 決.get('除く地', []):
            m = 所.多角(v['点'], v.get('揺', 0)); 除 |= m; 有除 |= bool(m.any())
            if v.get('丘も'): 丘 |= m
        島地 = np.zeros((b.h, b.w), bool)                                              # 名指しで海に戻す所の中に残す島（盤 … 守る）
        for q in p.get('守る', []): m = 所.多角(q, 0); 島地 |= m; 除 &= ~m; 丘 &= ~m
        for q in p.get('埋める', []) + [v['点'] for v in 決.get('埋める地', [])]: m = 所.多角(q); 埋 |= m; 有埋 |= bool(m.any())
        守 = 城円.copy() if 城 else None
        if 城 and 有除: 箱w, 箱h = 決['域箱'][城['id']]; 守 = (城円 & ~除) | ((np.abs(X - 城['x']) < 箱w + 130) & (np.abs(Y - 城['y']) < 箱h + 130))      # 名指しで海に戻す所は、城の構えの囲みのすぐ外まで
        if 城 and p.get('城のきわまで'): 守 = (城円 & ~除) | 島地                                    # 島の城は、名指しの所を、城の崖のきわまで海に戻す（丘は島として残る）
        島 = [所.升へ(v['経'], v['緯']) for v in 決.get('消す島', [])]; o = 岸を直す(b, p.get('陸幅', 決['陸幅']), p.get('湾幅', 決['湾幅']), 守=守, 残す=残 if 有残 else None, 除く=除 if 有除 else None, 埋める=埋 if 有埋 else None, 島=[q for q in 島 if -30 < q[0] < b.w + 30 and -30 < q[1] < b.h + 30], 丘も=丘 if 丘.any() else None)
        if o is not None:
            後, 帯, 海 = o; 新海, 新陸 = ~後 & ~b.W, 後 & b.W; 記.append(f'海へ {int(新海.sum() * b.r ** 2 / 1e4)}町歩・陸へ {int(新陸.sum() * b.r ** 2 / 1e4)}町歩'); b.Z = 高さを直す(b, 後, 帯, 海, 城円 if 城 else None); b.W = ~後; b.F &= 後; 済 = True
    # ---- 川の幅。港や入り江の広さを、そのまま幅にしていた小川を、陸の中の本当の幅へ。上流の無い、港の名残の短い水路は除く ----
    for r in 元['川']:                                                        # 標高だけでは筋を取り違えた川を、今の川の筋に替える（川の筋 … { 盤: { 川の名: { 幅, 点 } } }）
        if r['名'] in 決.get('川の筋', {}).get(名, {}): r.update(決['川の筋'][名][r['名']])
    幅ら = 決.get('川幅', {}).get(名, {})
    for r in 元['川']:
        if r['名'] in 幅ら and abs(幅ら[r['名']] - r['幅']) > .5: 記.append(f"{r['名']} の幅 {r['幅']}→{幅ら[r['名']]}"); r['幅'] = 幅ら[r['名']]; 済 = True
    捨 = 水路を探す(b, 元) + [k for k in p.get('捨てる川', []) if any(r['名'] == k for r in 元['川'])]
    if 捨: 元['川'] = [r for r in 元['川'] if r['名'] not in 捨]; 記.append('除いた水路 ' + '・'.join(捨)); 済 = True
    if not 済: return False, b
    新水 = b.W & ~W0; 埋 = W0 & ~b.W
    # ---- 道 ----
    for 道名, 先 in p.get('道の先', {}).items():
        r = next((r for r in 元['道'] if r['名'] == 道名), None)
        if r: 道の先を替える(b, 元, r, 所.盤へ(*先['先']), 先.get('残す', 1500), 記)
    if 新水.any(): 道を通し直す(b, 元, b.W, 新水, 記, p.get('道そのまま', []))
    # ---- 川。海の手前で終わる口を、新しい岸まで延ばす ----
    if 埋.any():
        海水 = b.W; 隔, (jj, ii) = nd.distance_transform_edt(~海水, return_indices=True) if 海水.any() else (None, (None, None))
        for r in 元['川']:
            for 端 in (0, -1):
                q = r['点'][端]; y, x = int(np.clip(round((q[1] + b.余) / 30), 0, b.h - 1)), int(np.clip(round((q[0] + b.余) / 30), 0, b.w - 1)); 旧 = nd_近(埋, y, x, 3)
                if 隔 is None or not 旧 or b.W[y, x] or 隔[y, x] * b.r > 1800 or 隔[y, x] < 1.2: continue
                tx, ty = ii[y, x] * 30 - b.余, jj[y, x] * 30 - b.余; L = math.hypot(tx - q[0], ty - q[1]); n_ = max(1, round(L / 110)); ux, uy = (tx - q[0]) / L, (ty - q[1]) / L; 点 = []
                for t in range(1, n_ + 1): f = t / n_; o_ = math.sin(f * math.pi) * math.sin(f * 7 + q[0]) * min(40, L * .08); 点.append([round(q[0] + (tx - q[0]) * f - uy * o_ + (ux * 45 if t == n_ else 0)), round(q[1] + (ty - q[1]) * f + ux * o_ + (uy * 45 if t == n_ else 0)), round(q[2] * (1 - f), 1)])
                r['点'] = r['点'] + 点 if 端 == -1 else 点[::-1] + r['点']
    # ---- 村。海に落ちた村は、近くの浜へ寄せる（九百歩より離れるときと、ほかの村に重なるときは、無くす） ----
    村 = []; 岸隔 = nd.distance_transform_edt(~b.W) * 30; Zs = g_(b.Z, 2); gy, gx = np.gradient(Zs, b.r); 平 = np.hypot(gx, gy) < .09; 道点 = 線の隔(b, [r['点'] for r in 元['道']], 0) * b.倍
    for v in 元['村']:
        y, x = int(np.clip(round((v['y'] + b.余) / 30), 0, b.h - 1)), int(np.clip(round((v['x'] + b.余) / 30), 0, b.w - 1)); 要 = v['r'] * .75
        if 岸隔[y, x] >= 要 or not 新水[max(0, y - 6):y + 7, max(0, x - 6):x + 7].any(): 村.append(v); continue
        d = np.hypot(X - v['x'], Y - v['y']); 候 = (岸隔 >= 要 + 20) & 平 & (d < 900) & ~城円
        if v.get('道'): 候 &= 道点 < 60
        for o in 村 + [q for q in 元['村'] if q is not v]: 候 &= np.hypot(X - o['x'], Y - o['y']) > (o['r'] + v['r']) * 1.6
        if not 候.any(): 記.append(f"{v['名']} を無くした"); continue
        k = np.unravel_index(int(np.where(候, d, np.inf).argmin()), d.shape); v['x'], v['y'] = int(b.X[k[1]]), int(b.Y[k[0]]); 村.append(v); 記.append(f"{v['名']} を寄せた")
    元['村'] = 村
    # ---- 層へ戻す ----
    for 名k in ('板', '近', '遠'):
        L, a = 層[名k]; ys, xs = np.arange(L['h']) * L['s'] - L['余'], np.arange(L['w']) * L['s'] - L['余']; j, i = np.clip(np.round((ys + b.余) / 30).astype(int), 0, b.h - 1), np.clip(np.round((xs + b.余) / 30).astype(int), 0, b.w - 1); Zn, Zo = b.Z[j][:, i], Z0[j][:, i]; 変 = np.abs(Zn - Zo) > .12; a = a.copy(); a[変] = np.clip(np.floor(Zn[変] * b.倍 / L['刻'] + .5), -32000, 32000).astype(a.dtype); 層[名k] = (L, a)
    for 名ら, 新, 旧 in ((('水', '水近', '水遠'), b.W, W0), (('林', '林近', '林遠'), b.F & ~b.W, F0)):
        for 名k in 名ら: L, a = 層[名k]; ys, xs = np.arange(L['h']) * L['s'] - L['余'], np.arange(L['w']) * L['s'] - L['余']; j, i = np.clip(np.floor((ys + b.余) / 30 + .5).astype(int), 0, b.h - 1), np.clip(np.floor((xs + b.余) / 30 + .5).astype(int), 0, b.w - 1); n_, o_ = 新[j][:, i], 旧[j][:, i]; 変 = n_ != o_; a = a.copy(); a[変] = n_[変]; 層[名k] = (L, a)
    return True, b
def 水路を探す(b, 元):
    """上流の無い、幅のわりに短い水路の名"""
    捨 = []; H, W_ = b.W.shape; 城 = isinstance(元.get('城'), dict); 端余 = 0
    for r in 元['川']:
        if r.get('河原') or r['幅'] <= 13: continue
        P = []
        for a, c in zip(r['点'], r['点'][1:]): N = max(1, int(math.hypot(c[0] - a[0], c[1] - a[1]) // 20)); P += [(a[0] + (c[0] - a[0]) * i / N, a[1] + (c[1] - a[1]) * i / N) for i in range(N)]
        P.append(tuple(r['点'][-1][:2])); 陸 = [not b.W[int(np.clip(round((y + b.余) / 30), 0, H - 1)), int(np.clip(round((x + b.余) / 30), 0, W_ - 1))] for x, y in P]; 長, 続 = sum(陸) * 20, False
        for t in (0, len(P) - 1):
            x, y = P[t]
            if not 陸[t]: continue
            if not (端余 <= x <= 元['FW'] - 端余 and 端余 <= y <= 元['FH'] - 端余): 続 = True; continue      # 盤の外へ続く
            近 = min((math.hypot(q[0] - x, q[1] - y) for o in 元['川'] if o is not r for u, v in zip(o['点'], o['点'][1:]) for s in range(9) for q in [(u[0] + (v[0] - u[0]) * s / 8, u[1] + (v[1] - u[1]) * s / 8)]), default=9e9)
            if 近 < 150: 続 = True
        if 長 < 100 or (not 続 and 長 < 10 * r['幅']): 捨.append(r['名'])
    return 捨
def nd_近(m, y, x, k): return m[max(0, y - k):y + k + 1, max(0, x - k):x + k + 1].any()
def 書く(元, 層, 先):
    os.makedirs(先, exist_ok=True)
    for L in 元['層']: 層[L['名']][1].tofile(f"{先}/{L['名']}.bin")
    json.dump(元, open(f'{先}/moto.json', 'w', encoding='utf8'), ensure_ascii=False)
def 一枚(引):
    名, 決, 素, 出 = 引; 記 = []
    try:
        元, 層 = 読む(f'{素}/{名}'); 変, b = 直す(元, 層, 決, 記)
        if 変: 書く(元, 層, f'{出}/{名}')
        return 名, 変, 記
    except Exception as e:
        import traceback; return 名, None, [traceback.format_exc()[-600:]]
if __name__ == '__main__':
    from multiprocessing import Pool
    決 = json.load(open(sys.argv[1], encoding='utf8')); 素, 出 = sys.argv[2], sys.argv[3]; 名ら = sys.argv[4:] or sorted(os.listdir(素)); 数 = int(os.environ.get('NARABI', '2')); 変 = 0; 録 = {}
    with Pool(数) as p:
        for 名, 済, 記 in p.imap_unordered(一枚, [(n, 決, 素, 出) for n in 名ら], 2):
            録[名] = [済, 記]; 変 += bool(済)
            if 済 is None: print('★', 名, 記[0], flush=True)
            elif len(名ら) < 40 and 済: print(名, ' / '.join(記), flush=True)
    json.dump(録, open(f'{出}/kiroku.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0); print(f'直した盤 {変} / {len(名ら)}')

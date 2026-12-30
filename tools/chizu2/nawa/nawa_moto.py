# 城の縄張りを、実際の土地の形に沿わせて作る。
#   python3 nawa.py <土地の置き場（ji2）> <出す先> [城id,…|-] [始 飛び]
# 遊ぶ人の申し出：「当時の形がわかるものはそれで、今の形しかわからないものはそれを元に、それもわからないときは既存のものを地形に合わせて、でいいかなと思いますね。」
# これは三つめ（形の分からない城）のための手。今のゲームの縄張り（層の数・名・門・堀の種）を受け継ぎ、曲輪の輪郭だけを土地に沿わせる。
#   一、本丸の芯を、城の所のそばのいちばん高い所に置く（平らな土地では、もとの所）
#   二、芯から、緩い所は安く、急な所・低い所・水は高くつく道のりを量り、近い所から順に、本丸・二の丸・三の丸…の広さぶんを取る（尾根や段丘の形になる）
#   三、内の曲輪から外へ、塀を重ねていく。外の曲輪が細くしか残らない側（急な斜面）は、塀を一つにする
#   四、門は、もとの向きに近く、外が緩く、前に隊の立てる所のある、まっすぐな辺に据える
#   五、曲輪を高さで段に分け、堀は、外が緩い側にだけ掘る
# 所は城の芯からの歩（八歩刻みの土地）。高さは盤の物差し（一が半メートル）。値は仮
身元 = id      # 下の回しで id を城の名に使うので、組み込みの id を別の名で取っておく
import sys, os, json, math, collections
import numpy as np
import shapely
from scipy import ndimage as nd
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from shapely.geometry import Polygon, MultiPolygon, Point, LineString
from shapely.ops import unary_union
from contourpy import contour_generator
S = 8.0
確か = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kaku.json')))
急の重み = float(os.environ.get('KYUU', 12))      # 門の先が、もとの土地で五割五分より急な所を避ける重み
決め = (lambda p: json.load(open(p, encoding='utf8')) if os.path.exists(p) else {})(os.environ.get('KIME') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kime.json'))

def 読む(置き場, id):
    J = json.load(open(f'{置き場}/{id}.json', encoding='utf8')); H = np.fromfile(f'{置き場}/{id}.bin', np.float32).reshape(J['gh'], J['gw']).astype(float)
    水 = np.zeros(H.shape, bool); p = f'{置き場}/{id}.mizu'
    if os.path.exists(p):
        a = np.fromfile(p, np.uint8)
        if a.size == H.size: 水 |= a.reshape(H.shape) > 0
    R = J['R']; Y, X = np.mgrid[0:H.shape[0], 0:H.shape[1]]; X = X * S - R; Y = Y * S - R; 川 = np.full(H.shape, 1e9); 小川 = np.full(H.shape, 1e9)      # 小川 … 幅九歩に足りない流れ（山と丘の城だけが避ける。平城では、堀が受ける）
    for r in J['川']:
        P = np.array(r['節'], float) - R
        if len(P) < 2: continue
        # 川の線からの隔たり（幅の半分を引く）
        for (ax, ay), (bx, by) in zip(P[:-1], P[1:]):
            if min(ax, bx) > R + 200 or max(ax, bx) < -R - 200 or min(ay, by) > R + 200 or max(ay, by) < -R - 200: continue
            i0, i1 = int(max(0, (min(ax, bx) - 260 + R) / S)), int(min(H.shape[1], (max(ax, bx) + 260 + R) / S + 1)); j0, j1 = int(max(0, (min(ay, by) - 260 + R) / S)), int(min(H.shape[0], (max(ay, by) + 260 + R) / S + 1))
            if i0 >= i1 or j0 >= j1: continue
            x, y = X[j0:j1, i0:i1], Y[j0:j1, i0:i1]; dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy or 1.0; t = np.clip(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1)
            d = np.hypot(x - ax - dx * t, y - ay - dy * t) - r['幅'] / 2; F = 小川 if r['幅'] < 9 else 川; F[j0:j1, i0:i1] = np.minimum(F[j0:j1, i0:i1], d)
    return J, H, 水, 川, X, Y, 小川

遠い = lambda m: nd.distance_transform_edt(m) * S          # 真の升の、縁からの隔たり
def 太らす(m, r): return m | (nd.distance_transform_edt(~m) * S <= r) if m.any() else m
def 細らす(m, r): return nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] * S > r
def 開く(m, r): a = 細らす(m, r); return m & 太らす(a, r + S * 0.5) if a.any() else a
def 閉じる(m, r): return ~細らす(~細らす(~m, r), r) if False else (nd.distance_transform_edt(np.pad(太らす(m, r), 1, constant_values=True))[1:-1, 1:-1] * S > r) | m
def 芯のかたまり(m, j, i):
    札, n = nd.label(m)
    if not n: return m
    if not 札[j, i]:
        d = nd.distance_transform_edt(~m, return_indices=True)[1]; j, i = d[0][j, i], d[1][j, i]
    return nd.binary_fill_holes(札 == 札[j, i])

def 輪郭(m, X, Y, 粗=11.0, ぼかし=1.4):
    F = nd.gaussian_filter(np.pad(m, 2).astype(float), ぼかし); x = np.arange(F.shape[1]) * S + X[0, 0] - 2 * S; y = np.arange(F.shape[0]) * S + Y[0, 0] - 2 * S
    L = contour_generator(x, y, F).lines(0.5); L = [Polygon(p) for p in L if len(p) >= 4]
    if not L: return None
    P = max(L, key=lambda p: p.area); P = P.simplify(粗); return P if P.is_valid else P.buffer(0)

def 一枚(P):
    if P.is_empty: return None
    if isinstance(P, Polygon): return Polygon(P.exterior)
    L = [q for q in getattr(P, 'geoms', []) if isinstance(q, Polygon)]
    return Polygon(max(L, key=lambda q: q.area).exterior) if L else None

def 清め(P):
    """自分に触れたり重なったりする輪郭を、正しい一枚の形にする"""
    q = 一枚(shapely.make_valid(shapely.set_precision(P, 0.5))) if P is not None else None
    if q is None or q.area < P.area * 0.9: q = 一枚(P.buffer(0)) or P
    return q

def 点を整える(P, 短=30.0, 尖=52.0, 守る=()):
    """短い辺と尖った角をなくす。守る … 動かさない点（門の辺の端）"""
    L = [tuple(map(float, p)) for p in P.exterior.coords[:-1]]; 守 = {(round(a), round(b)) for a, b in 守る}; 守か = lambda p: (round(p[0]), round(p[1])) in 守
    for _ in range(400):
        n = len(L)
        if n <= 5: break
        # いちばん短い辺
        k = min(range(n), key=lambda i: math.dist(L[i], L[(i + 1) % n]) + (1e6 if 守か(L[i]) and 守か(L[(i + 1) % n]) else 0)); a, b = L[k], L[(k + 1) % n]; d = math.dist(a, b)
        if d < 短 and not (守か(a) and 守か(b)):
            p, q = L[(k - 1) % n], L[(k + 2) % n]; 新 = None
            if 守か(a): 新 = a
            elif 守か(b): 新 = b
            else:
                # 両隣の辺を延ばして交わる所。遠ければ中点
                x1, y1, x2, y2, x3, y3, x4, y4 = *p, *a, *q, *b; den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); 新 = m
                if abs(den) > 1e-6:
                    X = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / den; Y = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / den
                    if math.dist((X, Y), m) < 短 * 0.9: 新 = (X, Y)
            i, j = sorted([k, (k + 1) % n]); L2 = [v for t, v in enumerate(L) if t not in (i, j)]; L2.insert(i if j == i + 1 else 0 if False else (i if j == i + 1 else len(L2)), 新); L = L2; continue
        # 尖った角・ほとんどまっすぐな角
        尖番 = None; 値 = 1e9
        for i in range(n):
            a, b, c = L[i - 1], L[i], L[(i + 1) % n]
            if 守か(b): continue
            u = (a[0] - b[0], a[1] - b[1]); v = (c[0] - b[0], c[1] - b[1]); A = math.degrees(math.acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1]) / ((math.hypot(*u) * math.hypot(*v)) or 1)))))
            w = A if A < 尖 else (300 - A if A > 174 else 1e9)
            if w < 値: 値 = w; 尖番 = i
        if 尖番 is None: break
        del L[尖番]
    Q = Polygon(L); return Q if Q.is_valid and Q.area > 0 else 一枚(Q.buffer(0)) or P

def 向き(P):      # 右回り（盤の y は下）にそろえる必要はない。ここでは反時計（数学の向き）で扱う
    return P if P.exterior.is_ccw else Polygon(list(P.exterior.coords)[::-1])

本の帳 = (lambda p: json.load(open(p, encoding='utf8')) if os.path.exists(p) else {})(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hon.json'))      # 本丸の所（経度・緯度）

class 作り手:
    帯の底 = 1.0e4
    def 本の芯(s):
        """本丸の所の表にある城なら、その所を、盤の芯からの歩（盤の向き）で返す"""
        q = 本の帳.get(s.id)
        if not q: return None
        e, v = (q['経'] - s.J['芯'][0]) * s.J['KX'] * 2, (s.J['芯'][1] - q['緯']) * s.J['KY'] * 2; return [(e, v), (v, -e), (-e, -v), (-v, e)][s.J['回']]
    def __init__(s, 置き場, id, 印=None):
        s.J, s.H, s.水, s.川, s.X, s.Y, s.小川 = 読む(置き場, id); s.id = id; s.def_ = s.J['def']; s.k = 0.88 + s.def_ / 420; s.札 = []
        # kime.json の 急（門の先の急さを避ける重み）と 大手向（いちばん外の大手門を向ける方。盤の右・下の矢）。記録のある城にも効く
        s.急の重み = float(決め.get(id, {}).get('急', 急の重み)); 向 = 決め.get(id, {}).get('大手向')
        if 向: s.J['層'][0]['門'][0]['面'] = tuple(float(v) for v in 向)
        s.H15, s.H3, s.H5 = nd.gaussian_filter(s.H, 1.5), nd.gaussian_filter(s.H, 2.6), nd.gaussian_filter(s.H, 5); gy, gx = np.gradient(s.H3, S); s.斜 = np.hypot(gx, gy); s.隔 = np.hypot(s.X, s.Y)
        陸 = ~s.水; 輪 = (s.隔 > 500) & (s.隔 < 1050) & 陸; s.比高 = float(s.H5[s.番(0, 0)] - (np.percentile(s.H[輪], 30) if 輪.sum() > 200 else s.H.min()))
    番 = lambda s, x, y: (int(np.clip(round((y - s.Y[0, 0]) / S), 0, s.H.shape[0] - 1)), int(np.clip(round((x - s.X[0, 0]) / S), 0, s.H.shape[1] - 1)))
    def 高(s, x, y, F=None): return float(nd.map_coordinates(s.H15 if F is None else F, [[(y - s.Y[0, 0]) / S], [(x - s.X[0, 0]) / S]], order=1, mode='nearest')[0])
    def 高ら(s, P, F=None): P = np.asarray(P, float); return nd.map_coordinates(s.H15 if F is None else F, [(P[:, 1] - s.Y[0, 0]) / S, (P[:, 0] - s.X[0, 0]) / S], order=1, mode='nearest')
    def 塗る(s, P):
        """形の内の升"""
        from rasterio.features import rasterize
        from rasterio.transform import from_origin
        return rasterize([(P, 1)], s.H.shape, transform=from_origin(s.X[0, 0] - S / 2, 0, S, 1) if False else __import__('affine').Affine(S, 0, s.X[0, 0] - S / 2, 0, S, s.Y[0, 0] - S / 2), dtype='uint8').astype(bool)

    # ---- 一、芯 ----
    def 要害(s, R, 真=(0, 0)):
        """ところごとの、まわりの落ち方。近く（百四十歩までに二十八）と、少し先（二百六十歩までに四十五）で落ちる向きの割を、半分ずつ。R … 見る半径"""
        F = s.H3; h, w = F.shape; n = int(R / S) + 1; cj, ci = s.番(*真); 和 = np.zeros((2 * n + 1, 2 * n + 1)); J, I = np.mgrid[cj - n:cj + n + 1, ci - n:ci + n + 1]; J, I = np.clip(J, 0, h - 1), np.clip(I, 0, w - 1); 元 = F[J, I]
        for k in range(16):
            t = k * math.pi / 8; 低 = np.full(元.shape, 1e9)
            for r in range(40, 270, 20):
                低 = np.minimum(低, F[np.clip(np.round(J + math.sin(t) * r / S).astype(int), 0, h - 1), np.clip(np.round(I + math.cos(t) * r / S).astype(int), 0, w - 1)])
                if r == 140: 和 += np.clip((元 - 低) / 28, 0, 1) / 32
            和 += np.clip((元 - 低) / 45, 0, 1) / 32
        return 和, J, I
    def 芯を決める(s, 決=None):
        """城の所のそばで、まわりの落ちた高い所。尾根や山なら頂、台地なら崖の際。平らな土地では、もとの所のまま。決 … 人が見て決めた所"""
        def 量る():
            s.芯高 = s.H5[s.番(*s.芯)]; 陸 = ~s.水; D = np.hypot(s.X - s.芯[0], s.Y - s.芯[1]); 輪 = (D > 500) & (D < 1050) & 陸; s.比高 = float(s.芯高 - (np.percentile(s.H[輪], 30) if 輪.sum() > 200 else s.H.min()))
        if 決: s.芯 = (float(決[0]), float(決[1])); E, J, I = s.要害(24, s.芯); s.害 = float(E.max())
        else:
            R = 300 if 確か.get(s.id) == '名' else 440; E, J, I = s.要害(R); D = np.hypot(s.X[J, I], s.Y[J, I]); 高 = s.H5[J, I]; 可 = (D <= R) & ~s.水[J, I] & (s.川[J, I] > 80); 頂 = 高[可].max(); 値 = E + 0.55 * np.clip((高 - 頂) / 60, -1, 0) - 0.34 * D / R - 0.5 * np.clip(s.斜[J, I] - 0.35, 0, 1); 値[~可] = -9; k = np.unravel_index(int(値.argmax()), 値.shape); 元 = E.shape[0] // 2
            s.害 = float(E[k]); 移 = E[k] > 0.36 and 値[k] > 値[元, 元] + 0.06; s.芯 = (float(s.X[J[k], I[k]]), float(s.Y[J[k], I[k]])) if 移 else (0.0, 0.0)
            if not 移: s.害 = float(E[元, 元])
        量る(); s.平ら = s.害 < 0.40 and s.比高 < 28
        if s.平ら and not 決:
            水 = s.水 | (s.川 < 4); 要 = min(300, s.J['層'][-1]['hw'] * 0.8 + 60)
            if 水.any():
                離 = nd.distance_transform_edt(~水) * S; j, i = s.番(*s.芯)
                if 離[j, i] < 要: 可 = 離 >= 要; D = np.where(可, np.hypot(s.X, s.Y), 1e9); k = np.unravel_index(int(D.argmin()), D.shape); s.芯 = (float(s.X[k]), float(s.Y[k])) if D[k] < 900 else s.芯; 量る()
        return s.芯
    # ---- 二、道のり ----
    def 道のり(s, 始):
        if s.平ら: F = nd.gaussian_filter(s.H, 6); gy, gx = np.gradient(F, S); 斜 = np.hypot(gx, gy); c = 1 + np.minimum(12, (斜 / 0.34) ** 3)
        else: F = s.H3; c = 1 + np.minimum(12, (s.斜 / 0.26) ** 2)
        落 = s.芯高 - F; r = max(0, s.比高); d0, d1 = 12 + 0.10 * r + (14 if s.平ら else 0), 26 + 0.12 * r
        c = c * (1 + np.maximum(0, 落 - d0) / d1) * (1 + np.maximum(0, -落 - 10) / 10)
        禁 = 太らす(s.水, 40) | (s.川 < 44) | (False if s.平ら else s.小川 < 40) | ((np.abs(s.X - s.芯[0]) > min(1500, s.J['層'][0]['hw'] * 1.2 + 20)) | (np.abs(s.Y - s.芯[1]) > min(1500, s.J['層'][0]['hh'] * 1.2 + 20)) if s.平ら else (np.hypot(s.X - s.芯[0], s.Y - s.芯[1]) > 1250)); s.禁 = 禁
        平 = np.clip((r - 10) / 50, 0, 1); 斜め = 1.0 if s.平ら else 1.12 + 0.24 * 平; h, w = c.shape; N = h * w; id = np.arange(N).reshape(h, w); 行, 列, 重 = [], [], []
        c = np.where(禁, np.inf, c)
        for dj, di, L in ((0, 1, 1.0), (1, 0, 1.0), (1, 1, 斜め), (1, -1, 斜め)):
            a = id[:h - dj, max(0, -di):w - max(0, di)]; b = id[dj:, max(0, di):w - max(0, -di) if di < 0 else w]
            if di < 0: a = id[:h - dj, -di:]; b = id[dj:, :w + di]
            elif di > 0: a = id[:h - dj, :w - di]; b = id[dj:, di:]
            else: a = id[:h - dj, :]; b = id[dj:, :]
            v = (c.ravel()[a] + c.ravel()[b]) / 2 * L * S; ok = np.isfinite(v); 行.append(a[ok]); 列.append(b[ok]); 重.append(v[ok])
        G = csr_matrix((np.concatenate(重), (np.concatenate(行), np.concatenate(列))), shape=(N, N)); 源 = id[始 & ~禁]
        if not len(源): 源 = np.array([id[s.番(*s.芯)]])
        D = dijkstra(G, directed=False, indices=源, min_only=True).reshape(h, w); return D
    # ---- 広さの目当て（万歩²） ----
    def 目当て(s):
        L = [q['hw'] * q['hh'] * 4 / 1e4 for q in s.J['層']]; n = len(L); 山 = {2: [18, 4.6], 3: [38, 14, 4.4], 4: [58, 28, 12.5, 4.4]}[n]; k2 = s.k ** 2 / 1.0; w = 0.0 if s.平ら else float(np.clip(max((s.比高 - 14) / 70, (s.害 - 0.15) / 0.55), 0, 1)); w = w * w * (3 - 2 * w)
        平 = L
        return [math.exp(math.log(a) * (1 - w) + math.log(b * k2) * w) for a, b in zip(平, 山)], w

    # ---- 三、曲輪の入れ子 ----
    def 面ら(s, D, 広):
        """道のりの近い升から、広さぶんを取る。外から内へ"""
        v = np.sort(D[np.isfinite(D)].ravel()); 出 = []; 総 = len(v) * S * S / 1e4; 広 = [min(A, 総 * 0.96) for A in 広]
        for A in 広:
            k = min(len(v) - 1, int(A * 1e4 / S / S)); T = v[k]; 滑 = nd.gaussian_filter(np.where(np.isfinite(D), np.minimum(D, T * 2.2), T * 2.2), 2.2)
            m = (滑 <= T * 1.0) & ~s.禁; m = 閉じる(m, 34) & ~s.禁; m = 開く(m, 38); 出.append(芯のかたまり(m, *s.番(*s.芯)))
        for i in range(len(出) - 1, 0, -1): 出[i - 1] = 出[i - 1] | 出[i]
        return 出

    def 縁の点(s, P, 刻=12.0):
        """輪郭を刻みごとに歩いた点と、外向き（門の幅ほどの弦の向きから）"""
        E = 向き(P).exterior; n = max(12, int(E.length / 刻)); return E, np.linspace(0, E.length, n, endpoint=False)

    def 弦(s, P, q, w):
        """輪郭の道のり q のまわりを、長さ 2.3w のまっすぐな辺に直した形。返す：形, 門の所, 外向き, 辺の両端"""
        E = 向き(P).exterior; L = E.length; at = lambda t: np.array(E.interpolate(t % L).coords[0]); a, b = at(q - w * 1.05), at(q + w * 1.05); u = b - a; l = np.hypot(*u)
        if l < w * 1.35: return None
        u /= l; n = np.array([u[1], -u[0]]); c = at(q)                 # 反時計回りの輪郭では、進む向きの右が外
        半 = w * 1.16; T = np.arange(-w * 2.6, w * 2.6 + 1, 6.0); V = np.array([at(q + t) for t in T]) - c; U, W = V @ u, V @ n
        # 弦の両端（u が ±半 を初めて越える所）
        中 = len(T) // 2; i0 = next((i for i in range(中, -1, -1) if U[i] < -半), None); i1 = next((i for i in range(中, len(T)) if U[i] > 半), None)
        if i0 is None or i1 is None: return None
        内 = W[i0:i1 + 1]; v0 = float(np.percentile(内, 66)); 乱れ = float(内.max() - 内.min())
        A, B = c - u * 半 + n * v0, c + u * 半 + n * v0; t0, t1 = (q + T[i0]) % L, (q + T[i1]) % L
        X = [(E.project(Point(p)), p) for p in E.coords[:-1]]; 残 = [(t, p) for t, p in X if (t1 <= t <= t0 if t0 >= t1 else (t >= t1 or t <= t0))]
        残.sort(key=lambda z: (z[0] - t1) % L); Q = Polygon([tuple(A), tuple(B)] + [p for _, p in 残]) if len(残) >= 2 else None
        if Q is None or not Q.is_valid or abs(Q.area - P.area) > w * w * 2.6: return None
        return Q, (c + n * v0), n, (tuple(A), tuple(B)), 乱れ

    def 門を選ぶ(s, P, 門, 既, 外か, 帯隔=None, 口=None, 避=(), 向重=1.0, 許=None, 帯札=None):
        """もとの向きに近く、条件のよい所。既 … 同じ輪の、もう決めた門の所"""
        訳 = collections.Counter(); w = 門['w']; 面 = 門['面'] if isinstance(門['面'], (tuple, list)) else {'S': (0, 1), 'N': (0, -1), 'E': (1, 0), 'W': (-1, 0)}[門['面']]; E, Q = s.縁の点(P); L = E.length; cx, cy = P.centroid.coords[0]; 候 = []
        A = np.array([E.interpolate((q - w * 1.05) % L).coords[0] for q in Q]); B = np.array([E.interpolate((q + w * 1.05) % L).coords[0] for q in Q]); C = np.array([E.interpolate(q).coords[0] for q in Q]); u = B - A; l = np.hypot(u[:, 0], u[:, 1]); u = u / np.maximum(l, 1e-6)[:, None]; n = np.c_[u[:, 1], -u[:, 0]]
        for i, q in enumerate(Q):
            if l[i] < w * 1.5: 訳['短'] += 1; continue
            c, nn = C[i], n[i]; r = c - np.array(s.芯); 向 = r / (np.hypot(*r) or 1); a1 = math.degrees(math.acos(np.clip(向 @ np.array(面), -1, 1))); a2 = math.degrees(math.acos(np.clip(nn @ np.array(面), -1, 1))); 費 = 向重 * ((a1 / 70) ** 2 * 0.6 + (a2 / 70) ** 2 * 0.9)
            if any(math.dist(c, p) < (230 if 外か else 200) for p in 既): 訳['近'] += 1; continue
            if 許 is not None and not 許(c - nn * 42): 訳['別'] += 1; continue
            if any(math.dist(c, p) < 90 for p in 避): 費 += 1.2
            先 = np.array([c + nn * d + np.array([u[i][0], u[i][1]]) * e for d in (50, 95, 140, 190, 250) for e in (-40, 0, 40)]); 高 = s.高ら(先, s.H3).reshape(5, 3); 元 = s.高ら([c - nn * 14], s.H3)[0]
            if 外か:
                jj = [s.番(*p) for p in 先]; 水 = sum(bool(s.水[a]) or s.川[a] < 6 for a in jj)
                if 水: 費 += 0.9 * 水
                坂 = np.abs(高[:, 1] - 元) / np.array([50, 95, 140, 190, 250]); 費 += (max(坂) / 0.30) ** 2 * 0.9 + s.急の重み * max(0.0, max(坂) - 0.55) + (float(np.abs(高[:, 2] - 高[:, 0]).max()) / 80 / 0.4) ** 2 * 0.4
                if 口 is not None: 費 += min(3.0, 口[s.番(*(c + nn * 200))] / 900)
            else:
                # 前の帯の深さ
                深 = 0
                for d in range(12, 300, 8):
                    p = c + nn * d
                    if 帯隔[s.番(*p)] <= 0: break
                    深 = d
                if 深 < 92: 訳['浅'] += 1; continue
                if 帯札 is not None: 費 += 1.5 * (1 - 帯札[1].get(int(帯札[0][s.番(*(c + nn * min(深, 80) * 0.7))]), 0.0))
                費 += max(0, (190 - 深) / 60) ** 2 * 1.2 + (float(np.abs(高[:3] - 元).max()) / 60) ** 2 * 0.3
            候.append((費, q, i))
        候.sort(key=lambda z: z[0]); 訳['候'] = len(候)
        控 = None
        for 費, q, i in 候:
            r = s.弦(P, q, w)
            if r and r[4] < 46: return 費, r
            訳['弦無' if r is None else '弦乱'] += 1
            if r and 控 is None and r[4] < 72: 控 = (費 + 1, r)
        s.訳ら.append((門['名'], round(w), dict(訳))); return 控

    def 四角(s, 所, n, w0, w1, v0, v1): u = np.array([-n[1], n[0]]); 所 = np.array(所); return Polygon([tuple(所 + u * a + n * b) for a, b in ((-w0, v0), (w1, v0), (w1, v1), (-w0, v1))])

    def 通る域(s, 外P, 内P, 門ら):
        """塀と堀を除いて、隊の通れるかたまり。返す：札（〇は通れない）, 所からいちばん近い札を引く手"""
        外 = s.塗る(外P); 内 = s.塗る(内P)
        for g in 門ら: 内 = 内 | s.塗る(s.四角(g['所'], np.array(g['n']), g['w'] * 0.75 + 6, g['w'] * 0.75 + 6, -4, 34 * s.k + 6))
        do = nd.distance_transform_edt(np.pad(外, 1))[1:-1, 1:-1] * S; di = nd.distance_transform_edt(~内) * S; m = (do > s.手当['外隙']) & (di > s.手当['内隙']); 札, k = nd.label(細らす(m, s.手当['細']))
        if not k: return 札, lambda p, r=60: 0
        離, (jj, ii) = nd.distance_transform_edt(札 == 0, return_indices=True); 広 = np.where((離 * S <= 26) & m, 札[jj, ii], 0); 離2, (j2, i2) = nd.distance_transform_edt(広 == 0, return_indices=True)
        def 引く(p, r=60): j, i = s.番(*p); return int(広[j2[j, i], i2[j, i]]) if 離2[j, i] * S <= r else 0
        return 広, 引く

    def 通りを見る(s, 形, 門ら, 底=0):
        """内の門ごとに、塀の内を通って行ける外の層の門を調べる（門の 通 に番で持たせる）。返す：外から届かない門"""
        n = len(形); 届 = {身元(g) for g in 門ら if g['段'] == 底}; 無 = []
        for i in range(底 + 1, n):
            内門, 外門 = [g for g in 門ら if g['段'] == i], [g for g in 門ら if g['段'] == i - 1]; _, 引く = s.通る域(形[i - 1], 形[i], 内門)
            札外 = {身元(x): 引く(np.array(x['所']) - np.array(x['n']) * 46, 80) for x in 外門}
            for g in 内門:
                k = 引く(np.array(g['所']) + np.array(g['n']) * (34 * s.k + 44), 80); 通 = [x for x in 外門 if k and 札外[身元(x)] == k]; g['通元'] = 通
                if any(身元(x) in 届 for x in 通): 届.add(身元(g))
                else: 無.append(g)
        return 無

    def 作る(s):
        決 = 決め.get(s.id, {}); s.手当 = {'外隙': 20, '内隙': 42, '細': 9, **{k: v for k, v in 決.items() if k in ('外隙', '内隙', '細')}}; s.芯を決める(s.本の芯() or 決.get('芯')); 広, 山 = s.目当て(); 広 = [a * b for a, b in zip(広, 決.get('広', [1] * len(広)))]; L = s.J['層']; s.山 = 山
        幅k = 1 - 0.34 * 山; s.門幅 = lambda g: max(40.0, g['幅'] * 幅k)
        # 始めの形。平らな土地ほど、もとの本丸の四角に近く
        a, b = L[-1]['hw'], L[-1]['hh']; f = math.sqrt(広[-1] * 1e4 * (0.30 if not s.平ら else 0.42) / (4 * a * b)); 始 = (np.abs(s.X - s.芯[0]) <= max(16, a * f)) & (np.abs(s.Y - s.芯[1]) <= max(16, b * f)); s.D = s.道のり(始)
        面 = s.面ら(s.D, 広); s.面 = 面; 捨 = {(a, b) for a, b in 決.get('捨', [])}; 元札 = list(s.札)
        for 回 in range(7):
            s.札 = list(元札); 咎 = s.組む(面, 広, 捨); 新 = 咎 - 捨
            if not 新: break
            捨 |= 新
        for i, 名 in sorted(捨): s.札.append(f'{L[i]["名"]}の{名}は、外から届かないので省いた')
        return s

    def 広げた面(s, 面, 広, i, 率): return s.面ら(s.D, [広[i] * 率])[0]
    def 組む(s, 面, 広, 捨, 始=None, P0=None, 門0=None, 庭0=(), 形0=None):
        """曲輪の輪郭と門を、内から外へ決める。返す：外の門から届かない門（段, 名）の集まり"""
        n = len(広); L = s.J['層']; 咎 = set(); s.筋切れ = []; s.訳ら = []
        P = P0 or 点を整える(一枚(輪郭(面[-1], s.X, s.Y)), 34); 門ら = list(門0 or []); 形 = list(形0) if 形0 else [None] * n; 前庭 = list(庭0); 引く = None
        def 内の許し(i, j, 済):
            """段 i の門の j 番めが、内のどのかたまりへ開いてよいか"""
            if 引く is None: return None
            内門 = [g for g in 門ら if g['段'] == i + 1]; 主 = next((g['前'] for g in 内門 if g['大手']), 0); 全 = {g['前'] for g in 内門 if g['前']}
            if not j: 可 = {主} if 主 else 全
            else: 残 = 全 - 済; 可 = 残 or 全
            return (lambda p: 引く(p) in 可) if 可 else None
        def 確かめる(i, 済):
            for g in [g for g in 門ら if g['段'] == i + 1]:
                if g['前'] and g['前'] in 済: continue
                if g['大手']: s.筋切れ.append(L[i + 1]['名'])
                else: 咎.add((i + 1, g['名']))
        for i in range(n - 1 if 始 is None else 始, 0, -1):
            P = 清め(P); 形[i] = P; 内 = s.塗る(P); 率 = 1.0
            # 外の帯。細い所は落とす（塀を一つにする）。足りなければ、もう少し外まで取る
            for 回 in range(7):
                外面 = 面[i - 1] if 率 == 1.0 else s.広げた面(面, 広, i - 1, 率); 外面 = 外面 | 内
                帯 = 開く(外面 & ~内, 46); 札, m = nd.label(帯); 残 = np.zeros_like(帯)
                for k in range(1, m + 1):
                    q = 札 == k
                    if q.sum() * S * S >= s.帯の底 * 1.5 and (太らす(q, 14) & 内).sum() > 8: 残 |= q
                if 残.sum() * S * S >= max(2.6e4, 広[i - 1] * 1e4 * 0.30): break
                率 *= 1.22
            帯 = 残; 広がり = 太らす(帯, 26) & (帯 | 内 | 外面); 帯隔 = 遠い(np.pad(帯, 1))[1:-1, 1:-1]; 札, m = nd.label(帯); 最 = max([1] + [int((札 == k).sum()) for k in range(1, m + 1)]); 帯札 = (札, {k: float((札 == k).sum()) / 最 for k in range(1, m + 1)})
            # この層の門（奥の曲輪の門は、外の帯へ開く）
            既 = []; 庭 = []; 済 = set()
            for j, g in enumerate(L[i]['門']):
                if (i, g['名']) in 捨: continue
                G = dict(g, w=s.門幅(g) * (0.94 if i == n - 1 else 1)); 許 = 内の許し(i, j, 済); r = s.門を選ぶ(P, G, 既, False, 帯隔, 避=[p for p, _ in 前庭], 許=許, 帯札=帯札)
                if r is None:
                    if j: s.札.append(f'{L[i]["名"]}の{g["名"]}は、開く先の帯が無いので省いた'); continue
                    外隔 = 遠い(np.pad(~内 & ~s.水, 1))[1:-1, 1:-1]; r = None      # 帯に開けないなら、前庭を足す。尾根が細ければ門を狭める
                    for 狭 in (1, 0.8, 0.66):
                        G = dict(G, w=max(36.0, s.門幅(g) * 0.94 * 狭)); r = s.門を選ぶ(P, G, 既, False, 帯隔, 避=[p for p, _ in 前庭], 許=許, 帯札=帯札) or s.門を選ぶ(P, G, 既, False, 外隔, 向重=0.4, 許=許)
                        if r: break
                    r = r or s.門を選ぶ(P, G, 既, False, 外隔, 向重=0.2)
                    if r is None: s.札.append(f'★{L[i]["名"]}の大手を置けない'); s.筋切れ.append(L[i]['名']); continue
                    s.札.append(f'{L[i]["名"]}の大手の前に、曲輪を足した')
                費, (Q, 所, nn, 端, 乱) = r
                if j and 費 > (9 if '始' in g else 4.2): s.札.append(f'{L[i]["名"]}の{g["名"]}は、よい所が無いので省いた'); continue
                if 引く: 済.add(引く(np.array(所) - nn * 42))
                P = 清め(点を整える(Q, 30, 守る=[e for q in 門ら if q['段'] == i for e in q['端']] + list(端))); 既.append(tuple(所)); 庭.append((tuple(所), nn, G['w'])); 門ら.append(dict(段=i, 所=tuple(所), n=tuple(nn), w=G['w'], 名=g['名'], 面=g['面'], off=g['off'], 端=端, 大手=not j, 前=0))
            確かめる(i, 済); 形[i] = P; 足す = [s.四角(p, np.array(nn), w * 0.5 + 78, w * 0.5 + 78, -24, 168) for p, nn, w in 庭]; 前庭 = [(p, nn) for p, nn, _ in 庭]
            # 外の曲輪の形。門の開かないかたまりは、曲輪にしない
            帯形 = []; 札, m = nd.label(広がり); 前ら = [np.array(p) + np.array(nn) * d for p, nn, _ in 庭 for d in (60, 90)]
            for k in range(1, m + 1):
                q = 札 == k
                if q.sum() * S * S < s.帯の底 or (前ら and not any(太らす(q, 20)[s.番(*p)] for p in 前ら)): continue
                r = 輪郭(q, s.X, s.Y)
                if r is not None: 帯形.append(r.buffer(0))
            def 閉じて(帯形):
                合 = 一枚(unary_union([P] + 帯形 + 足す)); 合 = 一枚(合.buffer(20, join_style=2).buffer(-20, join_style=2)); 合 = 一枚(unary_union([合, P])); 守 = [c for c in P.exterior.coords]
                Pn = 点を整える(合, 34, 守る=[c for c in 守 if 合.exterior.distance(Point(c)) < 0.5]); return 一枚(unary_union([Pn, P])) if P.difference(Pn).area > 4 else Pn
            Pn = 閉じて(帯形); 段門 = [g for g in 門ら if g['段'] == i]; 広図, 引く = s.通る域(Pn, P, 段門)
            for g in 段門: g['前'] = 引く(np.array(g['所']) + np.array(g['n']) * (34 * s.k + 58))
            使う = {g['前'] for g in 段門 if g['前']}; 袋 = (広図 > 0) & ~np.isin(広図, list(使う))
            if 使う and 袋.sum() * S * S > 2500:
                # 門の開かない袋を落とす
                札n = np.where(np.isin(広図, list(使う)), 1, np.where(袋, 2, 0)); _, (jj, ii) = nd.distance_transform_edt(札n == 0, return_indices=True); 落 = (札n[jj, ii] == 2) & ~s.塗る(P); m2 = 開く(s.塗る(Pn) & ~落, 24) & ~s.塗る(P); 札2, k2 = nd.label(m2); 帯形 = []
                for k in range(1, k2 + 1):
                    q = 札2 == k
                    if q.sum() * S * S < 6e3 or not (q & (札n == 1)).any(): continue
                    r = 輪郭(太らす(q, 14) & s.塗る(Pn) & ~落, s.X, s.Y)
                    if r is not None: 帯形.append(r.buffer(0))
                Pn = 閉じて(帯形); 広図, 引く = s.通る域(Pn, P, 段門)
                for g in 段門: g['前'] = 引く(np.array(g['所']) + np.array(g['n']) * (34 * s.k + 58))
            P = 清め(Pn)
        # いちばん外の門
        P = 清め(P); 形[0] = P; 既 = []; 外道 = s.外道(P); 済 = set()
        for j, g in enumerate(L[0]['門']):
            G = dict(g, w=s.門幅(g)); 許 = 内の許し(0, j, 済); r = s.門を選ぶ(P, G, 既, True, 口=外道, 避=[p for p, _ in 前庭], 許=許)
            if r is None and not j:
                for 狭 in (1, 0.8, 0.66, 0.56):
                    G = dict(G, w=max(34.0, s.門幅(g) * 狭)); r = s.門を選ぶ(P, G, 既, True, 口=外道, 許=許, 向重=0.3)
                    if r: break
            if r is None:
                s.札.append(f'{"" if j else "★"}{L[0]["名"]}の{g["名"]}を置く辺が無い')
                if not j: s.筋切れ.append(L[0]['名'])
                continue
            費, (Q, 所, nn, 端, 乱) = r
            if j and 費 > (9 if '始' in g else 5.0 if j == 1 else 3.2): s.札.append(f'{L[0]["名"]}の{g["名"]}は、よい所が無いので省いた（{費:.1f}）'); continue
            if n > 1 and 形[1].difference(Q).area > 1: Q = 一枚(unary_union([Q, 形[1]]))
            if 引く: 済.add(引く(np.array(所) - nn * 42))
            守 = list(端) + [e for q in 門ら if q['段'] == 0 for e in q['端']] + ([c for c in 形[1].exterior.coords if Q.exterior.distance(Point(c)) < 0.5] if n > 1 else [])
            P = 清め(点を整える(Q, 34, 守る=守)); 既.append(tuple(所)); 門ら.append(dict(段=0, 所=tuple(所), n=tuple(nn), w=G['w'], 名=g['名'], 面=g['面'], off=g['off'], 端=端, 大手=not j, 費=費, 前=0))
        if n > 1: 確かめる(0, 済)
        if n > 1 and 形[1].difference(P).area > 1: P = 一枚(unary_union([P, 形[1]]))
        形[0] = P
        # 目を一歩にそろえて、入れ子を締める
        for i in range(n - 1, -1, -1):
            q = 一枚(shapely.set_precision(形[i], 1.0)) or 形[i]; 形[i] = q if i == n - 1 else (一枚(shapely.union(q, 形[i + 1], grid_size=1.0)) or q)
        s.形 = 形; s.門ら = 門ら
        if s.筋切れ: s.札.append('★大手の筋が切れる ' + '・'.join(s.筋切れ))
        return 咎

    def 外道(s, P):
        内 = s.塗る(P); c = (1 + np.minimum(20, (s.斜 / 0.2) ** 2)) * S; c = np.where(内 | s.水, np.inf, np.where(s.川 < 4, c * 4, c)); 粗 = c[::2, ::2]; h, w = 粗.shape; N = h * w; id = np.arange(N).reshape(h, w); 行, 列, 重 = [], [], []
        for a, b, L in ((id[:, :-1], id[:, 1:], 2), (id[:-1], id[1:], 2), (id[:-1, :-1], id[1:, 1:], 2.83), (id[:-1, 1:], id[1:, :-1], 2.83)):
            v = (粗.ravel()[a] + 粗.ravel()[b]) / 2 * L; ok = np.isfinite(v); 行.append(a[ok]); 列.append(b[ok]); 重.append(v[ok])
        G = csr_matrix((np.concatenate(重), (np.concatenate(行), np.concatenate(列))), shape=(N, N)); 縁 = np.unique(np.concatenate([id[-1], id[h * 3 // 4:, 0], id[h * 3 // 4:, -1]])); 縁 = 縁[np.isfinite(粗.ravel()[縁])]
        D = dijkstra(G, directed=False, indices=縁 if len(縁) else [id[h // 2, 0]], min_only=True).reshape(h, w); D = np.repeat(np.repeat(D, 2, 0), 2, 1)[:c.shape[0], :c.shape[1]]
        if D.shape != c.shape: D = np.pad(D, ((0, c.shape[0] - D.shape[0]), (0, c.shape[1] - D.shape[1])), mode='edge')
        最 = np.nanmin(np.where(太らす(内, 260) & ~太らす(内, 120) & np.isfinite(D), D, np.inf)); return np.where(np.isfinite(D), np.maximum(0, D - 最), 9000)

    def 四角のままか(s):
        """平らな土地で、どの層も、もとの四角とほとんど重なる城。今の縄張り（四角）のまま使う"""
        if not s.平ら: return False, 0
        値 = []
        for P, q in zip(s.形, s.J['層']):
            A = Polygon([(q['x'] - q['hw'], q['y'] - q['hh']), (q['x'] + q['hw'], q['y'] - q['hh']), (q['x'] + q['hw'], q['y'] + q['hh']), (q['x'] - q['hw'], q['y'] + q['hh'])]); 値.append(P.intersection(A).area / P.union(A).area)
        return min(値) > 0.86, min(値)

    # ---- 五、段・堀・書き出し ----
    def 台を割る(s):
        形, n, 出 = s.形, len(s.形), []
        for i in range(n):
            R = 形[i].difference(形[i + 1].buffer(0.1)) if i < n - 1 else 形[i]
            for q in ([R] if isinstance(R, Polygon) else [g for g in getattr(R, 'geoms', []) if isinstance(g, Polygon)]):
                if q.area < 2500: continue
                m = s.塗る(q); z = s.H15[m]
                if m.sum() < 30: continue
                p10, p90 = np.percentile(z, [8, 92]); 段数 = 1 if i == n - 1 or p90 - p10 < 22 else int(min(6, math.ceil((p90 - p10) / 20))); 切 = np.linspace(p10, p90, 段数 + 1); 切[0], 切[-1] = -1e9, 1e9; F = nd.gaussian_filter(s.H15, 3)
                for k in range(段数):
                    mk = m & (F >= 切[k]) & (F < 切[k + 1]) if 段数 > 1 else m
                    if 段数 > 1: mk = 開く(mk, 16)
                    札, c = nd.label(mk)
                    for t in range(1, c + 1):
                        a = 札 == t
                        if a.sum() * S * S < (4200 if 段数 > 1 else 2000): continue
                        r = 輪郭(a, s.X, s.Y, 粗=9)
                        if r is None: continue
                        r = 一枚(r)
                        if r is None or r.area < 2500: continue
                        出.append(dict(段=i, 形=点を整える(r, 24, 40), 高=float(np.percentile(z, 66)) if i == n - 1 else float(np.median(s.H15[a]))))
        return 出

    def 掘る側(s, P, 内P, 緩=11.0):
        """外の緩い辺。[(端, 端, 長さ, 掘るか)]"""
        E = list(向き(P).exterior.coords); 出 = []
        for a, b in zip(E[:-1], E[1:]):
            a, b = np.array(a), np.array(b); l = np.hypot(*(b - a))
            if l < 1: continue
            u = (b - a) / l; n = np.array([u[1], -u[0]]); M = [a + u * l * f for f in (0.2, 0.5, 0.8)]; 内 = np.median(s.高ら(M, s.H15)); 外 = np.median(s.高ら([p + n * d for p in M for d in (44, 66, 90)], s.H15)); 出.append((tuple(a), tuple(b), l, 内 - 外 < 緩, 内 - 外))
        return 出

    def 書く(s):
        形, J = s.形, s.J; n = len(形); 点, 番 = [], {}
        def 置く(p):
            k = (int(round(p[0])), int(round(p[1])))
            if k not in 番: 番[k] = len(点); 点.append([k[0], k[1]])
            return 番[k]
        def 輪(P):
            L = [置く(p) for p in 向き(P).exterior.coords[:-1]]; return [v for i, v in enumerate(L) if v != L[i - 1]]
        周 = [輪(P) for P in 形]; 平 = s.平ら; 構 = '平城' if 平 else '平山城' if s.比高 < 150 else '山城'; 層 = []; 元堀 = {'def': s.def_}
        for i, q in enumerate(J['層']):
            l = {'名': q['名'], '周': 周[i]}
            if i == 0:
                側 = s.掘る側(形[0], 形[1] if n > 1 else None); 全 = sum(e[2] for e in 側); 緩 = sum(e[2] for e in 側 if e[3]); 幅 = 38 * s.k * (0.55 if s.def_ < 40 else 0.9 if s.def_ < 56 else 1.1)
                if 平: l['堀'] = {'幅': int(round(幅)), '種': '水' if J['構'] != '山城' or 決め.get(s.id, {}).get('水堀') else '空'}
                elif 緩 < 全 * 0.10: l['堀'] = {'幅': 22, '種': '切岸'}
                else:
                    l['堀'] = {'幅': int(round(min(34, 24 + 緩 / 全 * 14))), '種': '空'}
                    if 緩 < 全 * 0.86: l['堀']['側'] = [[置く(a), 置く(b)] for a, b, L, 可, _ in 側 if 可 and (置く(a) != 置く(b))]
            elif i < n - 1 and not 平: l['堀'] = {'幅': 20, '種': '切岸'}
            層.append(l)
        芯 = [int(round((形[0].bounds[0] + 形[0].bounds[2]) / 2)), int(round((形[0].bounds[1] + 形[0].bounds[3]) / 2))]
        縄 = {'構': 構, '式': J['式'], '芯': 芯, '点': 点, '層': 層, '門': [{'段': g['段'], '所': [int(round(g['所'][0])), int(round(g['所'][1]))], '幅': int(round(g['w'] / s.k)), '名': g['名'], '開': 1 if (g['off'] <= 0) else -1, **({'大手': True} if g['大手'] else {})} for g in s.門ら]}
        if not 平: 縄['台'] = [{'段': q['段'], '周': 輪(q['形']), '高': int(round(q['高']))} for q in s.台を割る()]
        s.通りを見る(形, s.門ら)
        for j, g in enumerate(s.門ら):
            外 = [k for k, x in enumerate(s.門ら) if x['段'] == g['段'] - 1]; 通 = [k for k in 外 if any(s.門ら[k] is x for x in g.get('通元', ()))]
            if g['段'] and 通 != 外: 縄['門'][j]['通'] = 通
        s.縄 = 縄; return 縄

    # ---- 見る絵 ----
    def 絵(s, 先, 倍=0.42):
        from PIL import Image, ImageDraw, ImageFont
        H = s.H15; gy, gx = np.gradient(H, S); 光 = np.clip(0.72 + (-gx * 0.75 - gy * 0.75), 0.25, 1.25); lo, hi = np.percentile(H, [2, 99.5]); t = np.clip((H - lo) / max(30, hi - lo), 0, 1); C = np.stack([150 + 80 * t, 185 + 35 * t, 120 + 80 * t], -1) * 光[..., None]; C[s.水] = (90, 130, 170); C[s.川 < 0] = (90, 130, 170)
        間 = 20 if hi - lo > 160 else 10 if hi - lo > 60 else 4; 等 = np.floor(H / 間); 線 = (等 != np.roll(等, 1, 0)) | (等 != np.roll(等, 1, 1)); C[線] *= 0.86; im = Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)).resize((int(H.shape[1] * S * 倍), int(H.shape[0] * S * 倍)), Image.BILINEAR); d = ImageDraw.Draw(im); X = lambda p: ((p[0] - s.X[0, 0]) * 倍, (p[1] - s.Y[0, 0]) * 倍)
        色 = [(120, 60, 30), (170, 60, 40), (200, 40, 40), (230, 30, 30)]; P = s.縄['点']
        for q in s.縄.get('台', []): d.line([X(P[i]) for i in q['周'] + q['周'][:1]], fill=(255, 255, 255), width=1)
        for i, l in enumerate(s.縄['層']):
            d.line([X(P[j]) for j in l['周'] + l['周'][:1]], fill=色[i + 4 - len(s.縄['層'])], width=3)
            for a, b in l.get('堀', {}).get('側', []): d.line([X(P[a]), X(P[b])], fill=(40, 90, 220), width=5)
        for g in s.縄['門']: x, y = X(g['所']); d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(255, 220, 0) if g.get('大手') else (255, 255, 255), outline=(0, 0, 0))
        f = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf', 26); d.rectangle([0, 0, 520, 34], fill=(255, 255, 255)); d.text((6, 3), f"{s.J['名']} {s.縄['構']} 比高{s.比高:.0f} 害{s.害:.2f} 堅{s.def_}", font=f, fill=(0, 0, 0)); im.convert('RGB').save(先, quality=86)

if __name__ == '__main__':
    import time, traceback
    置き場, 先 = sys.argv[1:3]; L = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] != '-' else sorted(f[:-5] for f in os.listdir(置き場) if f.endswith('.json')); 始, 飛 = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1); os.makedirs(先, exist_ok=True)
    for id in L[始::飛]:
        t = time.time()
        try:
            s = 作り手(置き場, id); s.作る(); 縄 = s.書く(); 角, 重 = s.四角のままか(); 縄 = {**縄, **({'四角': 1} if 角 else {})}; s.札.insert(0, f'重{重:.2f}' + (' 四角のまま' if 角 else '')); json.dump(縄, open(f'{先}/{id}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); s.絵(f'{先}/{id}.jpg')
            print(id, s.J['名'], 縄['構'], f'比高{s.比高:.0f} 害{s.害:.2f} 芯({s.芯[0]:.0f},{s.芯[1]:.0f})', '広', '/'.join(f'{P.area / 1e4:.1f}' for P in s.形), '点', len(縄['点']), '台', len(縄.get('台', [])), '門', '/'.join(str(sum(1 for g in s.門ら if g['段'] == i)) for i in range(len(s.形))), f'{time.time() - t:.1f}s', '；'.join(s.札), flush=True)
        except Exception as e: print(id, '★', type(e).__name__, e, flush=True); traceback.print_exc()

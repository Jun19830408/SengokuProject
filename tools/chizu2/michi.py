# 街道ごとの戦場を、標高から決めて、書き付け（moto.py が読むもの）を作る。ふだんは michi.cjs が呼ぶ。
#   python michi.py <城と街道.json> <控えの置き場> <出す先の置き場> <城の id> <城の id> <名> [経度 緯度]
#   城と街道.json … { 城: { id: [名, 経度, 緯度, 国] }, 道: [[id, id, 里, 質]] }（data/castles.js と data/roads.js から michi.cjs が写す）
#   二つの城の間を、坂と水を避けて歩きやすい道筋で結び、その道の上で「ほどよい野と山がそろい、水の少ない所」を戦場に選ぶ。
#   経度と緯度を渡せば、そのあたりを戦場にする（名のある古戦場。場所は出典で確かめて koko.json に書く）。道筋が古戦場から千五百米の
#   内を通るなら、道筋はそのままに、古戦場にいちばん近い道の上を戦場のまん中にする（道を古戦場へ曲げると、盤のまん中で街道が折れる）。
#   それより離れていれば、古戦場を通る道筋に引き直して、古戦場そのものをまん中にする。
#   環境 KEIYU に「経度,緯度」を空けて並べれば、道筋をその所（峠など）に通す。戦場は、その道の上からいつもの決まりで選ぶ。
#   川筋は標高から水の集まりを量って拾い、村は平らで乾いた道の脇か山裾に置く（どちらも実際の川や村を写したものではない。おおよそ）。
#   標高 … AWS Terrain Tiles　今の水と森 … ESA WorldCover 2021 v200（CC BY 4.0）　いるもの：numpy・scipy・Pillow・rasterio
import json, math, os, sys, heapq, urllib.error, urllib.request, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import rasterio
from rasterio.windows import from_bounds
控, 出 = sys.argv[2:4]; D = json.load(open(sys.argv[1], encoding='utf8')); os.makedirs(控, exist_ok=True); os.makedirs(出, exist_ok=True)
g_ = nd.gaussian_filter
def 枚(z, x, y):
    p = f'{控}/{z}_{x}_{y}.png'
    if not os.path.exists(p):
        for k in range(4):
            try:
                r = urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', headers={'User-Agent': 'python-urllib'}); b = urllib.request.urlopen(r, timeout=40).read(); open(p + f'~{os.getpid()}', 'wb').write(b); os.replace(p + f'~{os.getpid()}', p); break
            except Exception as e:
                if k == 3: raise
                time.sleep(1 + k)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
class 地:
    """経緯度の囲みを、s 米おきの升に引き直した標高（北が上）"""
    def __init__(我, w, s, e, n, 刻, z):
        我.w, 我.n = w, n; m = (s + n) / 2 * math.pi / 180; 我.KX = 111412.84 * math.cos(m) - 93.5 * math.cos(3 * m); 我.KY = 111132.92 - 559.82 * math.cos(2 * m); 我.刻 = 刻
        N = 2 ** z; tx = lambda lo: (lo + 180) / 360 * N; ty = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * N
        x0, x1, y0, y1 = int(tx(w)), int(tx(e)), int(ty(n)), int(ty(s)); Q = [(z, x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]; 我.枚数 = len(Q)
        with ThreadPoolExecutor(8) as ex: A = list(ex.map(lambda q: 枚(*q), Q))
        c = x1 - x0 + 1; H = np.vstack([np.hstack(A[j * c:(j + 1) * c]) for j in range(y1 - y0 + 1)])
        我.gw, 我.gh = int((e - w) * 我.KX / 刻) + 1, int((n - s) * 我.KY / 刻) + 1; X, Y = np.meshgrid(np.arange(我.gw) * 刻, np.arange(我.gh) * 刻); lo = w + X / 我.KX; la = n - Y / 我.KY
        我.H = nd.map_coordinates(g_(H, .7), [((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * N - y0) * 256 - .5, ((lo + 180) / 360 * N - x0) * 256 - .5], order=1, mode='nearest').astype(np.float32)
        gy, gx = np.gradient(g_(我.H, 1.0), 刻); 我.斜 = np.hypot(gx, gy)
        我.覆 = 覆い(w, s, e, n, 我.gw, 我.gh)
    def 升(我, lo, la): return (lo - 我.w) * 我.KX / 我.刻, (我.n - la) * 我.KY / 我.刻
    def 経(我, i, j): return 我.w + i * 我.刻 / 我.KX, 我.n - j * 我.刻 / 我.KY
def 覆いの枚(名, 読む):
    """ESA WorldCover の一枚（三度四方）を開いて 読む(f) を返す。枚が無い（海ばかりの所。置き場が 404 を返す）ときだけ None。
    つながらないだけのときは、やり直してから誤りにする（海と取り違えない）"""
    U = f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{名}_Map.tif'
    for k in range(6):
        try:
            with rasterio.open('/vsicurl/' + U) as f: return 読む(f)
        except rasterio.errors.RasterioIOError:
            try: urllib.request.urlopen(urllib.request.Request(U, method='HEAD', headers={'User-Agent': 'python-urllib'}), timeout=30)
            except urllib.error.HTTPError as h:
                if h.code == 404: return None
            except Exception: pass
            if k == 5: raise
            time.sleep(2 + 3 * k)
def 覆い(w, s, e, n, gw, gh):
    """ESA WorldCover を、同じ升に粗く引く（枚をまたいでもよい）"""
    p = f'{控}/ooi_{w:.4f}_{s:.4f}_{e:.4f}_{n:.4f}_{gw}.npy'
    if os.path.exists(p): return np.load(p)
    O = np.zeros((gh, gw), np.uint8)
    for la in range(math.floor(s / 3) * 3, math.floor(n / 3) * 3 + 1, 3):
        for lo in range(math.floor(w / 3) * 3, math.floor(e / 3) * 3 + 1, 3):
            a, b, c, d = max(w, lo), max(s, la), min(e, lo + 3), min(n, la + 3)
            if a >= c or b >= d: continue
            i0, i1, j0, j1 = round((a - w) / (e - w) * gw), round((c - w) / (e - w) * gw), round((n - d) / (n - s) * gh), round((n - b) / (n - s) * gh)
            if i1 <= i0 or j1 <= j0: continue
            v = 覆いの枚(f'N{la:02d}E{lo:03d}', lambda f: f.read(1, window=from_bounds(a, b, c, d, f.transform), out_shape=(j1 - j0, i1 - i0)))
            O[j0:j1, i0:i1] = 80 if v is None else v
    t = f'{p}~{os.getpid()}.npy'; np.save(t, O); os.replace(t, p); return O
def 道筋(T, 始, 終, 水倍=14.0):
    """歩きやすさで最も安い道。坂と水を避ける"""
    H, h, w = T.H, T.gh, T.gw; 番 = np.arange(h * w).reshape(h, w); 水 = (T.覆 == 80); 海 = 水 & (H < 1.5); 倍 = np.where(水, 水倍, 1.0) * np.where(nd.uniform_filter(海.astype(np.float32), 9) > .9, 8, 1) * (1 + np.clip(T.斜 - .10, 0, 1) * 5); I, J, V = [], [], []
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):
        a = (slice(0, h - dy), slice(max(0, -dx), w - max(0, dx))); b = (slice(dy, h), slice(max(0, dx), w + min(0, dx))); L = math.hypot(dx, dy) * T.刻; s = np.abs(H[b] - H[a]) / L; c = L * (1 + 9 * s + 90 * s * s) * (倍[a] + 倍[b]) / 2; I.append(番[a].ravel()); J.append(番[b].ravel()); V.append(c.ravel())
    I, J, V = map(np.concatenate, (I, J, V)); G = coo_matrix((V, (I, J)), shape=(h * w, h * w)).tocsr(); (sx, sy), (ex, ey) = ((min(w - 1, max(0, round(p[0]))), min(h - 1, max(0, round(p[1])))) for p in (始, 終))
    _, P = dijkstra(G, directed=False, indices=番[sy, sx], return_predecessors=True); q = 番[ey, ex]; o = []
    while q >= 0 and q != -9999: o.append((q % w, q // w)); q = P[q]
    return np.array(o[::-1], float)
def 間引(P, ε):
    """折れ線の間引き（Douglas–Peucker）"""
    if len(P) < 3: return P
    a, b = P[0], P[-1]; d = b - a; L = np.hypot(*d) or 1; v = np.abs((P[:, 0] - a[0]) * d[1] - (P[:, 1] - a[1]) * d[0]) / L if L > 1e-6 else np.hypot(*(P - a).T); k = int(v.argmax())
    return np.vstack([a, b]) if v[k] < ε else np.vstack([間引(P[:k + 1], ε)[:-1], 間引(P[k:], ε)])
def 所を選ぶ(T, 道, 半=(4300, 2900)):
    """道の上で、ほどよい野と山がそろう所。両端（城の間近）は外す"""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(道, axis=0).T))] * T.刻; L = d[-1]; 端 = min(max(1800, L * .16), 5000, L * .36); 平 = ((T.斜 < .07) & (T.覆 != 80)).astype(np.float32); 水 = (T.覆 == 80).astype(np.float32); r = int(1500 / T.刻); 野 = nd.uniform_filter(平, 2 * r + 1, mode='constant'); 広水 = nd.uniform_filter(水, 2 * int(2600 / T.刻) + 1, mode='constant', cval=1); a, b = int(半[0] / T.刻), int(半[1] / T.刻)
    大 = nd.percentile_filter(T.H[::3, ::3], 94, size=(2 * b // 3 + 1, 2 * a // 3 + 1)); 小 = nd.percentile_filter(T.H[::3, ::3], 10, size=(2 * b // 3 + 1, 2 * a // 3 + 1)); 起 = 大 - 小; 良 = []
    for k in range(0, len(道), max(1, int(200 / T.刻))):
        if d[k] < 端 or d[k] > L - 端: continue
        x, y = map(int, 道[k]); q = 野[y, x]; z = 起[min(y // 3, 起.shape[0] - 1), min(x // 3, 起.shape[1] - 1)]; w = 広水[y, x]; t = d[k] / L; 点 = min(1, q / .45) * (1 if q < .8 else 1 - (q - .8) * 1.6) * (.25 + .75 * min(1, z / 170)) * (1 - .35 * abs(2 * t - 1)) * max(0, 1 - w * 2.2); 良.append((点, k, q, z, w, t))
    良.sort(reverse=True); return 良[0], d[良[0][1]], L
def 川筋(T, 窓, 数=6):
    """水の集まりを量って、川の筋を拾う。窓 … 升での囲み（盤と少し外）"""
    H = T.H.astype(np.float64).copy(); h, w = H.shape; 水 = T.覆 == 80; H[水] -= 2.0; F = np.full(h * w, np.inf); Z = H.ravel(); 先 = np.full(h * w, -1, np.int64); 済 = np.zeros(h * w, bool); 積 = []
    for i in range(w): 積 += [(Z[i], i), (Z[(h - 1) * w + i], (h - 1) * w + i)]
    for j in range(1, h - 1): 積 += [(Z[j * w], j * w), (Z[j * w + w - 1], j * w + w - 1)]
    for _, i in 積: 済[i] = True
    heapq.heapify(積); 順 = []; 隣 = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    while 積:
        z, i = heapq.heappop(積); 順.append(i); y, x = divmod(i, w)
        for dy, dx in 隣:
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w:
                k = yy * w + xx
                if not 済[k]: 済[k] = True; 先[k] = i; heapq.heappush(積, (max(Z[k], z + 1e-3), k))
    A = np.ones(h * w); 
    for i in reversed(順):
        if 先[i] >= 0: A[先[i]] += A[i]
    km = (T.刻 / 1000) ** 2; A *= km; x0, y0, x1, y1 = 窓; 内 = lambda i: x0 <= i % w <= x1 and y0 <= i // w <= y1; 閾 = float(os.environ.get("IKI", 4.0)); 源 = np.zeros(h * w, bool); 川升 = np.where(A >= 閾)[0]; 上 = {}
    for i in 川升:
        q = 先[i]
        if q >= 0: 上.setdefault(q, []).append(i)
    幅測 = nd.distance_transform_edt(水) * 2 * T.刻; 使 = {}; 出 = []
    # 窓の中を流れ出る口から、集まりの大きい枝を本流として遡る
    口 = [i for i in 川升 if 内(i) and (先[i] < 0 or not 内(先[i]))]; 待 = [(-A[i], i, None) for i in 口]; heapq.heapify(待)
    while 待 and len(出) < 数:
        a, i, 親 = heapq.heappop(待); 筋 = []; q = i
        while True:
            筋.append(q); 枝 = sorted((k for k in 上.get(q, []) if 内(k)), key=lambda k: -A[k])
            for k in 枝[1:]: heapq.heappush(待, (-A[k], k, (len(出), q)))
            if not 枝: break
            q = 枝[0]
        P = np.array([(k % w, k // w) for k in 筋[::-1]], float); 集 = float(A[i]); 
        if len(P) * T.刻 < 900: continue
        if 親: P = np.vstack([P, [(親[1] % w, 親[1] // w)]])
        広 = float(np.median([幅測[int(p[1]), int(p[0])] for p in P[::3]])); Q = np.stack([nd.gaussian_filter1d(P[:, 0], 2.2, mode='nearest'), nd.gaussian_filter1d(P[:, 1], 2.2, mode='nearest')], 1); Q[0], Q[-1] = P[0], P[-1]; 出.append(dict(集=集, P=Q, 親=親[0] if 親 else None, 広=広))
    return 出, 水
if __name__ == '__main__':
    t0 = time.time(); a, b, 名 = sys.argv[4:7]; 指 = [float(v) for v in sys.argv[7:9]]; A, B = D['城'][a], D['城'][b]; 種 = next((r[3] for r in D['道'] if {r[0], r[1]} == {a, b}), '街道'); FWm, FHm = float(os.environ.get('HABA', 9000)), float(os.environ.get('TAKE', 6000))
    余 = .085; T = 地(min(A[1], B[1]) - 余, min(A[2], B[2]) - 余, max(A[1], B[1]) + 余, max(A[2], B[2]) + 余, 60, 11)
    経る = [T.升(A[1], A[2]), *[T.升(*map(float, q.split(','))) for q in os.environ.get('KEIYU', '').split()], T.升(B[1], B[2])]; P = np.vstack([道筋(T, p, q)[i > 0:] for i, (p, q) in enumerate(zip(経る, 経る[1:]))]); (点, k, 野, 起, 水, t), 着, L = 所を選ぶ(T, P); lo, la = T.経(*P[k]); 指の書き = ''
    if 指:
        px, py = T.升(*指); 離 = np.hypot(P[:, 0] - px, P[:, 1] - py) * T.刻; i = int(離.argmin())
        if 離[i] <= 1500:      # 道筋が古戦場のそばを通る。道筋はそのままに、古戦場にいちばん近い道の上を戦場にする
            lo, la = T.経(*P[i]); 着 = float(np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))][i] * T.刻); 指の書き = f'　古戦場 {指[0]:.4f},{指[1]:.4f} まで {離[i]:.0f}m（道筋はそのまま）'
        else:                  # 道筋が古戦場から離れている。指した所を通る道筋に引き直す（城から指した所まで、指した所からもう一つの城まで）
            lo, la = 指; P1, P2 = 道筋(T, T.升(A[1], A[2]), T.升(lo, la)), 道筋(T, T.升(lo, la), T.升(B[1], B[2])); P = np.vstack([P1, P2[1:]]); 着 = float(np.hypot(*np.diff(P1, axis=0).T).sum() * T.刻); L = float(np.hypot(*np.diff(P, axis=0).T).sum() * T.刻)
            指の書き = f'　古戦場をまん中に（もとの道筋から {離[i]:.0f}m。道筋を引き直した）'
    print(f'{A[0]}〜{B[0]}（{種}）　道のり {L/1000:.1f}km　戦場 {lo:.4f},{la:.4f}（{A[0]}から {着/1000:.1f}km）　野 {野:.2f}　起伏 {起:.0f}m　水 {水:.2f}　評 {点:.2f}' + 指の書き)
    KX, KY = T.KX, T.KY; w, e, n, s = lo - FWm / 2 / KX, lo + FWm / 2 / KX, la + FHm / 2 / KY, la - FHm / 2 / KY; 外 = 7000; U = 地(w - 外 / KX, s - 外 / KY, e + 外 / KX, n + 外 / KY, 40, 12)
    # 道：広い図の道筋が窓に入る所と出る所を結んで、細かい升で引き直す
    G = np.array([T.経(*p) for p in P]); 内 = (G[:, 0] > w - .004) & (G[:, 0] < e + .004) & (G[:, 1] > s - .004) & (G[:, 1] < n + .004); ix = np.where(内)[0]; 道 = []
    if len(ix) > 5:
        R = np.vstack([道筋(U, U.升(*G[ix[0]]), U.升(lo, la)), 道筋(U, U.升(lo, la), U.升(*G[ix[-1]]))[1:]]); R = np.stack([nd.gaussian_filter1d(R[:, 0], 2.0, mode='nearest'), nd.gaussian_filter1d(R[:, 1], 2.0, mode='nearest')], 1); 道.append({'名': '街道', '幅': {'街道': 7, '山道': 5, '難所': 4}.get(種, 6), '点': [[round(v, 5) for v in U.経(*p)] for p in 間引(R, .8)]})
    i0, j0 = U.升(w, n); i1, j1 = U.升(e, s); 川, 水升 = 川筋(U, (i0 - 12, j0 - 12, i1 + 12, j1 + 12), int(os.environ.get("KAZU", 6))); 川出 = []
    for i, r in enumerate(川):
        幅 = max(r['広'] * .55, 2.6 * r['集'] ** .42); 川出.append({'名': f'川{i+1}', '幅': round(min(260, max(5, 幅)), 1), **({'河原': round(min(420, 幅 * 2.3))} if r['集'] > 45 else {}), **({'先': f"川{r['親']+1}"} if r['親'] is not None and r['親'] < i else {}), '点': [[round(v, 5) for v in U.経(*p)] for p in 間引(r['P'], .7)]})
    # 村：平らで乾いた所。道の脇か、山裾
    平 = (U.斜 < .055) & ~nd.binary_dilation(水升, iterations=3); 川升 = np.zeros_like(平)
    for r in 川:
        for p in r['P']: 川升[int(np.clip(p[1], 0, U.gh - 1)), int(np.clip(p[0], 0, U.gw - 1))] = True
    隔川 = nd.distance_transform_edt(~川升) * 40; 道升 = np.zeros_like(平)
    if 道:
        for p in R: 道升[int(np.clip(p[1], 0, U.gh - 1)), int(np.clip(p[0], 0, U.gw - 1))] = True
    隔道 = nd.distance_transform_edt(~道升) * 40 if 道 else np.full(平.shape, 9999.); 裾 = nd.distance_transform_edt(U.斜 < .11) * 40; 近山 = nd.distance_transform_edt(~(U.斜 > .13)) * 40; 乱 = np.random.default_rng(7); 評 = np.where(平 & (隔川 > 70), np.exp(-((隔道 - 60) / 160) ** 2) * 1.2 + np.exp(-((近山 - 130) / 160) ** 2) * .8, 0) * (.75 + .5 * 乱.random(平.shape)); 評[:int(j0) + 8] = 0; 評[int(j1) - 8:] = 0; 評[:, :int(i0) + 8] = 0; 評[:, int(i1) - 8:] = 0; 村 = []; cx, cy = U.升(lo, la); yy, xx = np.mgrid[:U.gh, :U.gw]; 評[np.hypot(xx - cx, yy - cy) * 40 < 950] = 0
    for i in range(9):
        q = int(評.argmax()); v = 評.flat[q]
        if v < .5: break
        y, x = divmod(q, U.gw); 沿 = 隔道[y, x] < 130; 村.append({'名': f'村{i+1}', '所': [round(z, 5) for z in U.経(x, y)], 'r': 150 if 沿 and i < 2 else 95, **({'道': '街道', '宿': 1} if 沿 and not any(z.get('宿') for z in 村) else {})}); 評[np.hypot(xx - x, yy - y) * 40 < 1150] = 0
    if not 道:      # 窓に道筋が掛からないとき（まれ）。城から城への向きに、まっすぐな道を一本通す
        v = np.array([(B[1] - A[1]) * KX, (A[2] - B[2]) * KY]); v = v / (np.hypot(*v) or 1) * min(FWm, FHm) * .46; 道.append({'名': '街道', '幅': 6, '点': [[round(lo - v[0] / KX, 5), round(la + v[1] / KY, 5)], [round(lo, 5), round(la, 5)], [round(lo + v[0] / KX, 5), round(la - v[1] / KY, 5)]]})
    o = {'名': 名, '始': a, '終': b, '質': 種, '芯': [round(lo, 5), round(la, 5)], '西': round(w, 5), '東': round(e, 5), '北': round(n, 5), '南': round(s, 5), '川': 川出, '道': 道, '村': 村}; json.dump(o, open(f'{出}/{名}.kaki.json', 'w'), ensure_ascii=False, indent=1); print(f'　川 {len(川出)}（' + '、'.join(f"{r['集']:.0f}平方km" for r in 川) + f'）　村 {len(村)}　道の点 {len(道[0]["点"]) if 道 else 0}　{time.time()-t0:.0f}秒')

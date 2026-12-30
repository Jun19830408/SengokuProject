# 城ごとの戦場（城攻めの盤）の地形の元を起こす。ふだんは shiro.cjs が呼ぶ。
#   python shiro.py <城と街道.json> <控えの置き場> <出す先の置き場> <城の id> [城の id …]
#   城と街道.json … { 城: { id: { 名, 国, 経, 緯, 坂, 本: [ox, oy], 域r } }, 道: [[id, id, 里, 質]] }
#     経・緯 は城の所（shiro_koko.json）。坂 は構え（一 山城、〇.五五 平山城、〇 平城）、本 は縄張りの芯から本丸の芯までの寄せ（歩）、
#     域r は城山の円の半径（歩）。どちらも battle/castleMap.js の縄張りを、もとの防備で組んだもの
#   盤は 9000 歩 × 7800 歩、城の縄張りの芯は (4500, 2700)。合戦では、城の大きさに合わせて上と下を切り落として使う（battle/jitsu/shiroba.js）。
#   一歩は五十センチ（土地を、縦も横も高さも二倍に引き延ばす）。
#   城の縄張りは、五十人の列が動ける広さに描いてあって実際の城より大きい。土地を一歩一メートルで写すと、縄張りが山をまるごと
#   覆ってしまうため、土地のほうを二倍にして、城が山に載るようにした。
#   盤の下は、かならず寄せ手の側。実際のどの方角を下にするかは、城ごとに土地の形から選ぶ（回：〇 南、一 西、二 北、三 東）。
#   標高 … AWS Terrain Tiles　今の水と森 … ESA WorldCover 2021 v200（CC BY 4.0）　いるもの：numpy・scipy・Pillow・rasterio
#   川筋は標高から水の集まりを量って拾い、道は坂と水を避けて引く（どちらも実際の川や道を写したものではない。おおよそ）。
import json, math, os, sys, time
引数 = sys.argv[1:]; sys.argv = [sys.argv[0], *引数[:3]]
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from rasterio.windows import from_bounds
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from michi import 地, 間引, 川筋, 枚, 覆いの枚, g_, D, 控, 出
倍 = 2.0; FW, FH, CX, CY = 9000, 7800, 4500, 2700; 近余, 遠余 = 2400, 10650
滑 = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# 盤の所（歩。芯から u 右、v 下）と、実の隔たり（米。東 E、南 S）
表へ = [lambda u, v: (u, v), lambda u, v: (-v, u), lambda u, v: (-u, -v), lambda u, v: (v, -u)]
裏へ = [lambda E, S: (E, S), lambda E, S: (S, -E), lambda E, S: (-E, -S), lambda E, S: (-S, E)]
方名 = '南西北東'

def 覆いを読む(名, w, s, e, n, 細):
    """ESA WorldCover を、一度を 細 升に割った升で読む（枚をまたいでもよい。枚の無い所は海）。控えを使う"""
    p = f'{控}/{名}.npz'
    if os.path.exists(p):                                                     # 城の所を移したあとは、前の所の控えでは足りない。足りなければ取り直す
        q = np.load(p); b = q['b']; 余 = 300 / 111000
        if b[0] < w + 余 and b[1] < s + 余 and b[2] > e - 余 and b[3] > n - 余: return q['a'], b
    gw, gh = round((e - w) * 細), round((n - s) * 細); a = np.zeros((gh, gw), np.uint8)
    for la in range(math.floor(s / 3) * 3, math.floor(n / 3) * 3 + 1, 3):
        for lo in range(math.floor(w / 3) * 3, math.floor(e / 3) * 3 + 1, 3):
            q = max(w, lo), max(s, la), min(e, lo + 3), min(n, la + 3)
            if q[0] >= q[2] or q[1] >= q[3]: continue
            i0, i1, j0, j1 = round((q[0] - w) / (e - w) * gw), round((q[2] - w) / (e - w) * gw), round((n - q[3]) / (n - s) * gh), round((n - q[1]) / (n - s) * gh)
            if i1 <= i0 or j1 <= j0: continue
            v = 覆いの枚(f'N{la:02d}E{lo:03d}', lambda d: d.read(1, window=from_bounds(*q, d.transform), out_shape=(j1 - j0, i1 - i0))); a[j0:j1, i0:i1] = 80 if v is None else v
    b = np.array([w, s, e, n]); t = f'{p}~{os.getpid()}.npz'; np.savez(t, a=a, b=b); os.replace(t, p); return a, b

def 頂へ(lo, la, 坂):
    """山城と平山城は、近く（三百米。平山城は二百米）に峰があれば、そこを城の所とする。もとの所が峰つづきの肩なら動かさない"""
    if 坂 <= 0: return lo, la, 0.0
    KX, KY = 111412.84 * math.cos(math.radians(la)), 111000.0; R = 300 if 坂 >= 1 else 200; r = R + 260
    T = 地(lo - r / KX, la - r / KY, lo + r / KX, la + r / KY, 10, 13); H = g_(T.H, 1.2); x, y = T.升(lo, la); yy, xx = np.mgrid[:T.gh, :T.gw]; 距 = np.hypot(xx - x, yy - y) * 10
    峰 = (H >= nd.maximum_filter(H, size=17) - 1e-6) & (距 <= R); 低 = nd.minimum_filter(H, size=31); 候 = [(H[j, i] - 距[j, i] * .06, i, j) for j, i in zip(*np.where(峰 & (H - 低 > 6)))]
    if not 候: return lo, la, 0.0
    _, i, j = max(候)
    if H[j, i] < H[int(np.clip(round(y), 0, T.gh - 1)), int(np.clip(round(x), 0, T.gw - 1))] + 2: return lo, la, 0.0
    a, b = T.経(i, j); return a, b, float(距[j, i])

def 一城(id):
    t0 = time.time(); c = D['城'][id]; 坂, 域r = c['坂'], c['域r']; lo, la, 動 = 頂へ(c['経'], c['緯'], 坂)
    # 広い図（四十米おき、城のまわり九キロ）。道筋・川筋・向きを、ここで決める
    KX, KY = 111412.84 * math.cos(math.radians(la)) - 93.5 * math.cos(3 * math.radians(la)), 111132.92 - 559.82 * math.cos(2 * math.radians(la)); r = 9000
    U = 地(lo - r / KX, la - r / KY, lo + r / KX, la + r / KY, 40, 12); 刻 = 40; h, w = U.gh, U.gw; 水 = U.覆 == 80; 芯x, 芯y = U.升(lo, la)
    yy, xx = np.mgrid[:h, :w]; E, S = (xx - 芯x) * 刻, (yy - 芯y) * 刻
    大水 = nd.binary_opening(水, iterations=3); 大水 = nd.binary_propagation(大水, mask=水)            # 二百四十米より広い水（盤では四百八十歩）
    # 城からの歩きの費え（坂と水を避ける）
    番 = np.arange(h * w).reshape(h, w); 倍率 = np.where(大水, 40.0, np.where(水, 5.0, 1.0)) * (1 + np.clip(U.斜 - .10, 0, 1) * 5); I, J, V = [], [], []
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):
        a = (slice(0, h - dy), slice(max(0, -dx), w - max(0, dx))); b = (slice(dy, h), slice(max(0, dx), w + min(0, dx))); L = math.hypot(dx, dy) * 刻; s = np.abs(U.H[b] - U.H[a]) / L; I.append(番[a].ravel()); J.append(番[b].ravel()); V.append((L * (1 + 9 * s + 90 * s * s) * (倍率[a] + 倍率[b]) / 2).ravel())
    I, J, V = map(np.concatenate, (I, J, V)); 費, 前 = dijkstra(coo_matrix((V, (I, J)), shape=(h * w, h * w)).tocsr(), directed=False, indices=番[int(round(芯y)), int(round(芯x))], return_predecessors=True); 費 = 費.reshape(h, w)
    def 辿る(i, j):
        q = 番[j, i]; o = []
        while q >= 0: o.append((q % w, q // w)); q = 前[q]
        return np.array(o, float)                                                                # 外から城へ
    # 向き。下にする方角ごとに、寄せ手の野（城山の外から盤の下の縁まで）の水・急な坂・道の費えを比べる
    点ら = []
    for 回 in range(4):
        u, v = 裏へ[回](E, S); u, v = u * 倍, v * 倍; 野 = (np.abs(u) < 3600) & (v > 域r) & (v < FH - CY); 縁 = (np.abs(u) < 2600) & (np.abs(v - (FH - CY - 250)) < 60)
        p水, p坂 = float(大水[野].mean()), float((U.斜[野] > .30).mean()); 陣 = (np.abs(u) < 2600) & (v > FH - CY - 1100) & (v < FH - CY); p陣 = float((大水[陣] | (U.斜[陣] > .22)).mean()); q = float(費[縁].min()) / ((FH - CY - 250) / 倍)
        点ら.append((p水 * 3.2 + p坂 * 1.6 + p陣 * 1.8 + max(0, q - 1.1) * .5 + (0, .06, .12, .06)[回], 回, p水, p坂, p陣, q))
    点, 回, p水, p坂, p陣, q費 = min(点ら) if c.get('回') is None else 点ら[c['回']]; 表 = 表へ[回]; 裏 = 裏へ[回]
    # 縄張りの芯。本丸の芯が、城の所（峰）に重なるように置く
    ox, oy = c['本'] if 坂 > 0 else (0, 0); dE, dS = 表(ox / 倍, oy / 倍); lo -= dE / KX; la += dS / KY; 芯x, 芯y = U.升(lo, la); E, S = (xx - 芯x) * 刻, (yy - 芯y) * 刻; bu, bv = 裏(E, S); bu, bv = bu * 倍 + CX, bv * 倍 + CY
    盤へ = lambda P: [(lambda e, s: (lambda u, v: (u * 倍 + CX, v * 倍 + CY))(*裏(e, s)))((x - 芯x) * 刻, (y - 芯y) * 刻) for x, y in P]
    # 道。まず盤の下の縁から城へ上る大手道、それから隣の城へ向かう道（同じ向きへ出るものは一本にまとめる）
    道, 出口, 通 = [], [], {}; 外へ = 4000
    def 足す(名, 幅, P, 継=True):
        """外から城へ向かう升の並び P を、道に足す。すでに道の通る升に出会ったら、そこで合わせる"""
        n = next((n for n, (x, y) in enumerate(P) if (x, y) in 通), None) if 継 else None; 切 = P if n is None else P[:n + 1]
        if len(切) < 4: return
        Q = np.array(盤へ(切)); Q = np.stack([nd.gaussian_filter1d(Q[:, 0], 1.6, mode='nearest'), nd.gaussian_filter1d(Q[:, 1], 1.6, mode='nearest')], 1)
        if n is not None: 親 = 道[通[tuple(P[n])]]['P']; Q[-1] = 親[np.argmin(np.hypot(*(親 - Q[-1]).T))]
        else: Q[-1] = 盤へ([P[-1]])[0]
        道.append(dict(名=名, 幅=幅, P=Q)); [通.setdefault(tuple(p), len(道) - 1) for p in 切]
    隣 = [(b if a == id else a, 質) for a, b, _, 質 in D['道'] if id in (a, b) and 質 != '海路']
    方ら = []
    for n, 質 in 隣:
        o = D['城'].get(n)
        if o: e, s = (o['経'] - lo) * KX, (la - o['緯']) * KY; 方ら.append((質 != '街道', math.hypot(e, s), n, 質, e, s))
    周 = np.maximum(np.abs(bu - CX) - 4500, np.maximum(-bv, bv - FH)); 輪 = (周 > 外へ) & (周 < 外へ + 100) & ~大水              # 盤の縁から四千歩の外
    for _, 遠, n, 質, e, s in sorted(方ら):
        評 = np.where(輪, 費 + np.hypot(E - e, S - s) * 1.25, np.inf); k = int(評.argmin())
        if not np.isfinite(評.flat[k]): continue
        x, y = k % w, k // w
        if any(math.hypot(x - a, y - b) * 刻 * 倍 < 2600 for a, b in 出口): continue
        出口.append((x, y)); 足す(n, {'街道': 7, '山道': 5, '難所': 4}.get(質, 6), [(int(a), int(b)) for a, b in 辿る(x, y)])
        if len(出口) >= 4: break
    # 大手道。盤の下の縁のまん中あたりを通って城へ上る道が、まだ無ければ足す（下の縁の、城へ歩きやすい所から。その外へも続ける）
    下 = [i for i, r_ in enumerate(道) for a, b in zip(r_['P'], r_['P'][1:]) if (a[1] - FH) * (b[1] - FH) <= 0 and abs(a[0] - CX) < 2700]
    if not 下:
        前縁 = np.abs(bv - (FH + 60)) < 45; 評 = np.where(前縁 & (np.abs(bu - CX) < 2700) & ~大水, 費 * (1 + (np.abs(bu - CX) / 5200) ** 2 * .35), np.inf); k = int(評.argmin())
        if np.isfinite(評.flat[k]):
            外倍 = np.where(bv < FH + 40, 60.0, 1.0); 費2, 前2 = dijkstra(coo_matrix((V * (外倍.ravel()[I] + 外倍.ravel()[J]) / 2, (I, J)), shape=(h * w, h * w)).tocsr(), directed=False, indices=k, return_predecessors=True); 評2 = np.where(輪 & (bv > FH + 外へ * .5), 費2.reshape(h, w), np.inf); q = int(評2.argmin()); 外道 = []
            if np.isfinite(評2.flat[q]):
                while q >= 0 and q != k: 外道.append((q % w, q // w)); q = 前2[q]
            足す('大手道', 7, 外道 + [(int(a), int(b)) for a, b in 辿る(k % w, k // w)])
    # 川筋。盤と、そのまわり少し
    内 = (bu > -3000) & (bu < FW + 3000) & (bv > -3000) & (bv < FH + 3000); js, is_ = np.where(内); 窓 = (is_.min(), js.min(), is_.max(), js.max()); os.environ['IKI'] = os.environ.get('IKI', '2.5'); 川, 水升 = 川筋(U, 窓, int(os.environ.get('KAZU', 14)))
    # 村。平らで乾いた所。道の脇か山裾。城山の円の内には置かない
    平 = (U.斜 < .06) & ~nd.binary_dilation(水升, iterations=2); 川升 = np.zeros_like(平); 道升 = np.zeros_like(平)
    for q in 川:
        for p in q['P']: 川升[int(np.clip(p[1], 0, h - 1)), int(np.clip(p[0], 0, w - 1))] = True
    隔川 = nd.distance_transform_edt(~川升) * 刻 * 倍; 逆 = lambda X, Y: (lambda e, s: (e / 刻 + 芯x, s / 刻 + 芯y))(*表((X - CX) / 倍, (Y - CY) / 倍))
    for r_ in 道:
        for X, Y in r_['P']: x, y = 逆(X, Y); 道升[int(np.clip(y, 0, h - 1)), int(np.clip(x, 0, w - 1))] = True
    隔道 = nd.distance_transform_edt(~道升) * 刻 * 倍 if 道 else np.full(平.shape, 9999.); 近山 = nd.distance_transform_edt(~(U.斜 > .13)) * 刻 * 倍; 乱 = np.random.default_rng(7); 芯距 = np.hypot(bu - CX, bv - CY)
    評 = np.where(平 & (隔川 > 90) & (芯距 > 域r + 330), np.exp(-((隔道 - 60) / 200) ** 2) * 1.2 + np.exp(-((近山 - 160) / 200) ** 2) * .8, 0) * (.75 + .5 * 乱.random(平.shape)); 村 = []; 盤内 = (bu > 260) & (bu < FW - 260) & (bv > 260) & (bv < FH - 260); 盤外 = (周 > 260) & (周 < 2400)
    for n in range(18):
        q = np.where(盤内 if n < 10 else 盤外, 評, 0); k = int(q.argmax()); v = q.flat[k]
        if v < .5: continue
        y, x = divmod(k, w); 沿 = 隔道[y, x] < 170; 村.append(dict(X=float(bu[y, x]), Y=float(bv[y, x]), r=130 if 沿 and n < 2 else 95, 沿=沿)); 評[np.hypot(bu - bu[y, x], bv - bv[y, x]) < 1300] = 0

    # ---- 標高の細かい下地（十米おき）と森（二十米おき） ----
    R = (max(CX, FH - CY, CY) + 遠余 + 400) / 倍 + 60; T = 地(lo - R / KX, la - R / KY, lo + R / KX, la + R / KY, 10, 13); H = T.H; gy, gx = np.gradient(g_(H, 5), 10); 重 = 滑(.045, .155, np.hypot(gx, gy)); 広 = H * 重 + g_(H, 9) * (1 - 重); 中x, 中y = T.升(lo, la)
    def 引く(F, 刻f, s, 余, σ):
        gw_, gh_ = math.ceil((FW + 2 * 余) / s) + 1, math.ceil((FH + 2 * 余) / s) + 1; X, Y = np.meshgrid(np.arange(gw_) * s - 余, np.arange(gh_) * s - 余); e, s_ = 表((X - CX) / 倍, (Y - CY) / 倍); F = g_(F, σ) if σ else F
        return nd.map_coordinates(F, [(s_ + 中y * 10) / 刻f, (e + 中x * 10) / 刻f], order=1, mode='nearest')
    層 = {'板': (30, 0, 1, 引く(広, 10, 30, 0, .6) * 倍), '近': (60, 近余, 2, 引く(広, 10, 60, 近余, 1.0) * 倍), '遠': (150, 遠余, 3, 引く(広, 10, 150, 遠余, 2.4) * 倍)}
    粗 = 広[::2, ::2]; gw2, gh2 = 粗.shape[1], 粗.shape[0]; W0, N0 = T.w, T.n; Xo, Yo = np.meshgrid(np.arange(gw2) * 20.0, np.arange(gh2) * 20.0); lo2, la2 = W0 + Xo / T.KX, N0 - Yo / T.KY
    C, (bw, bs, be, bn) = 覆いを読む(f'shiro_{id}_{回}', W0 - .004, float(la2.min()) - .004, float(lo2.max()) + .004, N0 + .004, 6000); 引覆 = lambda A, order=1, 外=0: nd.map_coordinates(A, [(bn - la2) / (bn - bs) * C.shape[0] - .5, (lo2 - bw) / (be - bw) * C.shape[1] - .5], order=order, mode='nearest')
    gy, gx = np.gradient(g_(粗, 1.2), 20); 斜 = g_(np.hypot(gx, gy), 2.2); 今 = 引覆(g_((C == 10).astype(np.float32), .6)); 大 = g_((今 > .5).astype(np.float32), 1.6); 森 = np.maximum(滑(.11, .19, 斜), 滑(.35, .62, 今) * 滑(.30, .55, 大)); 均 = g_(粗, .8); 谷高 = 均 - g_(nd.minimum_filter(均, 61), 8); 森 = np.maximum(森, 滑(34, 48, 谷高)); 閉 = nd.grey_closing(森, size=(9, 9)); 森 = np.maximum(森, 閉 * 滑(.07, .13, 斜))
    林層 = {k: (s, 余, 引く(森, 20, s, 余, σ) > .5) for k, (s, 余, σ) in {'林': (20, 0, 0), '林近': (60, 近余, .5), '林遠': (150, 遠余, 1.1)}.items()}
    # 海と湖と大河。三百米（盤では六百歩）に満たない水は除く（川は筋で表す）
    升y, 升x = (bn - bs) * KY / C.shape[0], (be - bw) * KX / C.shape[1]; 今水 = C == 80; 深芯 = nd.distance_transform_edt(今水, sampling=(升y, 升x)) > 150; 水層 = {}
    if 深芯.any():
        面 = 引覆(((nd.distance_transform_edt(~深芯, sampling=(升y, 升x)) <= 230) & 今水).astype(np.float32)); 水層 = {k: (s, 余, 引く(面, 20, s, 余, σ) > .5) for k, (s, 余, σ) in {'水': (30, 0, 0), '水近': (60, 近余, .4), '水遠': (150, 遠余, 1.0)}.items()}
        if not any(v.any() for _, _, v in 水層.values()): 水層 = {}
    # 川の水の位。筋に沿った低い所から、下るいっぽうになるように決める
    低 = nd.minimum_filter(g_(広, 2.0), 9); 位ら = {}; 川出 = []; 水面 = 面 if 水層 else None
    def 水の上(P):      # 盤の所の並びが、海・湖・大河の上か
        e, s = 表((P[:, 0] - CX) / 倍, (P[:, 1] - CY) / 倍); return nd.map_coordinates(水面, [(s + 中y * 10) / 20, (e + 中x * 10) / 20], order=1, mode='nearest') > .5 if 水面 is not None else np.zeros(len(P), bool)
    for i, q in enumerate(川):
        幅 = max(q['広'] * .55, 2.6 * q['集'] ** .42); P = 間引(q['P'], .55); B = np.array(盤へ(P)); 曲 = []; 番ら = []
        for n in range(len(B) - 1): 番ら.append(len(曲)); m = max(2, int(np.hypot(*(B[n + 1] - B[n])) / 20)); 曲 += [B[n] + (B[n + 1] - B[n]) * t / m for t in range(m)]
        番ら.append(len(曲)); 曲.append(B[-1]); 曲 = np.array(曲); e, s = 表((曲[:, 0] - CX) / 倍, (曲[:, 1] - CY) / 倍); z = nd.gaussian_filter1d(nd.map_coordinates(低, [s / 10 + 中y, e / 10 + 中x], order=1, mode='nearest'), 14, mode='nearest')
        親 = q['親'] if q['親'] is not None and q['親'] < i else None
        if 親 is not None: z[-1] = min(z[-1], 位ら[親][1][np.argmin(np.hypot(*(位ら[親][0] - 曲[-1]).T))])
        a = np.minimum.accumulate(z); b = np.maximum.accumulate(z[::-1])[::-1]; z = nd.gaussian_filter1d((a + np.minimum(b, z + 2)) / 2, 10, mode='nearest'); z = np.minimum.accumulate(z) - .6; 位ら[i] = (曲, z)
        # 海・湖・大河の上に掛かる所は落とし、水に入る一点までを残す（落とした所で、筋を分ける）
        濡 = 水の上(B); 点 = [[round(float(x)), round(float(y)), round(float(z[k]) * 倍, 1)] for (x, y), k in zip(B, 番ら)]; 走 = []; 今 = []
        for n, p in enumerate(点):
            if not 濡[n]:
                if not 今 and n: 今 = [点[n - 1]]
                今.append(p)
            elif 今: 今.append(p); 走.append(今); 今 = []
        if 今: 走.append(今)
        for m, P in enumerate(走):
            if len(P) > 2: 川出.append({'名': f'川{i+1}' + ('' if not m else f'の{m+1}'), '幅': round(min(260, max(5, 幅)), 1), **({'河原': round(min(420, 幅 * 2.3))} if q['集'] > 45 else {}), '点': P})
    道出 = [{'名': r_['名'], '幅': r_['幅'], '点': [[round(float(x)), round(float(y))] for x, y in 間引(r_['P'], 14.0)]} for r_ in 道]
    村出 = [{'名': f'村{n+1}', 'x': round(v['X']), 'y': round(v['Y']), 'r': v['r']} for n, v in enumerate(村)]
    # 城の高さの目安：本丸の所の高さと、まわりの低い所（城山の円の外、六百歩）の高さ
    z頂 = float(nd.map_coordinates(g_(広, 2), [[表(ox / 倍, oy / 倍)[1] / 10 + 中y], [表(ox / 倍, oy / 倍)[0] / 10 + 中x]], order=1)[0]) * 倍; X, Y = np.meshgrid(np.arange(FW // 30 + 1) * 30, np.arange(FH // 30 + 1) * 30); 距 = np.hypot(X - CX, Y - CY); 帯 = (距 > 域r) & (距 < 域r + 700); z低 = float(np.percentile(層['板'][3][帯], 18))
    元 = {'名': f's_{id}', '芯': [round(lo, 5), round(la, 5)], 'KX': round(KX, 1), 'KY': round(KY, 1), 'FW': FW, 'FH': FH, '城': {'id': id, 'x': CX, 'y': CY, '回': 回, '倍': 倍, '頂': round(z頂), '低': round(z低)}, '層': [], '川': 川出, '道': 道出, '村': 村出, '外線': [-3000, -3000, FW + 3000, FH + 3000]}
    先 = f'{出}/{id}'; os.makedirs(先, exist_ok=True)
    for k, (s, 余, 刻_, F) in 層.items(): V = np.floor(F / 刻_ + .5).astype('<i2'); V.tofile(f'{先}/{k}.bin'); 元['層'].append({'名': k, 's': s, '余': 余, '刻': 刻_, 'w': V.shape[1], 'h': V.shape[0]})
    for n, (k, (s, 余, V)) in enumerate([*林層.items(), *水層.items()]): V.astype(np.uint8).tofile(f'{先}/{k}.bin'); 元['層'].append({'名': k, 's': s, '余': 余, '林': 1, **({'頭': 1} if k == '水' else {}), 'w': V.shape[1], 'h': V.shape[0]})
    json.dump(元, open(f'{先}/moto.json', 'w'), ensure_ascii=False)
    print(f"{id} {c['名']}　下は{方名[回]}（" + ' '.join(f'{方名[p[1]]}{p[0]:.2f}' for p in 点ら) + f"）　峰へ {動:.0f}m　頂 {z頂:.0f}歩 低 {z低:.0f}歩　水 {p水:.2f} 坂 {p坂:.2f}　川 {len(川出)} 道 {len(道出)} 村 {len(村出)}　水の層 {'有' if 水層 else '無'}　{time.time()-t0:.0f}秒", flush=True)

for id in 引数[3:]:
    try: 一城(id)
    except Exception as e: print(f'★ {id} {type(e).__name__}: {e}', flush=True); import traceback; traceback.print_exc()

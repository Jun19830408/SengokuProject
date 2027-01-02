# 七の八：並んで走る街道の線を合わせる。e7g_naosu.py の後に走らせる。
#   OKIBA=<置き場> python3 e7h_awaseru.py
#   置き場に要るもの＝michi.json・michi_moto.json・gun.json。出来た線は、置き場の michi.json に上書きする
#   道は一本ずつ引いて均すので、同じ谷を通る二本の線が、少しずれて二重に見えた。格の高い（街道・山道・難所の順）ほうの線に重ねて
#   一本にし、分かれ目だけを枝にする。ほかの街道を横切ってから別に城へ入る線は、横切った所でその街道に合わせて入れる
#   見せるためだけのもの。道のりと日数（src/data/roads.js）は変わらない
import heapq, json, math, time
import numpy as np
import shapely
from shapely.geometry import LineString, Point
from e7e_yokeru import *
t0 = time.time(); 点 = lambda r: np.array(r[3:], float).reshape(-1, 2); 陸 = [i for i, r in enumerate(前) if r[0] != 3]
手本 = [('ogaki', 'sawayama'), ('ogaki', 'odani'), ('shobata', 'nagoya')]      # 道筋の分かる街道（e7g_naosu.py の通り道）。ほかの線を、これに合わせる
近い, 並び, 端の並び, 切れ = 1.0, 2.0, 3.0, 1.0      # 重ねる隔たり・重ねる長さ（城に着く所では長めに取る）・続きとみる離れ（キロ）
目の長さ, 目の幅 = 16, 3.0      # 分かれてまたすぐ合わさる所（目の形）を一本にする、長さと隔たりの限り（キロ）
入る, 伸び, 余り, 離れ = 8, 1.15, 3.0, 3.6      # 横切った街道に合わせて城へ入れる所の、城までの近さ・伸びの限り・線の隔たりの限り（キロ）
KY = 21.8 / 3900 * 110.95
class 網:      # r のまわりの、もう決まった線を、交わる所で結んだ網。目盛はキロ
    def __init__(我, 線ら, kx):
        G = shapely.unary_union([LineString(P * [kx, KY]) for P in 線ら]); 我.片 = [np.array(g.coords) for g in (G.geoms if hasattr(G, 'geoms') else [G])]; 我.形 = [LineString(p) for p in 我.片]; 我.全 = G; 我.結 = {}; 我.木 = shapely.STRtree(我.形)
        for k, p in enumerate(我.片): L = 我.形[k].length; a, b = 我.節(p[0]), 我.節(p[-1]); 我.結.setdefault(a, []).append((b, L, k, 1)); 我.結.setdefault(b, []).append((a, L, k, -1))
    節 = staticmethod(lambda p: (round(float(p[0]), 3), round(float(p[1]), 3)))
    def 着く(我, p): k = int(我.木.nearest(Point(p))); return k, 我.形[k].project(Point(p))      # いちばん近い片と、その上の所
    def 路(我, A, B):      # 網の上を A から B へ行く、いちばん短い道（点の並び）
        (ka, sa), (kb, sb) = A, B; La, Lb = 我.形[ka].length, 我.形[kb].length
        if ka == kb: return 切り取る(我.片[ka], sa, sb)
        頭, 尻 = 我.節(我.片[ka][0]), 我.節(我.片[ka][-1]); q = [(sa, 0, 頭, None), (La - sa, 1, 尻, None)]; 数 = 2; 元 = {}; 距離 = {}; 終点 = {我.節(我.片[kb][0]): sb, 我.節(我.片[kb][-1]): Lb - sb}; 良 = (1e9, None)
        while q:
            d, _, n, 来 = heapq.heappop(q)
            if n in 距離 or d >= 良[0]: continue
            距離[n] = d; 元[n] = 来
            if n in 終点 and d + 終点[n] < 良[0]: 良 = (d + 終点[n], n)
            for m, L, k, 向 in 我.結[n]:
                if m not in 距離: heapq.heappush(q, (d + L, 数, m, (n, k, 向))); 数 += 1
        if 良[1] is None: return None
        n = 良[1]; 列 = [切り取る(我.片[kb], 0 if n == 我.節(我.片[kb][0]) else Lb, sb)]
        while 元[n]: m, k, 向 = 元[n]; 列.append(我.片[k][::向]); n = m
        列.append(切り取る(我.片[ka], sa, 0 if n == 頭 else La)); P = np.vstack(列[::-1]); return P[np.r_[True, np.hypot(*np.diff(P, axis=0).T) > 1e-6]]
def 切り取る(P, s, t):      # 折れ線の s から t まで
    if s > t: return 切り取る(P, t, s)[::-1]
    c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = lambda v: [np.interp(v, c, P[:, 0]), np.interp(v, c, P[:, 1])]; 内 = (c > s + 1e-6) & (c < t - 1e-6); return np.array([q(s), *P[内], q(t)])
長さ = lambda P: float(np.hypot(*np.diff(P, axis=0).T).sum())
def 返しを取る(P, 短=.45, 角=75):      # 合わせ目に出来た、短い折れ返りの点を取る（P はキロの目盛。両端は動かさない）
    while len(P) > 2:
        v = np.diff(P, axis=0); l = np.hypot(*v.T); a = np.degrees(np.arctan2(v[:, 1], v[:, 0])); t = np.abs((np.diff(a) + 180) % 360 - 180); 隣 = np.minimum(l[:-1], l[1:]); 悪 = np.flatnonzero((隣 < .02) | (隣 < 短) & (t > 角))
        if not len(悪): return P
        P = np.delete(P, 悪[np.argmin(隣[悪])] + 1, 0)
    return P
def 直せるか(r, 新):      # よその城へ新しく近づかないか
    後 = r[:3] + np.round(新, 1).ravel().tolist(); 前触 = {n for n, _ in 触れる(r)}; return None if any(n not in 前触 for n, _ in 触れる(後)) else 後
def 重ねる(r, 線ら, 記):      # 並んで走る所を、決まった線に重ねる
    kx = math.cos(math.radians(45.8 - 点(r)[:, 1].mean() / 3900 * 21.8)) * 111.32 * 22 / 3700; 倍 = np.array([kx, KY]); 前後 = [点(r)[0], 点(r)[-1]]
    for _ in range(12):      # 一つ重ねるごとに、線を引き直して見直す
        P = 点(r) * 倍; 近 = [Q for Q in 線ら if (Q.max(0) * 倍 > P.min(0) - 3).all() and (Q.min(0) * 倍 < P.max(0) + 3).all()]
        if not 近: return r
        N = 網(近, kx); c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; L = c[-1]; n = max(2, int(L / .1) + 1); q = np.linspace(0, L, n); X = np.stack([np.interp(q, c, P[:, 0]), np.interp(q, c, P[:, 1])], 1); d = shapely.distance(shapely.points(X), N.全); 刻 = L / (n - 1); 内 = d <= 近い; 直 = False; m = 0
        while m < n:
            if not 内[m]: m += 1; continue
            e = m; k = m + 1
            while k < n and k <= e + 切れ / 刻:
                if 内[k]: e = k
                k += 1
            i0, i1, m = m, e, e + 1; 頭, 尻 = i0 * 刻 < .3, (n - 1 - i1) * 刻 < .3; 長 = (i1 - i0) * 刻
            枝 = int(2.6 * 近い / 刻); 中ほど = d[i0 + (0 if 頭 else 枝):i1 + 1 - (0 if 尻 else 枝)]
            if 長 < (端の並び if 頭 or 尻 else 並び) or ((中ほど > .08).sum() * 刻 < .5 if len(中ほど) else d[i0:i1 + 1].min() < .15): continue      # もう重なっているか、枝・交わりの所だけが近い
            A, B = N.着く(P[0] if 頭 else X[i0]), N.着く(P[-1] if 尻 else X[i1]); R = N.路(A, B)
            if R is None: continue
            l = 長さ(R); 隔離 = shapely.distance(shapely.points(R), LineString(X[i0:i1 + 1])).max() if len(R) else 9
            if l < 1 or l > 1.2 * 長 + .5 or 隔離 > 近い + .5: 記['合わず'] += 1; continue
            # 分かれ目は、隔たりの二倍半の長さで斜めに寄せる
            u, v = (0 if 頭 else min(max(.4, 2.5 * d[i0]) / 2, l * .4)), (0 if 尻 else min(max(.4, 2.5 * d[i1]) / 2, l * .4)); 中 = 切り取る(R, u, l - v); s0, s1 = i0 * 刻 - u, i1 * 刻 + v
            列 = ([] if 頭 else [切り取る(P, 0, max(.05, s0))]) + [中] + ([] if 尻 else [切り取る(P, min(L - .05, s1), L)]); 新 = 返しを取る(np.vstack(列)) / 倍; 新[0], 新[-1] = 前後; 後 = 直せるか(r, 新)
            if 後 is None: 記['城'] += 1; continue
            if 後 == r: continue
            r = 後; 記['重ねた'] += 1; 記['長'] += 長; 直 = True; break
        if not 直: break
    return 目を潰す(r, 線ら, 倍, kx, 記)
def 目を潰す(r, 線ら, 倍, kx, 記):      # 街道から離れて、またすぐ同じ街道の筋へ戻る所を、街道に重ねる
    for _ in range(16):
        P = 点(r) * 倍; 近 = [Q for Q in 線ら if (Q.max(0) * 倍 > P.min(0) - 3).all() and (Q.min(0) * 倍 < P.max(0) + 3).all()]
        if not 近: return r
        N = 網(近, kx); c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; L = c[-1]; n = max(2, int(L / .1) + 1); q = np.linspace(0, L, n); 刻 = L / (n - 1); X = np.stack([np.interp(q, c, P[:, 0]), np.interp(q, c, P[:, 1])], 1); d = shapely.distance(shapely.points(X), N.全); 着 = np.flatnonzero(d < .06); 直 = False
        for i0, i1 in sorted(zip(着, 着[1:]), key=lambda v: v[0] - v[1]):      # 大きい目から
            長 = (i1 - i0) * 刻
            if i1 - i0 < 2 or 長 > 目の長さ or not .08 < d[i0:i1 + 1].max() <= 目の幅: continue
            R = N.路(N.着く(X[i0]), N.着く(X[i1])); l = 長さ(R) if R is not None else 1e9
            if l > 1.25 * 長 + .6 or shapely.distance(shapely.points(R), LineString(X[i0:i1 + 1])).max() > 目の幅: continue
            新 = 返しを取る(np.vstack(([切り取る(P, 0, (i0 - 1) * 刻)] if i0 > 1 else []) + [R] + ([切り取る(P, (i1 + 1) * 刻, L)] if i1 < n - 2 else []))) / 倍; 新[0], 新[-1] = 点(r)[0], 点(r)[-1]; 後 = 直せるか(r, 新)
            if 後 is None or 後 == r: continue
            r = 後; 記['目'].append(f'{名[r[1]]}―{名[r[2]]} {長:.1f}km'); 直 = True; break
        if not 直: return r
    return r
着け先 = {      # 城へ着く手前で、この街道のこの所（経度・緯度のあたり）に着けて、そこから先は街道に重ねる道（値は、着く城と、着ける所）
    ('matsugashima', 'ueno_iga'): ('matsugashima', (136.5115, 34.5865)),      # 初瀬街道は、松ヶ島の西の六軒で参宮街道に合わさっていた。帳に参宮街道は無いので、大河内から松ヶ島への街道に着ける
}
def 着ける(r, 線ら):
    if (r[1], r[2]) not in 着け先: return r
    城へ, (経, 緯) = 着け先[(r[1], r[2])]; 裏 = 城へ == r[2]; kx = math.cos(math.radians(緯)) * 111.32 * 22 / 3700; 倍 = np.array([kx, KY]); P = (点(r)[::-1] if 裏 else 点(r)) * 倍; J = np.array([(経 - 124.2) / 22 * 3700, (45.8 - 緯) / 21.8 * 3900]) * 倍
    N = 網([Q for Q in 線ら if (Q.max(0) * 倍 > P.min(0) - 3).all() and (Q.min(0) * 倍 < P.max(0) + 3).all()], kx); R = N.路(N.着く(P[0]), N.着く(J)); 外 = np.hypot(*(P - J).T); k = int(np.argmin(外)); k = next(m for m in range(k, len(P)) if 外[m] > 3)      # 着ける所から三キロより外の線につなぐ
    新 = 返しを取る(np.vstack([R, P[k:]])) / 倍; 新 = 新[::-1] if 裏 else 新; 新[0], 新[-1] = 点(r)[0], 点(r)[-1]; return r[:3] + np.round(新, 1).ravel().tolist()
def 入れる(r, 線ら, 記):      # ほかの街道を横切ってから別に城へ入る線を、横切った所で合わせる
    kx = math.cos(math.radians(45.8 - 点(r)[:, 1].mean() / 3900 * 21.8)) * 111.32 * 22 / 3700; 倍 = np.array([kx, KY])
    for 裏 in (False, True):
        P = 点(r)[::-1] * 倍 if 裏 else 点(r) * 倍; 近 = [Q for Q in 線ら if (Q.max(0) * 倍 > P.min(0) - 3).all() and (Q.min(0) * 倍 < P.max(0) + 3).all()]
        if not 近: continue
        N = 網(近, kx); c = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; 限 = min(入る, c[-1] * .4); q = np.arange(0, 限, .1); X = np.stack([np.interp(q, c, P[:, 0]), np.interp(q, c, P[:, 1])], 1); d = shapely.distance(shapely.points(X), N.全); 端 = N.着く(P[0])
        if N.形[端[0]].distance(Point(P[0])) > .05: continue
        for m in range(len(q) - 1, 19, -1):      # 城から遠いほうから
            if d[m] > .12 or (d[:m] > .3).sum() * .1 < 1.5: continue
            R = N.路(端, N.着く(X[m])); l = 長さ(R) if R is not None else 1e9
            if l > 伸び * q[m] + 余り or shapely.distance(shapely.points(R), LineString(X[:m + 1])).max() > 離れ: continue
            新 = 返しを取る(np.vstack([R, 切り取る(P, q[m] + .3, c[-1])])) / 倍; 新 = 新[::-1] if 裏 else 新; 新[0], 新[-1] = 点(r)[0], 点(r)[-1]; 後 = 直せるか(r, 新)
            if 後 is None: continue
            記['入れた'].append(f"{名[r[1]]}―{名[r[2]]}（{名[r[2] if 裏 else r[1]]}の手前{q[m]:.1f}km → 街道を{l:.1f}km）"); r = 後; break
    return r
def 点をそろえる(順番, 寄=.21, 幅=.18):      # 重なって走る線どうしに、同じ点を持たせる。地図は同じ線分を一度しか引かない（src/ui/zenkoku.js 引く区間）ので、片方にだけ点があると二重に描かれる。目盛は地図の目（約五百四十メートル）
    升, 代, 組 = {}, {}, lambda v: (round(float(v[0]), 1), round(float(v[1]), 1))
    def 寄せる(v):      # ごく近い点は、先に決まった点に寄せる
        if v in 代: return 代[v]
        x, y = int(v[0] / 寄), int(v[1] / 寄); 近 = min(((math.dist(v, w), w) for a in (-1, 0, 1) for b in (-1, 0, 1) for w in 升.get((x + a, y + b), ())), default=(9, None)); 代[v] = w = 近[1] if 近[0] <= 寄 else v
        if w == v: 升.setdefault((x, y), []).append(v)
        return w
    def 整える(P):      # 同じ点の続きと、行ってすぐ戻る所を取る
        後 = []
        for v in P:
            if 後 and 後[-1] == v: continue
            if len(後) > 1 and 後[-2] == v: 後.pop(); continue
            後.append(v)
        return 後
    for i in 順番:
        for v in (前[i][3:5], 前[i][-2:]): 寄せる(組(v))      # 城の所は動かさない
    線 = {i: 整える([寄せる(組(v)) for v in 点(前[i])]) for i in 順番}; 足した = 0
    for _ in range(8):
        区 = [(i, k) for i in 順番 for k in range(len(線[i]) - 1)]; 木 = shapely.STRtree([LineString(線[i][k:k + 2]) for i, k in 区]); 全 = sorted({v for P in 線.values() for v in P}); 挟む = {}
        for a, b in zip(*木.query(shapely.points(全), predicate='dwithin', distance=幅)):
            i, k = 区[b]; u, w, v = *線[i][k:k + 2], 全[a]
            if v != u and v != w: 挟む.setdefault((i, k), []).append(v)
        if not 挟む: break
        for i in {i for i, _ in 挟む}:
            新 = []
            for k, u in enumerate(線[i]): 新.append(u); 新 += sorted(挟む.get((i, k), []), key=lambda v: math.dist(u, v))
            足した += len(新) - len(線[i]); 線[i] = 整える(新)
    for i in 順番:
        assert 線[i][0] == 組(前[i][3:5]) and 線[i][-1] == 組(前[i][-2:]); 前[i] = 前[i][:3] + [c for v in 線[i] for c in v]
    print('点をそろえた：足した点', 足した, '残り', len(挟む))
記 = {'目': [], '重ねた': 0, '長': 0., '合わず': 0, '城': 0, '入れた': []}; 決 = []
順 = sorted(陸, key=lambda i: (前[i][0], (前[i][1], 前[i][2]) not in 手本, 距(城[前[i][1]], 城[前[i][2]])))
for i in 順: 前[i] = 着ける(重ねる(前[i], 決, 記), 決); 決.append(点(前[i]))
for n in range(len(順) - 1, -1, -1): i = 順[n]; 前[i] = 入れる(前[i], 決[:n] + 決[n + 1:], 記); 決[n] = 点(前[i])      # 格の低い道から。城へじかに入る短い街道の線は残り、ほかがそれに合わさる
点をそろえる(順 + [i for i, r in enumerate(前) if r[0] == 3])
print('重ねた所', 記['重ねた'], f"（{記['長']:.0f}km）", '寄り方が合わず見送った所', 記['合わず'], 'よその城に近づくので見送った所', 記['城'], round(time.time() - t0), '秒'); print('横切った街道に合わせて城へ入れた道', len(記['入れた']), '、'.join(記['入れた']))
print('目の形を一本にした所', len(記['目']), '、'.join(記['目'][:60])); json.dump(前, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); 悪 = [(名[r[1]], 名[r[2]], 触れる(r)) for r in 前 if r[0] != 3 and 触れる(r)]; print('よその城のそばを通る道', len(悪), 悪[:6])

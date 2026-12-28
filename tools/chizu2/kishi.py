# 今の港・埋立地の形を、自然な岸に戻す（試作）。戦場の元（素の並び）を読み、水・標高・林の層と、川・道・村を直して書き出す。
#   昔の岸がどこにあったかは、多くの所で分からない。四角い埠頭と船だまりをならし、四角い島を除いて、なだらかな岸にするだけである
import json, math, os, sys
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
g_ = nd.gaussian_filter
滑 = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def 読む(d):
    元 = json.load(open(d + '/moto.json', encoding='utf8')); 層 = {}
    for L in 元['層']: 層[L['名']] = (L, np.fromfile(f"{d}/{L['名']}.bin", np.uint8 if L.get('林') else np.int16).reshape(L['h'], L['w']))
    return 元, 層
class 場:
    """盤と、その外の遠くまでを、三十歩おきの一枚に合わせたもの。W 水、Z 高さ（実の米）、F 林"""
    def __init__(我, 元, 層):
        我.元, 我.層 = 元, 層; 我.倍 = 元['城']['倍'] if isinstance(元.get('城'), dict) else 1; 我.s = 30; 遠 = 層['遠'][0]; 我.余 = 遠['余'] // 30 * 30; 我.w = (元['FW'] + 2 * 我.余) // 30 + 1; 我.h = (元['FH'] + 2 * 我.余) // 30 + 1; 我.r = 30 / 我.倍      # r … 升の実の米
        我.X = np.arange(我.w) * 30 - 我.余; 我.Y = np.arange(我.h) * 30 - 我.余
        我.Z = 我.合わせる(['遠', '近', '板'], 1).astype(np.float32) / 我.倍; 我.W = 我.合わせる(['水遠', '水近', '水'], 0) > 0; 我.F = 我.合わせる(['林遠', '林近', '林'], 0) > 0
    def 合わせる(我, 名ら, 順):
        出 = None
        for 名 in 名ら:
            L, a = 我.層[名]; a = a.astype(np.float32) * (1 if L.get('林') else L['刻']); s, 余 = L['s'], L['余']; ys, xs = (我.Y + 余) / s, (我.X + 余) / s; 内y, 内x = (ys >= -1e-6) & (ys <= L['h'] - 1 + 1e-6), (xs >= -1e-6) & (xs <= L['w'] - 1 + 1e-6)
            if 順: q = nd.map_coordinates(a, np.meshgrid(ys, xs, indexing='ij'), order=1, mode='nearest')
            else: q = a[np.clip(np.floor(ys + .5).astype(int), 0, L['h'] - 1)][:, np.clip(np.floor(xs + .5).astype(int), 0, L['w'] - 1)]
            if 出 is None: 出 = q.copy()
            else: m = np.outer(内y, 内x); 出[m] = q[m]
        return 出
円開 = lambda A, R: nd.distance_transform_edt(~(nd.distance_transform_edt(A) > R)) <= R          # 半径 R 升で削ってから、同じだけ膨らませる（幅が 2R に足りない所が消える）
def 海を分ける(b):
    """水のかたまりのうち、図の端に届くか広く、水の上の高さが低いものを海とする"""
    札, n = nd.label(b.W, np.ones((3, 3))); 海 = np.zeros_like(b.W)
    if not n: return 海
    縁 = set(np.unique(np.concatenate([札[0], 札[-1], 札[:, 0], 札[:, -1]]))) - {0}; 番 = np.arange(1, n + 1); 積 = nd.sum_labels(np.ones_like(札), 札, 番) * b.r * b.r; 中 = nd.median(b.Z, 札, 番)
    for k, a, z in zip(番, 積, 中):
        if z <= 1.6 and (k in 縁 and a > 4e5 or a > 3e6): 海 |= 札 == k
    return 海
def 岸を直す(b, 陸幅=600, 湾幅=260, 低z=7.5, 守=None, 島=True, 種=7, 除く=None, 埋める=None):
    """陸幅 … これより細い、低く平らな出っ張り（埠頭・埋立地）を海に戻す（米）。湾幅 … これより狭い、低い地に囲まれた入り江（船だまり・水路）を陸に戻す"""
    r = b.r; 海 = 海を分ける(b)
    if not 海.any(): return None
    陸 = ~b.W; Zs = g_(b.Z, 40 / r); gy, gx = np.gradient(g_(b.Z, 60 / r), r); 斜 = np.hypot(gx, gy); 低 = 陸 & (Zs < 低z) & (斜 < .05); 林 = g_(b.F.astype(np.float32), 60 / r) > .55
    変 = np.zeros_like(陸); 新陸 = 陸.copy(); 海隔 = nd.distance_transform_edt(~海) * r
    # 一、細い出っ張りと、四角い島
    本 = 円開(陸, 陸幅 / 2 / r); 札, n = nd.label(陸, np.ones((3, 3))); 番 = np.arange(1, n + 1); 積 = nd.sum_labels(np.ones_like(札), 札, 番) * r * r; 高 = np.array([np.percentile(Zs[札 == k], 92) if a > 2000 else 0 for k, a in zip(番, 積)]) if n < 4000 else np.full(n, 99.); 縁 = set(np.unique(np.concatenate([札[0], 札[-1], 札[:, 0], 札[:, -1]])))
    if 島:
        for k, a, z in zip(番, 積, 高):
            if a < 1.6e7 and z < 低z + 1.5 and (k not in 縁 or a < 3e6) and a < 陸.sum() * r * r * .3: m = 札 == k; 新陸[m & (~林 | (a < 2e5))] = False
    外 = 陸 & ~本 & 新陸; 札2, n2 = nd.label(外)
    if n2:
        番2 = np.arange(1, n2 + 1); 割 = nd.mean(低.astype(float), 札2, 番2); 林割 = nd.mean(林.astype(float), 札2, 番2); 大 = nd.sum_labels(np.ones_like(札2), 札2, 番2) * r * r; 近 = nd.minimum(海隔, 札2, 番2)
        良 = np.r_[False, (割 > .72) & (林割 < .4) & (近 < 40)]; 新陸[良[札2] & (大[np.clip(札2 - 1, 0, n2 - 1)] > 1500)] = False
    # 二、狭い入り江（まわりが低く平らな所だけ。山のせまる入り江は残す）
    水 = ~新陸; 広 = 円開(水, 湾幅 / 2 / r); 狭 = 水 & ~広 & b.W & (海隔 < 1); 札3, n3 = nd.label(狭)
    if n3:
        番3 = np.arange(1, n3 + 1); 近低 = nd.uniform_filter((低 | b.W).astype(np.float32), int(300 / r) | 1); 割 = nd.mean(近低, 札3, 番3); 良 = np.r_[False, 割 > .86]; 新陸[良[札3]] = True
    if 除く is not None: 新陸[除く] = False
    if 埋める is not None: 新陸[埋める] = True
    if 守 is not None: 新陸[守] = 陸[守]
    # 三、直した所のまわりだけ、岸の線をならす。まっすぐな線が残らないよう、ゆるい波を加える
    変 = 新陸 != 陸; 変 &= ~(b.W & ~海)
    if not 変.any(): return None
    帯 = nd.distance_transform_edt(~変) * r < 420; 乱 = np.random.default_rng(種); 波 = g_(乱.standard_normal(陸.shape).astype(np.float32), 230 / r); 波 /= 波.std() + 1e-9; 細 = g_(乱.standard_normal(陸.shape).astype(np.float32), 90 / r); 細 /= 細.std() + 1e-9
    柔 = g_(新陸.astype(np.float32), 115 / r) + (波 * .07 + 細 * .03); 均 = 柔 > .5; 後 = np.where(帯, 均, 新陸); 後 = np.where(b.W & ~海, False, 後)
    # ならしたために離れた小さな島・小さな水たまりを片づける
    札4, n4 = nd.label(後); 積4 = nd.sum_labels(np.ones_like(札4), 札4, np.arange(1, n4 + 1)) * r * r; 小 = np.r_[False, 積4 < 4e4]; 後[小[札4] & 帯] = False
    札5, n5 = nd.label(~後); 積5 = nd.sum_labels(np.ones_like(札5), 札5, np.arange(1, n5 + 1)) * r * r; 小 = np.r_[False, 積5 < 6e4]; 後[小[札5] & 帯 & ~(b.W & ~海)] = True
    if 守 is not None: 後[守] = 陸[守]
    return 後.astype(bool), 帯, 海
def 高さを直す(b, 後, 帯, 海):
    """海に戻した所は〇、埋めた所は低い地、直した岸は、渚からゆるく上がる"""
    r = b.r; 陸 = ~b.W; Z = b.Z.copy(); 新海 = ~後 & 陸; 新陸 = 後 & b.W; Z[新海] = 0
    if 新陸.any():
        重 = g_((陸 & 後).astype(np.float32), 90 / r); 均 = g_(np.where(陸 & 後, np.clip(b.Z, .8, 4), 0).astype(np.float32), 90 / r) / np.maximum(重, 1e-3); Z[新陸] = np.where(重[新陸] > .02, np.clip(均[新陸], .8, 2.4), 1.2)
    d = nd.distance_transform_edt(後) * r; 渚 = 帯 & 後 & (d < 260); 上 = .5 + d * .016; Z[渚] = np.where(Z[渚] < 12, np.minimum(Z[渚], 上[渚] + np.clip(Z[渚] - 6, 0, 6) * .6), Z[渚]); m = 帯 & 後 & (Z < 14); Zg = g_(Z, 30 / r); Z[m] = Zg[m] * .6 + Z[m] * .4; Z[~後 & 帯] = np.where(b.W[~後 & 帯], Z[~後 & 帯], 0); return Z

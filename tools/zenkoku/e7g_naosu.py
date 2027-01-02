# 七の七：街道の線の直し。e7f_tooma.py の後に走らせる。続けて e7h_awaseru.py を走らせる
#   OKIBA=<置き場> python3 e7g_naosu.py
#   置き場に要るもの＝e7f_tooma.py のものと同じ。出来た線は、置き場の michi.json に上書きする
#   一　街道の帳（michi_moto.json）に合わせて、種別を直し、増えた道を足す
#   二　山を無理に越える線の選び直し：坂をゆるく見て引いた線（e7f_tooma.py）などが、越えずに済む高い山を越えることがあった。
#       坂をふつうに見た候補を引き、坂を見た道のりが短く、越える高さが下がるものだけを採る
#   三　道筋の分かる街道は、宿や峠のあたりを通して引く（通り道の表）
#   どれも見せるためだけのもの。道のりと日数（src/data/roads.js）は変わらない
import heapq, json, math, os, time
import numpy as np
D = os.environ['OKIBA']; 種番 = {'街道': 0, '山道': 1, '難所': 2, '海路': 3}; 帳 = json.load(open(f'{D}/michi_moto.json')); 元の線 = {(r[1], r[2]): r for r in json.load(open(f'{D}/michi.json'))}
json.dump([[種番[j['種']], j['a'], j['b'], *(元の線[(j['a'], j['b'])][3:] if (j['a'], j['b']) in 元の線 else [round(j[k], 1) for k in ('x0', 'y0', 'x1', 'y1')])] for j in 帳], open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False)
from e7e_yokeru import 前, 名, 城, 距, 触れる, 支度, 道筋, 均す, 間引く, 読む, W, H
t0 = time.time(); px, py = lambda 経: (経 - 124.2) / 22 * 3700, lambda 緯: (45.8 - 緯) / 21.8 * 3900; 点 = lambda r: np.array(r[3:], float).reshape(-1, 2); 番号 = {(r[1], r[2]): i for i, r in enumerate(前)}
新しい = [i for i, r in enumerate(前) if (r[1], r[2]) not in 元の線]; print('帳に増えた道', [名[前[i][1]] + '―' + 名[前[i][2]] for i in 新しい], flush=True)

# 宿や峠のあたりの谷の底（経度・緯度。標高の升で合わせた、おおよその所）。並びは、帳の始めの城から終わりの城へ
通り道 = {
    ('ogaki', 'sawayama'): [(136.527, 35.367), (136.469, 35.3635), (136.456, 35.3605), (136.446, 35.357), (136.437, 35.3485), (136.418, 35.346), (136.404, 35.346), (136.346, 35.325), (136.315, 35.313), (136.263, 35.288)],      # 中山道：垂井・関ヶ原・不破の関・藤古川の谷・今須・今須峠・柏原・醒井・番場・鳥居本
    # 北国脇往還（関ヶ原・藤川・春照・小谷）は、上平寺城のすぐ下を通る。決まりの上では通らない城なので、柏原から北へ折れて離して引く
    ('ogaki', 'odani'): [(136.527, 35.367), (136.469, 35.3635), (136.456, 35.3605), (136.446, 35.357), (136.437, 35.3485), (136.418, 35.346), (136.404, 35.346), (136.354, 35.347)],
    ('shobata', 'nagoya'): [(136.780, 35.203), (136.823, 35.191), (136.850, 35.186)],      # 津島の上街道から萱津へ：木田・甚目寺・萱津（清洲城からは離す）
    ('matsugashima', 'ueno_iga'): [(136.512, 34.588), (136.470, 34.613), (136.424, 34.645), (136.390, 34.654), (136.348, 34.652)],      # 初瀬街道：（大河内からの街道に合わせる所）・六軒の西・八太・大仰・二本木。二本木から先の青山峠は、今の線のまま
    ('ogaki', 'kamihirai'): [(136.527, 35.367), (136.469, 35.3635), (136.432, 35.3795)],      # 越前街道（北国脇往還）：垂井・関ヶ原・玉から藤川へ
    ('yoshida', 'iinoya'): [(137.467, 34.798), (137.4907, 34.7965), (137.5085, 34.8036), (137.553, 34.8036), (137.6007, 34.7952), (137.648, 34.8064)],      # 本坂通（姫街道）：嵩山・本坂峠・本坂・三ヶ日・引佐峠・気賀
    # 近いのに道が無かった組。宿や峠の並びは確かめられていないので、坂をふつうに見て引いた線をそのまま使う
    ('yamamotoyama', 'kamihirai'): [], ('nagashino', 'iinoya'): [], ('fukaya', 'hirai'): [], ('wakae', 'shigisan'): [], ('kanagawa', 'takamatsu_bc'): [], ('akizuki', 'fukumaru'): [],
}
残す先 = {('matsugashima', 'ueno_iga'): (136.348, 34.652)}      # ここから終わりの城までは、今の線を残す

番 = {c['id']: i for i, c in enumerate(json.load(open(f'{D}/gun.json'))['城'])}; 郡ら = json.load(open(f'{D}/gun.json'))['郡']
郡 = np.fromfile(f'{D}/gun2.i32', np.int32).reshape(H, W); 表 = np.full(max(int(郡.max()), 2000 + len(番)) + 2, -1, np.int16)
for i, g in enumerate(郡ら): 表[i] = 番[g['城']]
表[2000:2000 + len(番)] = np.arange(len(番)); 主 = 表[郡]; 主.tofile(f'{D}/shiro2k.i16'); del 郡
Z = np.memmap(f'{D}/z2.f32', np.float32, 'r', shape=(H, W)); 水 = np.memmap(f'{D}/mizu2k.u8', np.uint8, 'r', shape=(H, W))

def 刻む(r, 刻):      # 線を等しい間で刻んだ点（地図の目盛）と、その間（キロ）
    P = 点(r); k = math.cos(math.radians(45.8 - P[:, 1].mean() / 3900 * 21.8)) * 111.32 * 22 / 3700; c = np.r_[0, np.cumsum(np.hypot(np.diff(P[:, 0]) * k, np.diff(P[:, 1]) * 21.8 / 3900 * 110.95))]; n = max(2, int(c[-1] / 刻) + 1); q = np.linspace(0, c[-1], n)
    return np.interp(q, c, P[:, 0]), np.interp(q, c, P[:, 1]), c[-1] / (n - 1)
def 量る(r):      # 坂を見た道のり・最高・端の城のものでない郡を通る長さ・線の長さ
    x, y, s = 刻む(r, .3); iy, ix = np.clip((y * 2).astype(int), 0, H - 1), np.clip((x * 2).astype(int), 0, W - 1); z = np.asarray(Z[iy, ix]); v = np.convolve(np.r_[[z[0]] * 2, z, [z[-1]] * 2], np.ones(5) / 5, 'valid'); g = np.abs(np.diff(v)) / 1000 / s; c = 主[iy, ix]
    return float((s * (1 + 60 * g * g + 6 * g + np.clip((v[1:] - 300) * .0006, 0, .9))).sum()), float(z.max()), float(((c >= 0) & (c != 番[r[1]]) & (c != 番[r[2]])).sum() * s), s * (len(x) - 1)
def 低い峠(r, 余=60):      # 両端を結ぶのに、越えねばならない高さの最小
    x0, y0, x1, y1 = (int(r[k] * 2) for k in (3, 4, -2, -1)); a, b, c, d = max(0, min(x0, x1) - 余), min(W - 1, max(x0, x1) + 余), max(0, min(y0, y1) - 余), min(H - 1, max(y0, y1) + 余)
    z = np.array(Z[c:d + 1, a:b + 1]); z[np.asarray(水[c:d + 1, a:b + 1]) == 1] = 9999; 始, 終 = (y0 - c, x0 - a), (y1 - c, x1 - a); z[始], z[終] = min(z[始], 3000), min(z[終], 3000); 済 = np.zeros(z.shape, bool); 済[始] = True; q = [(float(z[始]), 始)]
    while q:
        v, (j, i) = heapq.heappop(q)
        if (j, i) == 終: return v
        for p in range(max(0, j - 1), min(z.shape[0], j + 2)):
            for o in range(max(0, i - 1), min(z.shape[1], i + 2)):
                if not 済[p, o]: 済[p, o] = True; heapq.heappush(q, (max(v, float(z[p, o])), (p, o)))
    return 9999.

# 二　山を無理に越える線
高すぎ, 下がり, よそ増, よそ重, 回り = 250, 100, 25, .3, 1.5      # 試す線（いちばん低い峠より高い分・米）、採るのに要る高さの下がり（米）、よその郡の増えの限り（キロ）とその重み、直の隔たりに比べた遠回りの限り（値は仮）
陸 = [i for i, r in enumerate(前) if r[0] != 3]; 今 = {i: 量る(前[i]) for i in 陸 if i not in 新しい}; 直す = [i for i in 今 if (前[i][1], 前[i][2]) not in 通り道 and 今[i][1] - 低い峠(前[i]) > 高すぎ]; 良 = {}
for 坂, 添 in ((1., .8), (.6, .8), (1., 1.)):
    支度(直す)
    with open(f'{D}/miru.txt', 'w') as o:
        for i in 直す: o.write(f'{番[前[i][1]]} {番[前[i][2]]} {坂} {添}\n')
    道筋(f'{D}/shiro2k.i16', f'{D}/miru.txt')
    for i, 新 in 読む(直す):
        v = 量る(新); 値 = v[0] + よそ重 * v[2]
        if not 触れる(新) and v[3] <= 回り * 距(城[新[1]], 城[新[2]]) + 1 and v[2] <= 今[i][2] + よそ増 and 値 <= 今[i][0] + よそ重 * 今[i][2] and 今[i][1] - v[1] >= 下がり and (i not in 良 or 値 < 良[i][0]): 良[i] = (値, 新, v)
print('山を無理に越える線', len(直す), '引き直した', len(良), round(time.time() - t0), '秒')
for i in sorted(良, key=lambda i: 良[i][2][1] - 今[i][1]): 前[i] = 良[i][1]; a, b = 今[i], 良[i][2]; print(f'  {名[前[i][1]]}―{名[前[i][2]]} {a[3]:.0f}→{b[3]:.0f}km 最高{a[1]:.0f}→{b[1]:.0f}m よその郡{a[2]:.0f}→{b[2]:.0f}km')

# 三　通り道の分かる街道
def 通す(i):      # 通り道の点をつないで、道筋を探す（先に引いた道に寄り添う。端でない城は避ける）
    r = 前[i]; 鍵 = (r[1], r[2]); a, b = 城[r[1]], 城[r[2]]; 点ら = [(a['x'], a['y'])] + [(px(経), py(緯)) for 経, 緯 in 通り道[鍵]] + ([] if 鍵 in 残す先 else [(b['x'], b['y'])]); 支度([i]); 余 = open(f'{D}/yokeru.txt').read().splitlines()
    np.array([[int(p[0] * 2), int(p[1] * 2), int(q[0] * 2), int(q[1] * 2), r[0]] for p, q in zip(点ら, 点ら[1:])], np.int32).tofile(f'{D}/michi_y.i32'); open(f'{D}/yokeru.txt', 'w').write('\n'.join(f'{k} ' + 行.split(' ', 1)[1] for k in range(len(点ら) - 1) for 行 in 余) + '\n')
    open(f'{D}/miru.txt', 'w').write(f'{番[r[1]]} {番[r[2]]} 1 1\n' * (len(点ら) - 1)); 道筋(f'{D}/shiro2k.i16', f'{D}/miru.txt'); P = [点ら[0]]
    for 行 in open(f'{D}/michi_y.txt'): P += [tuple(q) for q in (np.array(list(map(int, 行.split()))[1:], float).reshape(-1, 2)[::-1] / 2 + .25)[1:]]
    if 鍵 in 残す先:      # 残す所から先は、今の線を刻んでつなぐ
        x, y, _ = 刻む(r, .3); k = int(np.argmin((x - 点ら[-1][0]) ** 2 + (y - 点ら[-1][1]) ** 2)); P += list(zip(x[k + 1:], y[k + 1:]))
    P = np.array(P); P[-1] = (b['x'], b['y']); return r[:3] + np.round(間引く(均す(均す(P, 3), 2), .16), 1).ravel().tolist()
for 鍵 in 通り道: i = 番号[鍵]; v = None if i in 新しい else 今[i]; 前[i] = 通す(i); w = 量る(前[i]); print(f'  {名[鍵[0]]}―{名[鍵[1]]}', f'{v[3]:.0f}→{w[3]:.0f}km 最高{v[1]:.0f}→{w[1]:.0f}m' if v else f'新しく引いた {w[3]:.0f}km 最高{w[1]:.0f}m', '・'.join(f'{n}{d:.1f}' for n, d in 触れる(前[i])))
os.remove(f'{D}/shiro2k.i16')
json.dump(前, open(f'{D}/michi.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(round(time.time() - t0), '秒')

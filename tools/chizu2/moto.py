# 実際の土地から、戦場の地形の元を起こす。python moto.py <書き付け.json> <控えの置き場> <出す先の置き場>（ふだんは moto.cjs が呼ぶ）
#   標高 … AWS Terrain Tiles（日本は主に SRTM。もとの間隔はおよそ三十メートル）　林 … ESA WorldCover 2021 v200（十メートル、CC BY 4.0）
#   一歩は一メートル。x は東へ、y は南へ。出すもの（どれも素の数の並び。詰めるのは moto.cjs）
#     板 … 盤の内の標高。三十メートルおき、一メートル刻み　　近 … 盤のまわり二.四キロまで。六十メートルおき、二メートル刻み
#     遠 … その外、十キロあまりまで。百五十メートルおき、三メートル刻み　　林・林近・林遠 … 森か否か（二十・六十・百五十メートルおき）
#   いるもの：numpy・scipy・Pillow・rasterio
import json, math, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd
書, 控, 出 = sys.argv[1:4]; M = json.load(open(書, encoding='utf8')); os.makedirs(控, exist_ok=True); os.makedirs(出, exist_ok=True)
W, N = M['西'], M['北']; 緯 = (M['北'] + M['南']) / 2 * math.pi / 180
KX, KY = M.get('KX') or 111412.84 * math.cos(緯) - 93.5 * math.cos(3 * 緯), M.get('KY') or 111132.92 - 559.82 * math.cos(2 * 緯)
FW, FH = round((M['東'] - W) * KX), round((N - M['南']) * KY); 近余, 遠余 = M.get('近余', 2400), M.get('遠余', 10650); 外余 = 遠余 + 300
板 = lambda lo, la: ((lo - W) * KX, (N - la) * KY)
滑 = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
g_ = nd.gaussian_filter

# ---- 標高 ----
Z = 13; n = 2 ** Z
def 枚番(lo, la): return (lo + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n
x0, y0 = map(int, 枚番(W - 外余 / KX - .003, N + 外余 / KY + .003)); x1, y1 = map(int, 枚番(M['東'] + 外余 / KX + .003, M['南'] - 外余 / KY - .003))
def 枚(q):
    p = f'{控}/{Z}_{q[0]}_{q[1]}.png'
    if not os.path.exists(p):
        r = urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{q[0]}/{q[1]}.png', headers={'User-Agent': 'python-urllib'}); b = urllib.request.urlopen(r, timeout=40).read(); open(p + '~', 'wb').write(b); os.replace(p + '~', p)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32); return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
Q = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
with ThreadPoolExecutor(8) as e: A = list(e.map(枚, Q))
列 = x1 - x0 + 1; H = np.vstack([np.hstack(A[j * 列:(j + 1) * 列]) for j in range(y1 - y0 + 1)]); del A
def 引く(A, X, Y, order=1):
    lo = W + X / KX; la = N - Y / KY; px = ((lo + 180) / 360 * n - x0) * 256 - .5; py = ((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * n - y0) * 256 - .5
    return nd.map_coordinates(A, [py, px], order=order, mode='nearest')
# 二十メートルおきの下地。平地は荒れ（家や木を拾ったもの）をならし、山は細かい形を残す
g = 20.0; ow, oh = int((FW + 2 * 外余) / g) + 2, int((FH + 2 * 外余) / g) + 2; X, Y = np.meshgrid(np.arange(ow) * g - 外余, np.arange(oh) * g - 外余)
B = 引く(g_(H, 0.9), X, Y).astype(np.float32); gy, gx = np.gradient(g_(B, 2.5), g); 重 = 滑(0.045, 0.155, np.hypot(gx, gy)); 広 = B * 重 + g_(B, 4.5) * (1 - 重)
def 取る(s, 余, σ, 元=None):
    w, h = math.ceil((FW + 2 * 余) / s) + 1, math.ceil((FH + 2 * 余) / s) + 1; x, y = np.meshgrid(np.arange(w) * s - 余, np.arange(h) * s - 余); F = 広 if 元 is None else 元; F = g_(F, σ) if σ else F
    return nd.map_coordinates(F, [(y + 外余) / g, (x + 外余) / g], order=1, mode='nearest')
層 = {'板': (30, 0, 1, 取る(30, 0, .45)), '近': (60, 近余, 2, 取る(60, 近余, .9)), '遠': (150, 遠余, 3, 取る(150, 遠余, 2.2))}

# ---- 川。点は手で拾ったおおよその筋。水の位は、筋に沿った低い所から、下るいっぽうになるように決める ----
def 曲(P, 刻=10.0):
    P = np.array([板(*p[:2]) for p in P]); o = []; 番 = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]; m = max(2, int(np.hypot(*(c - b)) / 刻)); 番.append(len(o))
        for t in np.arange(m) / m: o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    番.append(len(o)); o.append(P[-1]); return np.array(o), 番
低 = nd.minimum_filter(g_(広, 1.0), 5); 位ら = {}; 川出 = []
for r in M.get('川', []):
    C, 番 = 曲(r['点']); z = nd.map_coordinates(低, [(C[:, 1] + 外余) / g, (C[:, 0] + 外余) / g], order=1, mode='nearest'); z = nd.gaussian_filter1d(z, 14, mode='nearest')
    if r.get('先'): q = 位ら[r['先']]; z[-1] = min(z[-1], q[1][np.argmin(np.hypot(*(q[0] - C[-1]).T))])
    a = np.minimum.accumulate(z); b = np.maximum.accumulate(z[::-1])[::-1]; z = nd.gaussian_filter1d((a + np.minimum(b, z + 2)) / 2, 10, mode='nearest'); z = np.minimum.accumulate(z) - 1.2; 位ら[r['名']] = (C, z)
    P = np.array([板(*p[:2]) for p in r['点']]); 川出.append({'名': r['名'], '幅': r['幅'], **({'河原': r['河原']} if r.get('河原') else {}), '点': [[round(float(u)), round(float(v)), round(float(z[k]), 1)] for (u, v), k in zip(P, 番)]})
道出 = [{'名': r['名'], '幅': r['幅'], '点': [[round(v) for v in 板(*p)] for p in r['点']]} for r in M.get('道', [])]
村出 = [{'名': v['名'], 'x': round(板(*v['所'])[0]), 'y': round(板(*v['所'])[1]), 'r': v['r'], **({'道': v['道']} if v.get('道') else {}), **({'宿': 1} if v.get('宿') else {})} for v in M.get('村', [])]

# ---- 林。平地は今の林、斜面は山の林とみなす。今のゴルフ場・採石場・道の切れ込みは山の林に戻す（当時は無かったもの） ----
import rasterio
from rasterio.windows import from_bounds
def 今の林():
    p = f'{控}/rin_{M["名"]}.npz'; w, s, e, nn = W - .02, M['南'] - .02, M['東'] + .02, N + .02
    if os.path.exists(p): q = np.load(p); return q['a'], q['b']
    la, lo = math.floor(s / 3) * 3, math.floor(w / 3) * 3; assert math.floor(nn / 3) * 3 == la and math.floor(e / 3) * 3 == lo, '林の枚をまたぐ'
    U = f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{la:02d}E{lo:03d}_Map.tif'
    with rasterio.open(U) as d: a = d.read(1, window=from_bounds(w, s, e, nn, d.transform))
    b = np.array([w, s, e, nn]); np.savez(p, a=a, b=b); return a, b
C, (bw, bs, be, bn) = 今の林()
def 林を(X, Y, σ):
    lo = W + X / KX; la = N - Y / KY; A = g_((C == 10).astype(np.float32), σ); return nd.map_coordinates(A, [(bn - la) / (bn - bs) * C.shape[0] - .5, (lo - bw) / (be - bw) * C.shape[1] - .5], order=1, mode='constant', cval=-1)
gy, gx = np.gradient(g_(広, 1.2), g); 斜 = g_(np.hypot(gx, gy), 2.2)
今 = 林を(X, Y, 1.0); 大 = g_((今 > .5).astype(np.float32), 1.6); 山 = 滑(0.11, 0.19, 斜); 森 = np.maximum(山, np.where(今 >= 0, 滑(.35, .62, 今) * 滑(.30, .55, 大), 0))
均 = g_(広, .8); 谷高 = 均 - g_(nd.minimum_filter(均, 61), 8); 森 = np.maximum(森, 滑(34, 48, 谷高)); 閉 = nd.grey_closing(森, size=(9, 9)); 森 = np.maximum(森, 閉 * 滑(0.07, 0.13, 斜))
林層 = {'林': (20, 0), '林近': (60, 近余), '林遠': (150, 遠余)}

元 = {'名': M['名'], '西': W, '北': N, 'KX': round(KX, 1), 'KY': round(KY, 1), 'FW': FW, 'FH': FH, '層': [], '川': 川出, '道': 道出, '村': 村出, **({'陣': M['陣']} if M.get('陣') else {})}
for k, (s, 余, 刻, F) in 層.items():
    V = np.floor(F / 刻 + .5).astype('<i2'); V.tofile(f'{出}/{k}.bin'); 元['層'].append({'名': k, 's': s, '余': 余, '刻': 刻, 'w': V.shape[1], 'h': V.shape[0]})
for k, (s, 余) in 林層.items():
    V = (取る(s, 余, {20: 0, 60: .9, 150: 2.2}[s], 森) > .5).astype(np.uint8); V.tofile(f'{出}/{k}.bin'); 元['層'].append({'名': k, 's': s, '余': 余, '林': 1, 'w': V.shape[1], 'h': V.shape[0]})
json.dump(元, open(f'{出}/moto.json', 'w'), ensure_ascii=False); F = 層['板'][3]
print(M['名'], '盤', FW, '×', FH, '標高', round(float(F.min())), '〜', round(float(F.max())), 'まわりの峰', round(float(層['遠'][3].max())), '森の割合', round(float((取る(20, 0, 0, 森) > .5).mean()), 3), 'KX,KY', round(KX, 1), round(KY, 1))
for r in 川出: print('　', r['名'], len(r['点']), '点　水の位', r['点'][0][2], '→', r['点'][-1][2])

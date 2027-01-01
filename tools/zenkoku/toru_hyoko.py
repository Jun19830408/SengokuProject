# 全国の標高の札を取り寄せる（AWS Terrain Tiles、terrarium の形）。python toru_hyoko.py <段> <置き場> [陸だけを選ぶための、粗い段の置き場]
import math, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
Z, 置 = int(sys.argv[1]), sys.argv[2]; 粗 = sys.argv[3] if len(sys.argv) > 3 else None; os.makedirs(置, exist_ok=True); n = 2 ** Z
W, E, S, N = 124.20, 146.20, 24.00, 45.80
枚番 = lambda lo, la: ((lo + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n)
x0, y0 = map(int, 枚番(W, N)); x1, y1 = map(int, 枚番(E, S)); Q = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
if 粗:                                                        # 粗い段で陸のある札の子だけを取る
    陸 = {}
    for x, y in Q:
        k = (x >> 2, y >> 2)
        if k not in 陸:
            a = np.asarray(Image.open(f'{粗}/{Z - 2}_{k[0]}_{k[1]}.png').convert('RGB')).astype(np.float32); 陸[k] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    Q = [(x, y) for x, y in Q if (陸[(x >> 2, y >> 2)][(y & 3) * 64:(y & 3) * 64 + 64, (x & 3) * 64:(x & 3) * 64 + 64] > 0.5).any()]
def 枚(q):
    p = f'{置}/{Z}_{q[0]}_{q[1]}.png'
    if os.path.exists(p) and os.path.getsize(p) > 50: return 0
    for k in range(6):
        try:
            r = urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{q[0]}/{q[1]}.png', headers={'User-Agent': 'python-urllib'}); b = urllib.request.urlopen(r, timeout=40).read(); open(p + '.t', 'wb').write(b); os.replace(p + '.t', p); return len(b)
        except Exception as e:
            if k == 5: print('取れず', q, e, flush=True); return 0
            time.sleep(1.5 + 2 * k)
t = time.time()
with ThreadPoolExecutor(12) as e: B = list(e.map(枚, Q))
print('段', Z, '札', len(Q), '取り寄せ', round(sum(B) / 1e6, 1), 'MB', round(time.time() - t), '秒', flush=True)

# 衛星（ESA WorldCover 2021）の水面を四十メートルの細かさで読み、地図の升ごとの水の割合（百分率）にする。出すもの：mw2.npy（二倍の升 7800×7400）、mw4.npy（四倍の升）
import os, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.enums import Resampling
W, E, S, N = 124.20, 146.20, 24.00, 45.80; D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); n = 9000          # 三度を九千に割る＝およそ三十〜三十七メートル
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2', GDAL_HTTP_USERAGENT='python-urllib', GDAL_CACHEMAX='256')
倍ら = {2: (7400, 7800), 4: (14800, 15600)}; 和 = {k: np.zeros(w * h, np.float32) for k, (w, h) in 倍ら.items()}; 数 = {k: np.zeros(w * h, np.float32) for k, (w, h) in 倍ら.items()}
def 一枚(q):
    la, lo = q; U = f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{la:02d}E{lo:03d}_Map.tif'
    try:
        with rasterio.open(U) as d: return q, d.read(1, out_shape=(n, n), resampling=Resampling.nearest)
    except Exception as e: return q, None
t = time.time(); Q = [(la, lo) for la in range(24, 46, 3) for lo in range(123, 147, 3)]
with ThreadPoolExecutor(3) as ex:
    for (la, lo), a in ex.map(一枚, Q):
        if a is None: continue
        LA = la + 3 - (np.arange(n) + .5) * 3 / n; LO = lo + (np.arange(n) + .5) * 3 / n; 水 = ((a == 80) | (a == 0))
        for k, (w, h) in 倍ら.items():
            y = np.floor((N - LA) / (N - S) * h).astype(int); x = np.floor((LO - W) / (E - W) * w).astype(int); oy = (y >= 0) & (y < h); ox = (x >= 0) & (x < w)
            if not oy.any() or not ox.any(): continue
            y0, y1, x0, x1 = y[oy][0], y[oy][-1] + 1, x[ox][0], x[ox][-1] + 1; b = 水[oy][:, ox].astype(np.float32); iy = np.r_[0, np.flatnonzero(np.diff(y[oy])) + 1]; ix = np.r_[0, np.flatnonzero(np.diff(x[ox])) + 1]
            s = np.add.reduceat(np.add.reduceat(b, iy, 0), ix, 1); c = np.outer(np.diff(np.r_[iy, oy.sum()]), np.diff(np.r_[ix, ox.sum()])).astype(np.float32)
            和[k].reshape(h, w)[y0:y1, x0:x1] += s; 数[k].reshape(h, w)[y0:y1, x0:x1] += c
        print(la, lo, round(float(水.mean()), 3), round(time.time() - t), '秒', flush=True)
for k, (w, h) in 倍ら.items():
    p = np.where(数[k] > 0, 和[k] / np.maximum(数[k], 1) * 100, 100); np.save(f'{D}/mw{k}.npy', np.round(p).astype(np.uint8).reshape(h, w))
print('済み', round(time.time() - t), '秒')

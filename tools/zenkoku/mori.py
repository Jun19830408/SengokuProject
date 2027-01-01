# 全国の森の割合（ESA WorldCover 2021）を、地図の升（一目の四分の一）で読む。python mori.py <出す札>
import math, os, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
W, E, S, N = 124.20, 146.20, 24.00, 45.80; MW, MH = 3700, 3900; 倍 = 4; GW, GH = MW * 倍, MH * 倍
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='2', GDAL_HTTP_USERAGENT='python-urllib')
森 = np.zeros((GH, GW), np.uint8); 水 = np.zeros((GH, GW), np.uint8); 田 = np.zeros((GH, GW), np.uint8); 有 = np.zeros((GH, GW), np.uint8)
def 一枚(q):
    la, lo = q; 名 = f'N{la:02d}E{lo:03d}'; U = f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{名}_Map.tif'
    try:
        with rasterio.open(U) as d:
            a = d.read(1, out_shape=(3 * 750, 3 * 750), resampling=Resampling.nearest)          # 一升 0.00133 度（およそ 120〜150 メートル）。間引きの段をそのまま読む
            return q, a, d.overviews(1)
    except Exception as e: return q, None, str(e)[:80]
t = time.time(); Q = [(la, lo) for la in range(24, 46, 3) for lo in range(123, 147, 3)]
with ThreadPoolExecutor(6) as ex:
    for (la, lo), a, 訳 in ex.map(一枚, Q):
        if a is None: continue
        y = (N - (la + 3 - (np.arange(2250) + .5) / 750)) / (N - S) * GH; x = (lo + (np.arange(2250) + .5) / 750 - W) / (E - W) * GW
        j0, j1 = max(0, int(y[0])), min(GH, int(y[-1]) + 1); i0, i1 = max(0, int(x[0])), min(GW, int(x[-1]) + 1)
        if j1 <= j0 or i1 <= i0: continue
        J = np.clip(((N - (np.arange(j0, j1) + .5) / GH * (N - S) - la - 3) * -750).astype(int), 0, 2249); I = np.clip((((np.arange(i0, i1) + .5) / GW * (E - W) + W - lo) * 750).astype(int), 0, 2249)
        b = a[np.ix_(J, I)]; 森[j0:j1, i0:i1] = b == 10; 水[j0:j1, i0:i1] = b == 80; 田[j0:j1, i0:i1] = (b == 40) * 1 + (b == 50) * 2 + (b == 30) * 3 + (b == 70) * 4 + (b == 90) * 5 + (b == 60) * 6 + (b == 20) * 7; 有[j0:j1, i0:i1] = b > 0
        print(la, lo, 訳, round(time.time() - t), '秒', flush=True)
np.savez_compressed(sys.argv[1], 森=森, 水=水, 田=田, 有=有); print('済み', round(time.time() - t), '秒')

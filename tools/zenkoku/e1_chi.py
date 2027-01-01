# 一：全国の標高を、ゲームの地図の升（一目を四つに割った升）へ写す。海の深さは粗い段（段八）から
import math, os, time
import numpy as np
from PIL import Image
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); W, E, S, N = 124.20, 146.20, 24.00, 45.80; 倍 = 4; GW, GH = 3700 * 倍, 3900 * 倍; t = time.time()
def 集める(Z):
    n = 2 ** Z; 番 = lambda lo, la: ((lo + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n)
    x0, y0 = map(int, 番(W, N)); x1, y1 = map(int, 番(E, S)); A = np.full(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), -32768, np.int16)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            p = f'{D}/hyoko/{Z}_{x}_{y}.png'
            if os.path.exists(p): a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32); A[(y - y0) * 256:(y - y0) * 256 + 256, (x - x0) * 256:(x - x0) * 256 + 256] = np.clip(np.round((a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768) * 5), -32000, 32000)
    return A, x0, y0, n
def 写す(Z):
    A, x0, y0, n = 集める(Z); lo = W + (np.arange(GW) + .5) / GW * (E - W); la = N - (np.arange(GH) + .5) / GH * (N - S)
    fx = ((lo + 180) / 360 * n - x0) * 256 - .5; fy = ((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * n - y0) * 256 - .5
    i = np.clip(fx.astype(int), 0, A.shape[1] - 2); u = (fx - i).astype(np.float32); j = np.clip(fy.astype(int), 0, A.shape[0] - 2); v = (fy - j).astype(np.float32); O = np.empty((GH, GW), np.int16)
    for k in range(0, GH, 400):
        J = j[k:k + 400]; V = v[k:k + 400, None]; a = A[J][:, i].astype(np.float32); b = A[J][:, i + 1].astype(np.float32); c = A[J + 1][:, i].astype(np.float32); d = A[J + 1][:, i + 1].astype(np.float32); 欠 = (a < -32500) | (b < -32500) | (c < -32500) | (d < -32500)
        o = (a * (1 - u) + b * u) * (1 - V) + (c * (1 - u) + d * u) * V; o[欠] = -32768; O[k:k + 400] = np.round(o)
    return O
O = 写す(8); print('段八', round(time.time() - t), '秒', flush=True); P = 写す(10); m = P > -32500; O[m] = P[m]; np.save(f'{D}/hyo.npy', O); print('段十', round(time.time() - t), '秒　陸のある升', round(float(m.mean()), 3), '最も高い所', O.max() / 5)

# 郡の内にある小さな湖（境の線で囲わない湖）の輪郭を起こす。家の色をかけたあと、湖の色で塗り直すため。→ mizuumi.json
import json, os, numpy as np, scipy.ndimage as nd, rasterio.features as rf
from shapely.geometry import Polygon, shape
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); W, H = 7400, 7800
M = np.load(f'{D}/mizuumi4.npy', mmap_mode='r'); print(M.shape, M.dtype, flush=True); 類 = np.fromfile(f'{D}/mizu2k.u8', np.uint8).reshape(H, W); L, n = nd.label(類 == 2); 大 = np.bincount(L.ravel()); 出 = []; 面 = 0
for k, s in enumerate(nd.find_objects(L), 1):
    lat = 45.8 - s[0].start / H * 21.8; km2 = 大[k] * (22 / W * 111.32 * np.cos(np.radians(lat))) * (21.8 / H * 111)
    if 大[k] > 600 or km2 < .8: continue
    y0, y1, x0, x1 = max(0, s[0].start * 2 - 8), s[0].stop * 2 + 8, max(0, s[1].start * 2 - 8), s[1].stop * 2 + 8
    m = nd.gaussian_filter(np.asarray(M[y0:y1, x0:x1]).astype(np.float32) / 255, 1.0) > .62; 太 = nd.zoom((L[s[0].start - 4 if s[0].start > 3 else 0:s[0].stop + 4, s[1].start - 4 if s[1].start > 3 else 0:s[1].stop + 4] == k).astype(np.uint8), 2, order=0)[:m.shape[0], :m.shape[1]]
    m = m[:太.shape[0], :太.shape[1]] & nd.binary_dilation(太, iterations=4)
    for g, v in rf.shapes(m.astype(np.uint8), mask=m):
        p = shape(g).buffer(1.2).buffer(-1.5).simplify(.7)
        for q in (p.geoms if p.geom_type == 'MultiPolygon' else [p]):
            if q.is_empty or q.area < 25: continue
            for 輪 in [q.exterior] + [z for z in q.interiors if Polygon(z).area > 25]:      # 島も輪にする（二つ重なった所は塗らない）
                r = list(輪.coords)[:-1]
                for _ in range(2): r = [t for i in range(len(r)) for a, b in ((r[i], r[(i + 1) % len(r)]),) for t in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
                r = list(Polygon(r).simplify(.25).exterior.coords)[:-1]; 出.append([round(v, 2) for x, y in r for v in ((x + x0) / 4, (y + y0) / 4)]); 面 += 1
json.dump(出, open(f'{D}/mizuumi.json', 'w')); print('輪', 面, '点', sum(len(r) for r in 出) // 2, os.path.getsize(f'{D}/mizuumi.json') // 1024, 'KB')

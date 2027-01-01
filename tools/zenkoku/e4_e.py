# 四：下絵を焼く。python e4_e.py 窓 <倍> <x0> <y0> <x1> <y1> <出す絵>　|　python e4_e.py 札 <倍> <札の目> <出す置き場>
import json, math, os, sys, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); W4, H4 = 14800, 15600; g_ = nd.gaussian_filter
_倍 = {}
def 元(倍):
    """倍＝一目あたりの升（4・2・1）。標高・森・海・湖・盤の内外"""
    if 倍 in _倍: return _倍[倍]
    p = f'{D}/moto_{倍}.npz'
    if not os.path.exists(p):
        k = 4 // 倍; W, H = W4 // k, H4 // k; 平 = lambda a: a.reshape(H, k, W, k).mean((1, 3)) if k > 1 else a
        E = 平(np.load(f'{D}/hyo.npy').astype(np.float32) / 5); m = np.load(f'{D}/mori.npz'); F = 平((m['森'] > 0).astype(np.float32)); 水 = 平(((m['水'] > 0) | (m['有'] == 0)).astype(np.float32)); 裸 = 平((m['田'] == 6).astype(np.float32)); del m
        B = np.fromfile(f'{D}/gun2.i32', np.int32).reshape(7800, 7400) >= 0; 広 = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1) if 倍 == 4 else a if 倍 == 2 else a.reshape(3900, 2, 3700, 2).mean((1, 3)) > .5
        海 = 平(np.load(f'{D}/umi4.npy').astype(np.float32) / 255); 湖 = 平(np.load(f'{D}/mizuumi4.npy').astype(np.float32) / 255) * (海 < .6); 面 = 平(np.load(f'{D}/kawamen4.npy').astype(np.float32) / 255)
        消 = np.clip(水 - 海 - 湖 - 面, 0, 1); 重 = np.clip(1 - 水, 0, 1); s = 3.0 * 倍; 周 = g_(F * 重, s) / np.maximum(g_(重, s), .02); F = F * (1 - 消) + np.clip(周, 0, 1) * 消                      # 消した水面（ダムの湖・溜池・今の川）は、まわりの森と野で埋める
        np.savez(p, E=np.clip(E, -9000, 3776).astype(np.float32), F=(np.clip(F, 0, 1) * 255).astype(np.uint8), 海=(海 * 255).astype(np.uint8), 湖=(湖 * 255).astype(np.uint8), 川=(面 * 255).astype(np.uint8), 裸=(裸 * 255).astype(np.uint8), 内=広(B))
    z = np.load(p); _倍[倍] = {k: z[k] for k in z.files}; return _倍[倍]
雑 = np.random.default_rng(7).normal(size=(512, 512)).astype(np.float32)
def 帯(x, 点):
    xs = [p[0] for p in 点]; return np.stack([np.interp(x, xs, [p[1][c] for p in 点]) for c in range(3)], -1)
def 描く(倍, x0, y0, x1, y1, 余=40):
    """x0…y1 は倍の升。余は縁の足し"""
    M = 元(倍); H, W = M['E'].shape; X0, Y0, X1, Y1 = max(0, x0 - 余), max(0, y0 - 余), min(W, x1 + 余), min(H, y1 + 余); s = np.s_[Y0:Y1, X0:X1]
    E = M['E'][s]; F = g_(M['F'][s] / 255., .6); 海 = g_(M['海'][s] / 255., .55); 湖 = g_(M['湖'][s] / 255., .5); 裸 = M['裸'][s] / 255.; 内 = g_(M['内'][s].astype(np.float32), 1.5)
    la = np.radians(45.8 - (np.arange(Y0, Y1) + .5) / H * 21.8)[:, None]; dx = 22 / W * 111320 * np.cos(la); dy = 21.8 / H * 111000
    L = np.maximum(E, 0); 強 = {4: 1.9, 2: 2.5, 1: 3.4}[倍]
    def 影(z, k):
        gx = nd.sobel(z, 1) / 8 / dx * k; gy = nd.sobel(z, 0) / 8 / dy * k; nz = 1 / np.sqrt(1 + gx * gx + gy * gy); o = 0
        for 方, 重 in ((315, .58), (270, .20), (0, .22)):
            a = math.radians(方); lx, ly = math.sin(a), -math.cos(a); 高 = math.radians(42); o = o + 重 * np.clip((-gx * lx * math.cos(高) - gy * ly * math.cos(高) + math.sin(高)) * nz, 0, None)
        return o / math.sin(math.radians(42))
    陰 = .62 * 影(g_(L, .5), 強) + .38 * 影(g_(L, 2.2 * 倍 / 2), 強 * 1.5); 谷 = np.clip((g_(L, 5 * 倍 / 2) - L) / 420, -.5, .6); 陰 = np.clip(陰 - 谷 * .28, .34, 1.42)
    n1 = np.tile(雑, (H // 512 + 2, 1))[Y0 % 512:, :][:Y1 - Y0]; n1 = np.take(n1, np.arange(X0, X1) % 512, 1); 大 = g_(n1, 6, mode='wrap') * 14
    森 = 帯(E, [(0, (80, 104, 62)), (500, (70, 95, 56)), (1300, (72, 92, 60)), (1900, (98, 108, 76)), (2400, (134, 132, 104)), (2800, (160, 154, 138)), (3200, (206, 204, 198)), (3776, (236, 237, 240))])
    野 = 帯(E, [(0, (168, 178, 122)), (60, (176, 181, 126)), (300, (164, 171, 114)), (900, (146, 154, 100)), (1600, (138, 142, 100)), (2200, (150, 144, 118)), (2700, (168, 162, 148)), (3200, (212, 210, 206)), (3776, (238, 239, 242))]); 野 = 野 * (1 + np.clip(大, -.5, .5)[..., None] * np.array([.10, .07, .12]))
    C = 野 + (森 - 野) * np.clip(F * 1.08, 0, 1)[..., None]; 岩 = np.array([158, 150, 132]); C = C + (岩 - C) * (裸 * np.clip((E - 500) / 900, 0, .9))[..., None]
    陰 = 陰 * (1 + n1 * .018); C = C * (np.minimum(陰, 1)[..., None] * np.array([1., 1., 1.]) + (1 - np.minimum(陰, 1))[..., None] * np.array([.05, .10, .20]) * .9) * np.maximum(陰, 1)[..., None] ** np.array([1., .97, .86])
    外色 = np.array([150, 166, 172]); C = C * 内[..., None] + (C * .30 + 外色 * .70) * (1 - 内[..., None])                          # 盤の外の土地は薄く
    深 = 帯(-E, [(-5, (136, 174, 188)), (8, (126, 166, 183)), (60, (108, 150, 174)), (200, (90, 134, 163)), (1000, (72, 114, 148)), (3000, (60, 99, 134)), (6000, (52, 88, 122))]); 深 = np.stack([g_(深[..., c], 2.0 * 倍 / 2) for c in range(3)], -1)
    遠 = nd.distance_transform_edt(海 > .5) if (海 > .5).any() else np.zeros_like(海); 明 = np.exp(-遠 / (2.2 * 倍)) * .34; 深 = 深 + (np.array([172, 204, 208]) - 深) * 明[..., None]; 湖色 = np.array([104, 148, 172.]) 
    C = C + (湖色 - C) * np.clip(湖 * 1.5, 0, 1)[..., None]; C = C + (深 - C) * np.clip((海 - .3) * 2.5, 0, 1)[..., None]; 岸 = np.exp(-((海 - .42) / .2) ** 2) * (内 > .2); C = C * (1 - .20 * 岸[..., None])
    im = Image.fromarray(np.clip(C, 0, 255).astype(np.uint8))
    # 川（三倍に描いてから縮めて、線を滑らかにする）
    global 川ら
    if '川ら' not in globals(): 川ら = [(r[0], r[1], np.array(r[2:], np.float32).reshape(-1, 2)) for r in json.load(open(f'{D}/kawa.json'))]; 川ら = [(a, b, P, P[:, 0].min(), P[:, 1].min(), P[:, 0].max(), P[:, 1].max()) for a, b, P in 川ら]
    幅 = {4: {1: 1.1, 2: 1.7, 3: 2.5, 4: 3.4}, 2: {1: 0, 2: 1.0, 3: 1.5, 4: 2.1}, 1: {1: 0, 2: 0, 3: .9, 4: 1.3}}[倍]; K = 3; 面 = Image.new('L', (im.width * K, im.height * K), 0); g = ImageDraw.Draw(面); 有 = False
    for a, 内か, P, bx0, by0, bx1, by1 in 川ら:
        if not 内か or not 幅[a] or bx1 * 倍 < X0 or bx0 * 倍 > X1 or by1 * 倍 < Y0 or by0 * 倍 > Y1: continue
        q = [((x * 倍 - X0) * K, (y * 倍 - Y0) * K) for x, y in P]; g.line(q, fill=255, width=max(1, round(幅[a] * K)), joint='curve'); 有 = True
    広さ = g_(M['川'][s] / 255., .6)                                                                            # 川の水面の広さ（大きな川は線でなく、水面の幅で描く）
    if 有 or 広さ.max() > .1: α = np.maximum(np.asarray(面.resize(im.size, Image.LANCZOS)).astype(np.float32) / 255, np.clip((広さ - .12) * 1.9, 0, 1)) * (1 - np.clip(海 * 2, 0, 1)) * (1 - np.clip(湖 * 1.6, 0, 1)); c = np.asarray(im).astype(np.float32); c = c + (np.array([98, 142, 172.]) - c) * (α * .92)[..., None]; im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
    return im.crop((x0 - X0, y0 - Y0, x1 - X0, y1 - Y0))
if __name__ == '__main__':
    t = time.time()
    if sys.argv[1] == '札':
        from multiprocessing import Pool
        倍, 目, 置 = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; os.makedirs(置, exist_ok=True); M = 元(倍); H, W = M['E'].shape; 陸 = (M['海'] < 120) & M['内']; 札ら = [(i, j) for j in range(0, H // 目 + 1) for i in range(0, W // 目 + 1) if 陸[j * 目:(j + 1) * 目, i * 目:(i + 1) * 目].any()]; del 陸
        def 一枚(q):
            i, j = q; im = Image.new('RGB', (目, 目), (72, 114, 148)); x1, y1 = min(W, (i + 1) * 目), min(H, (j + 1) * 目); im.paste(描く(倍, i * 目, j * 目, x1, y1), (0, 0)); im.save(f'{置}/{i}_{j}.png', compress_level=1); return 1
        with Pool(4) as p: n = sum(p.imap_unordered(一枚, 札ら, 4))
        json.dump(札ら, open(f'{置}/ichiran.json', 'w')); print('札', n, '枚', round(time.time() - t), '秒'); sys.exit()
    if sys.argv[1] == '窓': k, a, b, c, d = map(int, sys.argv[2:7]); im = 描く(k, a * k, b * k, c * k, d * k); im.save(sys.argv[7], quality=92); print(im.size, round(time.time() - t, 1), '秒')

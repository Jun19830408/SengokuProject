# 海に突き出た今の港（防波堤・埠頭・人工の小島）を消す：細い・低い・町か裸の土地・幕末の村と城から離れた陸だけ。自然の砂嘴は草か木か畑なので残る。python f3_kuzu.py [書]
import json, math, sys, time, numpy as np; from scipy import ndimage as nd
import f2_mukashi as F; D = F.D; t = time.time(); H4, W4 = F.H4, F.W4
海4 = np.load(f'{D}/umi4.npy'); 湖4 = np.load(f'{D}/mizuumi4.npy'); E = np.load(f'{D}/hyo.npy', mmap_mode='r'); 田 = np.load(f'{D}/mori.npz')['田']; 古, 新 = F.村ら(); C = json.load(open(f'{D}/gun.json'))['城']
点 = np.ones((H4, W4), bool); i, j = np.round(F.X4(古[:, 0])).astype(int), np.round(F.Y4(古[:, 1])).astype(int); k = (i >= 0) & (i < W4) & (j >= 0) & (j < H4); 点[j[k], i[k]] = False
for c in C: 点[int(c['y'] * 4), int(c['x'] * 4)] = False
消 = np.zeros((H4, W4), bool); 余 = 60
for y0 in range(0, H4, 1300):
    a, b = max(0, y0 - 余), min(H4, y0 + 1300 + 余); s = np.s_[a:b]; 陸 = 海4[s] < 128
    if 陸.all() or not 陸.any(): continue
    近 = nd.binary_dilation(~陸, iterations=6) & 陸; 開 = nd.binary_opening(陸, structure=np.ones((3, 3), bool), iterations=2); 細 = 陸 & ~開 & 近
    L, n = nd.label(陸); 大 = np.bincount(L.ravel()); 小 = (L > 0) & (大[L] < 90); z = nd.uniform_filter(E[s].astype(np.float32) / 5, 3); 人 = nd.uniform_filter(((田[s] == 2) | (田[s] == 6)).astype(np.float32), 5) / np.maximum(nd.uniform_filter((陸 & (田[s] > 0)).astype(np.float32) + (陸 & (田[s] == 0)) * .6, 5), .04)
    la = 45.8 - (a + b) / 2 / H4 * 21.8; 遠 = nd.distance_transform_edt(点[s], sampling=(21.8 / H4 * 111.0, 22 / W4 * 111.32 * math.cos(math.radians(la)))); c = (細 | 小) & (z < 9) & (人 > .42) & (遠 > .75) & (湖4[s] < 128); 消[y0:min(H4, y0 + 1300)] = c[y0 - a:y0 - a + min(H4, y0 + 1300) - y0]
L, n = nd.label(消, np.ones((3, 3))); 大 = np.bincount(L.ravel()); 順 = np.argsort(-大[1:])[:40] + 1; 心 = nd.center_of_mass(消, L, 順); print('かたまり', n, '升', int(消.sum()), round(float(消.sum()) * .0249, 1), '平方キロ', round(time.time() - t), '秒')
for q, (y, x) in zip(順, 心): print('%.3f,%.3f:%d' % (x / W4 * 22 + 124.2, 45.8 - y / H4 * 21.8, 大[q]), end='  ')
print(); np.save(f'{D}/kuzu4.npy', 消)
if len(sys.argv) > 1:
    海4[消] = 255; np.save(f'{D}/umi4.npy', 海4); r = np.load(f'{D}/rui4.npy'); r[消] = 1; np.save(f'{D}/rui4.npy', r); H2, W2 = H4 // 2, W4 // 2; q = lambda a: (a > 127).reshape(H2, 2, W2, 2).mean((1, 3)) > .5; 類 = np.zeros((H2, W2), np.uint8); 類[q(湖4)] = 2; 類[q(海4)] = 1; 類.tofile(f'{D}/rui2.u8'); print('書いた', round(time.time() - t), '秒')

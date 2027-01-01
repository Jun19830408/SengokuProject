# 新しい海と湖（f2_mukashi.py の rui2.u8）に合わせて、標高の升・郡の広がりを作り直す。川の集まり（kawak2）も道の道具の名に写す
import collections, csv, json, os, shutil, subprocess, time
import numpy as np
D = (os.environ.get('OKIBA') or os.path.dirname(os.path.abspath(__file__))); t = time.time(); W, H = 7400, 7800; 類 = np.fromfile(f'{D}/rui2.u8', np.uint8).reshape(H, W); 海 = 類 == 1
O = np.load(f'{D}/hyo.npy', mmap_mode='r'); Z = np.zeros((H, W), np.float32)
for k in range(0, H, 600): Z[k:k + 600] = O[k * 2:(k + 600) * 2].astype(np.float32).reshape(-1, 2, W, 2).mean((1, 3)) / 5
Z = np.where(海, np.minimum(Z, 0), np.clip(Z, .1, 3776)).astype(np.float32); Z.tofile(f'{D}/z2.f32'); 類.tofile(f'{D}/mizu2.u8'); 類.tofile(f'{D}/mizu2k.u8'); np.save(f'{D}/modosu.npy', np.zeros((H, W), bool)); shutil.copyfile(f'{D}/kawak2.f32', f'{D}/kawa2b.f32')
J = json.load(open(f'{D}/gun.json')); G = J['郡']; 城 = {c['id']: c for c in J['城']}; 表 = collections.defaultdict(list)
for i, g in enumerate(G):
    for 名 in ({g.get('元') or g['名']} if not g.get('幕末') else set(g['幕末'].split('・'))): 表[(g['国'], 名)].append(i)
改 = {'陸中': '陸奥', '陸前': '陸奥', '岩代': '陸奥', '磐城': '陸奥', '羽前': '出羽', '羽後': '出羽'}; 種 = []; 沈 = 0
for r in list(csv.reader(open(f'{D}/mura/ten.csv', encoding='cp932', errors='replace')))[1:]:
    候 = 表.get((改.get(r[3], r[3]), r[5]))
    if not 候: continue
    try: x = (float(r[17]) - 124.2) / 22 * W; y = (45.8 - float(r[18])) / 21.8 * H
    except ValueError: continue
    if not (0 <= x < W and 0 <= y < H): continue
    if 海[int(y), int(x)]: 沈 += 1; continue
    i = 候[0] if len(候) == 1 else min(候, key=lambda q: (城[G[q]['城']]['x'] * 2 - x) ** 2 + (城[G[q]['城']]['y'] * 2 - y) ** 2); 種.append((int(x), int(y), i))
有郡城 = {g['城'] for g in G}
for q, c in enumerate(J['城']):
    if c['id'] not in 有郡城: 種.append((int(c['x'] * 2), int(c['y'] * 2), 2000 + q))
np.array(種, np.int32).tofile(f'{D}/tane.i32'); subprocess.run([f'{D}/hiro', 'gun', str(W), str(H), f'{D}/z2.f32', f'{D}/mizu2.u8', f'{D}/tane.i32', f'{D}/gun2.i32'], check=True)
B = np.fromfile(f'{D}/gun2.i32', np.int32); 数 = np.bincount(B[(B >= 0) & (B < 2000)], minlength=len(G)); print('村', len(種), '海に入った村', 沈, '升の無い郡', [(G[i]['国'], G[i]['名']) for i in np.flatnonzero(数 == 0)][:20], round(time.time() - t), '秒')
